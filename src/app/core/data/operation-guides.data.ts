/**
 * Multifo ERP — Central Operation Guides & Mobile Ergonomics Policy Registry
 * Powers:
 * 1. Hover-triggered (i) Info Popover beside EVERY operation page title
 * 2. Step-by-step instructions, "what happens when you click", and real usage examples
 * 3. Mobile ergonomics classification ('mobile-first' | 'mobile-friendly' | 'desktop-only')
 */

export type OperationMobilePolicy = 'mobile-first' | 'mobile-friendly' | 'desktop-only';

export interface OperationControlTip {
    name: string;
    effect: string;
}

export interface OperationGuide {
    routePrefix: string;
    title: string;
    summary: string;
    steps: string[];
    controls: OperationControlTip[];
    example: string;
    mobilePolicy: OperationMobilePolicy;
    desktopOnlyReason?: string;
}

export const OPERATION_GUIDES: OperationGuide[] = [
    {
        routePrefix: '/inventory-count',
        title: 'Stok Sayımı & Mutabakat',
        summary: 'Depodaki fiziksel ürünleri el terminali, barkod/kamera veya manuel girişle sayıp sistem stoğuyla mutabakat yapmanızı ve TDHP 197/397 fark fişlerini otomatik üretmenizi sağlar.',
        steps: [
            'Depoyu seçin; personelin sistem stoğunu görüp ezbere onaylamaması için "Kör Sayım" modunu açın.',
            'USB/Bluetooth okuyucuyla barkod okutun (koli için 12*BARKOD) veya mobilde Kamera / − + tuşlarıyla miktar girin.',
            '"2. Fark İnceleme & Muhasebe" sekmesinde tolerans üstü farklar için 2. Sayımı doğrulayın ve Fark Nedeni seçin.',
            '"Mutabakatı Onayla ve Stoğa İşle"ye basın: stok bakiyesi, stok hareketi ve TDHP 153/197/397 yevmiyesi otomatik işlenir.'
        ],
        controls: [
            { name: 'Kör Sayım', effect: 'Sistem miktarını ve fark sütunlarını gizler; sadece fiili fiziksel sayım yapılır.' },
            { name: 'Cut-Off Kontrolü', effect: 'Sayım sürerken arka planda satış/irsaliye yüzünden stok kaydıysa anlık uyarır.' },
            { name: '12*BARKOD / Çarpan', effect: 'Tek okutmada koli veya paket adedini (+1, +5, +12, +24) doğrudan toplar.' },
            { name: 'Son Okutmayı Geri Al', effect: 'Yanlış çift okutmayı manuel düzenlemelerinizi bozmadan geri alır.' },
            { name: 'Tanımsız Barkodlar', effect: 'Sistemde olmayan barkodları ana gönderimi bozmadan karantinaya alır; ürüne eşleyebilirsiniz.' }
        ],
        example: 'Örnek: Merkez Depo’da Kör Sayımı açın → 2*8806094101001 okutun → 2. Sekmeye geçip farkı görün → 2. Sayım alanına kesin adedi yazıp ✓ ile onaylayın → "Fire / Hasar" seçip "Onayla ve Stoğa İşle"ye basın.',
        mobilePolicy: 'mobile-first'
    },
    {
        routePrefix: '/pos',
        title: 'Hızlı Satış (POS) & Kasa Modu',
        summary: 'Perakende ve mağaza kasalarında barkod veya dokunmatik hızlı ürün tuşlarıyla saniyeler içinde satış yapıp nakit/kart tahsilat almanızı sağlar.',
        steps: [
            'Barkod okutun, ürün kartına dokunun veya sistemde olmayan ürün için "Serbest Ürün"den ad ve fiyat girin.',
            'Sepette miktarı artırın/azaltın veya satır/genel iskonto uygulayın.',
            'Nakit, Kredi Kartı veya Parçalı Ödeme seçip satışı kapatın; stok ve kasa anında güncellenir.'
        ],
        controls: [
            { name: 'Dokunmatik Kasa Modu', effect: 'Tam ekran büyük tuşlu yazar kasa arayüzüne geçer.' },
            { name: 'Serbest Ürün', effect: 'Kartı açılmamış ürünü isim ve fiyat yazarak sepete ekler.' },
            { name: 'Askıya Al', effect: 'Mevcut sepeti bekletip sıradaki müşterinin satışını almanızı sağlar.' }
        ],
        example: 'Örnek: Müşteri 3 ürün getirdi → Barkodları art arda okutun → Adisyon otomatik son ürüne kayar → "Kart ile Öde"ye basıp fişi tamamlayın.',
        mobilePolicy: 'mobile-first'
    },
    {
        routePrefix: '/products',
        title: 'Ürünler & Stok Kartları',
        summary: 'Tüm ürünlerin alış/satış fiyatları, KDV oranları, barkodları, kritik stok eşikleri ve depo bakiyelerini tek merkezden yönetin.',
        steps: [
            'Üstteki arama veya kategori filtresiyle ürünü hızlıca bulun.',
            '"Yeni Ürün" ile barkod, birim, KDV, alış/satış fiyatı ve kritik stok seviyesi tanımlayın.',
            'Satır aksiyonlarından düzenleme, kopyalama veya fiyat/stok kontrolü yapın.'
        ],
        controls: [
            { name: 'Kritik Stok', effect: 'Stok bu eşiğin altına düştüğünde otomatik uyarı ve sipariş önerisi üretir.' },
            { name: 'Excel İçe/Dışa Aktar', effect: 'Binlerce ürün kartını toplu güncelleyip dışa alabilirsiniz.' }
        ],
        example: 'Örnek: "Yeni Ürün"e basın → Adı "Filtre Kahve 250g", Barkod "869...", Alış ₺180, Satış ₺290, Kritik Stok 10 girip kaydedin.',
        mobilePolicy: 'mobile-friendly'
    },
    {
        routePrefix: '/stock-movements',
        title: 'Stok Hareketleri & Depo Transferi',
        summary: 'Depolara yapılan tüm mal giriş, çıkış, fire/zayi, sayım farkı ve depolar arası transfer hareketlerini tarihçe ve kanıt belgeleriyle izleyin.',
        steps: [
            'Depo, hareket tipi (Giriş/Çıkış) veya neden filtresiyle hareketleri süzün.',
            '"Yeni Hareket" ile manuel stok giriş/çıkışı veya fire kaydı oluşturun.',
            '"Depo Transferi" ile bir depodan diğerine kontrollü sevkiyat yapın (gerekirse tek tıkla ters kayıt alın).'
        ],
        controls: [
            { name: 'Depo Transferi', effect: 'Kaynak depodan çıkış ve hedef depoya giriş hareketini tek atomik işlemde yazar.' },
            { name: 'Ters Kayıt', effect: 'Hatalı yapılan bir transferi iz bırakarak geri alır.' }
        ],
        example: 'Örnek: Merkez Depo’dan Kadıköy Şube’ye 5 adet ürün göndermek için "Transfer" → Kaynak/Hedef seç → Ürün & 5 adet → Onayla.',
        mobilePolicy: 'mobile-first'
    },
    {
        routePrefix: '/warehouses',
        title: 'Depolar & Şube Stok Noktaları',
        summary: 'Fiziksel depolarınızı, şube stok alanlarınızı ve 3D depo yerleşim maketinize geçiş noktalarını yönetin.',
        steps: [
            'Mevcut depoların doluluk, toplam stok değeri ve kritik uyarılarını inceleyin.',
            '"Yeni Depo" ile kod, şube ve adres tanımlayarak yeni stok noktası açın.',
            'Görsel raf/palet planlaması için "3D Depo" butonunu kullanın (masaüstü önerilir).'
        ],
        controls: [
            { name: 'Yeni Depo', effect: 'Satış, alış ve sayımda seçilebilecek yeni depo tanımlar.' },
            { name: '3D Depo (Demo)', effect: 'Raf, palet ve ürün yerlerini 3 boyutlu görselleştirme ekranını açar.' }
        ],
        example: 'Örnek: Yeni bir soğuk hava deposu açmak için "Yeni Depo" → Kod "DEP-05", Ad "Soğuk Hava Deposu" → Kaydet.',
        mobilePolicy: 'mobile-friendly'
    },
    {
        routePrefix: '/warehouse-map',
        title: '3D Depo Tasarımcısı & Raf Yerleşimi',
        summary: 'Deponuzun raf, palet, soğuk oda ve koridorlarını 3 boyutlu sahnede tasarlayıp ürünlerin tam raf konumunu arayın.',
        steps: [
            'Üstten depoyu seçin; "Tasarım Modu"nda raf, palet veya duvar ekleyip konumlandırın.',
            'Rafların içine ürünleri ve kat/lot bilgilerini atayın.',
            'Saha aramasında ürün adı yazarak rafın 3D sahnede parlamasını izleyin.'
        ],
        controls: [
            { name: 'Tasarım Modu', effect: 'Yeni raf/palet ekleme, döndürme ve silme araçlarını açar.' },
            { name: 'Kamera Açıları', effect: 'Kuş bakışı, izometrik veya koridor görünümüne geçer.' }
        ],
        example: 'Örnek: Arama kutusuna "iPhone" yazın → Sistem ilgili rafı (A-01) vurgulayarak malzemenin yerini gösterir.',
        mobilePolicy: 'desktop-only',
        desktopOnlyReason: '3 boyutlu sahne döndürme, raf sürükleme ve kat yerleşimi hassas fare kontrolü ve geniş ekran gerektirir.'
    },
    {
        routePrefix: '/label-print',
        title: 'Barkod & Raf Etiketi Basımı',
        summary: 'Ürünler için EAN-13/Code-128 barkodlu, fiyatlı ve birim fiyatlı (₺/kg, ₺/L) termal veya A4 raf etiketleri tasarlayıp yazdırın.',
        steps: [
            'Etiket şablonunu (Termal 50×30, Raf Etiketi, A4) seçin.',
            'Ürünleri listeye ekleyip basılacak adetleri belirleyin.',
            'Önizlemeyi kontrol edip "Yazdır" veya ZPL çıktısı alın.'
        ],
        controls: [
            { name: 'Adet', effect: 'Her ürün için kaç kopya etiket basılacağını belirler.' },
            { name: 'Yazdır', effect: 'Tarayıcı yazdırma diyaloğunu etiket ölçülerine göre başlatır.' }
        ],
        example: 'Örnek: Fiyatı güncellenen 4 ürünü seçin → Raf Etiketi şablonunu seçin → "Yazdır" ile tek sayfada çıkarın.',
        mobilePolicy: 'mobile-friendly'
    },
    {
        routePrefix: '/invoices',
        title: 'e-Fatura & e-Arşiv Yönetimi',
        summary: 'Giden e-Fatura ve e-Arşiv faturalarını düzenleyin, GİB durumlarını izleyin, PDF/XML indirin ve tahsilat durumunu takip edin.',
        steps: [
            'Müşteri carisini ve fatura senaryosunu (Temel / Ticari / e-Arşiv) seçin.',
            'Ürün/hizmet kalemlerini, iskonto ve KDV oranlarını girin.',
            'Faturayı onaylayıp GİB’e gönderin; cari bakiye ve stok otomatik işlenir.'
        ],
        controls: [
            { name: 'Yeni Fatura', effect: 'Satış veya alış faturası oluşturma ekranını açar.' },
            { name: 'PDF / Yazdır', effect: 'Resmi fatura görüntüsünü ve QR bilgisini yazdırır.' }
        ],
        example: 'Örnek: "Yeni e-Fatura" → Müşteri seç → 2 kalem ürün ekle → Toplamı kontrol et → "Onayla & Kes".',
        mobilePolicy: 'mobile-friendly'
    },
    {
        routePrefix: '/einvoice-inbox',
        title: 'Gelen e-Fatura Gelen Kutusu (GİB 8 Gün)',
        summary: 'Tedarikçilerden gelen Ticari/Temel e-Faturaları 8 günlük yasal süre dolmadan inceleyip Kabul veya Red yanıtı verin.',
        steps: [
            '"Yanıt Bekliyor" filtresiyle süresi yaklaşan faturaları görün.',
            'Tutar ve KDV’yi irsaliye/siparişle karşılaştırın.',
            '"Kabul Et & İşle" ile stoğa/cariye aktarın ya da gerekçe yazarak GİB Red yanıtı gönderin.'
        ],
        controls: [
            { name: 'Kabul Et & İşle', effect: 'GİB kabul yanıtı üretir, alış faturası ve stok girişini otomatik işler.' },
            { name: 'Reddet', effect: 'Red gerekçesi isteyerek ticari faturayı iade eder.' }
        ],
        example: 'Örnek: Son 2 günü kalan tedarikçi faturasını inceleyin → Miktar doğruysa "Kabul Et & İşle"ye basın.',
        mobilePolicy: 'mobile-friendly'
    },
    {
        routePrefix: '/sales-orders',
        title: 'Satış Siparişleri',
        summary: 'Müşterilerden alınan siparişleri takip edin, kısmi/tam sevkiyat yapın ve tek tıkla faturaya dönüştürün.',
        steps: [
            '"Yeni Sipariş" ile müşteri, teslim tarihi ve kalemleri kaydedin.',
            'Onaylanan siparişten irsaliye/sevkiyat çıkarın.',
            'Teslim edilen siparişi "Faturalaştır" ile e-Fatura/e-Arşiv’e çevirin.'
        ],
        controls: [
            { name: 'Onayla', effect: 'Siparişi sevkiyat ve stok rezervasyonu için aktif eder.' },
            { name: 'Faturalaştır', effect: 'Sipariş kalemlerini eksiksiz şekilde yeni faturaya aktarır.' }
        ],
        example: 'Örnek: Bayiden gelen 20 adetlik siparişi onaylayın → Depo çıkışını yapın → "Faturalaştır" ile faturayı kesin.',
        mobilePolicy: 'mobile-friendly'
    },
    {
        routePrefix: '/purchase-orders',
        title: 'Satın Alma Siparişleri & Mal Kabul',
        summary: 'Tedarikçilere verdiğiniz siparişleri izleyin, depoya gelen ürünleri mal kabulle stoğa alın ve tedarikçi faturasını eşleştirin.',
        steps: [
            'Tedarikçi ve teslim alınacak depoyu seçerek satın alma siparişi oluşturun.',
            'Ürünler geldiğinde "Mal Kabul" ile gelen miktarı doğrulayıp stoğa alın.',
            'Mal kabulü tamamlanan teslimatı alış faturasıyla eşleştirin.'
        ],
        controls: [
            { name: 'Mal Kabul', effect: 'Gelen ürünleri fiziksel olarak seçili depo stoğuna ekler.' },
            { name: 'Fatura Eşleştir', effect: 'Sipariş-irsaliye-fatura üçlü kontrolünü tamamlar.' }
        ],
        example: 'Örnek: Bekleyen satın alma siparişinde "Mal Kabul"e basın → Gelen 50 adedi onaylayın → Stok anında artar.',
        mobilePolicy: 'mobile-friendly'
    },
    {
        routePrefix: '/quotes',
        title: 'Satış Teklifleri',
        summary: 'Müşterilere geçerlilik tarihli profesyonel fiyat teklifleri hazırlayın, PDF gönderin ve onaylanınca tek tıkla siparişe çevirin.',
        steps: [
            'Müşteri, geçerlilik tarihi ve ürün/hizmet kalemlerini girin.',
            'Teklifi PDF indirip veya paylaşarak müşteriye iletin.',
            'Müşteri onay verdiğinde "Siparişe Dönüştür" ile satış sürecini başlatın.'
        ],
        controls: [
            { name: 'Siparişe Dönüştür', effect: 'Teklif kalemlerini yeniden yazmadan Satış Siparişi oluşturur.' }
        ],
        example: 'Örnek: Kurumsal müşteriye 15 gün geçerli %5 iskontolu teklif oluşturun → Onay gelince tek tıkla siparişe aktarın.',
        mobilePolicy: 'mobile-friendly'
    },
    {
        routePrefix: '/cari-accounts',
        title: 'Cari Hesaplar (Alıcılar & Tedarikçiler)',
        summary: 'Müşteri ve tedarikçilerin güncel borç/alacak bakiyelerini, risk limitlerini, ekstrelerini ve tahsilat hareketlerini yönetin.',
        steps: [
            'Alıcı veya Tedarikçi sekmesinden cari kartı arayın veya yeni kart açın.',
            'Cariye tıklayarak detaylı hareket ekstresi ve vade yaşlandırmasını görün.',
            'Kredi limiti, VKN/TCKN ve iletişim bilgilerini güncelleyin.'
        ],
        controls: [
            { name: 'Cari Ekstre', effect: 'Tarih aralığına göre tüm fatura ve tahsilat hareketlerini listeler.' },
            { name: 'Risk Limiti', effect: 'Limit aşımında satış/sipariş sırasında uyarı üretir.' }
        ],
        example: 'Örnek: Bir müşterinin açık bakiyesini görmek için adını arayın → Detaya girip PDF ekstre gönderin.',
        mobilePolicy: 'mobile-friendly'
    },
    {
        routePrefix: '/treasury',
        title: 'Banka & Kasa Yönetimi',
        summary: 'TL/döviz kasa ve banka hesaplarınızın güncel bakiyelerini, virmanları ve nakit giriş-çıkışlarını tek ekranda izleyin.',
        steps: [
            'Üstten kasa veya banka hesap kartını seçin.',
            '"Tahsilat / Ödeme" ile cariye bağlı nakit veya havale işlemi girin.',
            'Hesaplar arası aktarım için "Virman"ı kullanın.'
        ],
        controls: [
            { name: 'Tahsilat / Ödeme', effect: 'Hem kasa/banka bakiyesini hem ilgili cari bakiyesini eşzamanlı günceller.' }
        ],
        example: 'Örnek: Müşteriden gelen ₺25.000 FAST ödemesini Garanti hesabına "Tahsilat" olarak işleyin.',
        mobilePolicy: 'mobile-friendly'
    },
    {
        routePrefix: '/finance-movements',
        title: 'Finans Hareketleri & Nakit Akışı',
        summary: 'Tüm tahsilat, tediye, gider ve banka hareketlerini tarih, cari ve ödeme yöntemine göre süzüp denetleyin.',
        steps: [
            'Tarih aralığı veya hareket yönüne (Giriş/Çıkış) göre filtreleyin.',
            'Yeni tahsilat/ödeme kaydı ekleyin veya mevcut kaydın makbuzunu inceleyin.'
        ],
        controls: [
            { name: 'Filtreler', effect: 'Nakit, POS, Havale ve Çek hareketlerini anlık ayrıştırır.' }
        ],
        example: 'Örnek: Bu haftaki tüm müşteri tahsilatlarını görmek için "Giriş" filtresini seçip toplamı kontrol edin.',
        mobilePolicy: 'mobile-friendly'
    },
    {
        routePrefix: '/open-banking',
        title: 'Açık Bankacılık & Akıllı Ekstre Eşleme',
        summary: 'Banka hesap hareketlerini çekip yapay zekâ eşleştirme skoruyla tek tıkla cari hesap ve faturalara kapatın.',
        steps: [
            'Üstten banka hesabını seçin veya "Ekstre Çek" ile yeni hareketleri alın.',
            'Önerilen cari ve fatura eşleşmesini güven yüzdesiyle kontrol edin.',
            '"Eşleştir"e basarak tahsilat/ödeme kaydını otomatik kapatın.'
        ],
        controls: [
            { name: 'Eşleştir', effect: 'Banka hareketini ilgili cari ve faturaya otomatik mahsup eder.' }
        ],
        example: 'Örnek: %96 güven skorlu gelen havale satırında "Eşleştir"e basın → Fatura ödendi durumuna geçer.',
        mobilePolicy: 'mobile-friendly'
    },
    {
        routePrefix: '/sector-studio',
        title: 'Sektör Stüdyosu & 120 Akıllı Araç',
        summary: 'İşletme tipinize özel (Bakkal, Kuaför, Oto Servis, Kafe, Klinik, Hukuk vb.) akıllı hesaplayıcıları ve günlük dikey operasyonları kullanın.',
        steps: [
            'Üst şeritten işletme sektörünüzü seçin.',
            '"10 İnovatif Akıllı Araç" sekmesinde değerleri değiştirip canlı KPI, öneri ve WhatsApp mesajı üretin.',
            '"Günlük Operasyonlar" sekmesinde sektörünüze özel saha panellerini yönetin.'
        ],
        controls: [
            { name: 'Menüyü Bu Sektöre Uyarla', effect: 'Sol menüyü seçili işletme tipinin kullandığı modüllere göre sadeleştirir.' },
            { name: 'Mesajı Kopyala', effect: 'Hazır müşteri WhatsApp bilgilendirme metnini panoya kopyalar.' }
        ],
        example: 'Örnek: Bakkal/Market seçin → "Ekmek/Süt Günlük Sipariş Tahmini"ne ortalama satışı girin → Yarının ideal sipariş adedini alın.',
        mobilePolicy: 'mobile-friendly'
    },
    {
        routePrefix: '/dashboard',
        title: 'Yönetici Özet Paneli (Dashboard)',
        summary: 'Günlük ciro, nakit pozisyonu, kritik stoklar, vadesi yaklaşan alacaklar ve aylık kârlılık trendini tek bakışta izleyin.',
        steps: [
            'KPI kartlarından bugünkü satış, tahsilat ve bekleyen siparişleri kontrol edin.',
            'Takvim ve grafiklerden yoğun günleri ve dönem trendini inceleyin.',
            'Son siparişler ve uyarı kartlarından ilgili modüle tek tıkla geçin.'
        ],
        controls: [
            { name: 'Kategori Kartları', effect: 'İlgili operasyon sayfasına doğrudan hızlı geçiş sağlar.' }
        ],
        example: 'Örnek: Sabah açılışta Dashboard’a bakın → Kritik stok uyarısı varsa tıklayıp hemen satın alma siparişi geçin.',
        mobilePolicy: 'mobile-first'
    },
    {
        routePrefix: '/reports',
        title: 'Raporlama & Finansal Analiz',
        summary: 'Satış, alış, stok değerleme, cari yaşlandırma, kârlılık ve gelir-gider raporlarını filtreleyip Excel/CSV olarak indirin.',
        steps: [
            'Üstten rapor türünü (Satış, Stok, Yaşlandırma, Gelir-Gider vb.) seçin.',
            'Tarih aralığı ve şube/depo filtresi uygulayın.',
            'Tabloyu inceleyip CSV/Excel dışa aktarın.'
        ],
        controls: [
            { name: 'Dışa Aktar', effect: 'Filtrelenmiş raporu muhasebe veya yönetim sunumu için indirir.' }
        ],
        example: 'Örnek: Vadesi 60 günü geçen alacakları görmek için "Cari Yaşlandırma" sekmesini açın.',
        mobilePolicy: 'mobile-friendly'
    },
    {
        routePrefix: '/document-designer',
        title: 'Belge & Form Tasarım Editörü',
        summary: 'Fatura, irsaliye, teklif ve etiket çıktılarını sürükle-bırak bloklarla firmanıza özel A4/termal tasarıma dönüştürün.',
        steps: [
            'Sol panelden şablon türünü (Fatura, Teklif, Tutanak) seçin.',
            'Logo, banka IBAN, filigran ve imza bloklarını sürükleyip düzenleyin.',
            'Canlı A4 önizlemeyi kontrol edip kaydedin.'
        ],
        controls: [
            { name: 'Şablon Kaydet', effect: 'Tasarımı tüm çıktı ve PDF motoruna varsayılan olarak uygular.' }
        ],
        example: 'Örnek: Şirket logosunu üste, IBAN bilgilerini alt bilgi bloğuna ekleyip "Fatura Şablonu" olarak kaydedin.',
        mobilePolicy: 'desktop-only',
        desktopOnlyReason: 'A4 sürükle-bırak belge yerleşimi ve canlı sayfa önizlemesi geniş ekran ve fare hassasiyeti gerektirir.'
    },
    {
        routePrefix: '/bi-pivot',
        title: 'Dinamik BI Pivot & KDV İcmali',
        summary: 'Satış, maliyet ve KDV verilerini çok boyutlu pivot matrisinde satır/sütun eksenlerine göre dilimleyin.',
        steps: [
            'Satır ve sütun boyutlarını (Şube, Kategori, Ay, Müşteri) seçin.',
            'Ölçü metriğini (Ciro, Kâr, Adet) belirleyin ve çapraz tabloyu dışa aktarın.'
        ],
        controls: [
            { name: 'Eksen Değiştir', effect: 'Pivot tablosunu anlık olarak yeni boyutlara göre yeniden toplar.' }
        ],
        example: 'Örnek: Satır=Kategori, Sütun=Ay, Değer=Net Kâr seçerek en kârlı ürün grubunu bulun.',
        mobilePolicy: 'desktop-only',
        desktopOnlyReason: 'Çok sütunlu pivot matrisleri ve çapraz analiz tabloları küçük telefon ekranlarında okunurluğu bozar.'
    },
    {
        routePrefix: '/mrp-crp-studio',
        title: 'Çok Seviyeli BOM & CRP Kapasite Planlama',
        summary: 'Üretim reçetelerini (BOM) patlatın, hammadde ihtiyaç planlaması (MRP) ve iş merkezi kapasite yükünü (CRP) hesaplayın.',
        steps: [
            'Ana mamul ve hedef üretim adedini seçin.',
            'Çok seviyeli reçete patlatmasıyla eksik hammaddeleri görün.',
            'İş merkezi doluluk grafiğine göre vardiya/kapasite dengelemesi yapın.'
        ],
        controls: [
            { name: 'MRP Çalıştır', effect: 'Stok ve açık siparişleri düşerek net satın alma ihtiyacını hesaplar.' }
        ],
        example: 'Örnek: 250 adet ana ürün için MRP çalıştırın → Eksik 3 hammadde için tek tıkla satın alma talebi oluşturun.',
        mobilePolicy: 'desktop-only',
        desktopOnlyReason: 'Çok seviyeli ürün ağaçları ve kapasite planlama çizelgeleri masaüstü ekranda güvenli analiz için tasarlanmıştır.'
    },
    {
        routePrefix: '/holding-consolidation',
        title: 'Holding Konsolidasyon & Masraf Dağıtım',
        summary: 'Grup şirketleri arası borç/alacak eliminasyonlarını ve ortak gider dağıtım anahtarlarını konsolide mizan üzerinde yönetin.',
        steps: [
            'Grup şirketlerini ve konsolidasyon dönemini seçin.',
            'Şirketler arası (Intercompany) eşleşen tutarları elimine edin.',
            'Konsolide gelir tablosu ve bilançoyu doğrulayın.'
        ],
        controls: [
            { name: 'Eliminasyon Uygula', effect: 'Grup içi satış ve alacakları konsolide toplamdan otomatik düşer.' }
        ],
        example: 'Örnek: A Şirketi’nin B Şirketi’ne kestiği ₺500.000 faturayı elimine ederek net holding cirosunu görün.',
        mobilePolicy: 'desktop-only',
        desktopOnlyReason: 'Çok şirketli eliminasyon ve konsolide mali tablolar yüksek dikkat ve geniş tablo alanı gerektirir.'
    },
    {
        routePrefix: '/general-ledger',
        title: 'Genel Muhasebe, Yevmiye & TMS 29',
        summary: 'Tek Düzen Hesap Planı (TDHP) yevmiye fişleri, mizan, bilanço ve TMS 29 enflasyon düzeltmesini borç=alacak kilidiyle yönetin.',
        steps: [
            'Yevmiye fişlerini veya mizanı dönem bazında görüntüleyin.',
            'Yeni mahsup fişi oluştururken Borç = Alacak denkliğini doğrulayın.',
            'Dönem kapanışı ve TMS 29 enflasyon katsayısı simülasyonunu çalıştırın.'
        ],
        controls: [
            { name: 'Borç = Alacak Kilidi', effect: 'Dengesiz yevmiye fişinin deftere kaydedilmesini engeller.' }
        ],
        example: 'Örnek: Sayım noksanı için 197 Borç / 153 Alacak mahsup fişini dengeleyip kaydedin.',
        mobilePolicy: 'desktop-only',
        desktopOnlyReason: 'Çift taraflı muhasebe fişleri, mizan ve dönem kapanışı işlemlerinde hatalı kayıt riskini önlemek için masaüstü önerilir.'
    },
    {
        routePrefix: '/chart-of-accounts',
        title: 'Tek Düzen Hesap Planı (TDHP)',
        summary: '100–799 arası ana ve yardımcı muhasebe hesaplarını yönetin, hesap muavinlerini ve dönem kapanış kontrolünü inceleyin.',
        steps: [
            'Hesap kodu veya adıyla arama yapın (örn. 153, 197, 397).',
            'Alt kırılım (muavin) hesabı ekleyip aktif/pasif yapısını yönetin.'
        ],
        controls: [
            { name: 'Muavin Defter', effect: 'Seçili hesabın tüm borç/alacak hareket dökümünü açar.' }
        ],
        example: 'Örnek: 153 Ticari Mallar altında "153.02 Elektronik Stoklar" yardımcı hesabını tanımlayın.',
        mobilePolicy: 'desktop-only',
        desktopOnlyReason: 'Hesap planı hiyerarşisi ve dönem kapanış kontrol listesi geniş ekran kullanımına uygundur.'
    },
    {
        routePrefix: '/big-data-explorer',
        title: '1M+ Büyük Veri Izgarası & Hızlı Arama',
        summary: 'Milyon satırlık işlem kayıtlarında sanal kaydırma ve Türkçe normalize indeksle milisaniyeler içinde arama ve filtreleme yapın.',
        steps: [
            'Üstten veri ölçeğini seçin (100K / 500K / 1M satır).',
            'Türkçe karakter duyarsız arama ve çoklu sütun filtresi uygulayın.'
        ],
        controls: [
            { name: 'Sanal Kaydırma', effect: 'Yalnızca görünür satırları çizerek 1 milyon kayıtta 60 FPS akıcılık sağlar.' }
        ],
        example: 'Örnek: "istanbul" yazarak "İstanbul" içeren tüm kayıtları milisaniyeler içinde süzün.',
        mobilePolicy: 'desktop-only',
        desktopOnlyReason: 'Yüksek yoğunluklu büyük veri ızgarası çok sütunlu masaüstü monitörler için tasarlanmıştır.'
    },
    {
        routePrefix: '/gib-hardware-bridge',
        title: 'GİB UBL-TR XML, ZPL & Donanım Köprüsü',
        summary: 'GİB UBL-TR fatura XML üretimi, termal barkod yazıcı (ZPL/ESC-POS) ve yerel terazi/kasa donanım bağlantısını test edin.',
        steps: [
            'Test etmek istediğiniz köprüyü (UBL-TR XML, ZPL Yazıcı veya Offline Sync) seçin.',
            'Çıktıyı doğrulayıp yerel donanıma veya GİB şemasına gönderin.'
        ],
        controls: [
            { name: 'Şema Doğrula', effect: 'Üretilen XML belgesini GİB kurallarına göre kontrol eder.' }
        ],
        example: 'Örnek: Termal yazıcı için ZPL barkod komutunu üretip önizleyin.',
        mobilePolicy: 'desktop-only',
        desktopOnlyReason: 'Yerel USB/Seri yazıcı köprüsü ve XML şema denetimi masaüstü bilgisayar gerektirir.'
    },
    {
        routePrefix: '/pricing-rules-custom',
        title: 'Koşullu Fiyatlandırma & Özel Alan Motoru',
        summary: 'Müşteri grubu, miktar kademesi ve kampanya tarihine göre otomatik fiyat kuralları ile dinamik özel form alanları tanımlayın.',
        steps: [
            'Kural koşulunu (Cari grubu, min. adet, kategori) ve iskonto/fiyat formülünü girin.',
            'Test simülatöründe örnek sepetle kural önceliğini doğrulayın.'
        ],
        controls: [
            { name: 'Simüle Et', effect: 'Çakışan kurallarda hangi fiyatın uygulanacağını canlı gösterir.' }
        ],
        example: 'Örnek: "Bayi grubu 10+ adet alırsa %8 kademe iskontosu" kuralını tanımlayıp test edin.',
        mobilePolicy: 'desktop-only',
        desktopOnlyReason: 'Çoklu fiyat kuralı matrisleri ve öncelik sırası düzenlemeleri masaüstü ekranda daha güvenlidir.'
    },
    {
        routePrefix: '/payroll-engine',
        title: '12 Aylık Türk SGK Bordro Motoru',
        summary: 'Kümülatif gelir vergisi dilimleri, 7349 asgari ücret istisnası, SGK işçi/işveren payları ve Brüt↔Net bordro hesaplamasını yürütün.',
        steps: [
            'Personelin brüt/net ücretini ve mesai/prim eklerini girin.',
            '12 aylık vergi dilimi geçişini ve toplam işveren maliyetini inceleyin.'
        ],
        controls: [
            { name: 'Brüt ↔ Net Modu', effect: 'İki yönlü bordro ve yıllık maliyet simülasyonu yapar.' }
        ],
        example: 'Örnek: Net ₺45.000 maaş alan bir çalışanın 12 aylık kümülatif maliyetini tek tıkla çıkarın.',
        mobilePolicy: 'desktop-only',
        desktopOnlyReason: '12 aylık kümülatif bordro tabloları geniş ekran ve hassas inceleme gerektirir.'
    },
    {
        routePrefix: '/hub/operations',
        title: 'Operasyon & Üretim Merkezi',
        summary: 'İrsaliye, üretim/reçete, lot/SKT takibi, 3D depo yerleşimi ve MRP/CRP modüllerine tek merkezden erişin.',
        steps: [
            'Üst sekmelerden yapmak istediğiniz operasyon modülünü seçin.',
            'İlgili modülde kayıt oluşturun veya mevcut iş emirlerini güncelleyin.'
        ],
        controls: [
            { name: 'Modül Sekmeleri', effect: 'Sayfadan ayrılmadan ilgili alt operasyona geçiş yapar.' }
        ],
        example: 'Örnek: SKT yaklaşan ürünleri görmek için "Lot / SKT Takibi" sekmesine geçin.',
        mobilePolicy: 'mobile-friendly'
    },
    {
        routePrefix: '/hub/commerce',
        title: 'Ticaret & E-Ticaret Merkezi',
        summary: 'B2B bayi portalı, e-ticaret iade yönetimi, fiyat listeleri, sözleşmeler ve toplu fiyat güncellemelerini yönetin.',
        steps: [
            'Üst sekmeden ilgili ticari modülü açın.',
            'Fiyat listesi, iade veya bayi sipariş akışını güncelleyin.'
        ],
        controls: [
            { name: 'Sekme Çubuğu', effect: 'Ticari alt modüller arasında anında geçiş sağlar.' }
        ],
        example: 'Örnek: Döviz artışı sonrası tüm ürünlere %5 güncelleme yapmak için "Toplu Fiyat" sekmesini açın.',
        mobilePolicy: 'mobile-friendly'
    },
    {
        routePrefix: '/hub/finance-ops',
        title: 'Finans & Muhasebe Merkezi',
        summary: 'Giderler, açık bankacılık, tahsilat linkleri, mutabakatlar, gelen e-Fatura ve SMMM/e-Defter araçlarına tek yerden ulaşın.',
        steps: [
            'İhtiyacınız olan finans aracını üst sekmelerden seçin.',
            'İşlemleri onayladığınızda kasa/banka ve cari hesaplar otomatik güncellenir.'
        ],
        controls: [
            { name: 'Hızlı Sekmeler', effect: 'Finansal operasyonları tek çalışma alanında birleştirir.' }
        ],
        example: 'Örnek: Müşteriye kredi kartıyla ödeme linki yollamak için "Tahsilat Linkleri" sekmesini kullanın.',
        mobilePolicy: 'mobile-friendly'
    },
    {
        routePrefix: '/hub/after-sales',
        title: 'CRM & Satış Sonrası Hizmetler',
        summary: 'Satış fırsatları (CRM), teknik servis/garanti kayıtları ve müşteri destek süreçlerini uçtan uca takip edin.',
        steps: [
            'CRM veya Teknik Servis sekmesini seçin.',
            'Yeni kayıt açın ve aşama/durum güncellemelerini takip edin.'
        ],
        controls: [
            { name: 'Aşama Güncelle', effect: 'Fırsat veya servis kaydını bir sonraki iş adımına taşır.' }
        ],
        example: 'Örnek: Garanti kapsamındaki arızalı cihaz için servis kaydı açıp müşteriye QR takip linki iletin.',
        mobilePolicy: 'mobile-friendly'
    },
    {
        routePrefix: '/hub/enterprise',
        title: 'Kurumsal Yönetim & Otomasyon',
        summary: 'Yetkilendirme (RBAC), onay akışları, bütçe hedefleri, demirbaşlar, filo ve kurumsal otomasyon kurallarını yönetin.',
        steps: [
            'Yönetmek istediğiniz kurumsal alt modülü üstten seçin.',
            'Politika, yetki veya otomasyon kuralını kaydedin.'
        ],
        controls: [
            { name: 'Rol Önizleme', effect: 'Seçili kullanıcı rolünün menü ve ekran yetkilerini canlı test eder.' }
        ],
        example: 'Örnek: ₺50.000 üzeri satın alma siparişleri için yönetici onayı zorunluluğu ekleyin.',
        mobilePolicy: 'mobile-friendly'
    }
];

const DEFAULT_GUIDE: OperationGuide = {
    routePrefix: '/',
    title: 'Operasyon Kullanım Rehberi',
    summary: 'Bu ekranda kayıtları listeleyebilir, filtreleyebilir, yeni işlem oluşturabilir ve sonuçları dışa aktarabilirsiniz.',
    steps: [
        'Üst arama ve filtre alanlarıyla ilgili kaydı hızlıca bulun.',
        'Sağ üstteki ana aksiyon butonuyla yeni kayıt veya işlem başlatın.',
        'Satır aksiyonlarından düzenleme, detay inceleme veya yazdırma yapın.'
    ],
    controls: [
        { name: 'Hızlı Geçiş (Ctrl+K)', effect: 'Klavyeden ayrılmadan herhangi bir modüle anında atlamanızı sağlar.' },
        { name: 'Gündüz / Gece Modu', effect: 'Üst bardan çalışma ortamınıza uygun temayı değiştirebilirsiniz.' }
    ],
    example: 'Örnek: Üstten filtre seçin → Kaydı açıp düzenleyin → Kaydet’e basarak işlemi anında sisteme işleyin.',
    mobilePolicy: 'mobile-friendly'
};

export function resolveOperationGuide(url: string): OperationGuide {
    const cleanPath = (url || '/').split('?')[0].split('#')[0].trim() || '/';
    // Longest prefix match so specific routes beat shorter prefixes
    const matches = OPERATION_GUIDES
        .filter(g => cleanPath === g.routePrefix || cleanPath.startsWith(g.routePrefix + '/'))
        .sort((a, b) => b.routePrefix.length - a.routePrefix.length);

    return matches[0] ?? DEFAULT_GUIDE;
}

export function getMobilePolicyLabel(policy: OperationMobilePolicy): string {
    if (policy === 'mobile-first') return 'Mobil Saha Öncelikli';
    if (policy === 'desktop-only') return 'Masaüstü Önerilir';
    return 'Mobil Uyumlu';
}
