import { Injectable, signal } from '@angular/core';

export interface VeresiyeEntry {
  id: string;
  customer: string;
  phone: string;
  lastNote: string;
  balance: number;
  creditLimit: number;
  updatedAt: string;
}

export interface SktShelfAlert {
  id: string;
  product: string;
  shelf: string;
  daysLeft: number;
  qty: number;
  unitCost: number;
  discounted: boolean;
  writtenOff: boolean;
}

export interface EmanetRecord {
  id: string;
  craftsman: string;
  site: string;
  item: string;
  qty: string;
  deposit: number;
  dailyRent: number;
  daysOut: number;
  status: 'Şantiyede' | 'İade Alındı' | 'Faturalandı';
}

export interface AutoChecklist {
  fren: boolean;
  lastik: boolean;
  aku: boolean;
  yag: boolean;
  klima: boolean;
  aydinlatma: boolean;
}

export interface AutoJobOrder {
  id: string;
  plate: string;
  vehicle: string;
  km: number;
  nextServiceKm: number;
  owner: string;
  phone: string;
  technician: string;
  issue: string;
  partsCost: number;
  laborCost: number;
  techCommissionPct: number;
  checklist: AutoChecklist;
  stage: 'Kabul' | 'Lifte Alındı' | 'Parça Bekliyor' | 'Hazır' | 'Teslim';
}

export interface PaintFormula {
  id: string;
  customer: string;
  project: string;
  ralCode: string;
  colorHex: string;
  baseType: string;
  liters: number;
}

export interface SiteDeliveryRecord {
  id: string;
  siteName: string;
  contractor: string;
  totalPallets: number;
  deliveredPallets: number;
  contractAmount: number;
}

export interface LegalCaseFile {
  id: string;
  caseNo: string;
  client: string;
  court: string;
  subject: string;
  hearingDate: string;
  daysLeft: number;
  deadlineNote: string;
  advanceAmount: number;
  spentExpense: number;
  hoursLogged: number;
  hourlyRate: number;
}

export interface CafeTable {
  id: string;
  name: string;
  zone: 'Salon' | 'Bahçe' | 'Teras';
  status: 'Boş' | 'Dolu' | 'Hesap İstedi';
  items: { name: string; qty: number; price: number }[];
}

export interface KitchenOrder {
  id: string;
  tableName: string;
  item: string;
  qty: number;
  createdAt: string;
  status: 'Bekliyor' | 'Hazırlanıyor' | 'Servise Hazır';
}

export interface ClinicAppointment {
  id: string;
  time: string;
  client: string;
  phone: string;
  specialist: string;
  service: string;
  fee: number;
  commissionPct: number;
  remainingSessions: number;
  totalSessions: number;
  anamnesisNote: string;
  status: 'Bekliyor' | 'Geldi' | 'İşlemde' | 'Tamamlandı';
}

export interface TextileMatrixRow {
  id: string;
  sku: string;
  model: string;
  color: string;
  colorHex: string;
  price: number;
  sizes: { XS: number; S: number; M: number; L: number; XL: number; XXL: number };
}

export interface GiftVoucher {
  id: string;
  code: string;
  customer: string;
  amount: number;
  used: boolean;
  createdAt: string;
}

export interface TechRepairTicket {
  id: string;
  imei: string;
  device: string;
  customer: string;
  phone: string;
  technician: string;
  issue: string;
  warranty: boolean;
  partCost: number;
  estimate: number;
  stage: 'Kabul' | 'Teşhis' | 'Parça Bekliyor' | 'Hazır' | 'Teslim';
}

export interface WholesaleRoute {
  id: string;
  rep: string;
  region: string;
  visitDay: string;
  stopsPlanned: number;
  stopsDone: number;
  targetAmount: number;
  achievedAmount: number;
  collectedCash: number;
  collectedCheck: number;
  palletDepositCount: number;
}

export interface WorkshopJob {
  id: string;
  orderNo: string;
  product: string;
  station: string;
  qty: number;
  progress: number;
  dueDate: string;
  qcStatus: 'Bekliyor' | 'Geçti' | 'Revizyon';
}

export interface MarketplaceOrder {
  id: string;
  orderNo: string;
  channel: 'Trendyol' | 'Hepsiburada' | 'N11' | 'Amazon';
  product: string;
  sku: string;
  shelf: string;
  salePrice: number;
  costPrice: number;
  commissionPct: number;
  shippingCost: number;
  status: 'Yeni' | 'Paketlendi' | 'Kargoda' | 'İade';
}

export interface SectorStudioState {
  veresiye: VeresiyeEntry[];
  sktAlerts: SktShelfAlert[];
  emanetler: EmanetRecord[];
  autoJobs: AutoJobOrder[];
  paintFormulas: PaintFormula[];
  siteDeliveries: SiteDeliveryRecord[];
  legalCases: LegalCaseFile[];
  cafeTables: CafeTable[];
  kitchenOrders: KitchenOrder[];
  appointments: ClinicAppointment[];
  textileMatrix: TextileMatrixRow[];
  giftVouchers: GiftVoucher[];
  techTickets: TechRepairTicket[];
  wholesaleRoutes: WholesaleRoute[];
  workshopJobs: WorkshopJob[];
  marketplaceOrders: MarketplaceOrder[];
}

export interface Ean13ScaleResult {
  valid: boolean;
  pluCode: string;
  productName: string;
  weightKg: number;
  unitPrice: number;
  totalPrice: number;
}

export interface EsmmCalculation {
  grossFee: number;
  withholdingTax: number;
  netBeforeVat: number;
  vatAmount: number;
  totalCollectible: number;
}

const STORAGE_KEY = 'multifo_sector_studio_v2';

const AUTO_STAGES: AutoJobOrder['stage'][] = ['Kabul', 'Lifte Alındı', 'Parça Bekliyor', 'Hazır', 'Teslim'];
const TECH_STAGES: TechRepairTicket['stage'][] = ['Kabul', 'Teşhis', 'Parça Bekliyor', 'Hazır', 'Teslim'];
const APPT_STAGES: ClinicAppointment['status'][] = ['Bekliyor', 'Geldi', 'İşlemde', 'Tamamlandı'];
const KDS_STAGES: KitchenOrder['status'][] = ['Bekliyor', 'Hazırlanıyor', 'Servise Hazır'];
const QC_STAGES: WorkshopJob['qcStatus'][] = ['Bekliyor', 'Geçti', 'Revizyon'];

const DEFAULT_CHECKLIST: AutoChecklist = {
  fren: true,
  lastik: true,
  aku: true,
  yag: false,
  klima: true,
  aydinlatma: true
};

const SCALE_PLU_MAP: Record<string, { name: string; pricePerKg: number }> = {
  '00101': { name: 'Salkım Domates (Manav)', pricePerKg: 54.9 },
  '00102': { name: 'Eski Kaşar Peyniri (Şarküteri)', pricePerKg: 385 },
  '00103': { name: 'Dana Kıyma (Kasap)', pricePerKg: 620 },
  '00104': { name: 'Antep Fıstığı Kavrulmuş (Kuruyemiş)', pricePerKg: 890 },
  '00105': { name: 'Gemlik Siyah Zeytin (Şarküteri)', pricePerKg: 295 }
};

function createDefaultState(): SectorStudioState {
  return {
    veresiye: [
      { id: 'v1', customer: 'Mehmet Çelik (Daire 4)', phone: '0532 411 22 09', lastNote: '2x Süt, Ekmek, Peynir', balance: 1480, creditLimit: 3000, updatedAt: 'Bugün 11:20' },
      { id: 'v2', customer: 'Ayşe Karahan', phone: '0544 820 14 55', lastNote: '5L Ayçiçek Yağı + Deterjan', balance: 920, creditLimit: 2000, updatedAt: 'Dün 18:45' },
      { id: 'v3', customer: 'Kaya İnşaat Şantiye Çay Ocağı', phone: '0533 610 90 12', lastNote: 'Çay, Şeker, Karton Bardak', balance: 4350, creditLimit: 4000, updatedAt: '15.12.2026' }
    ],
    sktAlerts: [
      { id: 's1', product: 'Günlük Tam Yağlı Süt 1L', shelf: 'Soğuk Dolap A2', daysLeft: 2, qty: 14, unitCost: 34, discounted: false, writtenOff: false },
      { id: 's2', product: 'Kaşar Peyniri 600g', shelf: 'Şarküteri B1', daysLeft: 5, qty: 8, unitCost: 165, discounted: false, writtenOff: false },
      { id: 's3', product: 'Kefir Doğal 1L', shelf: 'Soğuk Dolap A1', daysLeft: 1, qty: 6, unitCost: 48, discounted: true, writtenOff: false }
    ],
    emanetler: [
      { id: 'e1', craftsman: 'Hasan Usta (Tesisat)', site: 'Kartal Blok B', item: 'PPRC Kaynak Makinesi + 40m Boru', qty: '1 Set + 40m', deposit: 1500, dailyRent: 250, daysOut: 4, status: 'Şantiyede' },
      { id: 'e2', craftsman: 'Murat Elektrik', site: 'Kadıköy Ofis Tadilat', item: '3x2.5 NYM Kablo Rulo', qty: '2 Rulo (200m)', deposit: 0, dailyRent: 0, daysOut: 2, status: 'Şantiyede' },
      { id: 'e3', craftsman: 'Demir Yapı Ekibi', site: 'Ataşehir Villa', item: 'Hilti Kırıcı Delici TE-7', qty: '1 Adet', deposit: 3000, dailyRent: 450, daysOut: 3, status: 'İade Alındı' }
    ],
    autoJobs: [
      {
        id: 'aj1', plate: '34 MLF 428', vehicle: 'VW Passat 1.6 TDI', km: 142500, nextServiceKm: 150000,
        owner: 'Emre Yıldız', phone: '0532 511 40 28', technician: 'Mustafa Usta',
        issue: 'Triger Seti + 10.000 Bakım', partsCost: 8900, laborCost: 4500, techCommissionPct: 15,
        checklist: { fren: true, lastik: true, aku: true, yag: false, klima: true, aydinlatma: true },
        stage: 'Lifte Alındı'
      },
      {
        id: 'aj2', plate: '06 TRK 901', vehicle: 'Ford Transit 350L', km: 218400, nextServiceKm: 220000,
        owner: 'Marmara Lojistik', phone: '0533 901 77 12', technician: 'Kadir Usta',
        issue: 'Ön Disk & Balata + Rot Ayarı', partsCost: 6200, laborCost: 2800, techCommissionPct: 12,
        checklist: { fren: false, lastik: false, aku: true, yag: true, klima: true, aydinlatma: true },
        stage: 'Parça Bekliyor'
      },
      {
        id: 'aj3', plate: '35 EGE 114', vehicle: 'Renault Megane 1.5 dCi', km: 89200, nextServiceKm: 90000,
        owner: 'Selin Arslan', phone: '0542 334 11 40', technician: 'Mustafa Usta',
        issue: 'Enjektör Temizliği + Yağ/Filtre', partsCost: 3400, laborCost: 2200, techCommissionPct: 15,
        checklist: { fren: true, lastik: true, aku: true, yag: true, klima: true, aydinlatma: true },
        stage: 'Hazır'
      }
    ],
    paintFormulas: [
      { id: 'pf1', customer: 'Ege Konut A.Ş.', project: 'Moda Residence B Blok', ralCode: 'RAL 7016 Antrasit', colorHex: '#383E42', baseType: 'Silikonlu Dış Cephe', liters: 180 },
      { id: 'pf2', customer: 'Mimar Deniz Studio', project: 'Etiler Showroom', ralCode: 'NCS S 1005-Y20R Kum', colorHex: '#DFD7C8', baseType: 'Mat İpek İç Cephe', liters: 60 },
      { id: 'pf3', customer: 'Kuzey Fabrika', project: 'Depo Zemin Çizgi', ralCode: 'RAL 1023 Trafik Sarısı', colorHex: '#F7B500', baseType: 'Epoksi Çift Bileşenli', liters: 45 }
    ],
    siteDeliveries: [
      { id: 'sd1', siteName: 'Moda Residence B Blok', contractor: 'Ege Konut A.Ş.', totalPallets: 24, deliveredPallets: 16, contractAmount: 420000 },
      { id: 'sd2', siteName: 'Kurtköy Lojistik Depo', contractor: 'Kuzey İnşaat Ltd.', totalPallets: 40, deliveredPallets: 22, contractAmount: 685000 }
    ],
    legalCases: [
      {
        id: 'lc1', caseNo: '2026/418 E.', client: 'Atlas Lojistik A.Ş.', court: 'İstanbul 7. Asliye Ticaret',
        subject: 'Cari Alacak & İtirazın İptali', hearingDate: '24.12.2026', daysLeft: 7,
        deadlineNote: 'Bilirkişi raporuna beyan süresi', advanceAmount: 25000, spentExpense: 9400, hoursLogged: 14, hourlyRate: 3500
      },
      {
        id: 'lc2', caseNo: '2026/1129 E.', client: 'Vega Teknoloji Ltd.', court: 'Ankara 3. Fikri ve Sınai Haklar',
        subject: 'Marka Tecavüzünün Önlenmesi', hearingDate: '09.01.2027', daysLeft: 23,
        deadlineNote: 'Delil listesi sunumu', advanceAmount: 18000, spentExpense: 6200, hoursLogged: 9, hourlyRate: 4000
      },
      {
        id: 'lc3', caseNo: '2026/892 E.', client: 'Kemal Özdemir', court: 'İstanbul 12. İş Mahkemesi',
        subject: 'Kıdem & Fazla Mesai Alacağı', hearingDate: '21.12.2026', daysLeft: 4,
        deadlineNote: 'KESİN SÜRE: İstinaf dilekçesi son 4 gün!', advanceAmount: 12000, spentExpense: 4100, hoursLogged: 6, hourlyRate: 2800
      }
    ],
    cafeTables: [
      { id: 't1', name: 'Masa 01', zone: 'Salon', status: 'Dolu', items: [{ name: 'Flat White', qty: 2, price: 135 }, { name: 'Tereyağlı Kruvasan', qty: 1, price: 110 }] },
      { id: 't2', name: 'Masa 02', zone: 'Salon', status: 'Boş', items: [] },
      { id: 't3', name: 'Masa 03', zone: 'Bahçe', status: 'Hesap İstedi', items: [{ name: 'Trüflü Burger', qty: 2, price: 340 }, { name: 'Ev Yapımı Limonata', qty: 2, price: 95 }] },
      { id: 't4', name: 'Masa 04', zone: 'Bahçe', status: 'Dolu', items: [{ name: 'Türk Kahvesi', qty: 3, price: 85 }, { name: 'San Sebastian', qty: 2, price: 195 }] },
      { id: 't5', name: 'Masa 05', zone: 'Teras', status: 'Boş', items: [] },
      { id: 't6', name: 'Masa 06', zone: 'Teras', status: 'Dolu', items: [{ name: 'Iced Americano', qty: 2, price: 120 }] }
    ],
    kitchenOrders: [
      { id: 'ko1', tableName: 'Masa 01', item: 'Flat White', qty: 2, createdAt: '14:12', status: 'Hazırlanıyor' },
      { id: 'ko2', tableName: 'Masa 03', item: 'Trüflü Burger', qty: 2, createdAt: '14:05', status: 'Servise Hazır' },
      { id: 'ko3', tableName: 'Masa 04', item: 'San Sebastian', qty: 2, createdAt: '14:18', status: 'Bekliyor' }
    ],
    appointments: [
      {
        id: 'ap1', time: '10:30', client: 'Zeynep Acar', phone: '0532 710 44 21',
        specialist: 'Uzm. Elif Korkmaz', service: 'Cilt Bakımı (Hydra)', fee: 2200, commissionPct: 20,
        remainingSessions: 4, totalSessions: 6, anamnesisNote: 'Hassas cilt — alkolsüz tonik kullanılacak.', status: 'İşlemde'
      },
      {
        id: 'ap2', time: '11:45', client: 'Burak Şahin', phone: '0535 290 88 10',
        specialist: 'Dt. Caner Aydın', service: 'Diş Taşı & Kontrol', fee: 1850, commissionPct: 25,
        remainingSessions: 1, totalSessions: 2, anamnesisNote: 'Penisilin alerjisi yok; kontrol röntgeni planlı.', status: 'Geldi'
      },
      {
        id: 'ap3', time: '14:00', client: 'Merve Koç', phone: '0541 612 90 33',
        specialist: 'Uzm. Elif Korkmaz', service: 'Lazer Paket — 5. Seans', fee: 1600, commissionPct: 20,
        remainingSessions: 3, totalSessions: 8, anamnesisNote: '4. seans sonrası reaksiyon görülmedi.', status: 'Bekliyor'
      }
    ],
    textileMatrix: [
      { id: 'tm1', sku: 'ML-C01', model: 'Oversize Pamuklu Hoodie', color: 'Gece Siyahı', colorHex: '#1F2430', price: 1290, sizes: { XS: 4, S: 12, M: 18, L: 9, XL: 3, XXL: 0 } },
      { id: 'tm2', sku: 'ML-C02', model: 'Keten Gömlek Slim', color: 'Taş Beji', colorHex: '#D8CFC0', price: 980, sizes: { XS: 2, S: 8, M: 14, L: 11, XL: 6, XXL: 2 } },
      { id: 'tm3', sku: 'ML-C03', model: 'Denim Ceket Vintage', color: 'İndigo Mavi', colorHex: '#3D55B6', price: 1850, sizes: { XS: 0, S: 5, M: 7, L: 4, XL: 2, XXL: 1 } }
    ],
    giftVouchers: [
      { id: 'gv1', code: 'MLF-HEDIYE-8421', customer: 'Selin Y.', amount: 1500, used: false, createdAt: '16.12.2026' },
      { id: 'gv2', code: 'MLF-DEG-3910', customer: 'Murat K.', amount: 980, used: true, createdAt: '12.12.2026' }
    ],
    techTickets: [
      { id: 'tt1', imei: '354892104829104', device: 'iPhone 15 Pro 256GB', customer: 'Ozan Demir', phone: '0532 800 12 44', technician: 'Kerem T.', issue: 'Ekran Kırığı + FaceID Kontrolü', warranty: false, partCost: 5900, estimate: 9800, stage: 'Teşhis' },
      { id: 'tt2', imei: 'SN-MBP24-8821', device: 'MacBook Pro M3 14"', customer: 'Piksel Medya', phone: '0212 440 19 00', technician: 'Barış E.', issue: 'USB-C Şarj Entegresi Arızası', warranty: true, partCost: 1100, estimate: 0, stage: 'Parça Bekliyor' },
      { id: 'tt3', imei: 'SN-DYS-55190', device: 'Dyson V15 Detect', customer: 'Nalan Öztürk', phone: '0544 318 72 91', technician: 'Kerem T.', issue: 'Tetik Mekanizması & Batarya', warranty: false, partCost: 1450, estimate: 3250, stage: 'Hazır' }
    ],
    wholesaleRoutes: [
      { id: 'wr1', rep: 'Serkan Yavuz', region: 'Anadolu Yakası — Kartal / Pendik', visitDay: 'Salı & Perşembe', stopsPlanned: 14, stopsDone: 11, targetAmount: 185000, achievedAmount: 162400, collectedCash: 42500, collectedCheck: 65000, palletDepositCount: 18 },
      { id: 'wr2', rep: 'Derya Kılıç', region: 'Avrupa — İkitelli / Başakşehir', visitDay: 'Pazartesi & Çarşamba', stopsPlanned: 18, stopsDone: 16, targetAmount: 240000, achievedAmount: 254800, collectedCash: 78200, collectedCheck: 110000, palletDepositCount: 26 },
      { id: 'wr3', rep: 'Hakan Güneş', region: 'Kocaeli — Gebze OSB', visitDay: 'Cuma', stopsPlanned: 10, stopsDone: 6, targetAmount: 150000, achievedAmount: 98500, collectedCash: 29000, collectedCheck: 35000, palletDepositCount: 12 }
    ],
    workshopJobs: [
      { id: 'wj1', orderNo: 'IE-2026-304', product: 'Paslanmaz Pano Kasası 80x60', station: 'CNC Lazer & Abkant', qty: 45, progress: 70, dueDate: '20.12.2026', qcStatus: 'Bekliyor' },
      { id: 'wj2', orderNo: 'IE-2026-309', product: 'Endüstriyel Raf Ayak Profili', station: 'Kaynak Hattı #2', qty: 120, progress: 40, dueDate: '22.12.2026', qcStatus: 'Bekliyor' },
      { id: 'wj3', orderNo: 'IE-2026-312', product: 'Elektrostatik Boya — RAL 7016', station: 'Fason Boyahane', qty: 45, progress: 100, dueDate: '24.12.2026', qcStatus: 'Geçti' }
    ],
    marketplaceOrders: [
      { id: 'mo1', orderNo: 'TY-98412051', channel: 'Trendyol', product: 'Kablosuz Barkod Okuyucu Pro', sku: 'BRK-204', shelf: 'A1-G2', salePrice: 1890, costPrice: 1050, commissionPct: 18, shippingCost: 85, status: 'Yeni' },
      { id: 'mo2', orderNo: 'HB-44109283', channel: 'Hepsiburada', product: 'Termal Fiş Yazıcı 80mm USB+BT', sku: 'YAZ-080', shelf: 'B2-G1', salePrice: 2450, costPrice: 1420, commissionPct: 16, shippingCost: 92, status: 'Paketlendi' },
      { id: 'mo3', orderNo: 'AMZ-7721904', channel: 'Amazon', product: 'Akıllı Raf Etiketi 10lu Paket', sku: 'ETK-010', shelf: 'A3-G4', salePrice: 1250, costPrice: 640, commissionPct: 14, shippingCost: 78, status: 'Yeni' },
      { id: 'mo4', orderNo: 'N11-3091842', channel: 'N11', product: 'Endüstriyel El Terminali Kılıfı', sku: 'KLF-019', shelf: 'C1-G3', salePrice: 540, costPrice: 210, commissionPct: 15, shippingCost: 69, status: 'Kargoda' },
      { id: 'mo5', orderNo: 'TY-98410012', channel: 'Trendyol', product: 'Masaüstü Barkod Standı', sku: 'STD-004', shelf: 'A2-G1', salePrice: 490, costPrice: 240, commissionPct: 18, shippingCost: 79, status: 'İade' }
    ]
  };
}

@Injectable({
  providedIn: 'root'
})
export class SectorStudioService {
  readonly state = signal<SectorStudioState>(this.load());

  private persist(next: SectorStudioState): void {
    this.state.set(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }

  private load(): SectorStudioState {
    const defaults = createDefaultState();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SectorStudioState>;
        return { ...defaults, ...parsed };
      }
    } catch {
      // ignore invalid JSON
    }
    return defaults;
  }

  // =======================================================
  // 1. BAKKAL & MARKET
  // =======================================================
  addVeresiyeCustomer(customer: string, phone: string, note: string, amount: number, creditLimit = 2500): void {
    const clean = customer.trim();
    if (!clean || amount < 0) return;
    const cur = this.state();
    const entry: VeresiyeEntry = {
      id: 'v-' + Date.now(),
      customer: clean,
      phone: phone.trim() || '—',
      lastNote: note.trim() || 'Açılış bakiyesi',
      balance: Math.round(amount * 100) / 100,
      creditLimit: Math.max(500, Number(creditLimit) || 2500),
      updatedAt: 'Şimdi'
    };
    this.persist({ ...cur, veresiye: [entry, ...cur.veresiye] });
  }

  adjustVeresiye(id: string, delta: number, note?: string): void {
    const cur = this.state();
    this.persist({
      ...cur,
      veresiye: cur.veresiye.map(v =>
        v.id === id
          ? {
              ...v,
              balance: Math.max(0, Math.round((v.balance + delta) * 100) / 100),
              lastNote: note || v.lastNote,
              updatedAt: 'Şimdi'
            }
          : v
      )
    });
  }

  clearVeresiye(id: string): void {
    const cur = this.state();
    this.persist({
      ...cur,
      veresiye: cur.veresiye.map(v =>
        v.id === id ? { ...v, balance: 0, lastNote: 'Tam tahsilat kapatıldı', updatedAt: 'Şimdi' } : v
      )
    });
  }

  /** POS "Veresiye" satışını doğrudan Mahalle Veresiye Defterine senkronize eder */
  recordPosVeresiyeSale(customerName: string, itemsSummary: string, amount: number): void {
    const clean = (customerName || 'Perakende Müşteri').trim();
    if (amount <= 0) return;
    const cur = this.state();
    const match = cur.veresiye.find(v => v.customer.toLowerCase() === clean.toLowerCase());
    if (match) {
      this.adjustVeresiye(match.id, amount, `POS Satış: ${itemsSummary}`);
    } else {
      this.addVeresiyeCustomer(clean, '—', `POS Satış: ${itemsSummary}`, amount, Math.max(2500, Math.ceil(amount * 2)));
    }
  }

  toggleSktDiscount(id: string): void {
    const cur = this.state();
    this.persist({
      ...cur,
      sktAlerts: cur.sktAlerts.map(a => a.id === id ? { ...a, discounted: !a.discounted } : a)
    });
  }

  writeOffSktWaste(id: string): void {
    const cur = this.state();
    this.persist({
      ...cur,
      sktAlerts: cur.sktAlerts.map(a => a.id === id ? { ...a, writtenOff: true } : a)
    });
  }

  /** EAN-13 tartılı barkod çözücü (28/29 + 5 hane PLU + 5 hane gram + 1 kontrol hanesi) */
  decodeEan13ScaleBarcode(barcode: string): Ean13ScaleResult {
    const digits = (barcode || '').replace(/\D/g, '');
    if (digits.length !== 13 || (!digits.startsWith('28') && !digits.startsWith('29'))) {
      return { valid: false, pluCode: '', productName: 'Geçersiz tartılı barkod (28/29 ile başlayan 13 hane girin)', weightKg: 0, unitPrice: 0, totalPrice: 0 };
    }
    const pluCode = digits.slice(2, 7);
    const grams = parseInt(digits.slice(7, 12), 10);
    const weightKg = Math.round((grams / 1000) * 1000) / 1000;
    const item = SCALE_PLU_MAP[pluCode] ?? { name: `Tartılı Ürün #${pluCode}`, pricePerKg: 145 };
    const totalPrice = Math.round(weightKg * item.pricePerKg * 100) / 100;
    return { valid: true, pluCode, productName: item.name, weightKg, unitPrice: item.pricePerKg, totalPrice };
  }

  // =======================================================
  // 2. HIRDAVAT & NALBUR
  // =======================================================
  addEmanet(craftsman: string, site: string, item: string, qty: string, deposit = 0, dailyRent = 0): void {
    if (!craftsman.trim() || !item.trim()) return;
    const cur = this.state();
    const next: EmanetRecord = {
      id: 'e-' + Date.now(),
      craftsman: craftsman.trim(),
      site: site.trim() || 'Genel Şantiye',
      item: item.trim(),
      qty: qty.trim() || '1 Adet',
      deposit: Math.max(0, Number(deposit) || 0),
      dailyRent: Math.max(0, Number(dailyRent) || 0),
      daysOut: 1,
      status: 'Şantiyede'
    };
    this.persist({ ...cur, emanetler: [next, ...cur.emanetler] });
  }

  setEmanetStatus(id: string, status: EmanetRecord['status']): void {
    const cur = this.state();
    this.persist({
      ...cur,
      emanetler: cur.emanetler.map(e => e.id === id ? { ...e, status } : e)
    });
  }

  incrementEmanetDay(id: string): void {
    const cur = this.state();
    this.persist({
      ...cur,
      emanetler: cur.emanetler.map(e => e.id === id ? { ...e, daysOut: e.daysOut + 1 } : e)
    });
  }

  // =======================================================
  // 3. OTO TAMİR & YEDEK PARÇA
  // =======================================================
  addAutoJob(plate: string, vehicle: string, km: number, owner: string, issue: string, partsCost: number, laborCost: number, technician = 'Mustafa Usta'): void {
    if (!plate.trim() || !vehicle.trim()) return;
    const cleanKm = Math.max(0, Number(km) || 0);
    const cur = this.state();
    const next: AutoJobOrder = {
      id: 'aj-' + Date.now(),
      plate: plate.trim().toUpperCase(),
      vehicle: vehicle.trim(),
      km: cleanKm,
      nextServiceKm: cleanKm + 10000,
      owner: owner.trim() || 'Müşteri',
      phone: '0532 000 00 00',
      technician: technician.trim() || 'Mustafa Usta',
      issue: issue.trim() || 'Genel Bakım',
      partsCost: Math.max(0, Number(partsCost) || 0),
      laborCost: Math.max(0, Number(laborCost) || 0),
      techCommissionPct: 15,
      checklist: { ...DEFAULT_CHECKLIST },
      stage: 'Kabul'
    };
    this.persist({ ...cur, autoJobs: [next, ...cur.autoJobs] });
  }

  advanceAutoJob(id: string): void {
    const cur = this.state();
    this.persist({
      ...cur,
      autoJobs: cur.autoJobs.map(j => {
        if (j.id !== id) return j;
        const idx = AUTO_STAGES.indexOf(j.stage);
        return { ...j, stage: AUTO_STAGES[(idx + 1) % AUTO_STAGES.length] };
      })
    });
  }

  toggleAutoChecklist(id: string, key: keyof AutoChecklist): void {
    const cur = this.state();
    this.persist({
      ...cur,
      autoJobs: cur.autoJobs.map(j =>
        j.id === id ? { ...j, checklist: { ...j.checklist, [key]: !j.checklist[key] } } : j
      )
    });
  }

  addPartToAutoJob(id: string, partName: string, price: number): void {
    if (price <= 0) return;
    const cur = this.state();
    this.persist({
      ...cur,
      autoJobs: cur.autoJobs.map(j =>
        j.id === id
          ? { ...j, partsCost: j.partsCost + price, issue: `${j.issue} + ${partName}` }
          : j
      )
    });
  }

  // =======================================================
  // 4. BOYA & İNŞAAT
  // =======================================================
  addPaintFormula(customer: string, project: string, ralCode: string, colorHex: string, baseType: string, liters: number): void {
    if (!customer.trim() || !ralCode.trim()) return;
    const cur = this.state();
    const next: PaintFormula = {
      id: 'pf-' + Date.now(),
      customer: customer.trim(),
      project: project.trim() || 'Şantiye',
      ralCode: ralCode.trim(),
      colorHex: colorHex || '#459BBE',
      baseType: baseType.trim() || 'Silikonlu İç Cephe',
      liters: Math.max(1, Number(liters) || 15)
    };
    this.persist({ ...cur, paintFormulas: [next, ...cur.paintFormulas] });
  }

  deliverSitePallet(id: string, count = 2): void {
    const cur = this.state();
    this.persist({
      ...cur,
      siteDeliveries: cur.siteDeliveries.map(d =>
        d.id === id ? { ...d, deliveredPallets: Math.min(d.totalPallets, d.deliveredPallets + count) } : d
      )
    });
  }

  // =======================================================
  // 5. HUKUK & DANIŞMANLIK
  // =======================================================
  addLegalCase(caseNo: string, client: string, court: string, subject: string, hearingDate: string, advanceAmount: number, hourlyRate: number): void {
    if (!caseNo.trim() || !client.trim()) return;
    const cur = this.state();
    const next: LegalCaseFile = {
      id: 'lc-' + Date.now(),
      caseNo: caseNo.trim(),
      client: client.trim(),
      court: court.trim() || 'Asliye Hukuk',
      subject: subject.trim() || 'Hukuki Danışmanlık',
      hearingDate: hearingDate.trim() || '15.01.2027',
      daysLeft: 14,
      deadlineNote: 'Dilekçe & duruşma hazırlığı',
      advanceAmount: Math.max(0, Number(advanceAmount) || 0),
      spentExpense: 0,
      hoursLogged: 1,
      hourlyRate: Math.max(500, Number(hourlyRate) || 3000)
    };
    this.persist({ ...cur, legalCases: [next, ...cur.legalCases] });
  }

  logLegalHour(id: string, hours = 1): void {
    const cur = this.state();
    this.persist({
      ...cur,
      legalCases: cur.legalCases.map(c => c.id === id ? { ...c, hoursLogged: c.hoursLogged + hours } : c)
    });
  }

  addLegalExpense(id: string, amount: number): void {
    if (amount <= 0) return;
    const cur = this.state();
    this.persist({
      ...cur,
      legalCases: cur.legalCases.map(c => c.id === id ? { ...c, spentExpense: c.spentExpense + amount } : c)
    });
  }

  /** Türkiye e-SMM hesabı: Kurumsal müvekkilde %20 Stopaj + %20 KDV; Bireysel müvekkilde %0 Stopaj + %20 KDV */
  calculateEsmm(grossFee: number, isCorporateClient: boolean): EsmmCalculation {
    const gross = Math.max(0, Math.round(grossFee * 100) / 100);
    const withholdingTax = isCorporateClient ? Math.round(gross * 0.20 * 100) / 100 : 0;
    const netBeforeVat = Math.round((gross - withholdingTax) * 100) / 100;
    const vatAmount = Math.round(gross * 0.20 * 100) / 100;
    const totalCollectible = Math.round((netBeforeVat + vatAmount) * 100) / 100;
    return { grossFee: gross, withholdingTax, netBeforeVat, vatAmount, totalCollectible };
  }

  // =======================================================
  // 6. KAFE & RESTORAN
  // =======================================================
  addItemToTable(tableId: string, name: string, price: number): void {
    const cur = this.state();
    const targetTable = cur.cafeTables.find(t => t.id === tableId);
    const nowTime = new Date().toTimeString().slice(0, 5);
    const kdsOrder: KitchenOrder = {
      id: 'ko-' + Date.now() + '-' + Math.floor(Math.random() * 100),
      tableName: targetTable?.name ?? 'Masa',
      item: name,
      qty: 1,
      createdAt: nowTime,
      status: 'Bekliyor'
    };
    this.persist({
      ...cur,
      cafeTables: cur.cafeTables.map(t => {
        if (t.id !== tableId) return t;
        const existing = t.items.find(i => i.name === name);
        const items = existing
          ? t.items.map(i => i.name === name ? { ...i, qty: i.qty + 1 } : i)
          : [...t.items, { name, qty: 1, price }];
        return { ...t, status: 'Dolu', items };
      }),
      kitchenOrders: [kdsOrder, ...cur.kitchenOrders].slice(0, 12)
    });
  }

  transferCafeTable(fromId: string, toId: string): boolean {
    if (!fromId || !toId || fromId === toId) return false;
    const cur = this.state();
    const source = cur.cafeTables.find(t => t.id === fromId);
    if (!source || source.items.length === 0) return false;
    this.persist({
      ...cur,
      cafeTables: cur.cafeTables.map(t => {
        if (t.id === fromId) return { ...t, status: 'Boş', items: [] };
        if (t.id === toId) {
          const merged = [...t.items];
          for (const item of source.items) {
            const found = merged.find(m => m.name === item.name);
            if (found) found.qty += item.qty;
            else merged.push({ ...item });
          }
          return { ...t, status: 'Dolu', items: merged };
        }
        return t;
      })
    });
    return true;
  }

  advanceKitchenOrder(id: string): void {
    const cur = this.state();
    this.persist({
      ...cur,
      kitchenOrders: cur.kitchenOrders.map(k => {
        if (k.id !== id) return k;
        const idx = KDS_STAGES.indexOf(k.status);
        return { ...k, status: KDS_STAGES[Math.min(KDS_STAGES.length - 1, idx + 1)] };
      })
    });
  }

  closeCafeTable(tableId: string): number {
    const cur = this.state();
    const target = cur.cafeTables.find(t => t.id === tableId);
    const total = target ? target.items.reduce((s, i) => s + i.qty * i.price, 0) : 0;
    this.persist({
      ...cur,
      cafeTables: cur.cafeTables.map(t => t.id === tableId ? { ...t, status: 'Boş', items: [] } : t)
    });
    return total;
  }

  // =======================================================
  // 7. KLİNİK, KUAFÖR & RANDEVU
  // =======================================================
  addAppointment(time: string, client: string, specialist: string, service: string, totalSessions: number, fee = 1800, note = ''): void {
    if (!client.trim()) return;
    const cur = this.state();
    const sessions = Math.max(1, Number(totalSessions) || 1);
    const next: ClinicAppointment = {
      id: 'ap-' + Date.now(),
      time: time || '15:30',
      client: client.trim(),
      phone: '0532 000 00 00',
      specialist: specialist.trim() || 'Uzm. Ekip',
      service: service.trim() || 'Kontrol / Seans',
      fee: Math.max(0, Number(fee) || 1800),
      commissionPct: 20,
      remainingSessions: sessions,
      totalSessions: sessions,
      anamnesisNote: note.trim() || 'İlk kayıt — alerji bildirimi yok.',
      status: 'Bekliyor'
    };
    this.persist({ ...cur, appointments: [...cur.appointments, next] });
  }

  advanceAppointmentStatus(id: string): void {
    const cur = this.state();
    this.persist({
      ...cur,
      appointments: cur.appointments.map(a => {
        if (a.id !== id) return a;
        const idx = APPT_STAGES.indexOf(a.status);
        return { ...a, status: APPT_STAGES[(idx + 1) % APPT_STAGES.length] };
      })
    });
  }

  consumeSession(id: string): void {
    const cur = this.state();
    this.persist({
      ...cur,
      appointments: cur.appointments.map(a =>
        a.id === id
          ? { ...a, remainingSessions: Math.max(0, a.remainingSessions - 1), status: 'Tamamlandı' }
          : a
      )
    });
  }

  renewPackageSessions(id: string, extraSessions = 6): void {
    const cur = this.state();
    this.persist({
      ...cur,
      appointments: cur.appointments.map(a =>
        a.id === id
          ? { ...a, remainingSessions: a.remainingSessions + extraSessions, totalSessions: a.totalSessions + extraSessions }
          : a
      )
    });
  }

  // =======================================================
  // 8. TEKSTİL, GİYİM & MAĞAZA
  // =======================================================
  adjustTextileSize(rowId: string, size: keyof TextileMatrixRow['sizes'], delta: number): void {
    const cur = this.state();
    this.persist({
      ...cur,
      textileMatrix: cur.textileMatrix.map(r =>
        r.id === rowId
          ? { ...r, sizes: { ...r.sizes, [size]: Math.max(0, r.sizes[size] + delta) } }
          : r
      )
    });
  }

  createGiftVoucher(customer: string, amount: number): GiftVoucher | null {
    if (!customer.trim() || amount <= 0) return null;
    const voucher: GiftVoucher = {
      id: 'gv-' + Date.now(),
      code: 'MLF-' + Math.floor(100000 + Math.random() * 900000),
      customer: customer.trim(),
      amount: Math.round(amount),
      used: false,
      createdAt: 'Bugün'
    };
    const cur = this.state();
    this.persist({ ...cur, giftVouchers: [voucher, ...cur.giftVouchers] });
    return voucher;
  }

  toggleVoucherUsed(id: string): void {
    const cur = this.state();
    this.persist({
      ...cur,
      giftVouchers: cur.giftVouchers.map(v => v.id === id ? { ...v, used: !v.used } : v)
    });
  }

  // =======================================================
  // 9. TEKNİK SERVİS & ELEKTRONİK
  // =======================================================
  addTechTicket(imei: string, device: string, customer: string, issue: string, warranty: boolean, estimate: number, partCost = 0, technician = 'Kerem T.'): void {
    if (!device.trim() || !customer.trim()) return;
    const cur = this.state();
    const next: TechRepairTicket = {
      id: 'tt-' + Date.now(),
      imei: imei.trim() || 'SN-' + Math.floor(100000 + Math.random() * 900000),
      device: device.trim(),
      customer: customer.trim(),
      phone: '0532 000 00 00',
      technician: technician.trim() || 'Kerem T.',
      issue: issue.trim() || 'Arıza tespiti',
      warranty,
      partCost: Math.max(0, Number(partCost) || 0),
      estimate: warranty ? 0 : Math.max(0, Number(estimate) || 0),
      stage: 'Kabul'
    };
    this.persist({ ...cur, techTickets: [next, ...cur.techTickets] });
  }

  advanceTechTicket(id: string): void {
    const cur = this.state();
    this.persist({
      ...cur,
      techTickets: cur.techTickets.map(t => {
        if (t.id !== id) return t;
        const idx = TECH_STAGES.indexOf(t.stage);
        return { ...t, stage: TECH_STAGES[(idx + 1) % TECH_STAGES.length] };
      })
    });
  }

  // =======================================================
  // 10. TOPTAN DAĞITIM & PLASİYER
  // =======================================================
  recordWholesaleOrder(routeId: string, amount: number): void {
    if (amount <= 0) return;
    const cur = this.state();
    this.persist({
      ...cur,
      wholesaleRoutes: cur.wholesaleRoutes.map(r =>
        r.id === routeId
          ? { ...r, stopsDone: Math.min(r.stopsPlanned, r.stopsDone + 1), achievedAmount: r.achievedAmount + amount }
          : r
      )
    });
  }

  recordWholesaleCollection(routeId: string, amount: number, method: 'cash' | 'check'): void {
    if (amount <= 0) return;
    const cur = this.state();
    this.persist({
      ...cur,
      wholesaleRoutes: cur.wholesaleRoutes.map(r =>
        r.id === routeId
          ? {
              ...r,
              collectedCash: method === 'cash' ? r.collectedCash + amount : r.collectedCash,
              collectedCheck: method === 'check' ? r.collectedCheck + amount : r.collectedCheck
            }
          : r
      )
    });
  }

  returnWholesalePallets(routeId: string, count = 2): void {
    const cur = this.state();
    this.persist({
      ...cur,
      wholesaleRoutes: cur.wholesaleRoutes.map(r =>
        r.id === routeId ? { ...r, palletDepositCount: Math.max(0, r.palletDepositCount - count) } : r
      )
    });
  }

  // =======================================================
  // 11. ÜRETİM & ATÖLYE
  // =======================================================
  addWorkshopJob(orderNo: string, product: string, station: string, qty: number, dueDate: string): void {
    if (!product.trim()) return;
    const cur = this.state();
    const next: WorkshopJob = {
      id: 'wj-' + Date.now(),
      orderNo: orderNo.trim() || 'IE-2026-' + Math.floor(320 + Math.random() * 600),
      product: product.trim(),
      station: station.trim() || 'CNC Lazer & Abkant',
      qty: Math.max(1, Number(qty) || 10),
      progress: 10,
      dueDate: dueDate.trim() || '28.12.2026',
      qcStatus: 'Bekliyor'
    };
    this.persist({ ...cur, workshopJobs: [next, ...cur.workshopJobs] });
  }

  advanceWorkshopJob(id: string): void {
    const cur = this.state();
    this.persist({
      ...cur,
      workshopJobs: cur.workshopJobs.map(j =>
        j.id === id ? { ...j, progress: Math.min(100, j.progress + 15) } : j
      )
    });
  }

  cycleWorkshopQc(id: string): void {
    const cur = this.state();
    this.persist({
      ...cur,
      workshopJobs: cur.workshopJobs.map(j => {
        if (j.id !== id) return j;
        const idx = QC_STAGES.indexOf(j.qcStatus);
        return { ...j, qcStatus: QC_STAGES[(idx + 1) % QC_STAGES.length] };
      })
    });
  }

  // =======================================================
  // 12. E-TİCARET & PAZARYERİ
  // =======================================================
  advanceMarketplaceOrder(id: string): void {
    const cur = this.state();
    const flow: MarketplaceOrder['status'][] = ['Yeni', 'Paketlendi', 'Kargoda'];
    this.persist({
      ...cur,
      marketplaceOrders: cur.marketplaceOrders.map(o => {
        if (o.id !== id || o.status === 'İade') return o;
        const idx = flow.indexOf(o.status);
        return { ...o, status: flow[Math.min(flow.length - 1, idx + 1)] };
      })
    });
  }

  markMarketplaceReturn(id: string): void {
    const cur = this.state();
    this.persist({
      ...cur,
      marketplaceOrders: cur.marketplaceOrders.map(o => o.id === id ? { ...o, status: 'İade' } : o)
    });
  }

  computeMarketplaceNet(o: MarketplaceOrder): { commissionAmount: number; netProfit: number; marginPct: number } {
    if (o.status === 'İade') {
      const returnLoss = -(o.shippingCost * 2);
      return { commissionAmount: 0, netProfit: returnLoss, marginPct: -100 };
    }
    const commissionAmount = Math.round(o.salePrice * (o.commissionPct / 100) * 100) / 100;
    const netProfit = Math.round((o.salePrice - o.costPrice - commissionAmount - o.shippingCost) * 100) / 100;
    const marginPct = o.salePrice > 0 ? Math.round((netProfit / o.salePrice) * 1000) / 10 : 0;
    return { commissionAmount, netProfit, marginPct };
  }

  /** Kargo desi ve firma barem karşılaştırıcı (En x Boy x Yükseklik / 3000) */
  compareShippingDesi(wCm: number, lCm: number, hCm: number): { desi: number; quotes: { carrier: string; price: number; cheapest: boolean }[] } {
    const desi = Math.max(1, Math.ceil((Math.max(1, wCm) * Math.max(1, lCm) * Math.max(1, hCm)) / 3000));
    const raw = [
      { carrier: 'HepsiJet', price: Math.round(64 + desi * 9.5) },
      { carrier: 'Aras Kargo', price: Math.round(69 + desi * 10.2) },
      { carrier: 'MNG Kargo', price: Math.round(67 + desi * 10.0) },
      { carrier: 'Yurtiçi Kargo', price: Math.round(74 + desi * 11.4) }
    ];
    const minPrice = Math.min(...raw.map(r => r.price));
    return {
      desi,
      quotes: raw.map(r => ({ ...r, cheapest: r.price === minPrice }))
    };
  }
}
