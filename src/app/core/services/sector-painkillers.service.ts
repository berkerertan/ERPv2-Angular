import { Injectable, signal } from '@angular/core';
import { ClinicAppointment } from './sector-studio.service';

export interface ZReportRecord {
  id: string;
  date: string;
  expected: number;
  cash: number;
  card: number;
  mealCard: number;
  credit: number;
  diff: number;
}

export interface HardwarePriceWatchItem {
  id: string;
  sku: string;
  name: string;
  category: 'Boya' | 'Kablo' | 'Civata' | 'El Aleti';
  cost: number;
  salePrice: number;
  minMarginPct: number;
}

export interface UnbilledSiteWaybill {
  id: string;
  waybillNo: string;
  site: string;
  contractor: string;
  date: string;
  amount: number;
  invoiced: boolean;
}

export interface AutoApprovalRecord {
  id: string;
  plate: string;
  owner: string;
  fuelLevel: '%25' | '%50' | '%75' | 'Full';
  bodyNotes: string;
  extraWorkDesc: string;
  extraAmount: number;
  approvalStatus: 'Onay Bekliyor' | 'Müşteri Onayladı' | 'Reddedildi';
  approvedAt: string;
  invoiced: boolean;
}

export interface ContractorRiskAccount {
  id: string;
  contractor: string;
  creditLimit: number;
  openBalance: number;
  checkRisk: number;
  overrideApproved: boolean;
  sites: { name: string; balance: number }[];
}

export interface UyapDeadlineCheck {
  id: string;
  caseNo: string;
  court: string;
  deadlineText: string;
  dueDate: string;
  daysLeft: number;
  manuallyVerifiedOnUyap: boolean;
  verifiedAt: string;
}

export interface OnlineDeliveryOrder {
  id: string;
  platform: 'Yemeksepeti' | 'GetirYemek' | 'Trendyol Yemek' | 'Migros Yemek';
  orderCode: string;
  customer: string;
  itemsSummary: string;
  total: number;
  commissionPct: number;
  status: 'Yeni' | 'Mutfakta' | 'Kuryede' | 'Teslim';
}

export interface ClinicDepositRecord {
  id: string;
  client: string;
  specialist: string;
  time: string;
  lockedPrice: number;
  depositPaid: number;
  noShow: boolean;
}

export interface BranchSizeTransfer {
  id: string;
  fromBranch: string;
  toBranch: string;
  model: string;
  size: string;
  qty: number;
  status: 'Önerilen' | 'Transferde' | 'Teslim';
}

export interface ServiceSlaTracker {
  id: string;
  trackingCode: string;
  device: string;
  customer: string;
  waitingDays: number;
  slaLimitDays: number;
  partStatus: string;
  partArrived: boolean;
}

export interface TruckStockReconcile {
  id: string;
  plate: string;
  rep: string;
  loadedQty: number;
  soldQty: number;
  returnedQty: number;
  physicalCount: number;
  gpsVerified: boolean;
  offlinePendingCount: number;
}

export interface SubcontractorVirtualStock {
  id: string;
  vendor: string;
  process: string;
  orderNo: string;
  sentQty: number;
  returnedGoodQty: number;
  scrapQty: number;
  scrapReason: string;
  laborInvoiceAmount: number;
}

export interface BufferStockRule {
  id: string;
  sku: string;
  name: string;
  warehouseQty: number;
  bufferQty: number;
}

export interface MarketplacePayoutAudit {
  id: string;
  platform: string;
  period: string;
  grossSales: number;
  commissionDeducted: number;
  shippingDeducted: number;
  penaltyDeducted: number;
  bankReceived: number;
}

export interface ErpBridgeDraft {
  sourceSector: string;
  target: 'efatura' | 'earsiv' | 'pos';
  customer: string;
  description: string;
  amount: number;
  createdAt: string;
}

export interface SectorPainkillersState {
  zReports: ZReportRecord[];
  hardwarePriceWatch: HardwarePriceWatchItem[];
  unbilledWaybills: UnbilledSiteWaybill[];
  autoApprovals: AutoApprovalRecord[];
  contractorRisks: ContractorRiskAccount[];
  uyapChecks: UyapDeadlineCheck[];
  onlineDeliveries: OnlineDeliveryOrder[];
  cafeOfflineMode: boolean;
  cafeOfflineQueue: number;
  clinicDeposits: ClinicDepositRecord[];
  branchTransfers: BranchSizeTransfer[];
  serviceSlaList: ServiceSlaTracker[];
  truckStocks: TruckStockReconcile[];
  subcontractStocks: SubcontractorVirtualStock[];
  bufferRules: BufferStockRule[];
  payoutAudits: MarketplacePayoutAudit[];
}

const STORAGE_KEY = 'multifo_sector_painkillers_v1';
const BRIDGE_KEY = 'multifo_erp_bridge_draft';

const DELIVERY_FLOW: OnlineDeliveryOrder['status'][] = ['Yeni', 'Mutfakta', 'Kuryede', 'Teslim'];
const TRANSFER_FLOW: BranchSizeTransfer['status'][] = ['Önerilen', 'Transferde', 'Teslim'];

function createDefaultState(): SectorPainkillersState {
  return {
    zReports: [
      { id: 'zr1', date: '16.12.2026', expected: 48650, cash: 19200, card: 21450, mealCard: 5800, credit: 2200, diff: 0 }
    ],
    hardwarePriceWatch: [
      { id: 'hw1', sku: 'KBL-325', name: '3x2.5 NYM Kablo (100m Rulo)', category: 'Kablo', cost: 1780, salePrice: 1850, minMarginPct: 15 },
      { id: 'hw2', sku: 'BYA-015', name: 'Silikonlu İç Cephe Boya 15L', category: 'Boya', cost: 2100, salePrice: 2450, minMarginPct: 15 },
      { id: 'hw3', sku: 'CVT-M8', name: 'M8x40 Paslanmaz Civata (500lü)', category: 'Civata', cost: 490, salePrice: 640, minMarginPct: 20 },
      { id: 'hw4', sku: 'ELA-18V', name: '18V Akülü Darbeli Matkap', category: 'El Aleti', cost: 3450, salePrice: 3600, minMarginPct: 15 }
    ],
    unbilledWaybills: [
      { id: 'uw1', waybillNo: 'IRS-2026-4412', site: 'Kartal Blok B Şantiye', contractor: 'Kaya İnşaat A.Ş.', date: '14.12.2026', amount: 34800, invoiced: false },
      { id: 'uw2', waybillNo: 'IRS-2026-4419', site: 'Kadıköy Ofis Tadilat', contractor: 'Murat Elektrik', date: '16.12.2026', amount: 18450, invoiced: false }
    ],
    autoApprovals: [
      {
        id: 'aa1', plate: '34 MLF 428', owner: 'Emre Yıldız', fuelLevel: '%50',
        bodyNotes: 'Sağ ön çamurlukta 4 cm yüzeysel çizik; jantlar sağlam.',
        extraWorkDesc: 'Devirdaim pompası sızdırıyor — değişim gerekli', extraAmount: 3850,
        approvalStatus: 'Onay Bekliyor', approvedAt: '—', invoiced: false
      },
      {
        id: 'aa2', plate: '06 TRK 901', owner: 'Marmara Lojistik', fuelLevel: '%75',
        bodyNotes: 'Arka tampon sağ köşe boyalı; ön cam sağlam.',
        extraWorkDesc: 'Arka fren kaliper pimi + hidrolik yenileme', extraAmount: 2400,
        approvalStatus: 'Müşteri Onayladı', approvedAt: '16.12.2026 15:18', invoiced: false
      }
    ],
    contractorRisks: [
      {
        id: 'cr1', contractor: 'Ege Konut A.Ş.', creditLimit: 500000, openBalance: 310000, checkRisk: 240000, overrideApproved: false,
        sites: [{ name: 'Moda Residence B Blok', balance: 195000 }, { name: 'Fikirtepe Ticari Kule', balance: 115000 }]
      },
      {
        id: 'cr2', contractor: 'Kuzey İnşaat Ltd.', creditLimit: 400000, openBalance: 165000, checkRisk: 120000, overrideApproved: false,
        sites: [{ name: 'Kurtköy Lojistik Depo', balance: 165000 }]
      }
    ],
    uyapChecks: [
      { id: 'uy1', caseNo: '2026/892 E.', court: 'İstanbul 12. İş Mahkemesi', deadlineText: 'İstinaf dilekçesi KESİN SÜRE', dueDate: '21.12.2026', daysLeft: 4, manuallyVerifiedOnUyap: false, verifiedAt: '—' },
      { id: 'uy2', caseNo: '2026/418 E.', court: 'İstanbul 7. Asliye Ticaret', deadlineText: 'Bilirkişi raporuna itiraz süresi', dueDate: '24.12.2026', daysLeft: 7, manuallyVerifiedOnUyap: true, verifiedAt: 'Bugün 09:40' }
    ],
    onlineDeliveries: [
      { id: 'od1', platform: 'Yemeksepeti', orderCode: 'YS-84192', customer: 'Kerem B.', itemsSummary: '2x Trüflü Burger + 2x Limonata', total: 870, commissionPct: 18, status: 'Yeni' },
      { id: 'od2', platform: 'GetirYemek', orderCode: 'GY-33014', customer: 'Ece T.', itemsSummary: '1x Flat White + 2x Kruvasan', total: 355, commissionPct: 20, status: 'Mutfakta' },
      { id: 'od3', platform: 'Trendyol Yemek', orderCode: 'TY-51209', customer: 'Burak M.', itemsSummary: '2x San Sebastian + 2x Türk Kahvesi', total: 560, commissionPct: 19, status: 'Kuryede' }
    ],
    cafeOfflineMode: false,
    cafeOfflineQueue: 0,
    clinicDeposits: [
      { id: 'cd1', client: 'Zeynep Acar', specialist: 'Uzm. Elif Korkmaz', time: '10:30', lockedPrice: 2200, depositPaid: 500, noShow: false },
      { id: 'cd2', client: 'Burak Şahin', specialist: 'Dt. Caner Aydın', time: '11:45', lockedPrice: 1850, depositPaid: 0, noShow: false },
      { id: 'cd3', client: 'Merve Koç', specialist: 'Uzm. Elif Korkmaz', time: '14:00', lockedPrice: 1600, depositPaid: 400, noShow: false }
    ],
    branchTransfers: [
      { id: 'bt1', fromBranch: 'Kadıköy Şube', toBranch: 'Merkez Mağaza', model: 'Oversize Pamuklu Hoodie (Siyah)', size: 'XXL', qty: 4, status: 'Önerilen' },
      { id: 'bt2', fromBranch: 'Bakırköy Şube', toBranch: 'Merkez Mağaza', model: 'Denim Ceket Vintage (İndigo)', size: 'XS', qty: 3, status: 'Önerilen' }
    ],
    serviceSlaList: [
      { id: 'sl1', trackingCode: 'SRV-8821', device: 'MacBook Pro M3 14"', customer: 'Piksel Medya', waitingDays: 8, slaLimitDays: 5, partStatus: 'USB-C Entegre Gümrükte', partArrived: false },
      { id: 'sl2', trackingCode: 'SRV-8845', device: 'iPhone 15 Pro 256GB', customer: 'Ozan Demir', waitingDays: 3, slaLimitDays: 5, partStatus: 'Stokta Hazır', partArrived: true }
    ],
    truckStocks: [
      { id: 'ts1', plate: '34 PLS 108', rep: 'Serkan Yavuz', loadedQty: 140, soldQty: 96, returnedQty: 8, physicalCount: 34, gpsVerified: true, offlinePendingCount: 2 },
      { id: 'ts2', plate: '34 PLS 214', rep: 'Derya Kılıç', loadedQty: 185, soldQty: 142, returnedQty: 5, physicalCount: 38, gpsVerified: true, offlinePendingCount: 0 }
    ],
    subcontractStocks: [
      { id: 'sc1', vendor: 'Yıldız Elektrostatik Boya', process: 'RAL 7016 Boyama', orderNo: 'IE-2026-312', sentQty: 50, returnedGoodQty: 45, scrapQty: 2, scrapReason: 'Askı izi / yeniden boya', laborInvoiceAmount: 13500 },
      { id: 'sc2', vendor: 'Anadolu CNC Fason', process: 'Delik & Diş Açma', orderNo: 'IE-2026-304', sentQty: 60, returnedGoodQty: 38, scrapQty: 1, scrapReason: 'Kılavuz kırılması', laborInvoiceAmount: 9200 }
    ],
    bufferRules: [
      { id: 'bf1', sku: 'BRK-204', name: 'Kablosuz Barkod Okuyucu Pro', warehouseQty: 6, bufferQty: 2 },
      { id: 'bf2', sku: 'YAZ-080', name: 'Termal Fiş Yazıcı 80mm', warehouseQty: 3, bufferQty: 2 },
      { id: 'bf3', sku: 'ETK-010', name: 'Akıllı Raf Etiketi 10lu', warehouseQty: 24, bufferQty: 3 }
    ],
    payoutAudits: [
      { id: 'pa1', platform: 'Trendyol', period: '01–15 Aralık 2026', grossSales: 142000, commissionDeducted: 25560, shippingDeducted: 8940, penaltyDeducted: 1250, bankReceived: 105400 },
      { id: 'pa2', platform: 'Hepsiburada', period: '01–15 Aralık 2026', grossSales: 68500, commissionDeducted: 10960, shippingDeducted: 4120, penaltyDeducted: 0, bankReceived: 53420 }
    ]
  };
}

@Injectable({
  providedIn: 'root'
})
export class SectorPainkillersService {
  readonly state = signal<SectorPainkillersState>(this.load());

  private persist(next: SectorPainkillersState): void {
    this.state.set(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }

  private load(): SectorPainkillersState {
    const defaults = createDefaultState();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        return { ...defaults, ...(JSON.parse(raw) as Partial<SectorPainkillersState>) };
      }
    } catch {
      // ignore
    }
    return defaults;
  }

  // ---- Core ERP Bridge ----
  queueErpBridgeDraft(draft: Omit<ErpBridgeDraft, 'createdAt'>): ErpBridgeDraft {
    const full: ErpBridgeDraft = { ...draft, createdAt: new Date().toISOString() };
    try {
      localStorage.setItem(BRIDGE_KEY, JSON.stringify(full));
    } catch {
      // ignore
    }
    return full;
  }

  peekErpBridgeDraft(target?: ErpBridgeDraft['target']): ErpBridgeDraft | null {
    try {
      const raw = localStorage.getItem(BRIDGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as ErpBridgeDraft;
      if (target && parsed.target !== target) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  clearErpBridgeDraft(): void {
    try {
      localStorage.removeItem(BRIDGE_KEY);
    } catch {
      // ignore
    }
  }

  // 1. Bakkal Z-Report Reconciliation
  closeZReport(expected: number, cash: number, card: number, mealCard: number, credit: number): ZReportRecord {
    const counted = cash + card + mealCard + credit;
    const diff = Math.round((counted - expected) * 100) / 100;
    const rec: ZReportRecord = {
      id: 'zr-' + Date.now(),
      date: new Date().toLocaleDateString('tr-TR'),
      expected, cash, card, mealCard, credit, diff
    };
    const cur = this.state();
    this.persist({ ...cur, zReports: [rec, ...cur.zReports].slice(0, 8) });
    return rec;
  }

  // 2. Hırdavat Bulk Supplier Hike & Below-Cost Radar
  applySupplierHike(category: HardwarePriceWatchItem['category'] | 'Tümü', pct: number): void {
    const cur = this.state();
    this.persist({
      ...cur,
      hardwarePriceWatch: cur.hardwarePriceWatch.map(item =>
        category === 'Tümü' || item.category === category
          ? { ...item, cost: Math.round(item.cost * (1 + pct / 100)) }
          : item
      )
    });
  }

  autoFixHardwareLossPrices(): number {
    const cur = this.state();
    let fixed = 0;
    const updated = cur.hardwarePriceWatch.map(item => {
      const minSale = Math.ceil(item.cost * (1 + item.minMarginPct / 100));
      if (item.salePrice < minSale) {
        fixed += 1;
        return { ...item, salePrice: minSale };
      }
      return item;
    });
    this.persist({ ...cur, hardwarePriceWatch: updated });
    return fixed;
  }

  markWaybillInvoiced(id: string): void {
    const cur = this.state();
    this.persist({
      ...cur,
      unbilledWaybills: cur.unbilledWaybills.map(w => w.id === id ? { ...w, invoiced: true } : w)
    });
  }

  // 3. Oto Digital Extra-Work Approval
  setAutoApproval(id: string, status: AutoApprovalRecord['approvalStatus']): void {
    const cur = this.state();
    const stamp = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    this.persist({
      ...cur,
      autoApprovals: cur.autoApprovals.map(a =>
        a.id === id ? { ...a, approvalStatus: status, approvedAt: `Bugün ${stamp}` } : a
      )
    });
  }

  markAutoApprovalInvoiced(id: string): void {
    const cur = this.state();
    this.persist({
      ...cur,
      autoApprovals: cur.autoApprovals.map(a => a.id === id ? { ...a, invoiced: true } : a)
    });
  }

  // 4. Boya/İnşaat Contractor Risk Limit
  toggleContractorOverride(id: string): void {
    const cur = this.state();
    this.persist({
      ...cur,
      contractorRisks: cur.contractorRisks.map(c => c.id === id ? { ...c, overrideApproved: !c.overrideApproved } : c)
    });
  }

  recordContractorPayment(id: string, amount: number): void {
    if (amount <= 0) return;
    const cur = this.state();
    this.persist({
      ...cur,
      contractorRisks: cur.contractorRisks.map(c =>
        c.id === id ? { ...c, openBalance: Math.max(0, c.openBalance - amount) } : c
      )
    });
  }

  // 5. Hukuk UYAP Double-Check & Execution Distribution
  toggleUyapVerification(id: string): void {
    const cur = this.state();
    const stamp = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    this.persist({
      ...cur,
      uyapChecks: cur.uyapChecks.map(u =>
        u.id === id
          ? { ...u, manuallyVerifiedOnUyap: !u.manuallyVerifiedOnUyap, verifiedAt: !u.manuallyVerifiedOnUyap ? `Bugün ${stamp}` : '—' }
          : u
      )
    });
  }

  distributeExecutionCollection(collected: number, expenses: number, feePct: number): { expenses: number; attorneyFee: number; vat: number; clientNet: number } {
    const gross = Math.max(0, collected);
    const exp = Math.min(gross, Math.max(0, expenses));
    const attorneyFee = Math.round(((gross - exp) * (Math.max(0, feePct) / 100)) * 100) / 100;
    const vat = Math.round(attorneyFee * 0.20 * 100) / 100;
    const clientNet = Math.max(0, Math.round((gross - exp - attorneyFee - vat) * 100) / 100);
    return { expenses: exp, attorneyFee, vat, clientNet };
  }

  // 6. Kafe Unified Online Delivery + Offline Queue
  advanceOnlineDelivery(id: string): void {
    const cur = this.state();
    this.persist({
      ...cur,
      onlineDeliveries: cur.onlineDeliveries.map(o => {
        if (o.id !== id) return o;
        const idx = DELIVERY_FLOW.indexOf(o.status);
        return { ...o, status: DELIVERY_FLOW[Math.min(DELIVERY_FLOW.length - 1, idx + 1)] };
      })
    });
  }

  toggleCafeOfflineMode(): void {
    const cur = this.state();
    const nextOffline = !cur.cafeOfflineMode;
    this.persist({
      ...cur,
      cafeOfflineMode: nextOffline,
      cafeOfflineQueue: nextOffline ? cur.cafeOfflineQueue + 1 : 0
    });
  }

  // 7. Klinik Double-Booking Conflict Guard & No-Show
  hasSpecialistSlotConflict(appointments: ClinicAppointment[], specialist: string, time: string): boolean {
    const normSpec = specialist.trim().toLowerCase();
    const normTime = time.trim();
    return appointments.some(a =>
      a.status !== 'Tamamlandı' &&
      a.specialist.trim().toLowerCase() === normSpec &&
      a.time.trim() === normTime
    );
  }

  toggleClinicNoShow(id: string): void {
    const cur = this.state();
    this.persist({
      ...cur,
      clinicDeposits: cur.clinicDeposits.map(d => d.id === id ? { ...d, noShow: !d.noShow } : d)
    });
  }

  collectClinicDeposit(id: string, amount = 500): void {
    const cur = this.state();
    this.persist({
      ...cur,
      clinicDeposits: cur.clinicDeposits.map(d => d.id === id ? { ...d, depositPaid: d.depositPaid + amount } : d)
    });
  }

  // 8. Tekstil Branch Size Transfer
  advanceBranchTransfer(id: string): void {
    const cur = this.state();
    this.persist({
      ...cur,
      branchTransfers: cur.branchTransfers.map(t => {
        if (t.id !== id) return t;
        const idx = TRANSFER_FLOW.indexOf(t.status);
        return { ...t, status: TRANSFER_FLOW[Math.min(TRANSFER_FLOW.length - 1, idx + 1)] };
      })
    });
  }

  // 9. Teknik Servis SLA Tracker
  markSlaPartArrived(id: string): void {
    const cur = this.state();
    this.persist({
      ...cur,
      serviceSlaList: cur.serviceSlaList.map(s =>
        s.id === id ? { ...s, partArrived: true, partStatus: 'Parça Teslim Alındı — Montajda' } : s
      )
    });
  }

  // 10. Toptan Truck Stock Reconcile & Offline Sync
  adjustTruckPhysical(id: string, delta: number): void {
    const cur = this.state();
    this.persist({
      ...cur,
      truckStocks: cur.truckStocks.map(t =>
        t.id === id ? { ...t, physicalCount: Math.max(0, t.physicalCount + delta) } : t
      )
    });
  }

  syncTruckOfflineQueue(id: string): void {
    const cur = this.state();
    this.persist({
      ...cur,
      truckStocks: cur.truckStocks.map(t => t.id === id ? { ...t, offlinePendingCount: 0 } : t)
    });
  }

  // 11. Üretim Subcontractor Virtual Warehouse
  receiveSubcontractReturn(id: string, goodQty: number, scrapQty: number): void {
    const cur = this.state();
    this.persist({
      ...cur,
      subcontractStocks: cur.subcontractStocks.map(s => {
        if (s.id !== id) return s;
        const remaining = Math.max(0, s.sentQty - s.returnedGoodQty - s.scrapQty);
        const appliedGood = Math.min(remaining, Math.max(0, goodQty));
        const appliedScrap = Math.min(Math.max(0, remaining - appliedGood), Math.max(0, scrapQty));
        return { ...s, returnedGoodQty: s.returnedGoodQty + appliedGood, scrapQty: s.scrapQty + appliedScrap };
      })
    });
  }

  // 12. E-Ticaret Buffer Stock & Payout Discrepancy
  adjustBufferStock(id: string, delta: number): void {
    const cur = this.state();
    this.persist({
      ...cur,
      bufferRules: cur.bufferRules.map(b =>
        b.id === id ? { ...b, bufferQty: Math.max(0, Math.min(b.warehouseQty, b.bufferQty + delta)) } : b
      )
    });
  }

  computePayoutDiscrepancy(p: MarketplacePayoutAudit): { expectedPayout: number; discrepancy: number } {
    const expectedPayout = Math.round((p.grossSales - p.commissionDeducted - p.shippingDeducted - p.penaltyDeducted) * 100) / 100;
    const discrepancy = Math.round((p.bankReceived - expectedPayout) * 100) / 100;
    return { expectedPayout, discrepancy };
  }
}
