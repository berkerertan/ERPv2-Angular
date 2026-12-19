# Multifo — Çok Sektörlü Modüler KOBİ ERP Derin Geliştirme Listesi & Yol Haritası

> **Vizyon:** *"Multifunctional" (Çok Fonksiyonlu)* — Bakkal ve marketten hırdavatçıya, oto tamir ve yedek parçadan hukuk bürosuna, kafeden üretim atölyesine kadar **12 farklı KOBİ işletme tipinin her birine özel derin operasyonlar, resmi çıktılar, KPI'lar ve ortak ERP çekirdeği sunan modüler bulut ERP.**

Son güncelleme: 2026-12-17

---

## 1. Mimari İlkeler

1. **Ortak ERP Çekirdeği + Sektöre Özel Dikeyler:** Fatura/e-Fatura/e-Arşiv, Cari, Banka & Kasa, Masraf, Çek/Senet, 3D Depo, Raporlar ve AI Copilot tüm sektörler arasında paylaşılır; işletme tipine göre yalnızca gerekli menüler ve dikey operasyonlar açılır.
2. **Demo Hesabı = Tüm Fonksiyonlar Açık (`Tümü Açık / Full Demo`):** Demo hesabı hem **50+ ortak ERP ekranını** hem de **12 işletme tipinin tamamına ait derin dikey operasyonları** tek yerde açık sunar; üst menüdeki profil seçiciden tek tıkla herhangi bir işletme tipinin sadeleştirilmiş arayüzü canlı önizlenebilir.
3. **Güvenli Çıktılar & Veri Hijyeni:** Tüm A4/termal yazdırma formları `escapeHtml()` ile XSS korumalı + `noopener,noreferrer` pencerede açılır; tüm CSV ihracı `buildSafeCsv()` ile Excel formül enjeksiyonuna karşı korumalıdır.

---

## 2. 12 İşletme Tipi İçin Derin Operasyon & Geliştirme Listesi

### 1) Bakkal & Market (`bakkal-market`)
- **Günlük Operasyonlar:**
  - [x] **Mahalle Veresiye Defteri:** Müşteri bazlı kredi limiti kontrolü, hızlı borç yazma (+₺), kısmi/tam tahsilat, borç sıfırlama, WhatsApp/SMS bakiye hatırlatma metni kopyalama, A4/Fiş ekstre yazdırma ve CSV dışa aktarım.
  - [x] **SKT Yaklaşan Raf Alarmı & Fire Tutanağı:** 1–7 gün içinde tarihi dolacak süt/şarküteri ürünleri, tek tıkla `%30` hızlı indirim ve bozulan ürünleri **SKT Fire Tutanağı** olarak kaydedip toplam zarar KPI takibi.
  - [x] **EAN-13 Tartılı Barkod (28/29) Çözücü:** Manav/şarküteri terazisinden çıkan 13 haneli gramajlı barkodu anında ürün, kilogram ve tutar olarak çözüp kasa toplamına aktarma.
- **Sıradaki Derin Geliştirmeler (Faz 3+):**
  - [ ] POS ekranında tek tıkla "Veresiyeye Yaz" ile Cari & Veresiye çift yönlü senkronizasyonu.
  - [ ] Toptancıya iade edilecek SKT'si geçmiş ürünlerin otomatik **İade İrsaliyesi** taslağı.
  - [ ] Çoklu raf etiketi (eski fiyat / indirimli fiyat / kg birim fiyat zorunluluğu) toplu baskı.
  - [ ] Gün sonu Z-Raporu + nakit/kart/yemek kartı (Multinet, Sodexo, Ticket) kasa mutabakatı.
  - [ ] Hava durumu / hafta sonu bazlı ekmek-süt-su günlük sipariş önerisi.

### 2) Hırdavat & Nalbur (`hirdavat-nalbur`)
- **Günlük Operasyonlar:**
  - [x] **Çoklu Birim & Kesim Hesaplayıcı + Şantiye Teklif Sepeti:** Rulo→Metre, Kutu→Adet, Çuval→Kg dönüşümü, kesim fire (%) hesabı, çok satırlı şantiye teklif sepetine ekleme ve KDV (%20) dahil **A4 Şantiye Teklif Formu** yazdırma.
  - [x] **Usta & Şantiye Emanet + Makine Kira/Depozito Takibi:** Şantiyeye çıkan takım/malzeme, depozito (₺), günlük kira bedeli hesabı, tek tıkla iade/faturalama ve **Emanet Teslim Tutanağı** yazdırma.
  - [x] **Hızlı Döviz / Zam Simülatörü:** USD/EUR kur değişimine göre hırdavat ürün grubunda anlık raf fiyat güncelleme önizlemesi.
- **Sıradaki Derin Geliştirmeler (Faz 3+):**
  - [ ] Şantiye bazlı alt-cari hesap kırılımı (1 müteahhit altında 5 farklı şantiye bakiyesi).
  - [ ] 3D Depo Maketi üzerinden civata/somun/vana küçük göz (bin) adresleme.
  - [ ] Barkodsuz dökme ürünler (çivi, tel, kum) için kasa hızlı ağırlık tuşları.
  - [ ] Tedarikçi Excel fiyat listesi yükleyerek toplu maliyet/satış fiyatı güncelleme.

### 3) Oto Tamir & Yedek Parça (`oto-tamir-yedek`)
- **Günlük Operasyonlar:**
  - [x] **Plaka / Şasi Araç Kabul & 5 Aşamalı İş Emri:** Plaka, marka/model, giriş KM, atanan usta, işçilik primi (%), parça+işçilik toplamı, **6 Nokta Giriş Ekspertiz Checklist** (Fren, Lastik, Akü, Yağ, Klima, Aydınlatma).
  - [x] **A4 Servis İş Emri / Müşteri Teslim Formu Yazdır & WhatsApp Mesajı:** Tek tıkla müşteriye araç hazır/tutar bilgilendirme metni kopyalama ve resmi servis formu yazdırma.
  - [x] **OEM & Muadil Parça Eşleştirme → İş Emrine Tek Tıkla Ekle:** OEM koduyla orijinal/muadil parça bulma ve seçili araç iş emrinin parça maliyetine tek tıkla ekleme.
  - [x] **Periyodik Bakım & Muayene Hatırlatma Radarı:** 10.000 km veya yıllık bakım zamanı yaklaşan plakaları listeleme ve hatırlatma metni kopyalama.
- **Sıradaki Derin Geliştirmeler (Faz 3+):**
  - [ ] Araç bazlı tüm geçmiş onarımların zaman çizelgesi (Plaka Servis Karnesi).
  - [ ] Kasko / Sigorta hasar dosyası (eksper onayı, rücu ve ikame araç takibi).
  - [ ] İş emrindeki parçaları 3D Depo stoğundan otomatik düşüp tek tıkla e-Fatura kesme.
  - [ ] Usta bazlı aylık işçilik verimlilik ve prim bordrosu aktarımı.

### 4) Boya & İnşaat Malzemeleri (`boya-insaat`)
- **Günlük Operasyonlar:**
  - [x] **m² & Kat Boya Metraj + Astar/Macun Paket Keşif Motoru:** Duvar alanı, kat sayısı ve sarfiyat oranına göre boya + astar + macun ihtiyacını otomatik çıkarıp **A4 Şantiye Keşif Teklifi** yazdırma.
  - [x] **RAL / NCS Özel Renk Reçete Arşivi:** Müşteri, proje, renk kodu, pigment/baz tipi kaydı ve tekrar üretim takibi.
  - [x] **Palet & Tonaj Nakliye Planlayıcı:** Kova/çuval/palet toplam ağırlığını (ton) hesaplayıp uygun araç tipi (Doblo / Kamyonet / 10 Teker Kamyon / TIR) ve nakliye maliyeti önerme.
  - [x] **Şantiye Kısmi Sevkiyat & Hakediş Takibi:** Toplam sipariş edilen vs. sevk edilen palet yüzdesi ve tek tıkla yeni kısmi sevk kaydı.
- **Sıradaki Derin Geliştirmeler (Faz 3+):**
  - [ ] Renk karıştırma makinesi (tinting) pigment sarfiyat stok düşümü.
  - [ ] Müteahhit çek/senet karşılığı vadeli sevkiyat limiti kontrolü.
  - [ ] Şantiye teslim tutanağı üzerinde mobil imza ve fotoğraf eki.

### 5) Hukuk & Danışmanlık Bürosu (`hukuk-danismanlik`)
- **Günlük Operasyonlar:**
  - [x] **Müvekkil & Dava Dosyaları + Kesin Süre Alarmı:** Esas No, mahkeme, duruşma/kesin süre geri sayımı (`≤ 5 gün` kritik alarm), saatlik vekalet eforu, masraf avansı harcama ve **Müvekkil Avans Mutabakat Özeti** kopyalama.
  - [x] **e-Serbest Meslek Makbuzu (e-SMM) Hesaplayıcı & A4 Taslak Yazdır:** Brüt/Net tutardan **%20 Stopaj** ve **%20 KDV** (Kurumsal vs. Bireysel müvekkil ayrımıyla!) otomatik hesaplayıp e-SMM taslağı yazdırma.
  - [x] **İcra & Yasal Faiz Hesaplayıcı:** Asıl alacak, gün sayısı ve yıllık faiz oranına göre işleyen faiz, avukatlık vekalet ücreti ve toplam icra tahsilat tutarı hesabı.
- **Sıradaki Derin Geliştirmeler (Faz 3+):**
  - [ ] UYAP duruşma ve kesin süre (istinaf/temyiz/cevap dilekçesi) takvim entegrasyonu ve e-posta/SMS uyarıları.
  - [ ] İcra dosya takip modülü (haciz, maaş kesintisi, tahsilat paylaştırma).
  - [ ] Çoklu avukat zaman çizelgesi (timesheet) onay akışı ve dönemlik müvekkil faturalandırma.
  - [ ] Sözleşme ve vekaletname geçerlilik süresi (azil/bitiş) evrak kasası bağlantısı.

### 6) Kafe & Restoran (`kafe-restoran`)
- **Günlük Operasyonlar:**
  - [x] **İnteraktif Masa Planı, Hızlı Adisyon & Alman Usulü Hesap Bölme:** Salon/Bahçe/Teras masaları, ürün ekleme/çıkarma, **kişi sayısına göre eşit bölme**, **başka masaya aktarma**, **Termal Adisyon Fişi Yazdır** ve hesap kapatma.
  - [x] **Mutfak & Bar Sipariş Ekranı (KDS):** Adisyona eklenen her ürünün otomatik düştüğü canlı hazırlık kuyruğu (`Bekliyor → Hazırlanıyor → Servise Hazır`).
  - [x] **Menü Porsiyon Maliyet & Kârlılık Analizi:** Menü kalemlerinin reçete maliyeti, satış fiyatı ve net gıda kâr marjı (%).
- **Sıradaki Derin Geliştirmeler (Faz 3+):**
  - [ ] Masa QR menü ve self-servis sipariş köprüsü.
  - [ ] Yemeksepeti / GetirYemek / Trendyol Yemek paket servis ve kurye teslimat ekranı.
  - [ ] Adisyon kapandığında gramaj reçetesine göre kahve çekirdeği/süt/et stoğundan otomatik düşüm.
  - [ ] Garson bazlı bahşiş (tip) havuzu ve vardiya sonu kasa devir tutanağı.

### 7) Klinik, Kuaför & Randevu (`klinik-guzellik`)
- **Günlük Operasyonlar:**
  - [x] **Günlük Randevu Defteri & Seans Paketi Takibi:** Durum akışı (`Bekliyor → Geldi → İşlemde → Tamamlandı`), tek tıkla **Seans Kullan (-1)**, **Paket Yenile (+6 Seans)** ve **WhatsApp Randevu Hatırlatma Mesajı** kopyalama.
  - [x] **Uzman Hakediş & Prim Hesaplama Panosu:** Uzman bazlı günlük işlem adedi, ciro, prim oranı (%) ve net hakediş özeti.
  - [x] **Danışan Anamnez / İşlem Geçmişi Not Defteri:** Alerji, cilt/diş notu ve önceki seans kayıtlarını danışan kartına ekleme.
- **Sıradaki Derin Geliştirmeler (Faz 3+):**
  - [ ] Haftalık/günlük koltuk-oda-cihaz çakışma kontrollü görsel takvim.
  - [ ] KVKK aydınlatma ve işlem onam formu dijital imza/yazdırma.
  - [ ] Sarf malzeme (boya, serum, dolgu) otomatik seans başı stok düşümü.
  - [ ] Randevuya gelmeyen (no-show) danışan kara liste / ön ödeme kapora takibi.

### 8) Tekstil, Giyim & Mağaza (`tekstil-giyim`)
- **Günlük Operasyonlar:**
  - [x] **Renk × Beden (`XS–XXL`) Stok Matrisi & Sezon İndirimi:** Anlık beden artırma/azaltma, tükenen (`0`) ve kritik (`≤3`) beden uyarısı, canlı sezon indirimi önizlemesi.
  - [x] **Otomatik İkmal Siparişi Özeti & Toplu Askı Etiketi Yazdır:** Tükenen/kritik bedenleri tek listede toplayıp tedarikçi siparişi veya **Askı/Barkod Etiket Sayfası** yazdırma.
  - [x] **Hediye Çeki & Değişim Kartı Yönetimi:** Benzersiz çek kodu üretme, tutar tanımlama, müşteriye verme ve kullanıldı işaretleme.
- **Sıradaki Derin Geliştirmeler (Faz 3+):**
  - [ ] Asorti / seri paket alımı (1 kolide 1S-2M-2L-1XL otomatik beden dağıtımı).
  - [ ] Şubeler arası beden transfer önerisi (A mağazasında biten M bedeni B mağazasından çek).
  - [ ] Tadilat / terzi fişi takibi (paça/daraltma teslim tarihi).
  - [ ] Koleksiyon bazlı satış hızı (sell-through rate %) analizi.

### 9) Teknik Servis & Elektronik (`teknik-servis`)
- **Günlük Operasyonlar:**
  - [x] **IMEI / Seri No Arıza Kabul & 5 Aşamalı Onarım Akışı:** Cihaz kabul, teknisyen atama, garanti durumu, parça maliyeti vs. müşteri teklifi (**Net Servis Kârı**), aşama ilerletme.
  - [x] **A4 Servis Kabul & Teslim Tutanağı Yazdır + WhatsApp Onay Mesajı:** Tek tıkla müşteriye fiyat onay SMS/WhatsApp metni kopyalama ve imzalı kabul/teslim formu yazdırma.
  - [x] **Hızlı IMEI / Seri No Garanti & Geçmiş Sorgulama:** Seri no girerek cihazın servis geçmişini ve garanti durumunu anında bulma.
- **Sıradaki Derin Geliştirmeler (Faz 3+):**
  - [ ] Cihaz kabul anında çizik/hasar fotoğrafı yükleme ve müşteri QR takip ekranı.
  - [ ] Yedek parça siparişi geldiğinde teknisyene otomatik bildirim.
  - [ ] Teknisyen bazlı ortalama onarım süresi (MTTR) ve tekrar arıza oranı KPI'ı.

### 10) Toptan Dağıtım & Plasiyer (`toptan-dagitim`)
- **Günlük Operasyonlar:**
  - [x] **Bölge & Plasiyer Rut Planı + Saha Tahsilat Kaydı:** Plasiyer bazlı ziyaret oranı, hedef/gerçekleşen ciro, saha siparişi ve **Nakit / Çek / Havale Tahsilat** işleme.
  - [x] **Palet & Koli Depozito Takibi:** Bayilerde bekleyen emanet euro palet / plastik kasa adedi, depozito değeri ve tek tıkla boş kasa iade alma.
  - [x] **Araç Yükleme Manifestosu Yazdır & Rut CSV İhracı:** Plasiyer aracının günlük sevkiyat/tahsilat özetini yazdırma ve Excel'e aktarma.
- **Sıradaki Derin Geliştirmeler (Faz 3+):**
  - [ ] Çevrimdışı (offline) saha tablet sipariş uygulaması ve GPS ziyaret doğrulama.
  - [ ] Bayi bazlı kademeli ciro primi (yıl sonu iskonto/ciro primi faturası).
  - [ ] Araç rota optimizasyonu ve soğuk zincir sıcaklık kayıt defteri.

### 11) Üretim & Atölye (`uretim-atolye`)
- **Günlük Operasyonlar:**
  - [x] **İmalat Maliyet, Standart vs. Fiilî Fire Sapma Simülatörü:** Hammadde, işçilik, enerji, standart fire vs. gerçek fire farkını (₺) ve önerilen satış fiyatını canlı hesaplama.
  - [x] **Yeni İş Emri Açma, Tezgâh/Fason İş Yükü & Kalite Kontrol Onayı:** CNC/Kaynak/Fason istasyonlarına yeni iş emri açma, ilerleme artırma, kalite onayı (`Bekliyor → Geçti → Revizyon`) ve **A4 İş Emri Kartı Yazdır**.
- **Sıradaki Derin Geliştirmeler (Faz 3+):**
  - [ ] Çok seviyeli ürün ağacı (Alt montaj / yarı mamul BOM) ve parti izlenebilirliği.
  - [ ] Tezgâh/makine duruş nedenleri ve OEE (Genel Ekipman Etkinliği) göstergesi.
  - [ ] Fason atölyeye gönderilen hammadde vs. gelen mamul otomatik fire mutabakatı.

### 12) E-Ticaret & Pazaryeri (`eticaret-pazaryeri`)
- **Günlük Operasyonlar:**
  - [x] **Çok Kanallı Sipariş Havuzu & Net Kâr Analizi:** Trendyol, Hepsiburada, N11, Amazon siparişlerinde komisyon + kargo sonrası net kâr (₺ ve %), tek tıkla kargo aşamasına geçirme ve CSV ihracı.
  - [x] **Desi & Kargo Barem Karşılaştırıcı:** En × Boy × Yükseklik (cm) değerinden desi hesabı yapıp Yurtiçi / Aras / MNG / HepsiJet arasında **en ekonomik kargo firmasını** anında önerme.
  - [x] **Toplu Depo Toplama Listesi (Picklist) Yazdır & İade Zarar Radarı:** Yeni siparişler için tek tıkla depo toplama listesi yazdırma ve iade edilen siparişlerin gidiş+dönüş kargo zararını takip etme.
- **Sıradaki Derin Geliştirmeler (Faz 3+):**
  - [ ] Pazaryeri API gerçek zamanlı stok/fiyat çift yönlü senkronizasyonu.
  - [ ] Pazaryeri hak ediş (payout) ekstresi ile kesilen komisyon/ceza kalemlerinin otomatik mutabakatı.
  - [ ] Kargo barkodu (ZPL/PDF) tek tıkla toplu etiket basımı.

---

## 3. Uygulama Fazları Özeti

- **Araştırma Temeli:** Türkiye Şikayetvar, DonanımHaber, R10, ÇözümPark, ERPNe ve sektörel kullanıcı forumlarından çıkarılan 12 sektör acı-noktası analizi: [SECTOR_RESEARCH.md](./SECTOR_RESEARCH.md).
- **Faz 1 (Tamamlandı):** `SectorProfileService`, 12 sektörlü Ana Sayfa seçicisi, Kayıt entegrasyonu, Full-Demo Switcher, Dinamik Navigasyon ve temel `/sector-studio`.
- **Faz 2 (Tamamlandı):** 12 işletme tipinin tamamında derin operasyonlar, hesaplayıcılar, güvenli A4/termal çıktılar ve CSV ihraçları.
- **Faz 3 (Aktif — Şimdi Uygulanıyor — Forum/Şikayetvar Acı Noktası Çözümleri & Çekirdek ERP Köprüleri):**
  - [x] **Bakkal/Market:** Gün sonu Z-Raporu & Çoklu Ödeme (Nakit/Kart/Multinet-Sodexo-Ticket/Veresiye) Kasa Mutabakatı (açık/fazla tespiti).
  - [x] **Hırdavat/Nalbur:** Toplu Tedarikçi Zam & **Zararına Satış Radarı** + Faturasız Şantiye İrsaliyesi → Tek Tık e-Fatura Köprüsü.
  - [x] **Oto Tamir:** Kaporta/Yakıt Giriş Kaydı + **Dijital Müşteri Ek Masraf Onayı** (`Onay Bekliyor → Onaylandı`) + İş Emri → Tek Tık e-Fatura Köprüsü.
  - [x] **Boya/İnşaat:** Müteahhit / Şantiye Alt-Cari & Risk Limiti Konsolide Bloke Paneli.
  - [x] **Hukuk Bürosu:** **UYAP Çift Kontrol Damgası (`UYAP Elle Doğrulandı ✓`)** + İcra Tahsilat Paylaştırma Motoru (masraf/vekalet/müvekkil bölüşümü).
  - [x] **Kafe/Restoran:** **Birleşik Online Paket Servis Havuzu** (Yemeksepeti · GetirYemek · Trendyol Yemek · Migros Yemek) + Offline Adisyon Kuyruğu Göstergesi.
  - [x] **Klinik/Kuaför:** **Uzman Saat Çakışma Koruması (Double-Booking Guard)** + Onaylı Sabit Fiyat, Kapora & No-Show Takibi.
  - [x] **Tekstil/Giyim:** **Tek Tık Asorti/Seri Paket (`1S+2M+2L+1XL`) Girişi** + Şubeler Arası Beden Transfer Talebi.
  - [x] **Teknik Servis:** **SLA Gecikme Alarmı (`> 5 Gün Bekleyen Cihaz`)** + Müşteri Online Takip Kodu (`SRV-XXXX`).
  - [x] **Toptan Dağıtım:** **Canlı Araç Deposu Mutabakatı** (`Yüklenen − Satılan − İade = Araçta Kalan`) + GPS Doğrulama & Offline Saha Kuyruğu.
  - [x] **Üretim/Atölye:** **Fason Sanal Depo & Dönüş Fire Mutabakatı** (dış atölyedeki mal + fire + fason işçilik maliyeti).
  - [x] **E-Ticaret:** **Güvenlik Stoğu (Buffer Stock) Overselling Ceza Kalkanı** + Pazaryeri Hakediş/Ceza Mutabakatı.
  - [x] **Çekirdek ERP Köprüleri:** Sektör Stüdyosu'ndan tek tıkla e-Fatura/e-Arşiv taslak aktarımı ve POS/Cari hızlı geçişi.
- **Faz 4 (Tamamlandı — Uçtan Uca Müşteri Yolculuğu & Modüler Kurulum):**
  - [x] **4 Adımlı Akıllı İşletme Kurulum Sihirbazı (`/setup`):** Ana sayfadan seçilen işletme tipini devralır → Şirket/Ekip Profili → 10 ERP Modülünü Canlı Aç/Kapat (`enabledModules`) → Hazır Örnek Veri / KDV / Para Birimi / Tema → Tek Tık Kişiselleştirilmiş Çalışma Alanı Başlatma.
  - [x] **Kişiselleştirilmiş Patron Dashboard'u (`/dashboard`):** Şirket adı rozeti, sektöre özel 4 adımlı İlk Başlangıç Rehberi (`0/4` ilerleme), aktif modüllere göre süzülen Bento kartları ve `Genel ERP` / `Sektörel Anomaliler` tek tık radarı.
  - [x] **Sektör Stüdyosu ↔ Çekirdek ERP Canlı Veri Köprüleri:** e-Fatura ekranında bekleyen sektör taslağı otomatik form doldurma, POS sepet aktarımı ve POS `Veresiye` satışının doğrudan Veresiye Defterine yazılması.
  - [x] **Sektöre Duyarlı Multifo AI Copilot (`Ctrl+I`):** 12 sektördeki canlı anomalileri gerçek kayıtlarla raporlama.
- **Faz 5 (Tamamlandı — Canlı İşletme/Modül/Ekip Yönetimi & Derin Köprüler):**
  - [x] **Profil → "İşletme, Modüller & Ekip" Canlı Yönetim Paneli (`/profile`):** Şirket adı/şehir/KDV/para birimi canlı düzenleme, 10 ERP modülünü çalışma anında aç/kapa ve 12 sektöre özel **Ekip & Rol Şablonları** (`SectorTeamRolesService` — Kârlılık Açık/Gizli yetki matrisi, ekip üyesi davet & yönetim).
  - [x] **Ürünler ↔ 3D Depo & Kritik Raf Alarmları (`/products` → `/warehouses?find=...`):** Her ürün satırından tek tıkla 3D Depo `Malzeme Bul` sekmesine odaklanma, aşırı dolu raf (`≥ %85`) ve kritik stok (`≤ 5 adet`) uyarı rozetleri.
  - [x] **e-Arşiv/e-SMM Otomatik Taslak Köprüsü & Dinamik KDV/Terminoloji:** Sektör Stüdyosu'ndan gelen e-Arşiv/e-SMM taslaklarını otomatik doldurma, sol menüde sektöre özel müşteri terminolojisi (`Müvekkil`, `Danışan`, `Bayi` vb.), POS'ta seçili işletme KDV oranı (`workspaceConfig().defaultVatRate`) ve her rota için dinamik `... | Multifo` tarayıcı sekme başlıkları.
- **Faz 6 (Tamamlandı — 12×10 = 120 İnovatif Akıllı Araç & Canlı Müşteri QR Takip Portalı):**
  - [x] **Her İşletme Tipi İçin 10 İnovatif Akıllı Araç (`SectorInnovationsService` + `SectorInnovationsHubComponent` — Toplam 120 İnteraktif Araç):** AI/Tahmin, Kâr/Maliyet, Müşteri/QR/WhatsApp ve Otomasyon/Belge kategorileri, canlı parametre simülasyonu, favoriye ekleme, işlem günlüğü, güvenli A4/Termal yazdırma, CSV ihracı ve doğrudan ERP köprüleri.
  - [x] **Halka Açık Canlı Müşteri QR Takip Portalı (`/track` & `/track/:code`):** Teknik Servis (`SRV-8821`), Oto Tamir (`OTO-34ABC192`), E-Ticaret (`TY-9481203`), Kafe QR Masa (`MASA-BAHCE-04`), Tekstil Terzi (`TRZ-...`) ve Klinik Randevu (`RND-...`) için 7/24 self-servis ilerleme ve bildirim ekranı.
- **Faz 7 (Tamamlandı — Rakip ERP Analizi & 7 Çekirdek Eksik Operasyon):**
  - [x] **7 Rakip ERP Karşılaştırma Raporu ([COMPETITOR_GAP_ANALYSIS.md](./COMPETITOR_GAP_ANALYSIS.md)):** Paraşüt, Bizim Hesap, Logo İşbaşı/GO3, DİA ERP, Mikro, Akınsoft Wolvox ve Odoo ile 22 kriterlik kıyaslama.
  - [x] **Açık Bankacılık & Otomatik Ekstre Eşleştirme (`/open-banking`):** 5 ticari banka hesabı canlı akışı, %94+ akıllı otomatik mutabakat ve anlık FAST/EFT eşitleme.
  - [x] **Online Tahsilat Linki & Halka Açık Sanal POS Ödeme Ekranı (`/payment-links` & `/pay/:code`):** iyzico / PayTR / ParamPOS taksitli ödeme linkleri, WhatsApp kopyalama ve müşteri ödediğinde anlık `Ödendi ✓` cari kapama.
  - [x] **Tekrarlayan (Otomatik Abonelik) Faturalar (`/recurring-invoices`):** Aylık/3 Aylık/Yıllık abonelikler, MRR/ARR KPI, TÜFE/USD artış kuralı ve günü gelenleri toplu kesim.
  - [x] **Döviz Kur Farkı Faturası & GİB 601–627 KDV Tevkifatı (`/fx-tevkifat`):** Lehine/aleyhine kur farkı faturası + 11 resmi GİB tevkifat koduyla 2 No'lu KDV bölüşümü ve e-Fatura köprüsü.
  - [x] **Mali Müşavir (SMMM) Portalı, KDV-1 & e-Defter Beratı (`/smmm-portal`):** Canlı KDV-1 ön beyanname simülatörü, e-Defter Yevmiye/Kebir berat takibi ve Luca/Zirve/Mikro CSV paketi.
  - [x] **Toplu Fiyat/Kur/Zam Sihirbazı (`/bulk-pricing`) & Çoklu İrsaliye Birleştirme (`/waybills`):** Psikolojik yuvarlama (`.90`/`.99`), tek tık Geri Al (Undo) ve seçili irsaliyeleri tek e-Faturada birleştirme.
- **Faz 8 (Tamamlandı — 2. Dalga Kurumsal Rakip Analizi: Logo Tiger / Mikro Fly / Uyumsoft / Nebim V3 / Odoo):**
  - [x] **Gelen e-Fatura Kabul / Red & 8 Günlük GİB Gelen Kutusu (`/einvoice-inbox`):** Ticari/Temel senaryo ayrımı, 8 günlük yanıt geri sayımı, tek tık Kabul & Stok/Alışa İşle veya gerekçeli Reddet.
  - [x] **2026 GİB e-Gider Pusulası & e-Müstahsil Makbuzu (`/evoucher-center`):** 6 haneli SMS doğrulama kodu akışı, otomatik stopaj + Bağ-Kur/Borsa kesintisi ve resmi A4 makbuz.
  - [x] **Banka Teminat Mektupları (`/bank-guarantees`):** Alınan/Verilen teminat takibi, banka limit/komisyon yükü ve vade dolum alarmları.
  - [x] **Konsinye Mal & Omnichannel Stok Rezervasyonu (`/consignment-reserve`):** Bayi konsinye takibi + `Fiziki − Rezerve = Satılabilir Stok (ATP)` çifte satış kalkanı.
  - [x] **İthalat Maliyet Dağıtımı — Landed Cost (`/landed-cost`):** Navlun, sigorta, gümrük ve ardiye masraflarını Tutar/Ağırlık/Adet anahtarıyla kalemlere dağıtma.
  - [x] **Gecikme Vade Farkı Faturası & Resmi Tahsilat Makbuzu (`/late-fee-receipts`):** Otomatik gecikme faizi e-Fatura taslağı + A4 imzalı Tahsilat/Tediye Makbuzu.
- **Faz 9 (Tamamlandı — Master Plan Sprint 1 / Paket A: Muhasebe & Maliyet Kalbi — P0):**
  - [x] **Eksiksiz Master Geliştirme Dokümanı ([MASTER_DEVELOPMENT_PLAN.md](./MASTER_DEVELOPMENT_PLAN.md)):** Paket A–D (Ön Yüz/Matematik) + Katman E–I (ACID Backend, GİB/Banka/Pazaryeri API, ÖKC/ZPL Donanım, Holding/Custom Fields, Ölçek/KVKK) tam mimari planı.
  - [x] **Stok Maliyetlendirme Servisi (`COST` Motoru · `/stock-costing`):** Kronolojik FIFO, Hareketli Ağırlıklı Ortalama ve Dönemsel Ortalama motoru, gün içi önce giriş kuralı, negatif envanter uyarısı ve 621 SMM / %25 vergi farkı kıyaslaması.
  - [x] **Gelişmiş Fatura Vergi & Kademeli İskonto Motoru (`/advanced-invoice-calc`):** 3 kademeli satır iskontosu, genel dip iskonto oransal dağıtımı, ÖTV→KDV matrahı, Konaklama (%2), ÖİV (%10), GİB 301–350 İstisna, İhraç Kayıtlı (Tecil-Terkin) ve Özel Matrah (2. El Kâr Farkı KDV).
  - [x] **Genel Muhasebe Stüdyosu (`/general-ledger`):** Borç=Alacak kilitli Yevmiye Fişi Editörü, 7/A Yansıtma Fişi (`770→771→632`), Resmi TDHP Bilançosu (Aktif=Pasif), Enflasyon Düzeltmesi (VUK Mük. 298 / TMS 29 — `698`) ve TCMB Toplu Döviz Değerleme (`646/656`).
- **Faz 10 (Tamamlandı — Master Plan Sprint 2 / Paket B: P1):**
  - [x] **12 Aylık Türk SGK Bordro Motoru (`/payroll-engine` · Kurumsal Hub):** Kümülatif Gelir Vergisi dilimleri (`%15–%40`), 7349 Asgari Ücret Gelir & Damga Vergisi istisnası, 5510 %5 teşvik, Brüt→Net & **Net→Brüt iteratif çözücü**, BES (%3), fazla mesai (`×1.5`), Banka Maaş EFT CSV ve A4 İmzalı Ücret Pusulası.
  - [x] **7 Türlü Resmi Çek / Senet Bordro Merkezi & Faktoring (`/check-bordro` · Finans Hub):** Çoklu çek seçip `Giriş / Ciro / Banka Tahsil / Banka Teminat / Karşılıksız / Virman` bordrosu kesme, A4 bordro yazdırma, ağırlıklı ortalama vade ve **Faktoring / Kırdırma (%5 BSMV dahil)** maliyet motoru.
  - [x] **Kıst Amortisman (VUK m.320) & 549 Yenileme Fonu (`/kist-amortisman` · Kurumsal Hub):** Binek otomobillerde ay bazlı kıst amortisman + son yıla devir tablosu ve demirbaş satış kârında 3 yıl kurumlar vergisi ertelemesi (`549 Özel Fonlar`).
- **Faz 11 (Tamamlandı — Master Plan Sprint 3 & 4 / Paket C & D: P2 & Rakiplerde Olmayan Farklar):**
  - [x] **Çok Seviyeli BOM (3 Seviye) + CRP Kapasite Darboğaz Planlama + GÜG Maliyet Sapması (`/mrp-crp-studio` · Operasyon Hub):** Mamul → Yarı Mamul → Hammadde özyinelemeli ağaç patlatma, net satın alma ihtiyacı, 4 iş merkezi için `%100` darboğaz alarmı, GÜG dağıtım anahtarı, Standart vs. Fiilî maliyet sapma analizi ve CSV ihracı.
  - [x] **Dinamik BI Pivot Tablo Oluşturucu & GİB KDV İcmali (`/bi-pivot` · Finans Hub):** 5 satır boyutu (`Şube / Müşteri / Kategori / Plasiyer / Masraf Merkezi`) × 3 sütun boyutu (`Ay / Kanal / KDV Oranı`) × 4 metrik (`Ciro / Net Kâr / Marj % / Adet`), kayıtlı görünüm şablonları, KDV oranı bazlı GİB KDV İcmal şeridi ve CSV ihracı.
  - [x] **Rol Bazlı Canlı Görünüm Önizleyici (*Kasiyer / Usta / Avukat Gözüyle Gör* · `/profile` → İşletme & Ekip):** Patron tek tıkla seçili personel rolüne geçip sol menüyü ve kârlılık gizliliğini canlı test eder; tüm sayfalarda görünen üst önizleme şeridinden tek tıkla patron görünümüne döner.
  - [x] **Halka Açık B2B Müşteri / Bayi Self-Servis Portalı (`/portal` & `/portal/:cariCode`):** Giriş gerektirmeden cari bakiye, kredi limit doluluğu, açık faturalardan tek tık `/pay/:code` Sanal POS ödeme köprüsü ve canlı ATP stoktan bayiye özel iskontolu toptan sipariş.
- **Faz 12 (Tamamlandı — Master Plan Sprint 5 / Katman F-G-H Kurumsal Derinlik & Backend Kontratı):**
  - [x] **Holding Çok Şirketli Konsolidasyon & Masraf Merkezi Dağıtımı (`/holding-consolidation` · Kurumsal Hub):** Çoklu VKN şirketlerde grup içi (intercompany) satış/alacak eliminasyonu, paralel TRY/USD/EUR raporlaması, 760/770 ortak gider dağıtım anahtarları (`m² / Personel / Ciro / Eşit`) ve konsolide CSV.
  - [x] **GİB UBL-TR 1.2 XML, Şematron, ZPL-II / ESC-POS & Offline Kuyruk (`/gib-hardware-bridge` · Operasyon Hub):** Gerçek indirilebilir UBL-TR 1.2 `.xml` üretici + 5 Şematron kontrolü, Zebra ZPL-II `.zpl` barkod etiketi, ESC/POS ÖKC fiş komutu ve idempotency korumalı PWA offline kuyruğu.
  - [x] **Koşullu Fiyatlandırma Kural Motoru & Özel Alanlar (`/pricing-rules-custom` · Ticaret Hub):** Bölge × Cari Segment × Hacim × Tutar zincirleme iskonto / mal fazlası (`10 Al 1 Bedava`) simülatörü ve kodsuz Custom Fields tasarımcısı.
  - [x] **ACID Backend & PostgreSQL RLS Mimari Kontratı ([docs/BACKEND_ACID_ARCHITECTURE.md](./docs/BACKEND_ACID_ARCHITECTURE.md)):** `.NET 9 + PostgreSQL 17` RLS izolasyonu, atomik fatura/FIFO/yevmiye transaction'ı, alan bazlı RBAC ve yerel donanım köprüsü WebSocket kontratı.
- **Faz 13 (Tamamlandı — Master Plan Sprint 6 / Katman H Kapanış + Katman E/I Backend Çekirdeği):**
  - [x] **Sürükle-Bırak Belge & Form Tasarım Editörü (`/document-designer` · Operasyon Hub):** e-Fatura (A4), Sevk İrsaliyesi, Resmi Çek Bordrosu ve Depo Etiketi şablonları, HTML5 sürükle-bırak + ok tuşlarıyla blok sıralama, görünürlük anahtarları, filigran/vurgu rengi/QR/IBAN/dipnot özelleştirme ve XSS korumalı A4 yazdırma.
  - [x] **Gerçek Katman E/I Backend Çekirdeği (`backend/`):** PostgreSQL 17 RLS + silinemez yevmiye trigger'ı + `SUM(debit)=SUM(credit)` constraint trigger + `FOR UPDATE` FIFO tüketim fonksiyonu ([backend/sql/001_acid_rls_ledger.sql](./backend/sql/001_acid_rls_ledger.sql)), derlenen `.NET 10` ACID Minimal API ([backend/Multifo.Api/Program.cs](./backend/Multifo.Api/Program.cs)) ve `backend/docker-compose.yml`.
- **Sonraki Adım (Canlı Prodüksiyon Devreye Alma):** Gerçek ticari firma GİB Özel Entegratör / BDDK / Sanal POS / Pazaryeri API anahtarlarının bağlanması ve sunucu/yerel donanım ajanı kurulumu.
