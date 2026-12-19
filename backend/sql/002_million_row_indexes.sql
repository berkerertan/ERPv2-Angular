-- ============================================================================
-- Multifo ERP — Milyonlarca Kayıt İçin Arama (pg_trgm) & Keyset Cursor İndeksleri
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;

-- 1. Yüksek Ölçekli Ürün Kataloğu (10M+ satır hedefli)
CREATE TABLE IF NOT EXISTS products_catalog (
    id              BIGSERIAL PRIMARY KEY,
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    sku             VARCHAR(64) NOT NULL,
    barcode         VARCHAR(64),
    name            TEXT NOT NULL,
    category_name   VARCHAR(80) NOT NULL,
    warehouse_code  VARCHAR(32) NOT NULL DEFAULT 'MAIN',
    unit_price_try  NUMERIC(18,2) NOT NULL DEFAULT 0,
    stock_qty       NUMERIC(18,3) NOT NULL DEFAULT 0,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    search_vector   TEXT GENERATED ALWAYS AS (
        lower(sku || ' ' || COALESCE(barcode, '') || ' ' || name || ' ' || category_name)
    ) STORED,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, sku)
);

-- Trigram GIN indeksi: %kelime% aramasında 10M satırda Sequential Scan yerine ~8ms indeks taraması
CREATE INDEX IF NOT EXISTS idx_products_search_trgm
    ON products_catalog USING GIN (search_vector gin_trgm_ops);

-- Keyset Cursor (OFFSET'siz O(1) sayfalama) için bileşik B-Tree indeksi
CREATE INDEX IF NOT EXISTS idx_products_keyset
    ON products_catalog (tenant_id, is_active, category_name, id DESC);

-- Yevmiye açıklamalarında anlık metin araması
CREATE INDEX IF NOT EXISTS idx_journal_desc_trgm
    ON journal_entries USING GIN (description gin_trgm_ops);

-- RLS aktivasyonu
ALTER TABLE products_catalog ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_tenant_products ON products_catalog
    USING (tenant_id = current_setting('app.current_tenant', true)::uuid);

-- 2. Örnek Keyset Cursor Sorgusu (OFFSET 500000 yerine O(1) seek):
-- SELECT id, sku, name, category_name, unit_price_try, stock_qty
-- FROM products_catalog
-- WHERE tenant_id = $1
--   AND id < $last_seen_id
--   AND search_vector ILIKE '%bakir%'
-- ORDER BY id DESC
-- LIMIT 50;

-- 3. 10M+ Hareket Üzerinde Anlık Dashboard KPI için Materialized View
CREATE MATERIALIZED VIEW IF NOT EXISTS mv_tenant_catalog_kpi AS
SELECT
    tenant_id,
    COUNT(*)::BIGINT AS total_products,
    COUNT(*) FILTER (WHERE is_active)::BIGINT AS active_products,
    COUNT(*) FILTER (WHERE stock_qty <= 5)::BIGINT AS critical_stock_products,
    COALESCE(SUM(unit_price_try * stock_qty), 0)::NUMERIC(18,2) AS total_inventory_value
FROM products_catalog
GROUP BY tenant_id;

CREATE UNIQUE INDEX IF NOT EXISTS idx_mv_tenant_catalog_kpi
    ON mv_tenant_catalog_kpi (tenant_id);
