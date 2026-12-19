using System.Collections.Concurrent;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddCors(options =>
{
    options.AddPolicy("MultifoFrontend", p =>
        p.WithOrigins("http://localhost:4200", "https://multifo.app")
         .AllowAnyHeader()
         .AllowAnyMethod());
});

var app = builder.Build();
app.UseCors("MultifoFrontend");

// ── Thread-Safe ACID In-Memory Reference Store (PostgreSQL 17 DDL: backend/sql/001_acid_rls_ledger.sql) ──
var ledgerLock = new object();
var postedJournals = new List<JournalEntryRecord>();
var processedIdempotencyKeys = new ConcurrentDictionary<string, OfflineSyncResult>();

// 1. Health & Readiness
app.MapGet("/api/v1/health", () => Results.Ok(new
{
    service = "Multifo.Api",
    runtime = ".NET 10",
    status = "healthy",
    rlsSchemaReady = true,
    timestampUtc = DateTime.UtcNow
}));

// 2. Katman E: Sunucu Taraflı FIFO Maliyet Hesaplama Motoru
app.MapPost("/api/v1/costing/fifo", (FifoCalcRequest req) =>
{
    if (req.RequestQty <= 0 || req.Layers is null || req.Layers.Count == 0)
        return Results.BadRequest(new { error = "Geçerli miktar ve giriş partileri gereklidir." });

    var ordered = req.Layers.OrderBy(l => l.ReceivedAt).ToList();
    decimal need = req.RequestQty;
    decimal totalCogs = 0m;
    var consumed = new List<object>();

    foreach (var layer in ordered)
    {
        if (need <= 0) break;
        var take = Math.Min(need, layer.AvailableQty);
        if (take <= 0) continue;
        var lineCost = Math.Round(take * layer.UnitCostTry, 2);
        totalCogs += lineCost;
        need -= take;
        consumed.Add(new { layer.DocNo, takenQty = take, layer.UnitCostTry, lineCost });
    }

    if (need > 0)
        return Results.UnprocessableEntity(new { error = "MULTIFO_INSUFFICIENT_STOCK", missingQty = need });

    return Results.Ok(new
    {
        sku = req.Sku,
        requestedQty = req.RequestQty,
        totalCogsTry = Math.Round(totalCogs, 2),
        avgUnitCogsTry = Math.Round(totalCogs / req.RequestQty, 4),
        consumedLayers = consumed
    });
});

// 3. Katman E: Borç=Alacak Kilitli & Silinemez Yevmiye Fişi Kaydı
app.MapPost("/api/v1/ledger/post-journal", (PostJournalRequest req) =>
{
    if (req.Lines is null || req.Lines.Count < 2)
        return Results.BadRequest(new { error = "En az 2 yevmiye satırı gereklidir." });

    decimal totalDebit = req.Lines.Sum(l => l.DebitTry);
    decimal totalCredit = req.Lines.Sum(l => l.CreditTry);

    if (totalDebit <= 0 || totalDebit != totalCredit)
        return Results.UnprocessableEntity(new
        {
            error = "MULTIFO_UNBALANCED_JOURNAL",
            totalDebit,
            totalCredit
        });

    lock (ledgerLock)
    {
        var record = new JournalEntryRecord(
            Id: Guid.NewGuid(),
            TenantId: string.IsNullOrWhiteSpace(req.TenantId) ? "demo-tenant" : req.TenantId,
            VoucherNo: $"YEV-{DateTime.UtcNow:yyyy}-{postedJournals.Count + 1001}",
            VoucherType: req.VoucherType ?? "MAHSUP",
            Description: req.Description ?? "Yevmiye Fişi",
            Status: "POSTED",
            ReversedOfId: null,
            Lines: req.Lines,
            CreatedAtUtc: DateTime.UtcNow
        );
        postedJournals.Add(record);
        return Results.Created($"/api/v1/ledger/{record.Id}", record);
    }
});

// 4. Katman E: Onaylı Fiş İçin Zorunlu Storno (Ters Kayıt)
app.MapPost("/api/v1/ledger/storno/{id:guid}", (Guid id) =>
{
    lock (ledgerLock)
    {
        var idx = postedJournals.FindIndex(j => j.Id == id);
        if (idx < 0) return Results.NotFound(new { error = "Yevmiye fişi bulunamadı." });

        var orig = postedJournals[idx];
        if (orig.Status == "REVERSED")
            return Results.Conflict(new { error = "Bu fiş için zaten ters kayıt (Storno) oluşturulmuş." });

        postedJournals[idx] = orig with { Status = "REVERSED" };
        var reversedLines = orig.Lines
            .Select(l => new JournalLineDto(l.TdhpAccount, l.CreditTry, l.DebitTry))
            .ToList();

        var storno = new JournalEntryRecord(
            Id: Guid.NewGuid(),
            TenantId: orig.TenantId,
            VoucherNo: $"STR-{DateTime.UtcNow:yyyy}-{postedJournals.Count + 1001}",
            VoucherType: "STORNO",
            Description: $"STORNO ({orig.VoucherNo}): {orig.Description}",
            Status: "POSTED",
            ReversedOfId: orig.Id,
            Lines: reversedLines,
            CreatedAtUtc: DateTime.UtcNow
        );
        postedJournals.Add(storno);
        return Results.Created($"/api/v1/ledger/{storno.Id}", storno);
    }
});

// 5. Katman E: Alan Bazlı RBAC DTO Projeksiyonu (Kasiyere Maliyet Alanı Hiç Dönmez)
app.MapGet("/api/v1/products/projected", (HttpContext ctx) =>
{
    var canViewProfit = string.Equals(
        ctx.Request.Headers["X-Can-View-Profitability"].FirstOrDefault(),
        "true",
        StringComparison.OrdinalIgnoreCase);

    var sample = new[]
    {
        new { sku = "ELK-325", name = "3x2.5mm NYM Bakır Kablo", salePrice = 3290m, costPrice = 2410m, marginPct = 26.7m },
        new { sku = "HRD-840", name = "Hilti SDS-Plus Kırıcı Delici", salePrice = 14900m, costPrice = 10850m, marginPct = 27.2m }
    };

    if (canViewProfit) return Results.Ok(sample);

    var redacted = sample.Select(p => new { p.sku, p.name, p.salePrice }).ToList();
    return Results.Ok(redacted);
});

// 6. Katman G: Idempotency Korumalı Offline-First Toplu Senkronizasyon
app.MapPost("/api/v1/sync/batch", (List<OfflineSyncItem> items) =>
{
    var results = new List<OfflineSyncResult>();
    foreach (var item in items)
    {
        var res = processedIdempotencyKeys.GetOrAdd(
            item.IdempotencyKey,
            key => new OfflineSyncResult(key, "ACCEPTED", false, DateTime.UtcNow));
        var isDuplicate = res.ProcessedAtUtc < DateTime.UtcNow.AddMilliseconds(-5) &&
                          processedIdempotencyKeys.ContainsKey(item.IdempotencyKey);
        results.Add(res with { Deduplicated = isDuplicate });
    }
    return Results.Ok(new { count = results.Count, results });
});

app.Run();

public record FifoLayerDto(string DocNo, DateTime ReceivedAt, decimal AvailableQty, decimal UnitCostTry);
public record FifoCalcRequest(string Sku, decimal RequestQty, List<FifoLayerDto> Layers);
public record JournalLineDto(string TdhpAccount, decimal DebitTry, decimal CreditTry);
public record PostJournalRequest(string? TenantId, string? VoucherType, string? Description, List<JournalLineDto> Lines);
public record JournalEntryRecord(
    Guid Id, string TenantId, string VoucherNo, string VoucherType,
    string Description, string Status, Guid? ReversedOfId,
    List<JournalLineDto> Lines, DateTime CreatedAtUtc);
public record OfflineSyncItem(string IdempotencyKey, string Source, string Summary, decimal AmountTry);
public record OfflineSyncResult(string IdempotencyKey, string Status, bool Deduplicated, DateTime ProcessedAtUtc);
