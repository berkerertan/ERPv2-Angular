# Multifo ERP — Katman E & I Backend (PostgreSQL 17 RLS + .NET 10 Minimal API)

Bu klasör, Angular ön yüzüyle birebir uyumlu ACID muhasebe, PostgreSQL Row-Level Security (RLS), atomik FIFO maliyet kilidi ve Idempotency offline senkronizasyon backend çekirdeğini içerir.

## Hızlı Başlatma

1. **PostgreSQL 17 + RLS Şeması + Redis:**
   ```bash
   cd backend
   docker compose up -d
   ```
   `sql/001_acid_rls_ledger.sql` dosyası otomatik olarak RLS politikalarını, `SUM(debit)=SUM(credit)` constraint trigger'ını, silinemez (immutable) yevmiye trigger'ını ve `FOR UPDATE` kilitli `consume_fifo_layers` fonksiyonunu kurar.

2. **.NET 10 API Çalıştırma:**
   ```bash
   cd backend/Multifo.Api
   dotnet run --urls http://localhost:5180
   ```
