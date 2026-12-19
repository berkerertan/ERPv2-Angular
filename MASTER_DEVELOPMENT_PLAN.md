# Multifo ERP — Eksiksiz Master Geliştirme Dokümanı & Uçtan Uca Yol Haritası

> **Hedef:** Türkiye'deki KOBİ ve orta-büyük ölçekli işletmeler için **Logo (GO 3 / Tiger 3 / Bordro Plus)** ve **DİA ERP**'nin tüm çekirdek muhasebe, maliyet, vergi, finans, bordro, üretim ve raporlama derinliğini; **3D Depo, 12 Sektör × 10 İnovatif Araç, AI Copilot ve sıfır hantallık** avantajlarıyla birleştiren uçtan uca bulut ERP.
>
> **Tarih:** 19 Aralık 2026 · **Kapsam:** Mevcut 91+ modül + **Paket A–D (Ön Yüz & İş Mantığı Tamamlama)** + **Katman E–I (Gerçek Dünya ACID Backend, GİB/Banka/Pazaryeri API, Fiziksel Donanım, Kurumsal Kenar Senaryolar & Ölçeklenebilirlik)**.

---

## BÖLÜM 1 — Mevcut Durum Özeti (Tamamlanan Fazlar 1–8)

- **UI & Marka:** Midnight Slate + Electric Lime (`#B9FF66`) + 6 Kategori Rengi tasarım dili, tam **Multifo** markalaması, XSS (`escapeHtml`) ve CSV formül enjeksiyonu (`buildSafeCsv`) koruması.
- **12 Sektörlü Müşteri Yolculuğu:** Ana Sayfa (`/`) 12 sektör seçici → 4 Adımlı Kurulum Sihirbazı (`/setup`) → Kişiselleştirilmiş Patron Dashboard'u (`/dashboard`) + Full-Demo Switcher.
- **12 Sektör Stüdyosu + 120 İnovatif Araç (`/sector-studio`):** Her işletme tipi için derin günlük operasyonlar, forum/Şikayetvar acı noktası çözümleri ve 10'ar etkileşimli inovatif araç (toplam 120 araç).
- **3D Depo & Halka Açık Portallar:** Three.js 3D Depo Maketi + Yönetici Tasarım Editörü (`/warehouses`), Halka Açık Müşteri QR Takip Portalı (`/track/:code`), Halka Açık Online Kart Ödeme Ekranı (`/pay/:code`).
- **1. ve 2. Dalga Rakip ERP Operasyonları (13 Modül):** Açık Bankacılık, Online Tahsilat Linkleri, Tekrarlayan Faturalar, Kur Farkı & GİB 601–627 KDV Tevkifatı, SMMM/KDV-1/e-Defter Portalı, Toplu Fiyat/Kur/Zam Sihirbazı, Çoklu İrsaliye Birleştirme, Gelen e-Fatura Kabul/Red (8 gün), 2026 SMS Onaylı e-Gider Pusulası/e-Müstahsil, Banka Teminat Mektupları, Konsinye & ATP Rezervasyon, İthalat Landed Cost Dağıtımı, Vade Farkı & Resmi Tahsilat Makbuzu.

---

## BÖLÜM 2 — Paket A–D: Logo & DİA Çekirdek Matematik ve İş Mantığı Kapatma Planı

### Paket A — Muhasebe & Maliyet Kalbi (P0 · ŞİMDİ GELİŞTİRİLİYOR)
1. **A1 — Stok Maliyetlendirme Servisi (`COST` Motoru · `/stock-costing`):**
   - **FIFO (İlk Giren İlk Çıkar):** Kronolojik giriş partileri kuyruğundan $(q_i, c_i)$ tüketim; $\text{SMM}_{\text{FIFO}} = \sum q_i \cdot c_i$.
   - **Hareketli / Yürüyen Ağırlıklı Ortalama (Eldekilerin Ortalaması):** Her girişte $C_{\text{yeni}} = \frac{Q_{\text{mevcut}} C_{\text{mevcut}} + Q_{\text{alış}} C_{\text{alış}}}{Q_{\text{mevcut}} + Q_{\text{alış}}}$.
   - **Dönemsel Ağırlıklı Ortalama (Girişlerin Ortalaması):** Dönem başı + tüm girişlerin ağırlıklı ortalaması.
   - **Geçmiş Tarihli Alış / Navlun Yeniden Hesaplama + Negatif Envanter Kontrolü:** Gün içi önce giriş kuralı, 3 yöntemin **621 SMM / 153 Dönem Sonu Stok / Brüt Kâr / %25 Kurumlar Vergisi Farkı** canlı karşılaştırması.
2. **A2 — Gelişmiş Fatura İskonto & Özel Vergi Motoru (`/advanced-invoice-calc`):**
   - **7 Adımlı GİB UBL-TR Sırası:** Brüt → **3 Kademeli Zincir Satır İskontosu** $(1-d_1)(1-d_2)(1-d_3)$ → **Genel Dip İskonto Oransal Dağıtımı** → **Fatura İçi Masraf/Navlun Dağıtımı** → **ÖTV (KDV matrahına dahil!)** → **KDV (`%1/%10/%20`)** → **ÖİV (%10) / Konaklama Vergisi (%2)**.
   - **5 GİB Ticari İşlem Grubu (TİG):** Standart, **KDV İstisna (GİB 301–350)**, **İhraç Kayıtlı Satış (KDVK 11/1-c · Tecil-Terkin)**, **Özel Matrah (2. El Kâr Farkı KDV)**, **Mal Fazlası / Promosyon Satırı** + tek tık e-Fatura taslağı & A4 döküm.
3. **A3 — Genel Muhasebe Stüdyosu (`/general-ledger`):**
   - **Yevmiye Fişi Editörü:** Mahsup / Tahsil / Tediye / Açılış / Kapanış / Cari Virman fişleri — zorunlu **$\sum \text{Borç} = \sum \text{Alacak}$ denge kilidi** + tek tık **7/A Maliyet Yansıtma & Kapanış Fişi (`770→771→632→690`)**.
   - **Resmi TDHP Karşılaştırmalı Bilanço (100–599):** Aktif (Dönen + Duran) = Pasif (Kısa/Uzun Yabancı + Öz Kaynaklar), Cari Oran, Borç/Öz Kaynak, A4 yazdırma.
   - **Enflasyon Düzeltmesi (VUK Mük. 298 / TMS 29):** Parasal Olmayan Kıymetler (`153`, `253`, `254`, `255`, `500`) için $\text{Katsayı} = \frac{\text{Yİ-ÜFE}_{\text{son}}}{\text{Yİ-ÜFE}_{\text{giriş}}}$ ve `698 Enflasyon Düzeltme Hesabı` farkı.
   - **Dönem Sonu Toplu Döviz Değerleme (TCMB):** `102/120/320` hesaplarında `646 Kambiyo Kârı` / `656 Kambiyo Zararı` otomatik fiş üretimi.

### Paket B — Türk SGK Bordro, Resmi Çek/Senet Bordrosu & Sabit Kıymet Derinliği (P1 · Sıradaki)
1. **B1 — 12 Aylık Türk SGK Bordro Motoru (`/payroll-engine`):**
   - Kümülatif Gelir Vergisi dilimleri (`%15 / %20 / %27 / %35 / %40` — ay ay dilim atlamalı parçalı hesap).
   - 7349 s. Kanun Asgari Ücret Gelir & Damga Vergisi istisnası, SGK İşçi (%14) + İşsizlik (%1) + SGK Tavan kontrolü.
   - İşveren Maliyeti: Normal (%20.75) vs. **5510 %5 Hazine Teşviki (%15.75)** + %2 İşsizlik + BES (%3).
   - **Brütten Nete & Netten Brüte 12 Aylık İteratif Çözücü**, Fazla Mesai (`×1.5` / `×2.0`), İmzalı A4 Maaş Pusulası, Banka EFT Maaş Listesi CSV ve MUHSGK Özeti.
2. **B2 — Resmi Çek / Senet Bordro Merkezi & Faktoring (`/check-bordro`):**
   - 7 Resmi Bordro Türü (`Giriş`, `Cariye Ciro`, `Banka Tahsil`, `Banka Teminat`, `Kendi Çekimiz`, `Karşılıksız / Protesto → Cariye Risk İade`, `Virman/Devir`), çoklu çek seçip A4 Resmi Bordro basımı, ağırlıklı ortalama vade ve **Faktoring / Çek Kırdırma (Faiz + Komisyon + %5 BSMV)** net hesaplayıcısı.
3. **B3 — Sabit Kıymet Kıst Amortisman, Yeniden Değerleme & 549 Yenileme Fonu:**
   - Binek otomobillerde ay bazlı **Kıst Amortisman** (ilk yıl kesirli + kalan tutar son yıla devir), GİB faydalı ömür rehberi, VUK Mük. 298/Ç yeniden değerleme ve satış kârının **549 Yenileme Fonu**'na aktarımı.

### Paket C — İleri Üretim (Multi-Level BOM + CRP) & Dinamik BI Pivot (P2)
1. **C1 — Çok Seviyeli BOM Patlatma, CRP Kapasite & Fiilî GÜG Maliyet:**
   - 3+ seviyeli Ürün Ağacı (Mamul → Yarı Mamul → Hammadde) + İş Merkezi/Tezgâh saat yükü darboğaz radarı (CRP) + Direkt Malzeme/İşçilik + **Genel Üretim Gideri (GÜG)** dağıtımlı Standart vs. Fiilî maliyet sapması.
2. **C2 — Dinamik BI Pivot & Özel Rapor Sihirbazı (`/bi-pivot`):**
   - Kullanıcı seçimli Satır (Müşteri / Şube / Marka / Plasiyer / Masraf Merkezi) × Sütun (Ay / Kategori) × Metrik (Ciro / Net Kâr / Marj % / Adet), şablon kaydetme, **Satış/Alış KDV İcmali** ve Excel/CSV ihracı.

### Paket D — Multifo'yu Rakipsiz Kılan Modern Deneyim (P2)
1. **D1 — Rol Bazlı Canlı Görünüm Önizleyici (*"Kasiyer / Usta / Avukat / Muhasebeci Gözüyle Gör"*):**
   - İşletme sahibinin tek tıkla kârlılık/maliyet kolonlarını ve yetkisiz menüleri canlı gizleyip personel deneyimini test etmesi.
2. **D2 — Halka Açık B2B Müşteri / Bayi Self-Servis Portalı (`/portal/:cariCode`):**
   - Bayinin kendi açık bakiyesini, ekstre/faturalarını, ödeme linklerini ve anlık ATP stoklarını görüp doğrudan sipariş geçmesi.

---

## BÖLÜM 3 — Katman E–I: Gerçek Dünya Üretim / Enterprise Mimari Yol Haritası

Önyüz ve matematik motorları (Paket A–D) tamamlandığında, Multifo'nun gerçek canlı ticari şirketlerde Logo/DİA yerine 7/24 çalışabilmesi için gereken **5 gerçek dünya mühendislik katmanı**:

### Katman E — ACID Backend & Atomik Muhasebe Çekirdeği (.NET 9 / PostgreSQL)
- **Tek Atomik Transaction Kuralı:** Bir fatura onaylandığında aynı veritabanı transaction'ı içinde: `Invoice` + `StockMovement` + `CostQueue (FIFO/Avg)` + `CariLedger` + `JournalEntry (TDHP 120/600/391)` + `ImmutableAuditLog` yazılır; hata olursa tam rollback yapılır.
- **Eşzamanlılık (Concurrency) & Stok Kilitleme:** `SELECT ... FOR UPDATE` veya Optimistic Concurrency (`xmin` / `RowVersion`) ile 50 eşzamanlı POS/e-ticaret satışında sıfır negatif stok veya çifte satış.
- **Silinemez Muhasebe Kaydı (Immutable Ledger):** Onaylı yevmiye/fatura kayıtları `DELETE` edilmez; yalnızca **Ters Kayıt (Storno)** veya **İade Faturası** ile düzeltilir.
- **Multi-Tenant İzolasyon & Alan Bazlı API Güvenliği:** PostgreSQL Row-Level Security (RLS) + `TenantId` zorunluluğu + DTO projeksiyonunda yetkisiz rollere `costPrice / profitMargin` alanlarının sunucu tarafında hiç dönmemesi.

### Katman F — Resmi Devlet, Finans & Pazaryeri Canlı API Entegrasyonları
- **GİB / Özel Entegratör (UBL-TR 1.2 XML + Şematron + Mali Mühür / HSM):**
  - e-Fatura (Temel/Ticari/İhracat/İhraç Kayıtlı/Tevkifat/İstisna), e-Arşiv, e-İrsaliye, e-SMM, e-Müstahsil (2026 SMS API), e-Gider Pusulası (2026 SMS API) ve e-Defter Beratı (XBRL-GL) gerçek gönderim + zarf durum (`1300`) polling.
  - GİB BDP uyumlu resmi **KDV-1, KDV-2, MUHSGK, Geçici Vergi** XML ihracı.
- **TCMB & BDDK Açık Bankacılık + Sanal POS:**
  - Günlük otomatik `tcmb.gov.tr/kurlar/today.xml` senkronu, BDDK/BKM Açık Bankacılık OAuth2 hesap/ekstre webhook'ları, iyzico / PayTR / ParamPOS gerçek 3D Secure + callback imzası doğrulama.
- **Pazaryeri & Kargo Çift Yönlü Entegrasyon:**
  - Trendyol, Hepsiburada, N11, Amazon SP-API, Shopify, Yurtiçi/Aras/MNG/HepsiJet gerçek sipariş çekme, ATP stok push ve ZPL kargo etiketi üretimi.

### Katman G — Fiziksel Donanım & Offline-First Saha Köprüleri
- **Yerel Donanım Ajanı (Multifo Print & Device Bridge — Windows/Linux Service):**
  - Yeni Nesil ÖKC (Beko, Ingenico, Hugin, Profilo — GMP3 protokolü) satış/fiş köprüsü.
  - RS-232 / TCP barkod terazi ağırlık okuma, sessiz Termal Fiş (ESC/POS) & Barkod Etiket (ZPL/TSPL) baskısı.
- **Offline-First PWA & Android WMS El Terminali:**
  - IndexedDB yerel kuyruk + idempotency key ile internet kesildiğinde POS, Kafe Adisyon, Depo Sayım ve Plasiyer Sıcak Satışın kesintisiz devamı.

### Katman H — Kurumsal "Kenar Senaryolar" (Enterprise Extensions)
- **Çok Şirketli Holding & Konsolidasyon:** Çoklu VKN şirketler arası fatura eliminasyonu + konsolide bilanço/P&L.
- **Paralel Raporlama Para Birimi:** Yasal TL deftere paralel USD/EUR raporlama defteri (IFRS / kur çevrimi).
- **Çok Boyutlu Masraf Merkezi & Dağıtım Anahtarları:** Ortak giderlerin (kira, elektrik) departman/şube/projeye otomatik dağıtımı.
- **Sürükle-Bırak Form/Belge Tasarım Editörü** (fatura, irsaliye, etiket, çek bordrosu şablonları) & **Kullanıcı Tanımlı Özel Alanlar (Custom Fields)**.
- **Koşullu Kampanya & Fiyatlandırma Kural Motoru** (bölge × cari grup × hacim × tarih × mal fazlası).

### Katman I — Ölçeklenebilirlik, KVKK & ISO 27001 Hazırlığı
- 10M+ hareket tablosu için tarih bazlı PostgreSQL partitioning, materialized özet tabloları, Redis önbellekleme, tam sunucu taraflı sayfalama/filtreleme.
- KVKK açık rıza/anonimleştirme, şifreli otomatik günlük yedekleme (PITR), 2FA zorunluluğu, IP kısıtlama ve güvenlik açığı tarama CI/CD hattı.

---

## BÖLÜM 4 — Uygulama Sprint Takvimi

| Sprint | Kapsam | Durum |
|---|---|---|
| **Sprint 1 (TAMAMLANDI)** | **Paket A (P0):** A1 Stok Maliyet Motoru (`FIFO / Hareketli Ort. / Dönemsel Ort.`) + A2 Gelişmiş Fatura Vergi/İskonto Motoru (`3 Kademe / ÖTV / ÖİV / Konaklama / İstisna / İhraç Kayıtlı / Özel Matrah`) + A3 Genel Muhasebe Stüdyosu (`Yevmiye Fişi / Resmi TDHP Bilanço / 7A Kapanış / Enflasyon TMS 29 / TCMB Değerleme`) | ✅ **Tamamlandı** |
| **Sprint 2 (TAMAMLANDI)** | **Paket B (P1):** B1 12 Aylık Türk SGK Bordro Motoru + B2 Resmi Çek/Senet Bordro Merkezi & Faktoring + B3 Sabit Kıymet Kıst Amortisman & 549 Yenileme Fonu | ✅ **Tamamlandı** |
| **Sprint 3 (TAMAMLANDI)** | **Paket C (P2):** C1 Çok Seviyeli BOM (3 Seviye) + CRP Kapasite Darboğaz Radarı + GÜG Maliyet Sapması (`/mrp-crp-studio`) + C2 Dinamik BI Pivot Tablo & GİB KDV İcmali (`/bi-pivot`) | ✅ **Tamamlandı** |
| **Sprint 4 (TAMAMLANDI)** | **Paket D (Fark):** D1 Rol Bazlı Canlı Görünüm Önizleyici (*Kasiyer / Usta / Avukat Gözüyle Gör* — canlı sol menü filtresi + üst uyarı şeridi) + D2 Halka Açık B2B Bayi Self-Servis Portalı (`/portal/:cariCode`) | ✅ **Tamamlandı** |
| **Sprint 5 (TAMAMLANDI)** | **Katman F/G/H + E Kontratı:** H1 Holding Çok Şirketli Konsolidasyon & Masraf Merkezi Dağıtımı (`/holding-consolidation`) + F1/G1 GİB UBL-TR 1.2 XML & Şematron + ZPL-II/ESC-POS Donanım Köprüsü + Offline Kuyruk (`/gib-hardware-bridge`) + H2 Koşullu Fiyatlandırma Kural Motoru & Özel Alanlar (`/pricing-rules-custom`) + `docs/BACKEND_ACID_ARCHITECTURE.md` | ✅ **Tamamlandı** |
| **Sprint 6 (TAMAMLANDI)** | **Katman H Kapanış + Katman E/I Backend Çekirdeği:** Sürükle-Bırak A4 Belge & Form Tasarım Editörü (`/document-designer`) + PostgreSQL 17 RLS/Immutable Ledger/FIFO SQL Migrasyonu (`backend/sql/001_acid_rls_ledger.sql`) + Derlenen `.NET 10` ACID Minimal API (`backend/Multifo.Api`) + `backend/docker-compose.yml` + Kapsamlı Güvenlik/İkon/Build Denetimi | ✅ **Tamamlandı** |
| **Canlı Prodüksiyon Devreye Alma** | Müşteri/Şirket ortamında GİB Özel Entegratör API anahtarı, BDDK/iyzico canlı credential'ları, PostgreSQL/Redis sunucu dağıtımı ve Windows/Linux `Multifo Device Bridge` yerel donanım ajanının kurulması | 🔑 Canlı Ortam / Credential Fazı |
