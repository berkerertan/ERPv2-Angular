# Multifo ERP — Üretim (Production) Deployment & Ölçeklendirme Rehberi

## 1. Tek Komutla Production Stack Başlatma (Docker Compose)

```bash
cp .env.example .env
# .env içindeki MULTIFO_DB_PASSWORD değerini güçlü bir şifreyle değiştirin
docker compose -f docker-compose.prod.yml up -d --build
```

Bu komut sırasıyla şu 4 servisi sağlık kontrolü (`healthcheck`) ile ayağa kaldırır:
1. **`postgres` (PostgreSQL 17):** `001_acid_rls_ledger.sql` (RLS + Silinemez Yevmiye + FIFO `FOR UPDATE`) ve `002_million_row_indexes.sql` (`pg_trgm` GIN + Keyset Cursor + Materialized KPI View) otomatik kurulur.
2. **`redis` (Redis 7 AOF):** Oturum/önbellek ve rate-limit katmanı.
3. **`api` (.NET 10 Minimal API):** Non-root Alpine konteyner, Brotli/Gzip sıkıştırma, ACID ledger ve `GET /api/v1/catalog/search` 1M+ keyset arama uç noktası.
4. **`frontend` (Nginx 1.27 + Angular 21):** 124 kB initial transfer, 1 yıl immutable chunk cache, SPA yönlendirme, `/api/` reverse proxy ve CSP/XFO/HSTS güvenlik başlıkları.

## 2. Milyonlarca Kayıt Performans Kuralları

- **Frontend:** Tüm büyük listeler (`ProductsComponent`, `BigDataExplorerComponent`) memoized `computed()` sinyalleri, `200ms` debounced Türkçe normalizasyonlu çoklu kelime araması, sayfalama veya `O(1)` DOM sanal kaydırma (Virtual Scroll) kullanır.
- **Database:** `OFFSET 500000` yerine `WHERE id < $last_id ORDER BY id DESC LIMIT 50` Keyset Cursor + `gin_trgm_ops` indeksleri kullanılır.
- **CI/CD:** `.github/workflows/ci-deploy.yml` her `main` push'unda `tsc`, `ng test`, `ng build` ve `dotnet build -c Release` adımlarını otomatik doğrular.
