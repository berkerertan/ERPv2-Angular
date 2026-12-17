import { Injectable, signal } from '@angular/core';

export interface VeresiyeEntry {
  id: string;
  customer: string;
  phone: string;
  lastNote: string;
  balance: number;
  updatedAt: string;
}

export interface SktShelfAlert {
  id: string;
  product: string;
  shelf: string;
  daysLeft: number;
  qty: number;
  discounted: boolean;
}

export interface EmanetRecord {
  id: string;
  craftsman: string;
  site: string;
  item: string;
  qty: string;
  status: 'Şantiyede' | 'İade Alındı' | 'Faturalandı';
}

export interface AutoJobOrder {
  id: string;
  plate: string;
  vehicle: string;
  km: number;
  owner: string;
  issue: string;
  partsCost: number;
  laborCost: number;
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

export interface LegalCaseFile {
  id: string;
  caseNo: string;
  client: string;
  court: string;
  subject: string;
  hearingDate: string;
  daysLeft: number;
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

export interface ClinicAppointment {
  id: string;
  time: string;
  client: string;
  specialist: string;
  service: string;
  remainingSessions: number;
  totalSessions: number;
  status: 'Bekliyor' | 'İşlemde' | 'Tamamlandı';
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

export interface TechRepairTicket {
  id: string;
  imei: string;
  device: string;
  customer: string;
  issue: string;
  warranty: boolean;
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
}

export interface WorkshopJob {
  id: string;
  orderNo: string;
  product: string;
  station: string;
  qty: number;
  progress: number;
  dueDate: string;
}

export interface MarketplaceOrder {
  id: string;
  orderNo: string;
  channel: 'Trendyol' | 'Hepsiburada' | 'N11' | 'Amazon';
  product: string;
  salePrice: number;
  costPrice: number;
  commissionPct: number;
  shippingCost: number;
  status: 'Yeni' | 'Paketlendi' | 'Kargoda';
}

export interface SectorStudioState {
  veresiye: VeresiyeEntry[];
  sktAlerts: SktShelfAlert[];
  emanetler: EmanetRecord[];
  autoJobs: AutoJobOrder[];
  paintFormulas: PaintFormula[];
  legalCases: LegalCaseFile[];
  cafeTables: CafeTable[];
  appointments: ClinicAppointment[];
  textileMatrix: TextileMatrixRow[];
  techTickets: TechRepairTicket[];
  wholesaleRoutes: WholesaleRoute[];
  workshopJobs: WorkshopJob[];
  marketplaceOrders: MarketplaceOrder[];
}

const STORAGE_KEY = 'multifo_sector_studio_v1';

const AUTO_STAGES: AutoJobOrder['stage'][] = ['Kabul', 'Lifte Alındı', 'Parça Bekliyor', 'Hazır', 'Teslim'];
const TECH_STAGES: TechRepairTicket['stage'][] = ['Kabul', 'Teşhis', 'Parça Bekliyor', 'Hazır', 'Teslim'];

function createDefaultState(): SectorStudioState {
  return {
    veresiye: [
      { id: 'v1', customer: 'Mehmet Çelik (Daire 4)', phone: '0532 411 22 09', lastNote: '2x Süt, Ekmek, Peynir', balance: 1480, updatedAt: 'Bugün 11:20' },
      { id: 'v2', customer: 'Ayşe Karahan', phone: '0544 820 14 55', lastNote: '5L Ayçiçek Yağı + Deterjan', balance: 920, updatedAt: 'Dün 18:45' },
      { id: 'v3', customer: 'Kaya İnşaat Şantiye Çay Ocağı', phone: '0533 610 90 12', lastNote: 'Çay, Şeker, Karton Bardak', balance: 4350, updatedAt: '15.12.2026' }
    ],
    sktAlerts: [
      { id: 's1', product: 'Günlük Tam Yağlı Süt 1L', shelf: 'Soğuk Dolap A2', daysLeft: 2, qty: 14, discounted: false },
      { id: 's2', product: 'Kaşar Peyniri 600g', shelf: 'Şarküteri B1', daysLeft: 5, qty: 8, discounted: false },
      { id: 's3', product: 'Kefir Doğal 1L', shelf: 'Soğuk Dolap A1', daysLeft: 1, qty: 6, discounted: true }
    ],
    emanetler: [
      { id: 'e1', craftsman: 'Hasan Usta (Tesisat)', site: 'Kartal Blok B', item: 'PPRC Kaynak Makinesi + 40m Boru', qty: '1 Set + 40m', status: 'Şantiyede' },
      { id: 'e2', craftsman: 'Murat Elektrik', site: 'Kadıköy Ofis Tadilat', item: '3x2.5 NYM Kablo Rulo', qty: '2 Rulo (200m)', status: 'Şantiyede' },
      { id: 'e3', craftsman: 'Demir Yapı Ekibi', site: 'Ataşehir Villa', item: 'Hilti Kırıcı Delici TE-7', qty: '1 Adet', status: 'İade Alındı' }
    ],
    autoJobs: [
      { id: 'aj1', plate: '34 MLF 428', vehicle: 'VW Passat 1.6 TDI', km: 142500, owner: 'Emre Yıldız', issue: 'Triger Seti + 10.000 Bakım', partsCost: 8900, laborCost: 4500, stage: 'Lifte Alındı' },
      { id: 'aj2', plate: '06 TRK 901', vehicle: 'Ford Transit 350L', km: 218400, owner: 'Marmara Lojistik', issue: 'Ön Disk & Balata + Rot Ayarı', partsCost: 6200, laborCost: 2800, stage: 'Parça Bekliyor' },
      { id: 'aj3', plate: '35 EGE 114', vehicle: 'Renault Megane 1.5 dCi', km: 89200, owner: 'Selin Arslan', issue: 'Enjektör Temizliği + Yağ/Filtre', partsCost: 3400, laborCost: 2200, stage: 'Hazır' }
    ],
    paintFormulas: [
      { id: 'pf1', customer: 'Ege Konut A.Ş.', project: 'Moda Residence B Blok', ralCode: 'RAL 7016 Antrasit', colorHex: '#383E42', baseType: 'Silikonlu Dış Cephe', liters: 180 },
      { id: 'pf2', customer: 'Mimar Deniz Studio', project: 'Etiler Showroom', ralCode: 'NCS S 1005-Y20R Kum', colorHex: '#DFD7C8', baseType: 'Mat İpek İç Cephe', liters: 60 },
      { id: 'pf3', customer: 'Kuzey Fabrika', project: 'Depo Zemin Çizgi', ralCode: 'RAL 1023 Trafik Sarısı', colorHex: '#F7B500', baseType: 'Epoksi Çift Bileşenli', liters: 45 }
    ],
    legalCases: [
      { id: 'lc1', caseNo: '2026/418 E.', client: 'Atlas Lojistik A.Ş.', court: 'İstanbul 7. Asliye Ticaret', subject: 'Cari Alacak & İtirazın İptali', hearingDate: '24.12.2026', daysLeft: 7, advanceAmount: 25000, spentExpense: 9400, hoursLogged: 14, hourlyRate: 3500 },
      { id: 'lc2', caseNo: '2026/1129 E.', client: 'Vega Teknoloji Ltd.', court: 'Ankara 3. Fikri ve Sınai Haklar', subject: 'Marka Tecavüzünün Önlenmesi', hearingDate: '09.01.2027', daysLeft: 23, advanceAmount: 18000, spentExpense: 6200, hoursLogged: 9, hourlyRate: 4000 },
      { id: 'lc3', caseNo: '2026/892 E.', client: 'Kemal Özdemir', court: 'İstanbul 12. İş Mahkemesi', subject: 'Kıdem & Fazla Mesai Alacağı', hearingDate: '21.12.2026', daysLeft: 4, advanceAmount: 12000, spentExpense: 4100, hoursLogged: 6, hourlyRate: 2800 }
    ],
    cafeTables: [
      { id: 't1', name: 'Masa 01', zone: 'Salon', status: 'Dolu', items: [{ name: 'Flat White', qty: 2, price: 135 }, { name: 'Tereyağlı Kruvasan', qty: 1, price: 110 }] },
      { id: 't2', name: 'Masa 02', zone: 'Salon', status: 'Boş', items: [] },
      { id: 't3', name: 'Masa 03', zone: 'Bahçe', status: 'Hesap İstedi', items: [{ name: 'Trüflü Burger', qty: 2, price: 340 }, { name: 'Ev Yapımı Limonata', qty: 2, price: 95 }] },
      { id: 't4', name: 'Masa 04', zone: 'Bahçe', status: 'Dolu', items: [{ name: 'Türk Kahvesi', qty: 3, price: 85 }, { name: 'San Sebastian', qty: 2, price: 195 }] },
      { id: 't5', name: 'Masa 05', zone: 'Teras', status: 'Boş', items: [] },
      { id: 't6', name: 'Masa 06', zone: 'Teras', status: 'Dolu', items: [{ name: 'Iced Americano', qty: 2, price: 120 }] }
    ],
    appointments: [
      { id: 'ap1', time: '10:30', client: 'Zeynep Acar', specialist: 'Uzm. Elif Korkmaz', service: 'Cilt Bakımı (Hydra)', remainingSessions: 4, totalSessions: 6, status: 'İşlemde' },
      { id: 'ap2', time: '11:45', client: 'Burak Şahin', specialist: 'Dt. Caner Aydın', service: 'Diş Taşı & Kontrol', remainingSessions: 1, totalSessions: 2, status: 'Bekliyor' },
      { id: 'ap3', time: '14:00', client: 'Merve Koç', specialist: 'Uzm. Elif Korkmaz', service: 'Lazer Paket — 5. Seans', remainingSessions: 3, totalSessions: 8, status: 'Bekliyor' }
    ],
    textileMatrix: [
      { id: 'tm1', sku: 'ML-C01', model: 'Oversize Pamuklu Hoodie', color: 'Gece Siyahı', colorHex: '#1F2430', price: 1290, sizes: { XS: 4, S: 12, M: 18, L: 9, XL: 3, XXL: 0 } },
      { id: 'tm2', sku: 'ML-C02', model: 'Keten Gömlek Slim', color: 'Taş Beji', colorHex: '#D8CFC0', price: 980, sizes: { XS: 2, S: 8, M: 14, L: 11, XL: 6, XXL: 2 } },
      { id: 'tm3', sku: 'ML-C03', model: 'Denim Ceket Vintage', color: 'İndigo Mavi', colorHex: '#3D55B6', price: 1850, sizes: { XS: 0, S: 5, M: 7, L: 4, XL: 2, XXL: 1 } }
    ],
    techTickets: [
      { id: 'tt1', imei: '354892104829104', device: 'iPhone 15 Pro 256GB', customer: 'Ozan Demir', issue: 'Ekran Kırığı + FaceID Kontrolü', warranty: false, estimate: 9800, stage: 'Teşhis' },
      { id: 'tt2', imei: 'SN-MBP24-8821', device: 'MacBook Pro M3 14"', customer: 'Piksel Medya', issue: 'USB-C Şarj Entegresi Arızası', warranty: true, estimate: 0, stage: 'Parça Bekliyor' },
      { id: 'tt3', imei: 'SN-DYS-55190', device: 'Dyson V15 Detect', customer: 'Nalan Öztürk', issue: 'Tetik Mekanizması & Batarya', warranty: false, estimate: 3250, stage: 'Hazır' }
    ],
    wholesaleRoutes: [
      { id: 'wr1', rep: 'Serkan Yavuz', region: 'Anadolu Yakası — Kartal / Pendik', visitDay: 'Salı & Perşembe', stopsPlanned: 14, stopsDone: 11, targetAmount: 185000, achievedAmount: 162400 },
      { id: 'wr2', rep: 'Derya Kılıç', region: 'Avrupa — İkitelli / Başakşehir', visitDay: 'Pazartesi & Çarşamba', stopsPlanned: 18, stopsDone: 16, targetAmount: 240000, achievedAmount: 254800 },
      { id: 'wr3', rep: 'Hakan Güneş', region: 'Kocaeli — Gebze OSB', visitDay: 'Cuma', stopsPlanned: 10, stopsDone: 6, targetAmount: 150000, achievedAmount: 98500 }
    ],
    workshopJobs: [
      { id: 'wj1', orderNo: 'IE-2026-304', product: 'Paslanmaz Pano Kasası 80x60', station: 'CNC Lazer & Abkant', qty: 45, progress: 70, dueDate: '20.12.2026' },
      { id: 'wj2', orderNo: 'IE-2026-309', product: 'Endüstriyel Raf Ayak Profili', station: 'Kaynak Hattı #2', qty: 120, progress: 40, dueDate: '22.12.2026' },
      { id: 'wj3', orderNo: 'IE-2026-312', product: 'Elektrostatik Boya — RAL 7016', station: 'Fason Boyahane', qty: 45, progress: 20, dueDate: '24.12.2026' }
    ],
    marketplaceOrders: [
      { id: 'mo1', orderNo: 'TY-98412051', channel: 'Trendyol', product: 'Kablosuz Barkod Okuyucu Pro', salePrice: 1890, costPrice: 1050, commissionPct: 18, shippingCost: 85, status: 'Yeni' },
      { id: 'mo2', orderNo: 'HB-44109283', channel: 'Hepsiburada', product: 'Termal Fiş Yazıcı 80mm USB+BT', salePrice: 2450, costPrice: 1420, commissionPct: 16, shippingCost: 92, status: 'Paketlendi' },
      { id: 'mo3', orderNo: 'AMZ-7721904', channel: 'Amazon', product: 'Akıllı Raf Etiketi 10lu Paket', salePrice: 1250, costPrice: 640, commissionPct: 14, shippingCost: 78, status: 'Yeni' },
      { id: 'mo4', orderNo: 'N11-3091842', channel: 'N11', product: 'Endüstriyel El Terminali Kılıfı', salePrice: 540, costPrice: 210, commissionPct: 15, shippingCost: 69, status: 'Kargoda' }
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
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SectorStudioState>;
        return { ...createDefaultState(), ...parsed };
      }
    } catch {
      // ignore invalid JSON
    }
    return createDefaultState();
  }

  // 1. Bakkal & Market
  addVeresiyeCustomer(customer: string, phone: string, note: string, amount: number): void {
    const clean = customer.trim();
    if (!clean || amount < 0) return;
    const cur = this.state();
    const entry: VeresiyeEntry = {
      id: 'v-' + Date.now(),
      customer: clean,
      phone: phone.trim() || '—',
      lastNote: note.trim() || 'Açılış bakiyesi',
      balance: Math.round(amount * 100) / 100,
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

  toggleSktDiscount(id: string): void {
    const cur = this.state();
    this.persist({
      ...cur,
      sktAlerts: cur.sktAlerts.map(a => a.id === id ? { ...a, discounted: !a.discounted } : a)
    });
  }

  // 2. Hırdavat & Nalbur
  addEmanet(craftsman: string, site: string, item: string, qty: string): void {
    if (!craftsman.trim() || !item.trim()) return;
    const cur = this.state();
    const next: EmanetRecord = {
      id: 'e-' + Date.now(),
      craftsman: craftsman.trim(),
      site: site.trim() || 'Genel Şantiye',
      item: item.trim(),
      qty: qty.trim() || '1 Adet',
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

  // 3. Oto Tamir & Yedek Parça
  addAutoJob(plate: string, vehicle: string, km: number, owner: string, issue: string, partsCost: number, laborCost: number): void {
    if (!plate.trim() || !vehicle.trim()) return;
    const cur = this.state();
    const next: AutoJobOrder = {
      id: 'aj-' + Date.now(),
      plate: plate.trim().toUpperCase(),
      vehicle: vehicle.trim(),
      km: Math.max(0, Number(km) || 0),
      owner: owner.trim() || 'Müşteri',
      issue: issue.trim() || 'Genel Bakım',
      partsCost: Math.max(0, Number(partsCost) || 0),
      laborCost: Math.max(0, Number(laborCost) || 0),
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
        const nextStage = AUTO_STAGES[(idx + 1) % AUTO_STAGES.length];
        return { ...j, stage: nextStage };
      })
    });
  }

  // 4. Boya & İnşaat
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

  // 5. Hukuk & Danışmanlık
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

  // 6. Kafe & Restoran
  addItemToTable(tableId: string, name: string, price: number): void {
    const cur = this.state();
    this.persist({
      ...cur,
      cafeTables: cur.cafeTables.map(t => {
        if (t.id !== tableId) return t;
        const existing = t.items.find(i => i.name === name);
        const items = existing
          ? t.items.map(i => i.name === name ? { ...i, qty: i.qty + 1 } : i)
          : [...t.items, { name, qty: 1, price }];
        return { ...t, status: 'Dolu', items };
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

  // 7. Klinik & Randevu
  addAppointment(time: string, client: string, specialist: string, service: string, totalSessions: number): void {
    if (!client.trim()) return;
    const cur = this.state();
    const sessions = Math.max(1, Number(totalSessions) || 1);
    const next: ClinicAppointment = {
      id: 'ap-' + Date.now(),
      time: time || '15:30',
      client: client.trim(),
      specialist: specialist.trim() || 'Uzm. Ekip',
      service: service.trim() || 'Kontrol / Seans',
      remainingSessions: sessions,
      totalSessions: sessions,
      status: 'Bekliyor'
    };
    this.persist({ ...cur, appointments: [...cur.appointments, next] });
  }

  consumeSession(id: string): void {
    const cur = this.state();
    this.persist({
      ...cur,
      appointments: cur.appointments.map(a =>
        a.id === id
          ? {
              ...a,
              remainingSessions: Math.max(0, a.remainingSessions - 1),
              status: 'Tamamlandı'
            }
          : a
      )
    });
  }

  // 8. Tekstil & Giyim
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

  // 9. Teknik Servis & Elektronik
  addTechTicket(imei: string, device: string, customer: string, issue: string, warranty: boolean, estimate: number): void {
    if (!device.trim() || !customer.trim()) return;
    const cur = this.state();
    const next: TechRepairTicket = {
      id: 'tt-' + Date.now(),
      imei: imei.trim() || 'SN-' + Math.floor(100000 + Math.random() * 900000),
      device: device.trim(),
      customer: customer.trim(),
      issue: issue.trim() || 'Arıza tespiti',
      warranty,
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

  // 10. Toptan Dağıtım & Plasiyer
  recordWholesaleOrder(routeId: string, amount: number): void {
    if (amount <= 0) return;
    const cur = this.state();
    this.persist({
      ...cur,
      wholesaleRoutes: cur.wholesaleRoutes.map(r =>
        r.id === routeId
          ? {
              ...r,
              stopsDone: Math.min(r.stopsPlanned, r.stopsDone + 1),
              achievedAmount: r.achievedAmount + amount
            }
          : r
      )
    });
  }

  // 11. Üretim & Atölye
  advanceWorkshopJob(id: string): void {
    const cur = this.state();
    this.persist({
      ...cur,
      workshopJobs: cur.workshopJobs.map(j =>
        j.id === id ? { ...j, progress: Math.min(100, j.progress + 15) } : j
      )
    });
  }

  // 12. E-Ticaret & Pazaryeri
  advanceMarketplaceOrder(id: string): void {
    const cur = this.state();
    const flow: MarketplaceOrder['status'][] = ['Yeni', 'Paketlendi', 'Kargoda'];
    this.persist({
      ...cur,
      marketplaceOrders: cur.marketplaceOrders.map(o => {
        if (o.id !== id) return o;
        const idx = flow.indexOf(o.status);
        return { ...o, status: flow[Math.min(flow.length - 1, idx + 1)] };
      })
    });
  }

  computeMarketplaceNet(o: MarketplaceOrder): { commissionAmount: number; netProfit: number; marginPct: number } {
    const commissionAmount = Math.round(o.salePrice * (o.commissionPct / 100) * 100) / 100;
    const netProfit = Math.round((o.salePrice - o.costPrice - commissionAmount - o.shippingCost) * 100) / 100;
    const marginPct = o.salePrice > 0 ? Math.round((netProfit / o.salePrice) * 1000) / 10 : 0;
    return { commissionAmount, netProfit, marginPct };
  }
}
