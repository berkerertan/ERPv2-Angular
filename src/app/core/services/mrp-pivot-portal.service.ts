import { Injectable, signal } from '@angular/core';

const STORAGE_KEY = 'multifo_paket_cd_v1';

// ── C1: Çok Seviyeli BOM (3 Seviye) + CRP Kapasite + GÜG Maliyet Sapması ────
export interface BomTreeNode {
  id: string;
  sku: string;
  name: string;
  level: 0 | 1 | 2;
  parentId?: string;
  qtyPerParent: number;
  unit: string;
  unitCost: number;
  stockOnHand: number;
}

export interface ExplodedMaterialRow {
  node: BomTreeNode;
  grossRequired: number;
  stockOnHand: number;
  netToBuy: number;
  totalCost: number;
}

export interface WorkCenterCrpRow {
  id: string;
  name: string;
  weeklyCapHours: number;
  existingLoadHours: number;
  hoursPerFinishedUnit: number;
  hourlyOverheadRate: number; // GÜG dağıtım anahtarı (₺/saat)
}

// ── C2: Dinamik BI Pivot & KDV İcmali ───────────────────────────────────────
export type PivotRowDim = 'branch' | 'customer' | 'category' | 'salesRep' | 'costCenter';
export type PivotColDim = 'month' | 'channel' | 'vatRate';
export type PivotMetric = 'revenue' | 'netProfit' | 'marginPct' | 'qty';

export interface BiSalesFactRow {
  id: string;
  month: 'Ekim' | 'Kasım' | 'Aralık';
  branch: 'Merkez İstanbul' | 'Ankara Şube' | 'İzmir Şube';
  customer: 'Anadolu Teknoloji' | 'Kuzey Yapı İnşaat' | 'Marmara Gıda' | 'Ege Tekstil' | 'Delta Makine';
  category: 'Hırdavat' | 'Elektronik' | 'Boya' | 'Yedek Parça' | 'Tekstil';
  salesRep: 'Serkan A.' | 'Elif K.' | 'Murat D.';
  costCenter: 'Perakende' | 'Kurumsal B2B' | 'E-Ticaret';
  channel: 'Mağaza' | 'B2B Bayi' | 'E-Ticaret';
  vatRate: '%20' | '%10' | '%1';
  qty: number;
  revenue: number;
  cost: number;
}

export interface PivotResult {
  colKeys: string[];
  rows: { rowKey: string; cells: Record<string, number>; rowTotal: number }[];
  colTotals: Record<string, number>;
  grandTotal: number;
}

// ── D2: Halka Açık B2B Müşteri / Bayi Self-Servis Portalı ───────────────────
export interface B2BDealerProfile {
  code: string;
  name: string;
  city: string;
  creditLimit: number;
  openBalance: number;
  discountPct: number;
  paymentLinkCode: string;
  openInvoices: { invoiceNo: string; date: string; dueDate: string; amount: number; status: 'Açık' | 'Vadesi Yakın' }[];
}

export interface B2BCatalogItem {
  sku: string;
  name: string;
  listPrice: number;
  atpStock: number;
  unit: string;
}

export interface B2BSubmittedOrder {
  id: string;
  orderNo: string;
  dealerCode: string;
  dealerName: string;
  date: string;
  itemSummary: string;
  totalNet: number;
  status: 'Onaylandı · Depoya İletildi';
}

export interface PaketCDState {
  savedPivotPresets: { id: string; name: string; rowDim: PivotRowDim; colDim: PivotColDim; metric: PivotMetric }[];
  b2bOrders: B2BSubmittedOrder[];
}

export const MULTI_LEVEL_BOM: BomTreeNode[] = [
  { id: 'n-0', sku: 'MAM-PANO-01', name: 'Endüstriyel CNC Kontrol Panosu (Ana Mamul)', level: 0, qtyPerParent: 1, unit: 'Adet', unitCost: 0, stockOnHand: 4 },
  // Level 1: Yarı Mamuller (Alt Montaj)
  { id: 'n-1', sku: 'YM-GUC-01', name: 'Güç Dağıtım Alt Montaj Modülü', level: 1, parentId: 'n-0', qtyPerParent: 1, unit: 'Set', unitCost: 0, stockOnHand: 6 },
  { id: 'n-2', sku: 'YM-PLC-02', name: 'PLC Kontrol Kartı Ünitesi', level: 1, parentId: 'n-0', qtyPerParent: 1, unit: 'Set', unitCost: 0, stockOnHand: 3 },
  { id: 'n-3', sku: 'YM-GOV-03', name: 'IP65 Elektrostatik Çelik Pano Gövdesi', level: 1, parentId: 'n-0', qtyPerParent: 1, unit: 'Adet', unitCost: 0, stockOnHand: 5 },
  // Level 2: Hammaddeler
  { id: 'n-11', sku: 'HM-BARA', name: 'Elektrolitik Bakır Bara (30x5mm)', level: 2, parentId: 'n-1', qtyPerParent: 2.5, unit: 'Metre', unitCost: 420, stockOnHand: 40 },
  { id: 'n-12', sku: 'HM-PSU24', name: '24V 20A Endüstriyel Güç Kaynağı', level: 2, parentId: 'n-1', qtyPerParent: 2, unit: 'Adet', unitCost: 1350, stockOnHand: 28 },
  { id: 'n-21', sku: 'HM-CPU', name: '32-Bit PLC İşlemci Modülü', level: 2, parentId: 'n-2', qtyPerParent: 1, unit: 'Adet', unitCost: 4850, stockOnHand: 18 },
  { id: 'n-22', sku: 'HM-KLM', name: 'Ray Tipi Otomasyon Klemensi', level: 2, parentId: 'n-2', qtyPerParent: 24, unit: 'Adet', unitCost: 22, stockOnHand: 420 },
  { id: 'n-31', sku: 'HM-SAC', name: '2mm DKP Çelik Sac Levha', level: 2, parentId: 'n-3', qtyPerParent: 18, unit: 'kg', unitCost: 48, stockOnHand: 310 },
  { id: 'n-32', sku: 'HM-KLT', name: 'Paslanmaz Pano Kilidi & Conta Seti', level: 2, parentId: 'n-3', qtyPerParent: 2, unit: 'Set', unitCost: 290, stockOnHand: 50 }
];

export const WORK_CENTERS_CRP: WorkCenterCrpRow[] = [
  { id: 'wc-1', name: 'CNC Lazer Sac Kesim', weeklyCapHours: 45, existingLoadHours: 28, hoursPerFinishedUnit: 0.75, hourlyOverheadRate: 920 },
  { id: 'wc-2', name: 'Abkant Büküm & Kaynak', weeklyCapHours: 45, existingLoadHours: 34, hoursPerFinishedUnit: 0.9, hourlyOverheadRate: 780 },
  { id: 'wc-3', name: 'Elektrik Pano Montaj Hattı', weeklyCapHours: 80, existingLoadHours: 52, hoursPerFinishedUnit: 1.8, hourlyOverheadRate: 640 },
  { id: 'wc-4', name: 'Kalite & Yük Test İstasyonu', weeklyCapHours: 40, existingLoadHours: 24, hoursPerFinishedUnit: 0.6, hourlyOverheadRate: 510 }
];

export const BI_SALES_FACTS: BiSalesFactRow[] = [
  { id: 'f1', month: 'Ekim', branch: 'Merkez İstanbul', customer: 'Anadolu Teknoloji', category: 'Elektronik', salesRep: 'Serkan A.', costCenter: 'Kurumsal B2B', channel: 'B2B Bayi', vatRate: '%20', qty: 42, revenue: 318000, cost: 224000 },
  { id: 'f2', month: 'Ekim', branch: 'Ankara Şube', customer: 'Kuzey Yapı İnşaat', category: 'Hırdavat', salesRep: 'Elif K.', costCenter: 'Kurumsal B2B', channel: 'B2B Bayi', vatRate: '%20', qty: 120, revenue: 264000, cost: 188000 },
  { id: 'f3', month: 'Ekim', branch: 'İzmir Şube', customer: 'Ege Tekstil', category: 'Tekstil', salesRep: 'Murat D.', costCenter: 'E-Ticaret', channel: 'E-Ticaret', vatRate: '%10', qty: 210, revenue: 245000, cost: 142000 },
  { id: 'f4', month: 'Kasım', branch: 'Merkez İstanbul', customer: 'Delta Makine', category: 'Yedek Parça', salesRep: 'Serkan A.', costCenter: 'Kurumsal B2B', channel: 'B2B Bayi', vatRate: '%20', qty: 65, revenue: 412000, cost: 286000 },
  { id: 'f5', month: 'Kasım', branch: 'Ankara Şube', customer: 'Kuzey Yapı İnşaat', category: 'Boya', salesRep: 'Elif K.', costCenter: 'Perakende', channel: 'Mağaza', vatRate: '%20', qty: 95, revenue: 298000, cost: 205000 },
  { id: 'f6', month: 'Kasım', branch: 'İzmir Şube', customer: 'Marmara Gıda', category: 'Hırdavat', salesRep: 'Murat D.', costCenter: 'E-Ticaret', channel: 'E-Ticaret', vatRate: '%1', qty: 340, revenue: 184000, cost: 141000 },
  { id: 'f7', month: 'Aralık', branch: 'Merkez İstanbul', customer: 'Anadolu Teknoloji', category: 'Elektronik', salesRep: 'Serkan A.', costCenter: 'Kurumsal B2B', channel: 'B2B Bayi', vatRate: '%20', qty: 58, revenue: 468000, cost: 319000 },
  { id: 'f8', month: 'Aralık', branch: 'Merkez İstanbul', customer: 'Ege Tekstil', category: 'Tekstil', salesRep: 'Elif K.', costCenter: 'E-Ticaret', channel: 'E-Ticaret', vatRate: '%10', qty: 280, revenue: 356000, cost: 198000 },
  { id: 'f9', month: 'Aralık', branch: 'Ankara Şube', customer: 'Delta Makine', category: 'Yedek Parça', salesRep: 'Serkan A.', costCenter: 'Perakende', channel: 'Mağaza', vatRate: '%20', qty: 74, revenue: 392000, cost: 268000 },
  { id: 'f10', month: 'Aralık', branch: 'İzmir Şube', customer: 'Kuzey Yapı İnşaat', category: 'Boya', salesRep: 'Murat D.', costCenter: 'Kurumsal B2B', channel: 'B2B Bayi', vatRate: '%20', qty: 145, revenue: 426000, cost: 291000 }
];

export const B2B_DEALERS: Record<string, B2BDealerProfile> = {
  'BAYI-ANADOLU': {
    code: 'BAYI-ANADOLU', name: 'Anadolu Teknoloji & Dağıtım A.Ş.', city: 'İstanbul / Ümraniye',
    creditLimit: 500000, openBalance: 148500, discountPct: 14, paymentLinkCode: 'PAY-9041',
    openInvoices: [
      { invoiceNo: 'FTR-2026-0842', date: '12.12.2026', dueDate: '27.12.2026', amount: 48500, status: 'Vadesi Yakın' },
      { invoiceNo: 'FTR-2026-0819', date: '02.12.2026', dueDate: '02.01.2027', amount: 100000, status: 'Açık' }
    ]
  },
  'BAYI-EGE': {
    code: 'BAYI-EGE', name: 'Ege Yapı Market & Nalburiye Ltd.', city: 'İzmir / Bornova',
    creditLimit: 350000, openBalance: 92400, discountPct: 12, paymentLinkCode: 'PAY-9042',
    openInvoices: [
      { invoiceNo: 'FTR-2026-0838', date: '14.12.2026', dueDate: '29.12.2026', amount: 92400, status: 'Vadesi Yakın' }
    ]
  },
  'BAYI-KUZEY': {
    code: 'BAYI-KUZEY', name: 'Kuzey İnşaat Malzemeleri A.Ş.', city: 'Ankara / Ostim',
    creditLimit: 600000, openBalance: 215000, discountPct: 16, paymentLinkCode: 'PAY-9042',
    openInvoices: [
      { invoiceNo: 'FTR-2026-0825', date: '08.12.2026', dueDate: '23.12.2026', amount: 125000, status: 'Vadesi Yakın' },
      { invoiceNo: 'FTR-2026-0831', date: '15.12.2026', dueDate: '15.01.2027', amount: 90000, status: 'Açık' }
    ]
  }
};

export const B2B_CATALOG: B2BCatalogItem[] = [
  { sku: 'ELK-325', name: '3x2.5mm NYM Bakır Kablo (100m Top)', listPrice: 3290, atpStock: 48, unit: 'Top' },
  { sku: 'BOY-15L', name: 'Silikonlu İç Cephe Boyası 15L', listPrice: 2850, atpStock: 64, unit: 'Kova' },
  { sku: 'HRD-840', name: 'Hilti SDS-Plus Kırıcı Delici Set', listPrice: 14900, atpStock: 12, unit: 'Set' },
  { sku: 'OTO-AKU', name: 'Varta 72Ah EFB Start-Stop Akü', listPrice: 4850, atpStock: 31, unit: 'Adet' },
  { sku: 'ELN-ANC', name: 'Sony WH-1000XM5 Kablosuz Kulaklık', listPrice: 13490, atpStock: 15, unit: 'Adet' }
];

const DEFAULT_STATE: PaketCDState = {
  savedPivotPresets: [
    { id: 'pr-1', name: 'Şube × Ay Net Kâr Analizi', rowDim: 'branch', colDim: 'month', metric: 'netProfit' },
    { id: 'pr-2', name: 'Müşteri × Kanal Ciro Dağılımı', rowDim: 'customer', colDim: 'channel', metric: 'revenue' },
    { id: 'pr-3', name: 'Kategori × KDV Oranı Marj %', rowDim: 'category', colDim: 'vatRate', metric: 'marginPct' }
  ],
  b2bOrders: [
    {
      id: 'b2b-1', orderNo: 'B2B-2026-0411', dealerCode: 'BAYI-ANADOLU',
      dealerName: 'Anadolu Teknoloji & Dağıtım A.Ş.', date: '18.12.2026',
      itemSummary: '10 Top Bakır Kablo, 4 Set Kırıcı Delici', totalNet: 79550, status: 'Onaylandı · Depoya İletildi'
    }
  ]
};

@Injectable({ providedIn: 'root' })
export class MrpPivotPortalService {
  readonly state = signal<PaketCDState>(this.load());

  // ── C1: Çok Seviyeli BOM Patlatma + CRP Kapasite + GÜG Sapma ──────────────
  explodeMultiLevelBom(orderQty: number): {
    exploded: ExplodedMaterialRow[];
    unitDirectMaterialCost: number;
    totalMaterialCost: number;
    shortageCount: number;
  } {
    const qty = Math.max(1, orderQty);
    const byId = new Map(MULTI_LEVEL_BOM.map(n => [n.id, n]));

    // Her düğümün ana mamule göre toplam çarpanını özyinelemeli bul
    const multiplierFor = (node: BomTreeNode): number => {
      if (!node.parentId) return 1;
      const parent = byId.get(node.parentId);
      return parent ? node.qtyPerParent * multiplierFor(parent) : node.qtyPerParent;
    };

    const rawNodes = MULTI_LEVEL_BOM.filter(n => n.level === 2);
    let unitDirectMaterialCost = 0;
    let shortageCount = 0;

    const exploded: ExplodedMaterialRow[] = rawNodes.map(node => {
      const perFinished = multiplierFor(node);
      unitDirectMaterialCost += perFinished * node.unitCost;
      const grossRequired = Math.round(perFinished * qty * 100) / 100;
      const netToBuy = Math.max(0, Math.round((grossRequired - node.stockOnHand) * 100) / 100);
      if (netToBuy > 0) shortageCount++;
      return {
        node,
        grossRequired,
        stockOnHand: node.stockOnHand,
        netToBuy,
        totalCost: Math.round(grossRequired * node.unitCost)
      };
    });

    return {
      exploded,
      unitDirectMaterialCost: Math.round(unitDirectMaterialCost),
      totalMaterialCost: Math.round(unitDirectMaterialCost * qty),
      shortageCount
    };
  }

  evaluateCrpAndOverhead(orderQty: number, actualMaterialVariancePct = 4, actualLaborVariancePct = 6): {
    centers: {
      center: WorkCenterCrpRow;
      orderHours: number;
      totalHours: number;
      loadPct: number;
      isBottleneck: boolean;
      allocatedOverheadTl: number;
    }[];
    bottleneckCount: number;
    stdTotalCost: number;
    actualTotalCost: number;
    varianceTl: number;
    totalOverheadTl: number;
  } {
    const qty = Math.max(1, orderQty);
    const bom = this.explodeMultiLevelBom(qty);
    let bottleneckCount = 0;
    let totalOverheadTl = 0;

    const centers = WORK_CENTERS_CRP.map(center => {
      const orderHours = Math.round(center.hoursPerFinishedUnit * qty * 10) / 10;
      const totalHours = Math.round((center.existingLoadHours + orderHours) * 10) / 10;
      const loadPct = Math.round((totalHours / center.weeklyCapHours) * 100);
      const isBottleneck = loadPct > 100;
      if (isBottleneck) bottleneckCount++;
      const allocatedOverheadTl = Math.round(orderHours * center.hourlyOverheadRate);
      totalOverheadTl += allocatedOverheadTl;
      return { center, orderHours, totalHours, loadPct, isBottleneck, allocatedOverheadTl };
    });

    const stdLabor = Math.round(qty * 1850);
    const stdTotalCost = bom.totalMaterialCost + stdLabor + totalOverheadTl;
    const actualMat = Math.round(bom.totalMaterialCost * (1 + actualMaterialVariancePct / 100));
    const actualLab = Math.round(stdLabor * (1 + actualLaborVariancePct / 100));
    const actualTotalCost = actualMat + actualLab + totalOverheadTl;
    return {
      centers,
      bottleneckCount,
      stdTotalCost,
      actualTotalCost,
      varianceTl: actualTotalCost - stdTotalCost,
      totalOverheadTl
    };
  }

  // ── C2: Dinamik BI Pivot Motoru ───────────────────────────────────────────
  buildPivot(rowDim: PivotRowDim, colDim: PivotColDim, metric: PivotMetric): PivotResult {
    const rowSet = new Set<string>();
    const colSet = new Set<string>();
    const aggRev = new Map<string, number>();
    const aggCost = new Map<string, number>();
    const aggQty = new Map<string, number>();

    for (const f of BI_SALES_FACTS) {
      const rk = String(f[rowDim]);
      const ck = String(f[colDim]);
      rowSet.add(rk);
      colSet.add(ck);
      const key = `${rk}|||${ck}`;
      aggRev.set(key, (aggRev.get(key) ?? 0) + f.revenue);
      aggCost.set(key, (aggCost.get(key) ?? 0) + f.cost);
      aggQty.set(key, (aggQty.get(key) ?? 0) + f.qty);
    }

    const colKeys = Array.from(colSet);
    const rowKeys = Array.from(rowSet);

    const calcVal = (rev: number, cost: number, qty: number): number => {
      if (metric === 'revenue') return Math.round(rev);
      if (metric === 'netProfit') return Math.round(rev - cost);
      if (metric === 'qty') return qty;
      return rev > 0 ? Math.round(((rev - cost) / rev) * 1000) / 10 : 0;
    };

    const colRev = new Map<string, number>();
    const colCost = new Map<string, number>();
    const colQty = new Map<string, number>();
    let gRev = 0, gCost = 0, gQty = 0;

    const rows = rowKeys.map(rk => {
      const cells: Record<string, number> = {};
      let rRev = 0, rCost = 0, rQty = 0;
      for (const ck of colKeys) {
        const key = `${rk}|||${ck}`;
        const rev = aggRev.get(key) ?? 0;
        const cost = aggCost.get(key) ?? 0;
        const qty = aggQty.get(key) ?? 0;
        cells[ck] = calcVal(rev, cost, qty);
        rRev += rev; rCost += cost; rQty += qty;
        colRev.set(ck, (colRev.get(ck) ?? 0) + rev);
        colCost.set(ck, (colCost.get(ck) ?? 0) + cost);
        colQty.set(ck, (colQty.get(ck) ?? 0) + qty);
      }
      gRev += rRev; gCost += rCost; gQty += rQty;
      return { rowKey: rk, cells, rowTotal: calcVal(rRev, rCost, rQty) };
    });

    const colTotals: Record<string, number> = {};
    for (const ck of colKeys) {
      colTotals[ck] = calcVal(colRev.get(ck) ?? 0, colCost.get(ck) ?? 0, colQty.get(ck) ?? 0);
    }

    return {
      colKeys,
      rows,
      colTotals,
      grandTotal: calcVal(gRev, gCost, gQty)
    };
  }

  savePivotPreset(name: string, rowDim: PivotRowDim, colDim: PivotColDim, metric: PivotMetric): void {
    const clean = name.trim() || 'Özel Pivot Görünümü';
    this.update(curr => ({
      ...curr,
      savedPivotPresets: [{ id: `pr-${Date.now()}`, name: clean, rowDim, colDim, metric }, ...curr.savedPivotPresets].slice(0, 10)
    }));
  }

  // ── D2: B2B Self-Servis Portal Sipariş Kaydı ──────────────────────────────
  resolveDealer(code: string): B2BDealerProfile | null {
    const clean = (code || '').trim().toUpperCase();
    return B2B_DEALERS[clean] ?? null;
  }

  submitB2BOrder(dealer: B2BDealerProfile, items: { name: string; qty: number; netUnit: number }[]): B2BSubmittedOrder {
    const totalNet = Math.round(items.reduce((s, i) => s + i.qty * i.netUnit, 0));
    const order: B2BSubmittedOrder = {
      id: `b2b-${Date.now()}`,
      orderNo: `B2B-2026-0${Math.floor(420 + Math.random() * 550)}`,
      dealerCode: dealer.code,
      dealerName: dealer.name,
      date: new Date().toLocaleDateString('tr-TR'),
      itemSummary: items.map(i => `${i.qty}× ${i.name.split(' ')[0]}`).join(', '),
      totalNet,
      status: 'Onaylandı · Depoya İletildi'
    };
    this.update(curr => ({ ...curr, b2bOrders: [order, ...curr.b2bOrders] }));
    return order;
  }

  private update(fn: (s: PaketCDState) => PaketCDState): void {
    this.state.update(curr => {
      const next = fn(curr);
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  }

  private load(): PaketCDState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.savedPivotPresets) && Array.isArray(parsed.b2bOrders)) {
          return parsed;
        }
      }
    } catch { /* ignore */ }
    return DEFAULT_STATE;
  }
}
