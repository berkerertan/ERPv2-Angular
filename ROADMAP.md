# Multifo — Çok Sektörlü Modüler KOBİ ERP Yol Haritası

> **Vizyon:** *"Multifunctional" (Çok Fonksiyonlu)* — Bakkal ve marketten hırdavatçıya, oto tamir ve yedek parçadan hukuk bürosuna, kafeden üretim atölyesine kadar **her KOBİ işletme tipine tek tıkla uyarlanan modüler bulut ERP.**

Son güncelleme: 2026-12-17

---

## 1. Temel Mimari İlkesi: Ortak Çekirdek + Sektöre Özel Dikeyler

Her işletme aynı ekranları kullanmaz; ancak tüm işletmelerin paylaştığı güçlü bir **Ortak Çekirdek (Core ERP)** vardır:

### A. Ortak ERP Çekirdeği (Sektöre Göre Otomatik Aktif/Pasif)
| Katman | Modüller | Kullanım Örneği |
|---|---|---|
| **Finans & e-Dönüşüm** | e-Fatura, e-Arşiv, e-SMM hazırlığı, Banka & Kasa, Finans/Tahsilat, Çek/Senet, Masraf & Giderler, Hesap Planı, P&L, Vergi/SGK Takvimi | Tüm 12 sektörde ortak çekirdek |
| **Cari & İletişim** | Alıcılar (Müşteri/Müvekkil/Hasta), Tedarikçiler, Cari e-Mutabakat, Tahsilat Planları, Risk Skoru | Tüm 12 sektörde sektöre özel terminoloji ile |
| **Satış & Kasa** | Dokunmatik POS (Kasa Modu), Teklifler, Satış Siparişleri, Fiyat Listeleri, Sadakat & Kupon | Perakende, Kafe, Hırdavat, Oto Parça, Tekstil |
| **Stok, Depo & Tedarik** | Ürünler & Barkod, 3D Depo Maketi, Stok Hareketleri, Sayım, İrsaliye, Satın Alma, Lot/SKT, MRP | Fiziksel envanter tutan tüm işletmeler |
| **Yönetim & AI** | Multifo AI Copilot (`Ctrl+I`), Raporlar, Personel/Vardiya/Bordro, Evrak Kasası, Otomasyon Kuralları | Ölçeklenen tüm KOBİ'ler |

### B. 12 İşletme Tipi ve Sektöre Özel Dikey Fonksiyon Matrisi

| # | İşletme Tipi | Aktif Ortak Modüller | Sektöre Özel Dikey Fonksiyonlar (Sektör Stüdyosu) |
|---|---|---|---|
| 1 | **Bakkal & Market** | POS (Kasa Modu), Ürünler, Stok, Sayım, Alıcı/Tedarikçi, Kasa, e-Arşiv | **Veresiye Defteri** (mahalle/müşteri açık hesap + tek tık tahsilat), **SKT Yaklaşan Raf Alarmı**, **Tartılı/Barkodlu Hızlı Ürün** |
| 2 | **Hırdavat & Nalbur** | POS, Ürünler, 3D Depo, Satın Alma, İrsaliye, Cari, Çek/Senet, e-Fatura | **Çoklu Birim & Kesim Hesaplayıcı** (Metre/Kg/Kutu/Adet + fire), **Usta & Şantiye Emanet/Açık Hesap Takibi**, **Boya/Karışım Notu** |
| 3 | **Oto Tamir & Yedek Parça** | POS, Ürünler, 3D Depo, Servis/Garanti, Cari, Satın Alma, Kasa, e-Fatura | **Plaka & Şasi Araç Kabul / İş Emri** (KM geçmişi, parça+işçilik akışı), **OEM / Muadil Parça Eşleştirme** |
| 4 | **Boya & İnşaat Malzemeleri** | Ürünler, 3D Depo, Teklif, Satış/Satın Alma, İrsaliye, Proje Maliyeti, Çek/Senet, e-Fatura | **m² / Kat Boya Metraj & RAL/NCS Renk Reçetesi Hesaplayıcı**, **Şantiye Kısmi Sevkiyat & Hakediş Takibi** |
| 5 | **Hukuk & Danışmanlık Bürosu** | Cari (Müvekkiller), Banka & Kasa, Finans/Tahsilat, Masraf, Sözleşme, Evrak Kasası, e-Fatura/SMM, Raporlar | **Dava & Müvekkil Dosya Takibi** (Esas No, Mahkeme, Duruşma/Kesin Süre geri sayımı), **Saatlik Vekalet & Masraf Avansı Hesabı** |
| 6 | **Kafe & Restoran** | POS (Kasa Modu), Ürünler/Stok, Sayım, Masraf, Kasa, Vardiya/Puantaj, e-Arşiv | **İnteraktif Masa Planı & Hızlı Adisyon** (masa aç, ürün ekle, hesap kapat), **Mutfak Sipariş Akışı & Porsiyon Maliyeti** |
| 7 | **Klinik, Kuaför & Randevu** | POS, Cari (Danışan/Hasta), Banka & Kasa, Masraf, Sadakat/Kupon, Personel/Prim, e-Arşiv | **Günlük Randevu Defteri** (saat, uzman, durum onayı), **Seans & Paket Kalan Hak Takibi** |
| 8 | **Tekstil, Giyim & Mağaza** | POS, Ürünler, Stok, Sayım, Etiket Bas, E-Ticaret, Fiyat/Kampanya, Kasa, e-Arşiv | **Renk × Beden (`XS–XXL`) Stok Matrisi**, **Sezon/Koleksiyon İndirim & Etiket Yönetimi** |
| 9 | **Teknik Servis & Elektronik** | Ürünler, Servis/Garanti, Satın Alma, Cari, POS, Kasa, e-Fatura | **IMEI / Seri No Arıza Kabul & Onarım Akışı** (`Kabul → Teşhis → Parça Bekliyor → Hazır → Teslim`), **Garanti & Yedek Parça Maliyeti** |
| 10 | **Toptan Dağıtım & Plasiyer** | Ürünler, 3D Depo, Satış Siparişleri, İrsaliye, Alıcı/Tedarikçi, B2B Portal, Çek/Senet, Plasiyer Prim, e-Fatura | **Bölge & Rut Planı Yönetimi**, **Plasiyer Saha Siparişi & Minimum Sevk Kotası Takibi** |
| 11 | **Üretim & Atölye** | Ürünler, 3D Depo, Lojistik & Üretim (BOM/Fason), Kalite Kontrol, Satın Alma, Proje Maliyeti, Makine Bakım, e-Fatura | **Üretim İş Emri Maliyet/Fire Simülatörü**, **Tezgâh & Fason İş Yükü Panosu** |
| 12 | **E-Ticaret & Pazaryeri** | Ürünler, 3D Depo, Kargo & İade, Fiyat/Komisyon Simülatörü, Satış Siparişleri, Kasa, e-Arşiv | **Çok Kanallı Pazaryeri Sipariş Havuzu** (Trendyol, Hepsiburada, N11, Amazon), **Komisyon + Kargo Sonrası Net Kâr Takibi** |

---

## 2. Demo Hesabı İlkesi: "Tüm Fonksiyonlar Açık (Full Showcase)"

- **Varsayılan Demo Modu (`all`):** Demo hesabı (`Demo'yu Dene`) açıldığında **hem tüm ortak ERP modülleri (50+ ekran)** hem de **12 sektörün tamamına ait dikey fonksiyonlar** eksiksiz açık gelir.
- **Canlı Sektör Önizleme Değiştiricisi:** Demo kullanıcısı üst çubuktan veya Sektör Stüdyosu içinden dilediği an:
  - **"Tümü Açık (Full Demo)"** modunda Multifo'nun tüm yeteneklerini tek bakışta görebilir, veya
  - Herhangi bir işletme tipini (örn. *Hırdavat & Nalbur* veya *Hukuk Bürosu*) seçerek o işletmenin gerçekte göreceği sadeleştirilmiş menü ve dikey çalışma alanını canlı deneyimleyebilir.
- **Gerçek Müşteri Kaydı:** Ana sayfadan seçilen işletme tipi doğrudan `/auth/register?sector=<id>` akışına taşınır ve kullanıcının çalışma alanını seçtiği sektöre göre yapılandırır.

---

## 3. Uygulama Fazları

### Faz 1 — Çok Sektörlü Çekirdek, Karşılama Seçicisi & 12 Dikey Stüdyo *(Aktif — Uygulandı)*
- [x] `SectorProfileService`: 12 işletme tipi + `all` (Full Demo) profil kataloğu, modül görünürlük kuralları, sektöre özel KPI/terminoloji ve `localStorage` kalıcılığı (`multifo_sector_profile`).
- [x] **Ana Sayfa (`/`) Sektör Seçici:** 12 işletme tipini tanıtan, tıklandığında ortak + sektöre özel modülleri anında gösteren, "Bu Sektörle Başla" ve "Tüm Fonksiyonları Demo'da Gör" aksiyonlu karşılama bölümü.
- [x] **Kayıt Akışı (`/auth/register`):** Seçilen işletme tipinin formda otomatik gelmesi ve adım 2'de değiştirilebilmesi.
- [x] **Sektör Stüdyosu (`/sector-studio`):** 12 işletme tipinin tamamı için gerçek, etkileşimli dikey araçlar (Veresiye Defteri, Çoklu Birim/Emanet, Araç İş Emri, Boya Metraj/RAL, Dava/Duruşma & Avans, Masa/Adisyon, Randevu/Seans, Renk-Beden Matrisi, IMEI Servis Takibi, Plasiyer Rut, Atölye İş Yükü, Pazaryeri Net Kâr Havuzu).
- [x] **Dinamik Navigasyon & Full-Demo Switcher:** Üst menüde aktif sektör göstergesi ve tek tıkla sektör/Full-Demo geçişi; sol menü ve üst menüde sektöre göre akıllı filtreleme.
- [x] **Birim Testler & Canlı Doğrulama:** `SectorProfileService` + `SectorStudioComponent` için kapsamlı Vitest testleri.

### Faz 2 — Sektör Stüdyosu ↔ Çekirdek ERP Derin Entegrasyonu *(Sıradaki)*
- [ ] **Bakkal/Market Veresiye → POS & Cari:** POS ekranında tek tıkla "Veresiyeye Yaz" ve cari ekstreye otomatik işleme.
- [ ] **Kafe/Restoran Adisyon → POS Fişi:** Masa hesabını kapatınca doğrudan POS satışı, stok düşümü ve fiş çıktısı oluşturma.
- [ ] **Oto Tamir İş Emri → Fatura & Stok:** İş emrinde kullanılan yedek parçaları 3D Depo/Ürün stoğundan düşüp tek tıkla e-Fatura/e-Arşiv kesme.
- [ ] **Hukuk Bürosu → e-Serbest Meslek Makbuzu (e-SMM):** Stopaj (%20) + KDV (%20) otomatik hesaplı e-SMM taslağı oluşturma.
- [ ] **Hırdavat/Boya → Teklif & Satış Sepeti:** Metraj/kesim hesabını tek tıkla müşteri teklifine veya POS sepetine aktarma.

### Faz 3 — Backend Multi-Tenant Modül Yetkilendirme & Hazır Şablonlar
- [ ] Backend `Tenant.SectorKey` ve `EnabledModules[]` API sözleşmesi.
- [ ] Yeni kayıt sırasında seçilen sektöre göre varsayılan birim seti, KDV oranları, örnek hesap planı ve dashboard kart düzeninin otomatik yüklenmesi.
- [ ] Sektöre özel rol presetleri (örn. Kasiyer, Usta/Teknisyen, Avukat/Katip, Garson, Plasiyer).

### Faz 4 — Donanım Köprüleri, Saha PWA & Sektörel AI Copilot
- [ ] **Multifo AI Copilot (`Ctrl+I`):** Aktif sektöre duyarlı analizler (örn. markette SKT/veresiye riski, hukukta yaklaşan duruşmalar, oto serviste bekleyen iş emirleri).
- [ ] Barkodlu terazi (EAN-13 ağırlık kodu), termal fiş/mutfak yazıcısı ve çevrimdışı saha PWA desteği.
