# Multifo — Rakip ERP Analizi & Eksik Özellik Karşılaştırma Raporu

> **Kapsam:** Türkiye KOBİ ve kurumsal ERP pazarındaki 7 ana rakip (**Paraşüt, Bizim Hesap, Logo İşbaşı / GO3 / Tiger, DİA ERP, Mikro Yazılım, Akınsoft Wolvox, Odoo ERP**) ile **Multifo** mevcut 79 çekirdek modülü + 12 sektör stüdyosu + 120 inovatif aracının birebir karşılaştırılması ve tespit edilen tüm eksiklerin kapatılması.
>
> **Tarih:** 2026-12-19

---

## 1. Rakip Karşılaştırma Matrisi (22 Kritik ERP Yetkinliği)

| # | ERP Yetkinliği | Paraşüt | Bizim Hesap | Logo (İşbaşı/GO3) | DİA ERP | Mikro | Akınsoft | Odoo | Multifo (Önce) | Multifo (Bu Sprint Sonrası) |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Ön Muhasebe, Cari, Kasa, Banka, Çek/Senet | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| 2 | e-Fatura & e-Arşiv & Alış Faturası | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | 🟡 Ek | ✅ | ✅ |
| 3 | Hızlı Satış (POS) & Dokunmatik Kasa Modu | 🟡 | 🟡 | 🟡 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| 4 | **3D İnteraktif Depo Maketi & Malzeme Bulucu** | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ **(Pazar Lideri)** |
| 5 | **12 Sektöre Özel Dikey Stüdyo + 120 İnovatif Araç** | ❌ | ❌ | ❌ | 🟡 | 🟡 | 🟡 | 🟡 | ✅ | ✅ **(Pazar Lideri)** |
| 6 | Üretim Reçetesi (BOM), MRP, Fason, Kalite Kontrol | ❌ | 🟡 | 🟡 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| 7 | Seri / Lot / SKT İzlenebilirlik & Garanti/Servis | ❌ | 🟡 | 🟡 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| 8 | CRM Satış Hunisi, Teklif, B2B Bayi Portalı | 🟡 | ✅ | 🟡 | ✅ | 🟡 | ✅ | ✅ | ✅ | ✅ |
| 9 | e-Mutabakat (BA/BS) & Vergi/SGK Takvimi | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ | ✅ |
| 10 | Sabit Kıymet, İK/Zimmet, Filo, CMMS Bakım | ❌ | ❌ | 🟡 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| 11 | **Müşteri QR Canlı Takip Portalı (`/track/:code`)** | ❌ | ❌ | ❌ | ❌ | ❌ | 🟡 | 🟡 | ✅ | ✅ |
| 12 | **Açık Bankacılık & Otomatik Ekstre Eşleştirme** | ✅ | ✅ | ✅ | ✅ | 🟡 | ❌ | ✅ | ❌ **EKSİK** | ✅ **EKLENDİ** |
| 13 | **Online Tahsilat Linki & Sanal POS (`/pay/:code`)** | ✅ | ✅ | ✅ | ✅ | 🟡 | ❌ | ✅ | ❌ **EKSİK** | ✅ **EKLENDİ** |
| 14 | **Tekrarlayan (Otomatik Abonelik) Faturalar** | ✅ | ✅ | ✅ | ✅ | 🟡 | 🟡 | ✅ | ❌ **EKSİK** | ✅ **EKLENDİ** |
| 15 | **Döviz Kur Farkı Faturası Motoru (Lehine/Aleyhine)** | 🟡 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ **EKSİK** | ✅ **EKLENDİ** |
| 16 | **KDV Tevkifatı (GİB 601–627 · 2 No'lu KDV) Hesaplayıcı** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | 🟡 | ❌ **EKSİK** | ✅ **EKLENDİ** |
| 17 | **Mali Müşavir (SMMM) Portalı, KDV-1 & e-Defter Beratı** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ **EKSİK** | ✅ **EKLENDİ** |
| 18 | **Çoklu İrsaliye → Tek e-Fatura Birleştirme** | 🟡 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ **EKSİK** | ✅ **EKLENDİ** |
| 19 | **Toplu Fiyat / Kur / Zam & Psikolojik Yuvarlama Sihirbazı** | 🟡 | ✅ | 🟡 | ✅ | ✅ | ✅ | ✅ | ❌ **EKSİK** | ✅ **EKLENDİ** |
| 20 | **Rol Bazlı Canlı Görünüm & Kârlılık Yetki Kontrolü** | 🟡 | 🟡 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| 21 | AI ERP Copilot (`Ctrl+I`) & Sektörel Anomali Radarı | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | 🟡 | ✅ | ✅ **(Pazar Lideri)** |
| 22 | 4 Adımlı Sektörel Kurulum Sihirbazı & Full-Demo Switcher | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | 🟡 | ✅ | ✅ **(Pazar Lideri)** |

---

## 2. Rakiplerde Olup Bizde Olmayan ve Bu Sprintte Eklenen 7 Kritik Operasyon

1. **Açık Bankacılık & Otomatik Banka Ekstresi Eşleştirme (`/open-banking` · Finans Hub)**
   - *Rakipler:* Paraşüt, Bizim Hesap, Logo İşbaşı, DİA, Odoo.
   - *Neden Kritik:* KOBİ'lerin her sabah 5 farklı banka uygulamasına girip "kim havale attı?" kontrolü yapma derdini bitirir.
   - *Multifo Çözümü:* 5 Türk bankası canlı bakiye/hareket havuzu, gelen FAST/EFT/Havale işlemlerinde VKN/Cari/Tutar bazlı **Akıllı Otomatik Eşleştirme Skoru**, tek tıkla **"Tüm Yüksek Güvenli Hareketleri Eşleştir"**, manuel cari eşleştirme, yeni hareket/ekstre simülasyonu ve CSV dışa aktarım.

2. **Online Tahsilat Linki & Sanal POS Merkezi (`/payment-links` & Halka Açık `/pay/:code`)**
   - *Rakipler:* Paraşüt (iyzico), Logo İşbaşı, Bizim Hesap, DİA ERP.
   - *Neden Kritik:* Müşteriye WhatsApp/SMS ile tek tık ödeme linki atarak alacak tahsilat süresini 28 günden 3 güne indirir.
   - *Multifo Çözümü:* Fatura veya cari bakiyeye bağlı tahsilat linki üretimi, taksit seçeneği (Tek Çekim / 3 / 6 / 9 Taksit), POS komisyonu vs. vade farkı hesabı, WhatsApp link kopyalama ve müşterinin doğrudan ödeyebileceği **canlı halka açık ödeme ekranı (`/pay/:code`)** (ödeme tamamlandığında link anında `Ödendi ✓` durumuna döner!).

3. **Tekrarlayan (Otomatik Abonelik) Fatura Motoru (`/recurring-invoices` · Satış Hub)**
   - *Rakipler:* Paraşüt, Bizim Hesap, Logo İşbaşı, DİA, Odoo.
   - *Neden Kritik:* Aylık bakım, kira, danışmanlık, aidat veya abonelik faturalarının her ay unutulmasını önler.
   - *Multifo Çözümü:* Aylık/3 Aylık/Yıllık şablonlar, otomatik e-Fatura/e-Arşiv tipi, TÜFE/Döviz endeksli artış kuralı, aylık düzenli gelir (MRR) KPI takibi ve tek tıkla **"Günü Gelen Faturaları Toplu Kes"** + e-Fatura köprüsü.

4. **Döviz Kur Farkı Faturası & KDV Tevkifat (GİB 601–627) Merkezi (`/fx-tevkifat` · Finans Hub)**
   - *Rakipler:* Bizim Hesap, Logo GO3/Tiger, Mikro, DİA.
   - *Neden Kritik:* Dövizli satışlarda fatura kuru ile tahsilat kuru arasındaki farkı faturalandırmamak vergi cezası doğurur; hizmet/inşaat/temizlik/yazılım sektörlerinde GİB tevkifat oranları (`2/10` – `9/10`) elle hesaplanırken sürekli hata yapılır.
   - *Multifo Çözümü:* Otomatik kur farkı (Lehine/Aleyhine) hesaplayıcı + 1-tık e-Fatura taslağı aktarımı; 10 gerçek GİB Tevkifat Kodu (`601` Yapım İşleri `4/10`, `604` Yemek `5/10`, `606` İşgücü `9/10`, `609` Temizlik `9/10`, `614` Servis Taşımacılığı `5/10`, `624` Yük Taşımacılığı `2/10`, `627` Demir-Çelik `5/10` vb.) ile **Alıcı 2 No'lu KDV** ve **Satıcı Tahsil Edilecek KDV** ayrımı + A4 taslak yazdırma.

5. **Mali Müşavir (SMMM) Portalı, KDV-1 Ön Beyanname & e-Defter Beratı (`/smmm-portal` · Finans Hub)**
   - *Rakipler:* Logo İşbaşı, Paraşüt, DİA, Mikro.
   - *Neden Kritik:* Ayın 26'sında "ne kadar KDV çıkacak?" sürprizini ve mali müşavire WhatsApp'tan poşetle/PDF ile fatura atma çilesini bitirir.
   - *Multifo Çözümü:* Canlı **KDV-1 Ön Beyanname Simülatörü** (`Hesaplanan KDV − İndirilecek KDV − Önceki Dönem Devreden = Ödenecek / Devreden KDV`), **e-Defter Yevmiye & Kebir Beratı** yükleme takibi, SMMM evrak kontrol listesi ve **Luca / Zirve / Mikro / Logo** uyumlu tek tık CSV/SMMM paketi indirme + müşavire özet paylaşım.

6. **Toplu Fiyat, Döviz & Zam Güncelleme Sihirbazı (`/bulk-pricing` · Depo Hub + Ürünler Köprüsü)**
   - *Rakipler:* Mikro, DİA, Akınsoft, Bizim Hesap.
   - *Neden Kritik:* Enflasyon ve kur oynaklığında yüzlerce ürünün fiyatını tek tek güncellemek saatler alır.
   - *Multifo Çözümü:* Kategori/Marka filtreli toplu `% zam / indirim / sabit TL / USD kur endeksi`, psikolojik yuvarlama (`.90`, `.99`, `en yakın 5₺/10₺`), **canlı Eski Fiyat → Yeni Fiyat + Marj Etkisi önizleme tablosu**, tek tık uygulama ve **Son İşlemi Geri Al (Undo)** koruması.

7. **Mevcut ERP Operasyon Güçlendirmesi: Çoklu İrsaliye → Tek e-Fatura Birleştirme (`/waybills`)**
   - *Rakipler:* Logo GO3/Tiger, DİA, Mikro, Bizim Hesap.
   - *Multifo Güçlendirmesi:* [waybills.component.ts](file:///c:/Users/User/Documents/ERPv2%20Angular/src/app/features/waybills/waybills.component.ts) ekranına çoklu seçim kutuları ve **"Seçili İrsaliyeleri Tek e-Faturada Birleştir"** aksiyonu eklendi; seçilen tüm sevk irsaliyelerinin toplamı tek kalemde `/invoices/efatura` taslağına aktarılır.

---

## 3. 2. Dalga Derin Rakip Analizi (Logo Tiger / Mikro Fly / Uyumsoft / Nebim V3 / DİA / Odoo)

2025–2026 GİB mevzuatı ve orta-büyük ölçekli kurumsal ERP yetenekleri tarandığında tespit edilen **6 yeni kurumsal eksik** ve Multifo çözümleri:

| # | Kurumsal ERP Yetkinliği | Logo Tiger | Mikro Fly | DİA ERP | Uyumsoft | Nebim V3 | Odoo | Multifo (2. Dalga Sonrası) |
|---|---|---|---|---|---|---|---|---|
| 23 | **Gelen e-Fatura Kabul / Red & 8 Günlük GİB Gelen Kutusu** | ✅ | ✅ | ✅ | ✅ | 🟡 | ❌ | ✅ **EKLENDİ (`/einvoice-inbox`)** |
| 24 | **2026 GİB e-Gider Pusulası & e-Müstahsil Makbuzu (SMS Onaylı)** | ✅ | ✅ | ✅ | ✅ | 🟡 | ❌ | ✅ **EKLENDİ (`/evoucher-center`)** |
| 25 | **Banka Teminat Mektupları & Banka Limit/Komisyon Takibi** | ✅ | ✅ | ✅ | 🟡 | ❌ | ❌ | ✅ **EKLENDİ (`/bank-guarantees`)** |
| 26 | **Konsinye Mal Takibi & Omnichannel Stok Rezervasyon (ATP)** | ✅ | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ **EKLENDİ (`/consignment-reserve`)** |
| 27 | **İthalat Dosyası & Maliyet Dağıtımı (Landed Cost Allocation)** | ✅ | ✅ | ✅ | ❌ | 🟡 | ✅ | ✅ **EKLENDİ (`/landed-cost`)** |
| 28 | **Gecikme Vade Farkı Faturası & Resmi Tahsilat Makbuzu** | ✅ | ✅ | ✅ | 🟡 | ✅ | 🟡 | ✅ **EKLENDİ (`/late-fee-receipts`)** |

### 2. Dalga Eklenen 6 Kurumsal Modülün İş Değeri
1. **Gelen e-Fatura Gelen Kutusu (`/einvoice-inbox`):** Ticari e-faturalarda 8 günlük yasal yanıt geri sayımı, tek tık **Kabul Et & Stok/Alışa İşle**, gerekçeli **Reddet** ve **Temel / Ticari** senaryo ayrımı.
2. **2026 GİB e-Gider Pusulası & e-Müstahsil Makbuzu (`/evoucher-center`):** 1 Ocak 2026 GİB kılavuzuna uygun 6 haneli **SMS Doğrulama Kodu** üretimi/doğrulaması, otomatik stopaj (%2/%4/%5/%10/%20) + Bağ-Kur/Borsa kesintisi ve resmi A4 makbuz yazdırma.
3. **Banka Teminat Mektupları (`/bank-guarantees`):** Alınan & Verilen teminat mektuplarında banka bazlı limit takibi, 3 aylık/yıllık komisyon yükü, vade dolum alarmı ve `Aktif → İade Edildi / Uzatıldı / Nakde Çevrildi` akışı.
4. **Konsinye Mal & Stok Rezervasyon Havuzu (`/consignment-reserve`):** Bayilere emanet bırakılan konsinye mallarda satılanı tek tık e-Faturaya çevirme + **Fiziki Stok − Rezerve (Trendyol/B2B/Mağaza) = Satılabilir Serbest Stok (ATP)** koruması.
5. **İthalat Maliyet Dağıtımı — Landed Cost (`/landed-cost`):** FOB mal bedeli üstüne Navlun, Sigorta, Gümrük Vergisi, Ardiye ve Müşavirlik masraflarını **Tutar / Ağırlık (kg) / Adet** yöntemine göre kalemlere otomatik dağıtarak gerçek birim depo maliyetini çıkarır.
6. **Gecikme Vade Farkı Faturası & Resmi Tahsilat Makbuzu (`/late-fee-receipts`):** Geciken faturalar için aylık faiz oranıyla otomatik vade farkı faturası + yazıyla tutarlı A4 imzalı **Resmi Tahsilat / Tediye Makbuzu** basımı.

