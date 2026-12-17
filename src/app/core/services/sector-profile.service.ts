import { Injectable, computed, signal } from '@angular/core';

export type SectorId =
  | 'all'
  | 'bakkal-market'
  | 'hirdavat-nalbur'
  | 'oto-tamir-yedek'
  | 'boya-insaat'
  | 'hukuk-danismanlik'
  | 'kafe-restoran'
  | 'klinik-guzellik'
  | 'tekstil-giyim'
  | 'teknik-servis'
  | 'toptan-dagitim'
  | 'uretim-atolye'
  | 'eticaret-pazaryeri';

export interface SectorSpecificFeature {
  title: string;
  desc: string;
  icon: string;
}

export type ModuleKey =
  | 'pos'
  | 'inventory'
  | 'warehouse3d'
  | 'operations'
  | 'commerce'
  | 'afterSales'
  | 'cari'
  | 'finance'
  | 'einvoice'
  | 'enterprise';

export interface ModuleToggleDef {
  key: ModuleKey;
  label: string;
  desc: string;
  icon: string;
  color: string;
  routes: string[];
  core?: boolean;
}

export interface WorkspaceSetupConfig {
  companyName: string;
  city: string;
  branchCount: number;
  teamSize: '1-5' | '6-20' | '20+';
  defaultVatRate: 20 | 10 | 1;
  currency: 'TRY' | 'USD' | 'EUR';
  seedSampleData: boolean;
  enabledModules: ModuleKey[] | null;
  completedOnboardingSteps: string[];
  onboardingBannerDismissed: boolean;
  setupCompleted: boolean;
}

export const ERP_MODULE_CATALOG: ModuleToggleDef[] = [
  {
    key: 'pos',
    label: 'Hızlı Satış & Dokunmatik Kasa (POS)',
    desc: 'Barkodlu hızlı satış, tam ekran dokunmatik kasa modu, parçalı ödeme ve fiş yazdırma.',
    icon: 'point_of_sale',
    color: '#4E956A',
    routes: ['/pos']
  },
  {
    key: 'inventory',
    label: 'Ürünler, Barkod & Stok Sayımı',
    desc: 'Ürün kataloğu, stok giriş/çıkış hareketleri, barkod/raf etiketi ve sayım modülü.',
    icon: 'inventory_2',
    color: '#DC6F31',
    routes: ['/products', '/stock-movements', '/inventory-count', '/label-print']
  },
  {
    key: 'warehouse3d',
    label: 'Depolar & 3D Depo Maketi',
    desc: '3 boyutlu mimari depo tasarımı, kat/raf yerleşimi ve saha personeli malzeme bulucu.',
    icon: 'view_in_ar',
    color: '#B9FF66',
    routes: ['/warehouses', '/warehouse-map']
  },
  {
    key: 'operations',
    label: 'Lojistik, İrsaliye, Üretim (BOM) & Fason',
    desc: 'Sevkiyat/kargo, MRP kritik stok, seri/lot/SKT, üretim reçeteleri ve fason takip.',
    icon: 'local_shipping',
    color: '#3D55B6',
    routes: ['/hub/operations', '/waybills', '/production', '/lot-tracking']
  },
  {
    key: 'commerce',
    label: 'Satış, Teklif, CRM, B2B & E-Ticaret',
    desc: 'Siparişler, teklif hazırlama, satın alma, CRM satış hunisi, B2B bayi ve pazaryeri.',
    icon: 'rocket_launch',
    color: '#BC5FCF',
    routes: ['/sales-orders', '/purchase-orders', '/quotes', '/hub/commerce', '/ecommerce-returns', '/crm-pipeline', '/b2b-portal']
  },
  {
    key: 'afterSales',
    label: 'Teknik Servis, Garanti & Kalite Kontrol',
    desc: 'Servis kayıtları, garanti takibi, müşteri SLA masası, KK/NCR ve tedarikçi karnesi.',
    icon: 'build_circle',
    color: '#C55050',
    routes: ['/hub/after-sales', '/service-warranty', '/supplier-scorecard']
  },
  {
    key: 'cari',
    label: 'Alıcı & Tedarikçi Carileri',
    desc: 'Müşteri/müvekkil/bayi ve tedarikçi bakiyeleri, ekstreler ve cari risk takibi.',
    icon: 'people',
    color: '#459BBE',
    routes: ['/cari-accounts'],
    core: true
  },
  {
    key: 'finance',
    label: 'Banka, Kasa, Tahsilat & Çek/Senet',
    desc: 'Banka/kasa hareketleri, tahsilat planları, masraf, bütçe, P&L ve vergi takvimi.',
    icon: 'account_balance_wallet',
    color: '#4E956A',
    routes: ['/treasury', '/finance-movements', '/collection-plans', '/checks-bills', '/hub/finance-ops', '/chart-of-accounts'],
    core: true
  },
  {
    key: 'einvoice',
    label: 'e-Fatura & e-Arşiv',
    desc: 'GİB uyumlu e-Fatura, e-Arşiv fatura düzenleme, taslak yönetimi ve dışa aktarım.',
    icon: 'verified',
    color: '#3D55B6',
    routes: ['/invoices'],
    core: true
  },
  {
    key: 'enterprise',
    label: 'İK, Bordro, Onaylar, Raporlar & Evrak Kasası',
    desc: 'Personel izin/bordro, puantaj, sabit kıymet, filo, evrak tarayıcı ve yönetici raporları.',
    icon: 'corporate_fare',
    color: '#BC5FCF',
    routes: ['/hub/enterprise', '/reports', '/companies', '/branches', '/document-scanner', '/excel-import', '/activity-log']
  }
];

export interface SectorProfile {
  id: SectorId;
  name: string;
  shortName: string;
  tagline: string;
  icon: string;
  color: string;
  categoryGroup: string;
  customerTerm: string;
  sampleCompany: string;
  commonModules: string[];
  specificFeatures: SectorSpecificFeature[];
  allowedRoutes: string[] | '*';
}

const STORAGE_KEY = 'multifo_sector_profile';
const WORKSPACE_CONFIG_KEY = 'multifo_workspace_setup';

const DEFAULT_WORKSPACE_CONFIG: WorkspaceSetupConfig = {
  companyName: 'Multifo Demo İşletme A.Ş.',
  city: 'İstanbul',
  branchCount: 1,
  teamSize: '6-20',
  defaultVatRate: 20,
  currency: 'TRY',
  seedSampleData: true,
  enabledModules: null,
  completedOnboardingSteps: [],
  onboardingBannerDismissed: false,
  setupCompleted: false
};

export const FULL_DEMO_PROFILE: SectorProfile = {
  id: 'all',
  name: 'Tüm Modüller (Full Demo)',
  shortName: 'Tümü Açık',
  tagline: '50+ ortak ERP ekranı ve 12 işletme tipine ait tüm dikey fonksiyonlar eksiksiz açık.',
  icon: 'apps',
  color: '#B9FF66',
  categoryGroup: 'Tam Sürüm',
  customerTerm: 'Müşteri / Cari',
  sampleCompany: 'Multifo Demo İşletme A.Ş.',
  commonModules: [
    'Dokunmatik POS', 'Stok & 3D Depo', 'e-Fatura & e-Arşiv',
    'Banka, Kasa & Çek', 'Üretim & Lojistik', 'CRM, B2B & E-Ticaret',
    'İK, Bordro & Onaylar', 'AI Copilot'
  ],
  specificFeatures: [
    { title: '12 Sektör Dikey Stüdyosu', desc: 'Bakkaldan hukuk bürosuna tüm sektörel modüllere tek ekrandan erişim.', icon: 'hub' },
    { title: 'Canlı Sektör Önizleme', desc: 'Tek tıkla herhangi bir işletme tipinin sadeleştirilmiş arayüzünü test edin.', icon: 'tune' },
    { title: 'Tam Donanımlı Demo Verisi', desc: 'Gerçekçi KOBİ kayıtlarıyla tüm rapor, kasa ve 3D depo senaryoları hazır.', icon: 'auto_awesome' }
  ],
  allowedRoutes: '*'
};

export const SECTOR_PROFILES: SectorProfile[] = [
  {
    id: 'bakkal-market',
    name: 'Bakkal & Market',
    shortName: 'Bakkal / Market',
    tagline: 'Hızlı barkodlu kasa, mahalle veresiye defteri, SKT raf alarmı ve toptancı cari takibi.',
    icon: 'local_grocery_store',
    color: '#4E956A',
    categoryGroup: 'Perakende',
    customerTerm: 'Müşteri',
    sampleCompany: 'Yılmaz Süpermarket',
    commonModules: ['Dokunmatik POS (Kasa Modu)', 'Ürünler & Barkod', 'Stok Sayımı', 'Alıcı & Tedarikçi', 'Banka & Kasa', 'e-Arşiv'],
    specificFeatures: [
      { title: 'Mahalle Veresiye Defteri', desc: 'Müşteri bazlı açık hesap, hızlı borç yazma ve tek tıkla kısmi/tam tahsilat.', icon: 'menu_book' },
      { title: 'SKT Yaklaşan Raf Alarmı', desc: 'Süt, şarküteri ve paketli ürünlerde son kullanma tarihi yaklaşan rafları anında gör.', icon: 'schedule' },
      { title: 'Tartılı & Hızlı Barkod Kasa', desc: 'Manav/şarküteri gramajlı ürünleri dokunmatik kasa modundan saniyeler içinde geç.', icon: 'point_of_sale' }
    ],
    allowedRoutes: ['/dashboard', '/sector-studio', '/pos', '/products', '/stock-movements', '/inventory-count', '/label-print', '/cari-accounts', '/purchase-orders', '/treasury', '/finance-movements', '/hub/finance-ops', '/invoices', '/reports', '/companies', '/profile']
  },
  {
    id: 'hirdavat-nalbur',
    name: 'Hırdavat & Nalbur',
    shortName: 'Hırdavat / Nalbur',
    tagline: 'Metre/Kg/Kutu çoklu birim dönüşümü, usta/şantiye emanet hesabı ve 3D raf yerleşimi.',
    icon: 'hardware',
    color: '#DC6F31',
    categoryGroup: 'Yapı & Teknik',
    customerTerm: 'Usta / Şantiye',
    sampleCompany: 'Anadolu Hırdavat & Nalburiye',
    commonModules: ['Dokunmatik POS', 'Ürünler & Barkod', '3D Depo & Raf', 'İrsaliye & Sevkiyat', 'Satın Alma', 'Çek / Senet', 'e-Fatura'],
    specificFeatures: [
      { title: 'Çoklu Birim & Kesim Hesabı', desc: 'Kutu → Adet, Rulo → Metre, Çuval → Kg dönüşümü ve otomatik fire/fiyat hesabı.', icon: 'straighten' },
      { title: 'Usta & Şantiye Emanet Takibi', desc: 'Şantiyeye giden malzeme, iade edilecek takım ve açık usta hesaplarını tek listede izle.', icon: 'construction' },
      { title: '3D Raf & Göz Bulucu', desc: 'Binlerce civata, vana ve el aletini 3 boyutlu depo maketinde raftan saniyesinde bul.', icon: 'view_in_ar' }
    ],
    allowedRoutes: ['/dashboard', '/sector-studio', '/pos', '/products', '/warehouses', '/stock-movements', '/inventory-count', '/hub/operations', '/label-print', '/sales-orders', '/purchase-orders', '/quotes', '/cari-accounts', '/treasury', '/finance-movements', '/checks-bills', '/hub/finance-ops', '/invoices', '/reports', '/companies', '/profile']
  },
  {
    id: 'oto-tamir-yedek',
    name: 'Oto Tamir & Yedek Parça',
    shortName: 'Oto Servis / Parça',
    tagline: 'Plaka ve şasi bazlı araç kabul, KM bakım geçmişi, OEM parça eşleştirme ve servis iş emri.',
    icon: 'directions_car',
    color: '#C55050',
    categoryGroup: 'Otomotiv',
    customerTerm: 'Araç Sahibi / Filo',
    sampleCompany: 'Bosphorus Oto Servis & Yedek Parça',
    commonModules: ['Hızlı Satış (POS)', 'Ürünler & 3D Depo', 'Servis & Garanti', 'Satın Alma', 'Cari Hesap', 'Banka & Kasa', 'e-Fatura'],
    specificFeatures: [
      { title: 'Plaka / Şasi Araç İş Emri', desc: 'Plaka, marka/model, giriş KM, arıza notu, kullanılan parça ve işçilik kalemlerini yönet.', icon: 'car_repair' },
      { title: 'OEM & Muadil Parça Kataloğu', desc: 'Orijinal parça koduna karşılık gelen muadil markaları, raf konumunu ve kâr marjını gör.', icon: 'settings' },
      { title: 'Periyodik Bakım Hatırlatma', desc: '10.000 km bakım, yağ değişimi ve muayene zamanı gelen araçları müşteriye bildir.', icon: 'notifications_active' }
    ],
    allowedRoutes: ['/dashboard', '/sector-studio', '/pos', '/products', '/warehouses', '/stock-movements', '/inventory-count', '/hub/after-sales', '/purchase-orders', '/quotes', '/cari-accounts', '/treasury', '/finance-movements', '/checks-bills', '/hub/finance-ops', '/invoices', '/reports', '/companies', '/profile']
  },
  {
    id: 'boya-insaat',
    name: 'Boya & İnşaat Malzemeleri',
    shortName: 'Boya / İnşaat',
    tagline: 'm²/kat boya metraj hesaplama, RAL/NCS renk karışım kodu ve şantiye hakediş sevkiyatı.',
    icon: 'format_paint',
    color: '#459BBE',
    categoryGroup: 'Yapı & Teknik',
    customerTerm: 'Müteahhit / Şantiye',
    sampleCompany: 'Ege Boya & Yapı Kimyasalları',
    commonModules: ['Ürünler & 3D Depo', 'Teklif & Sipariş', 'İrsaliye', 'Proje Maliyeti', 'Çek / Senet', 'Banka & Kasa', 'e-Fatura'],
    specificFeatures: [
      { title: 'm² & Kat Boya Metraj Motoru', desc: 'Duvar alanı, kat sayısı ve sarfiyat oranına göre gereken litre, kova adedi ve maliyeti hesapla.', icon: 'calculate' },
      { title: 'RAL / NCS Renk Reçete Arşivi', desc: 'Müşteri bazlı özel karışım renk kodlarını sakla; aynı ton tekrar istendiğinde hatasız üret.', icon: 'palette' },
      { title: 'Şantiye Kısmi Sevkiyat & Hakediş', desc: 'Proje bazlı gönderilen paletleri, kalan teslimatları ve dönemsel hakedişleri takip et.', icon: 'apartment' }
    ],
    allowedRoutes: ['/dashboard', '/sector-studio', '/pos', '/products', '/warehouses', '/stock-movements', '/hub/operations', '/sales-orders', '/purchase-orders', '/quotes', '/cari-accounts', '/treasury', '/finance-movements', '/checks-bills', '/hub/finance-ops', '/hub/enterprise', '/invoices', '/reports', '/companies', '/profile']
  },
  {
    id: 'hukuk-danismanlik',
    name: 'Hukuk & Danışmanlık Bürosu',
    shortName: 'Hukuk Bürosu',
    tagline: 'Müvekkil & dava dosyası, duruşma/kesin süre geri sayımı, saatlik vekalet ve masraf avansı.',
    icon: 'gavel',
    color: '#BC5FCF',
    categoryGroup: 'Hizmet & Meslek',
    customerTerm: 'Müvekkil',
    sampleCompany: 'Kaya & Ortakları Hukuk Bürosu',
    commonModules: ['Müvekkil Carileri', 'Banka & Kasa', 'Tahsilat Planı', 'Masraf & Giderler', 'Sözleşme & Evrak Kasası', 'e-Fatura / SMM'],
    specificFeatures: [
      { title: 'Dava & Müvekkil Dosya Takibi', desc: 'Esas No, mahkeme, karşı taraf ve duruşma / kesin süre geri sayım alarmlarını kaçırma.', icon: 'balance' },
      { title: 'Saatlik Vekalet & Efor Kaydı', desc: 'Avukat/danışman bazlı çalışılan saatleri otomatik vekalet ücretine ve makbuza dönüştür.', icon: 'timer' },
      { title: 'Masraf Avansı & Harç Hesabı', desc: 'Müvekkilden alınan yargılama/harç avanslarını dosya bazında düşerek şeffaf ekstre çıkar.', icon: 'account_balance' }
    ],
    allowedRoutes: ['/dashboard', '/sector-studio', '/cari-accounts', '/treasury', '/finance-movements', '/collection-plans', '/hub/finance-ops', '/hub/enterprise', '/invoices', '/chart-of-accounts', '/reports', '/document-scanner', '/companies', '/profile']
  },
  {
    id: 'kafe-restoran',
    name: 'Kafe & Restoran',
    shortName: 'Kafe / Restoran',
    tagline: 'İnteraktif masa planı, hızlı adisyon, mutfak sipariş ekranı ve porsiyon reçete maliyeti.',
    icon: 'restaurant',
    color: '#DC6F31',
    categoryGroup: 'Yeme-İçme',
    customerTerm: 'Masa / Misafir',
    sampleCompany: 'Roast & Co. Bistro Kafe',
    commonModules: ['Dokunmatik POS (Kasa Modu)', 'Ürünler & Stok', 'Stok Sayımı', 'Masraf & Gider', 'Vardiya & Puantaj', 'Banka & Kasa', 'e-Arşiv'],
    specificFeatures: [
      { title: 'Canlı Masa Planı & Adisyon', desc: 'Salon, bahçe ve teras masalarını tek bakışta gör; sipariş ekle, masa birleştir, hesabı böl.', icon: 'table_restaurant' },
      { title: 'Mutfak / Bar Hazırlık Akışı', desc: 'Siparişleri Bekliyor → Hazırlanıyor → Servise Hazır adımlarıyla anlık takip et.', icon: 'soup_kitchen' },
      { title: 'Porsiyon Maliyet & Fire Kontrolü', desc: 'Menü kalemlerinin gramaj maliyetini ve günlük gıda kâr marjını canlı izle.', icon: 'pie_chart' }
    ],
    allowedRoutes: ['/dashboard', '/sector-studio', '/pos', '/products', '/stock-movements', '/inventory-count', '/purchase-orders', '/cari-accounts', '/treasury', '/finance-movements', '/hub/finance-ops', '/hub/enterprise', '/invoices', '/reports', '/companies', '/profile']
  },
  {
    id: 'klinik-guzellik',
    name: 'Klinik, Kuaför & Randevu',
    shortName: 'Klinik / Randevu',
    tagline: 'Uzman bazlı randevu defteri, seans/paket hak takibi, danışan kartı ve prim hesaplama.',
    icon: 'event_available',
    color: '#BC5FCF',
    categoryGroup: 'Hizmet & Meslek',
    customerTerm: 'Danışan / Hasta',
    sampleCompany: 'Aura Estetik & Diş Kliniği',
    commonModules: ['Hızlı Tahsilat (POS)', 'Danışan Carileri', 'Sadakat & Kupon', 'Personel & Prim', 'Banka & Kasa', 'Masraf', 'e-Arşiv'],
    specificFeatures: [
      { title: 'Günlük Randevu Defteri', desc: 'Saat, uzman/doktor ve işlem bazlı randevu planla; geldi/tamamlandı durumunu tek tıkla güncelle.', icon: 'calendar_month' },
      { title: 'Seans & Paket Kalan Hak Takibi', desc: '6/10 seanslık bakım veya tedavi paketlerinden kullanılan ve kalan hakları otomatik düş.', icon: 'card_membership' },
      { title: 'Uzman Hakediş & Malzeme Sarfı', desc: 'İşlem bazlı uzman primini ve sarf ürün stok düşümünü eşzamanlı yönet.', icon: 'spa' }
    ],
    allowedRoutes: ['/dashboard', '/sector-studio', '/pos', '/products', '/cari-accounts', '/hub/commerce', '/treasury', '/finance-movements', '/hub/finance-ops', '/hub/enterprise', '/invoices', '/reports', '/companies', '/profile']
  },
  {
    id: 'tekstil-giyim',
    name: 'Tekstil, Giyim & Mağaza',
    shortName: 'Tekstil / Giyim',
    tagline: 'Renk × Beden (XS–XXL) stok matrisi, sezon/koleksiyon indirimi, barkod etiket ve çoklu kanal.',
    icon: 'checkroom',
    color: '#3D55B6',
    categoryGroup: 'Perakende',
    customerTerm: 'Müşteri',
    sampleCompany: 'ModaLine Giyim Mağazaları',
    commonModules: ['Dokunmatik POS', 'Ürünler & Stok', 'Etiket Bas', 'Fiyat & Kampanya', 'E-Ticaret & İade', 'Banka & Kasa', 'e-Arşiv'],
    specificFeatures: [
      { title: 'Renk × Beden Stok Matrisi', desc: 'Model bazlı XS–XXL beden ve renk kırılımını ızgara tablo üzerinde anında gör ve güncelle.', icon: 'grid_on' },
      { title: 'Sezon & Koleksiyon İndirimleri', desc: 'Yaz/Kış koleksiyonlarına toplu sezon sonu indirimi ve 2 al 1 öde kampanyası uygula.', icon: 'local_offer' },
      { title: 'Hızlı Değişim & Barkod Etiket', desc: 'Beden değişimlerini saniyeler içinde işle, raf/askı barkod etiketlerini toplu bas.', icon: 'qr_code_2' }
    ],
    allowedRoutes: ['/dashboard', '/sector-studio', '/pos', '/products', '/warehouses', '/stock-movements', '/inventory-count', '/label-print', '/hub/commerce', '/sales-orders', '/purchase-orders', '/cari-accounts', '/treasury', '/finance-movements', '/hub/finance-ops', '/invoices', '/reports', '/companies', '/profile']
  },
  {
    id: 'teknik-servis',
    name: 'Teknik Servis & Elektronik',
    shortName: 'Teknik Servis',
    tagline: 'IMEI/Seri no arıza kabul, garanti sorgulama, onarım aşama takibi ve yedek parça stoğu.',
    icon: 'build',
    color: '#459BBE',
    categoryGroup: 'Yapı & Teknik',
    customerTerm: 'Cihaz Sahibi',
    sampleCompany: 'TeknoFix Elektronik Servis',
    commonModules: ['Servis & Garanti', 'Ürünler & Yedek Parça', 'Hızlı Satış (POS)', 'Satın Alma', 'Cari Hesap', 'Banka & Kasa', 'e-Fatura'],
    specificFeatures: [
      { title: 'IMEI / Seri No Arıza Kabul', desc: 'Cihaz seri numarası, müşteri arıza beyanı ve garanti geçerliliği ile tek tıkla servis fişi aç.', icon: 'devices' },
      { title: '5 Aşamalı Onarım Akışı', desc: 'Kabul → Teşhis → Parça Bekliyor → Onarıldı → Teslim Edildi panosuyla tüm cihazları yönet.', icon: 'track_changes' },
      { title: 'Parça + İşçilik Teklif Onayı', desc: 'Onarım bedelini müşteriye WhatsApp/SMS özetiyle ilet, onay gelince faturaya dönüştür.', icon: 'verified' }
    ],
    allowedRoutes: ['/dashboard', '/sector-studio', '/pos', '/products', '/warehouses', '/stock-movements', '/hub/after-sales', '/purchase-orders', '/quotes', '/cari-accounts', '/treasury', '/finance-movements', '/hub/finance-ops', '/invoices', '/reports', '/companies', '/profile']
  },
  {
    id: 'toptan-dagitim',
    name: 'Toptan Dağıtım & Plasiyer',
    shortName: 'Toptan / Plasiyer',
    tagline: 'Bölge rut planı, saha plasiyer siparişi, B2B bayi portalı, çek/senet riski ve 3D depo.',
    icon: 'local_shipping',
    color: '#3D55B6',
    categoryGroup: 'Toptan & Üretim',
    customerTerm: 'Bayi / Toptan Cari',
    sampleCompany: 'Marmara Toptan Gıda & Dağıtım A.Ş.',
    commonModules: ['3D Depo & İrsaliye', 'Satış Siparişleri', 'B2B Bayi Portalı', 'Plasiyer Prim', 'Çek / Senet & Risk', 'Alıcı & Tedarikçi', 'e-Fatura'],
    specificFeatures: [
      { title: 'Bölge & Plasiyer Rut Planı', desc: 'Haftalık ziyaret günleri, plasiyer sipariş hedefleri ve araç yükleme kotalarını yönet.', icon: 'route' },
      { title: 'Bayi Kredi Limiti & Risk Radarı', desc: 'Açık bakiye ve çek riskini aşan bayiler için otomatik onay mekanizması çalıştır.', icon: 'shield' },
      { title: 'Çoklu Fiyat Listesi & İskonto', desc: 'VIP, A ve B grubu bayilere özel fiyat listeleri ve kademeli toplu alım iskontosu tanımla.', icon: 'sell' }
    ],
    allowedRoutes: ['/dashboard', '/sector-studio', '/products', '/warehouses', '/stock-movements', '/inventory-count', '/hub/operations', '/hub/commerce', '/sales-orders', '/purchase-orders', '/quotes', '/cari-accounts', '/treasury', '/finance-movements', '/collection-plans', '/checks-bills', '/hub/finance-ops', '/invoices', '/reports', '/companies', '/profile']
  },
  {
    id: 'uretim-atolye',
    name: 'Üretim & Atölye',
    shortName: 'Üretim / Atölye',
    tagline: 'Ürün ağacı (BOM), fason iş emri, hammadde fire simülasyonu, kalite kontrol ve 3D depo.',
    icon: 'precision_manufacturing',
    color: '#4E956A',
    categoryGroup: 'Toptan & Üretim',
    customerTerm: 'Müşteri / Fason Firma',
    sampleCompany: 'DemirMak Endüstriyel İmalat Ltd.',
    commonModules: ['Üretim BOM & Fason', '3D Depo & MRP', 'Kalite Kontrol', 'Satın Alma', 'Proje Maliyeti', 'Makine Bakım (CMMS)', 'e-Fatura'],
    specificFeatures: [
      { title: 'Hızlı Maliyet & Fire Simülatörü', desc: 'Hammadde, işçilik, enerji ve fire oranına göre birim imalat maliyetini ve hedef satış fiyatını gör.', icon: 'factory' },
      { title: 'Tezgâh & Fason İş Yükü Panosu', desc: 'CNC, kesim, kaynak ve dış fason atölyelerdeki aktif iş emirlerinin tamamlanma yüzdesini izle.', icon: 'engineering' },
      { title: 'Otomatik Hammadde İhtiyaç (MRP)', desc: 'Açık üretim siparişlerine göre eksik hammaddeyi hesapla ve tek tıkla tedarik talebi oluştur.', icon: 'inventory' }
    ],
    allowedRoutes: ['/dashboard', '/sector-studio', '/products', '/warehouses', '/stock-movements', '/inventory-count', '/hub/operations', '/hub/after-sales', '/sales-orders', '/purchase-orders', '/quotes', '/cari-accounts', '/treasury', '/finance-movements', '/checks-bills', '/hub/finance-ops', '/hub/enterprise', '/invoices', '/reports', '/companies', '/profile']
  },
  {
    id: 'eticaret-pazaryeri',
    name: 'E-Ticaret & Pazaryeri',
    shortName: 'E-Ticaret',
    tagline: 'Trendyol, Hepsiburada, N11 ve Amazon sipariş havuzu, komisyon/kargo net kâr ve iade merkezi.',
    icon: 'storefront',
    color: '#459BBE',
    categoryGroup: 'Perakende',
    customerTerm: 'Online Müşteri',
    sampleCompany: 'NovaStore Çok Kanallı Ticaret',
    commonModules: ['E-Ticaret & İade', 'Komisyon Simülatörü', 'Ürünler & 3D Depo', 'Kargo Takip', 'Satış Siparişleri', 'Banka & Kasa', 'e-Arşiv'],
    specificFeatures: [
      { title: 'Çok Kanallı Sipariş Havuzu', desc: 'Trendyol, Hepsiburada, N11 ve web siparişlerini tek ekranda topla, kargoya hazırlığını izle.', icon: 'shopping_bag' },
      { title: 'Komisyon & Kargo Net Kâr Hesabı', desc: 'Pazaryeri komisyonu, kargo baremi ve iade payı düştükten sonra sipariş başı gerçek net kârı gör.', icon: 'trending_up' },
      { title: 'Paket / Set (Bundle) & Depo Toplama', desc: 'Çoklu ürün setlerinin stoklarını otomatik senkronize et, 3D depoda toplama rotasını hızlandır.', icon: 'widgets' }
    ],
    allowedRoutes: ['/dashboard', '/sector-studio', '/products', '/warehouses', '/stock-movements', '/inventory-count', '/hub/operations', '/hub/commerce', '/hub/after-sales', '/sales-orders', '/purchase-orders', '/cari-accounts', '/treasury', '/finance-movements', '/hub/finance-ops', '/invoices', '/reports', '/companies', '/profile']
  }
];

@Injectable({
  providedIn: 'root'
})
export class SectorProfileService {
  readonly allProfile = FULL_DEMO_PROFILE;
  readonly sectors = SECTOR_PROFILES;
  readonly moduleCatalog = ERP_MODULE_CATALOG;

  private readonly activeSectorSignal = signal<SectorId>(this.loadInitialSector());
  private readonly workspaceConfigSignal = signal<WorkspaceSetupConfig>(this.loadWorkspaceConfig());

  readonly activeSectorId = this.activeSectorSignal.asReadonly();
  readonly workspaceConfig = this.workspaceConfigSignal.asReadonly();

  readonly activeProfile = computed<SectorProfile>(() => {
    const id = this.activeSectorSignal();
    if (id === 'all') return this.allProfile;
    return this.sectors.find(s => s.id === id) ?? this.allProfile;
  });

  readonly isFullDemo = computed(() =>
    this.activeSectorSignal() === 'all' && this.workspaceConfigSignal().enabledModules === null
  );

  readonly effectiveEnabledModules = computed<Set<ModuleKey>>(() => {
    const custom = this.workspaceConfigSignal().enabledModules;
    if (custom !== null) {
      return new Set<ModuleKey>(custom);
    }
    return new Set<ModuleKey>(this.getDefaultModulesForSector(this.activeSectorSignal()));
  });

  getDefaultModulesForSector(id: SectorId): ModuleKey[] {
    if (id === 'all') {
      return this.moduleCatalog.map(m => m.key);
    }
    const profile = this.sectors.find(s => s.id === id);
    if (!profile || profile.allowedRoutes === '*') {
      return this.moduleCatalog.map(m => m.key);
    }
    const routes = profile.allowedRoutes;
    return this.moduleCatalog
      .filter(mod =>
        mod.core ||
        mod.routes.some(r => routes.some(ar => r === ar || r.startsWith(ar + '/') || ar.startsWith(r + '/')))
      )
      .map(m => m.key);
  }

  isModuleEnabled(key: ModuleKey): boolean {
    return this.effectiveEnabledModules().has(key);
  }

  setSector(id: SectorId, resetCustomModules = true): void {
    const valid = id === 'all' || this.sectors.some(s => s.id === id);
    const next: SectorId = valid ? id : 'all';
    this.activeSectorSignal.set(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Storage unavailable (private browsing/SSR)
    }
    if (resetCustomModules) {
      this.patchWorkspaceConfig({ enabledModules: null });
    }
  }

  resetToFullDemo(): void {
    this.setSector('all', true);
    this.patchWorkspaceConfig({
      companyName: 'Multifo Demo İşletme A.Ş.',
      enabledModules: null,
      setupCompleted: false
    });
  }

  toggleModule(key: ModuleKey): void {
    const current = new Set(this.effectiveEnabledModules());
    if (current.has(key)) current.delete(key);
    else current.add(key);
    this.patchWorkspaceConfig({ enabledModules: Array.from(current) });
  }

  completeWorkspaceSetup(sectorId: SectorId, config: Partial<WorkspaceSetupConfig>): void {
    const nextSector: SectorId = sectorId === 'all' || this.sectors.some(s => s.id === sectorId) ? sectorId : 'bakkal-market';
    this.activeSectorSignal.set(nextSector);
    try {
      localStorage.setItem(STORAGE_KEY, nextSector);
    } catch {
      // ignore
    }
    this.patchWorkspaceConfig({
      ...config,
      setupCompleted: true,
      onboardingBannerDismissed: false
    });
  }

  toggleOnboardingStep(stepId: string): void {
    const cur = this.workspaceConfigSignal().completedOnboardingSteps;
    const next = cur.includes(stepId) ? cur.filter(x => x !== stepId) : [...cur, stepId];
    this.patchWorkspaceConfig({ completedOnboardingSteps: next });
  }

  dismissOnboardingBanner(): void {
    this.patchWorkspaceConfig({ onboardingBannerDismissed: true });
  }

  getProfileById(id: string | null | undefined): SectorProfile | null {
    if (!id) return null;
    if (id === 'all') return this.allProfile;
    return this.sectors.find(s => s.id === id) ?? null;
  }

  isRouteEnabled(route: string): boolean {
    const cleanRoute = route.split('?')[0];
    if (
      cleanRoute === '/dashboard' ||
      cleanRoute === '/sector-studio' ||
      cleanRoute === '/profile' ||
      cleanRoute === '/setup'
    ) {
      return true;
    }

    const customModules = this.workspaceConfigSignal().enabledModules;
    if (customModules !== null) {
      const enabledSet = new Set(customModules);
      const ownerMod = this.moduleCatalog.find(mod =>
        mod.routes.some(prefix => cleanRoute === prefix || cleanRoute.startsWith(prefix + '/'))
      );
      return ownerMod ? enabledSet.has(ownerMod.key) : true;
    }

    const profile = this.activeProfile();
    if (profile.allowedRoutes === '*') return true;
    return profile.allowedRoutes.some(prefix =>
      cleanRoute === prefix || cleanRoute.startsWith(prefix + '/')
    );
  }

  private patchWorkspaceConfig(patch: Partial<WorkspaceSetupConfig>): void {
    const next: WorkspaceSetupConfig = { ...this.workspaceConfigSignal(), ...patch };
    this.workspaceConfigSignal.set(next);
    try {
      localStorage.setItem(WORKSPACE_CONFIG_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  private loadInitialSector(): SectorId {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as SectorId | null;
      if (saved && (saved === 'all' || SECTOR_PROFILES.some(s => s.id === saved))) {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'all';
  }

  private loadWorkspaceConfig(): WorkspaceSetupConfig {
    try {
      const raw = localStorage.getItem(WORKSPACE_CONFIG_KEY);
      if (raw) {
        return { ...DEFAULT_WORKSPACE_CONFIG, ...(JSON.parse(raw) as Partial<WorkspaceSetupConfig>) };
      }
    } catch {
      // ignore
    }
    return { ...DEFAULT_WORKSPACE_CONFIG };
  }
}
