# Multifo ERP — Katman E & I: ACID Backend, PostgreSQL RLS & Entegrasyon Mimari Kontratı

> Bu doküman, Multifo Angular 21 ön yüzünün (**Paket A–D + Katman F/G/H**) gerçek ticari üretim ortamında `.NET 9 (ASP.NET Core)` + `PostgreSQL 17` + `Redis` backend'ine sıfır sürprizle bağlanması için **veritabanı şeması, atomik muhasebe kuralları, API kontratı ve güvenlik sınırlarını** tanımlar.

---

## 1. Multi-Tenant İzolasyon (PostgreSQL Row-Level Security)

Tüm iş tablolarında `tenant_id UUID NOT NULL` sütunu zorunludur. Her HTTP isteğinde JWT'den okunan `tenant_id`, DB bağlantısında session değişkeni olarak atanır:

```sql
-- Bağlantı açılışında (EF Core Interceptor):
SELECT set_config('app.current_tenant', @tenantId::text, true);

-- Tüm tablolarda zorunlu RLS politikası:
ALTER TABLE journal_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON journal_entries
  USING (tenant_id = current_setting('app.current_tenant', true)::uuid);
```

## 2. Atomik Fatura Onayı & Silinemez Muhasebe Defteri (Immutable Ledger)

Bir fatura `POST /api/v1/invoices/{id}/post` ile onaylandığında **tek bir PostgreSQL `SERIALIZABLE` / `READ COMMITTED + FOR UPDATE` transaction** içinde 6 işlem atomik yürütülür:

1. **Idempotency Kontrolü:** `idempotency_keys(tenant_id, key)` tablosunda aynı anahtar varsa eski yanıt döndürülür (offline POS/el terminali tekrar gönderim koruması).
2. **Stok & Maliyet Kilidi:** `SELECT * FROM stock_cost_layers WHERE tenant_id = $1 AND product_id = $2 AND remaining_qty > 0 ORDER BY received_at ASC FOR UPDATE;` ile FIFO partileri kilitlenir; negatif stok izni yoksa rollback yapılır.
3. **Stok Hareketi + Maliyet Tüketimi:** `stock_movements` ve `cost_allocations` yazılır (621 SMM tutarı kesinleşir).
4. **Cari Hareketi:** `cari_ledger_entries` (borç/alacak + vade + döviz kur kaydı) yazılır.
5. **TDHP Yevmiye Fişi (`journal_entries` + `journal_lines`):**
   - `120 Alıcılar` (Borç) = `600 Yurtiçi Satışlar` (Alacak) + `391 Hesaplanan KDV` (Alacak)
   - `621 SMM` (Borç) = `153 Ticari Mallar` (Alacak)
   - PostgreSQL `CONSTRAINT TRIGGER` her commit öncesinde `SUM(debit) = SUM(credit)` şartını veritabanı katmanında kilitler.
   - `UPDATE` ve `DELETE` onaylı (`status = 'POSTED'`) fişlerde trigger ile engellenir; yalnızca **Storno (Ters Fiş)** oluşturulabilir.
6. **Outbox Kuyruğu (`outbox_messages`):** GİB UBL-TR gönderimi, pazaryeri ATP stok push ve webhook bildirimleri aynı transaction içine yazılır; arka plan worker (Hangfire/MassTransit) üstel geri çekilme (exponential backoff) ile işler.

## 3. Alan Bazlı API Güvenliği (Field-Level RBAC)

Ön yüzdeki **Rol Bazlı Görünüm Önizleyici** (`SectorTeamRolesService`) kullanıcı deneyimi içindir; gerçek güvenlik sunucu DTO projeksiyonunda zorlanır:

| Rol Claim (`can_view_profitability`) | `ProductsDto.costPrice` | `InvoicesDto.profitMargin` | `/api/v1/general-ledger/*` |
|---|---|---|---|
| `true` (Patron / Muhasebe) | Döner | Döner | `200 OK` |
| `false` (Kasiyer / Depo / Usta) | `null` (JSON'dan çıkarılır) | `null` | `403 Forbidden` |

## 4. Çekirdek REST API & Donanım Köprüsü Kontratı

| Modül | Endpoint / Protokol | Açıklama |
|---|---|---|
| **Stok Maliyet (FIFO/MWA)** | `POST /api/v1/costing/recalculate` | Tarih aralığı için FIFO/MWA yeniden maliyetlendirme |
| **GİB UBL-TR 1.2** | `POST /api/v1/gib/ubl/dispatch` | İmzalı UBL-TR XML gönderimi + `ETTN` zarf durumu (`1300`) |
| **Açık Bankacılık (BDDK)** | `POST /api/v1/open-banking/sync` | OAuth2 hesap hareketi çekme & otomatik cari eşleştirme |
| **SGK Bordro (12 Ay)** | `POST /api/v1/payroll/calculate-year` | Kümülatif GV + 5510 teşvik + MUHSGK XML paketi |
| **Holding Konsolidasyon** | `GET /api/v1/holding/consolidated?fx=EUR&elim=true` | Grup içi eliminasyonlu konsolide bilanço & P&L |
| **Offline Kuyruk Sync** | `POST /api/v1/sync/batch` | `Idempotency-Key` dizisiyle toplu POS/WMS senkronizasyonu |
| **Yerel Donanım Köprüsü** | `ws://127.0.0.1:9100/multifo-bridge` | Yerel Windows/Linux ajan: ZPL-II, ESC/POS, RS-232 Terazi, ÖKC GMP3 |

## 5. Ölçeklenebilirlik, KVKK & ISO 27001 Kontrol Listesi

- **Partitioning:** `stock_movements`, `journal_lines` ve `audit_logs` tabloları yıllık/aylık `RANGE (created_at)` partition ile bölünür (10M+ satırda <50ms sorgu).
- **Yedekleme (PITR):** PostgreSQL WAL arşivleme ile 5 dakikalık RPO, şifreli off-site snapshot.
- **KVKK:** `POST /api/v1/kvkk/anonymize-contact/{id}` ile yasal saklama süresi (VUK 5 yıl / TTK 10 yıl) dolan kişisel veriler finansal toplamı bozmadan maskelenir.
