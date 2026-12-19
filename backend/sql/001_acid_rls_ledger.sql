-- ============================================================================
-- Multifo ERP — Katman E & I: PostgreSQL 17 ACID Muhasebe & Multi-Tenant RLS
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Kiracılar (Tenants)
CREATE TABLE IF NOT EXISTS tenants (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vkn             VARCHAR(11) NOT NULL UNIQUE,
    legal_name      TEXT NOT NULL,
    sector_id       VARCHAR(40) NOT NULL DEFAULT 'all',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Idempotency Anahtarları (Offline POS / WMS çifte kayıt kalkanı)
CREATE TABLE IF NOT EXISTS idempotency_keys (
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    idempotency_key VARCHAR(120) NOT NULL,
    endpoint        VARCHAR(120) NOT NULL,
    response_json   JSONB NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (tenant_id, idempotency_key)
);

-- 3. FIFO Stok Maliyet Partileri (FOR UPDATE satır kilidi için)
CREATE TABLE IF NOT EXISTS stock_cost_layers (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    product_sku     VARCHAR(64) NOT NULL,
    warehouse_code  VARCHAR(32) NOT NULL DEFAULT 'MAIN',
    received_at     TIMESTAMPTZ NOT NULL,
    initial_qty     NUMERIC(18,4) NOT NULL CHECK (initial_qty > 0),
    remaining_qty   NUMERIC(18,4) NOT NULL CHECK (remaining_qty >= 0),
    unit_cost_try   NUMERIC(18,4) NOT NULL CHECK (unit_cost_try >= 0),
    source_doc_no   VARCHAR(64) NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cost_layers_fifo
    ON stock_cost_layers (tenant_id, product_sku, received_at ASC)
    WHERE remaining_qty > 0;

-- 4. Silinemez Genel Muhasebe Yevmiye Fişleri (Immutable Ledger)
CREATE TABLE IF NOT EXISTS journal_entries (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    voucher_no      VARCHAR(40) NOT NULL,
    voucher_type    VARCHAR(20) NOT NULL CHECK (voucher_type IN ('MAHSUP','TAHSIL','TEDIYE','ACILIS','KAPANIS','STORNO')),
    entry_date      DATE NOT NULL,
    description     TEXT NOT NULL,
    status          VARCHAR(16) NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','POSTED','REVERSED')),
    reversed_of_id  UUID REFERENCES journal_entries(id),
    created_by      VARCHAR(120) NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, voucher_no)
);

CREATE TABLE IF NOT EXISTS journal_lines (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    journal_id      UUID NOT NULL REFERENCES journal_entries(id) ON DELETE RESTRICT,
    tdhp_account    VARCHAR(20) NOT NULL,
    debit_try       NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (debit_try >= 0),
    credit_try      NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (credit_try >= 0),
    currency_code   CHAR(3) NOT NULL DEFAULT 'TRY',
    fx_rate         NUMERIC(12,6) NOT NULL DEFAULT 1,
    CHECK ((debit_try > 0 AND credit_try = 0) OR (credit_try > 0 AND debit_try = 0))
);

-- 5. Transactional Outbox (GİB UBL-TR, Pazaryeri ATP Push, Webhook)
CREATE TABLE IF NOT EXISTS outbox_messages (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    aggregate_type  VARCHAR(48) NOT NULL,
    aggregate_id    UUID NOT NULL,
    event_type      VARCHAR(64) NOT NULL,
    payload_json    JSONB NOT NULL,
    status          VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','PROCESSING','SENT','FAILED')),
    retry_count     INT NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    processed_at    TIMESTAMPTZ
);

-- 6. Yıllık Partitioned Denetim İzi (Katman I — 10M+ satır ölçeği)
CREATE TABLE IF NOT EXISTS audit_logs (
    id              BIGSERIAL,
    tenant_id       UUID NOT NULL,
    actor_email     VARCHAR(160) NOT NULL,
    action_code     VARCHAR(64) NOT NULL,
    entity_ref      VARCHAR(120) NOT NULL,
    ip_address      INET,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (id, created_at)
) PARTITION BY RANGE (created_at);

CREATE TABLE IF NOT EXISTS audit_logs_2026 PARTITION OF audit_logs
    FOR VALUES FROM ('2026-01-01') TO ('2027-01-01');
CREATE TABLE IF NOT EXISTS audit_logs_2027 PARTITION OF audit_logs
    FOR VALUES FROM ('2027-01-01') TO ('2028-01-01');

-- 7. Trigger: Onaylı (POSTED) Yevmiye Fişi Silinemez ve Değiştirilemez
CREATE OR REPLACE FUNCTION fn_prevent_posted_ledger_mutation()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.status = 'POSTED' THEN
        IF TG_OP = 'DELETE' THEN
            RAISE EXCEPTION 'MULTIFO_IMMUTABLE_LEDGER: Onaylı yevmiye fişi silinemez; Storno (ters kayıt) oluşturun.';
        END IF;
        IF NEW.status <> 'REVERSED' THEN
            RAISE EXCEPTION 'MULTIFO_IMMUTABLE_LEDGER: Onaylı yevmiye fişi değiştirilemez; yalnızca REVERSED durumuna alınabilir.';
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_prevent_posted_ledger_mutation ON journal_entries;
CREATE TRIGGER trg_prevent_posted_ledger_mutation
    BEFORE UPDATE OR DELETE ON journal_entries
    FOR EACH ROW EXECUTE FUNCTION fn_prevent_posted_ledger_mutation();

-- 8. Constraint Trigger: Borç = Alacak Dengesi Commit Anında Zorunlu
CREATE OR REPLACE FUNCTION fn_check_journal_balanced()
RETURNS TRIGGER AS $$
DECLARE
    v_debit  NUMERIC(18,2);
    v_credit NUMERIC(18,2);
BEGIN
    IF NEW.status = 'POSTED' THEN
        SELECT COALESCE(SUM(debit_try), 0), COALESCE(SUM(credit_try), 0)
        INTO v_debit, v_credit
        FROM journal_lines
        WHERE journal_id = NEW.id;

        IF v_debit <= 0 OR v_debit <> v_credit THEN
            RAISE EXCEPTION 'MULTIFO_UNBALANCED_JOURNAL: Borç (%) <> Alacak (%)', v_debit, v_credit;
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_check_journal_balanced ON journal_entries;
CREATE CONSTRAINT TRIGGER trg_check_journal_balanced
    AFTER INSERT OR UPDATE OF status ON journal_entries
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION fn_check_journal_balanced();

-- 9. Atomik FIFO Maliyet Tüketim Fonksiyonu (SELECT ... FOR UPDATE Kilitli)
CREATE OR REPLACE FUNCTION consume_fifo_layers(
    p_tenant_id   UUID,
    p_sku         VARCHAR,
    p_request_qty NUMERIC
) RETURNS NUMERIC AS $$
DECLARE
    v_need       NUMERIC := p_request_qty;
    v_total_cogs NUMERIC := 0;
    v_take       NUMERIC;
    r_layer      RECORD;
BEGIN
    FOR r_layer IN
        SELECT id, remaining_qty, unit_cost_try
        FROM stock_cost_layers
        WHERE tenant_id = p_tenant_id
          AND product_sku = p_sku
          AND remaining_qty > 0
        ORDER BY received_at ASC
        FOR UPDATE
    LOOP
        EXIT WHEN v_need <= 0;
        v_take := LEAST(v_need, r_layer.remaining_qty);
        UPDATE stock_cost_layers SET remaining_qty = remaining_qty - v_take WHERE id = r_layer.id;
        v_total_cogs := v_total_cogs + (v_take * r_layer.unit_cost_try);
        v_need := v_need - v_take;
    END LOOP;

    IF v_need > 0 THEN
        RAISE EXCEPTION 'MULTIFO_INSUFFICIENT_STOCK: % SKU için % adet stok yetersiz.', p_sku, v_need;
    END IF;
    RETURN ROUND(v_total_cogs, 2);
END;
$$ LANGUAGE plpgsql;

-- 10. Multi-Tenant Row-Level Security (RLS) Aktivasyonu
ALTER TABLE idempotency_keys  ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_cost_layers ENABLE ROW LEVEL SECURITY;
ALTER TABLE journal_entries   ENABLE ROW LEVEL SECURITY;
ALTER TABLE journal_lines     ENABLE ROW LEVEL SECURITY;
ALTER TABLE outbox_messages   ENABLE ROW LEVEL SECURITY;

CREATE POLICY p_tenant_idemp   ON idempotency_keys  USING (tenant_id = current_setting('app.current_tenant', true)::uuid);
CREATE POLICY p_tenant_cost    ON stock_cost_layers USING (tenant_id = current_setting('app.current_tenant', true)::uuid);
CREATE POLICY p_tenant_journal ON journal_entries   USING (tenant_id = current_setting('app.current_tenant', true)::uuid);
CREATE POLICY p_tenant_jlines  ON journal_lines     USING (tenant_id = current_setting('app.current_tenant', true)::uuid);
CREATE POLICY p_tenant_outbox  ON outbox_messages   USING (tenant_id = current_setting('app.current_tenant', true)::uuid);
