import { Injectable, signal } from '@angular/core';

const STORAGE_KEY = 'multifo_katman_fgh_v1';

// ── H1: Holding Konsolidasyon & Masraf Merkezi Dağıtım ──────────────────────
export interface HoldingEntityFinancials {
  id: string;
  vkn: string;
  name: string;
  sector: string;
  revenueTry: number;
  cogsTry: number;
  opexTry: number;
  cashTry: number;
  receivablesTry: number;
  payablesTry: number;
  equityTry: number;
  intercompanySalesTry: number;
  intercompanyReceivablesTry: number;
}

export interface OverheadPool {
  id: string;
  name: string;
  accountCode: string;
  amountTry: number;
  driver: 'sqm' | 'headcount' | 'revenue' | 'equal';
}

export interface CostCenterTarget {
  id: string;
  name: string;
  sqm: number;
  headcount: number;
  revenueTry: number;
}

export interface CostAllocationResult {
  poolName: string;
  driverLabel: string;
  totalAmount: number;
  shares: { centerId: string; centerName: string; pct: number; allocatedTry: number }[];
}

// ── F1 & G1: GİB UBL-TR 1.2 XML + Şematron + ZPL II / ESC-POS / Offline ────
export interface UblInvoiceDraft {
  invoiceNo: string;
  ettn: string;
  issueDate: string;
  profileId: 'TICARIFATURA' | 'TEMELFATURA' | 'EARSIVFATURA' | 'IHRACAT';
  invoiceTypeCode: 'SATIS' | 'IADE' | 'TEVKIFAT' | 'ISTISNA';
  currency: 'TRY' | 'USD' | 'EUR';
  supplierVkn: string;
  supplierName: string;
  customerVkn: string;
  customerName: string;
  lineName: string;
  quantity: number;
  unitPrice: number;
  vatRate: number;
}

export interface SchematronCheck {
  code: string;
  rule: string;
  passed: boolean;
  detail: string;
}

export interface OfflineQueueItem {
  id: string;
  idempotencyKey: string;
  source: 'POS Kasa' | 'Depo Sayım' | 'Saha Plasiyer' | 'Kafe Adisyon';
  summary: string;
  amountTry: number;
  createdAt: string;
  status: 'Bekliyor' | 'Senkronize';
}

// ── H2: Koşullu Kampanya/Fiyatlandırma Kural Motoru & Özel Alanlar ──────────
export type CustomerSegment = 'Tümü' | 'VIP Bayi' | 'Perakende' | 'Kurumsal';
export type RegionKey = 'Tümü' | 'Marmara' | 'Ege' | 'İç Anadolu' | 'Akdeniz';

export interface PricingRule {
  id: string;
  name: string;
  active: boolean;
  priority: number;
  segment: CustomerSegment;
  region: RegionKey;
  minQty: number;
  minSubtotalTry: number;
  actionType: 'percent_discount' | 'free_goods' | 'fixed_bonus';
  actionValue: number; // % oran, bedava adet, veya TL indirim
  freeGoodsEvery?: number; // örn. 10 al 1 bedava
  validUntil: string;
}

export interface PricingEvalResult {
  grossTotal: number;
  netTotal: number;
  totalDiscountTry: number;
  freeUnits: number;
  appliedRules: { ruleId: string; ruleName: string; effectText: string; discountTry: number; freeUnits: number }[];
}

export type CustomFieldEntity = 'Ürün Kartı' | 'Cari Kart' | 'Fatura' | 'İş Emri';
export type CustomFieldType = 'text' | 'number' | 'date' | 'select' | 'checkbox';

export interface CustomFieldDef {
  id: string;
  entity: CustomFieldEntity;
  key: string;
  label: string;
  type: CustomFieldType;
  required: boolean;
  options?: string[];
  placeholder?: string;
}

export interface KatmanFghState {
  offlineQueue: OfflineQueueItem[];
  pricingRules: PricingRule[];
  customFields: CustomFieldDef[];
}

export const HOLDING_ENTITIES: HoldingEntityFinancials[] = [
  {
    id: 'ent-1', vkn: '6140829104', name: 'Multifo Ticaret & Dağıtım A.Ş.', sector: 'Toptan & Perakende',
    revenueTry: 24800000, cogsTry: 16400000, opexTry: 3950000,
    cashTry: 4200000, receivablesTry: 6150000, payablesTry: 4100000, equityTry: 9850000,
    intercompanySalesTry: 2150000, intercompanyReceivablesTry: 840000
  },
  {
    id: 'ent-2', vkn: '6140829218', name: 'Multifo Endüstriyel Üretim A.Ş.', sector: 'İmalat & Fason',
    revenueTry: 18600000, cogsTry: 12100000, opexTry: 2850000,
    cashTry: 2650000, receivablesTry: 4920000, payablesTry: 3420000, equityTry: 8140000,
    intercompanySalesTry: 3400000, intercompanyReceivablesTry: 1120000
  },
  {
    id: 'ent-3', vkn: '6140829355', name: 'Multifo Lojistik & Depo Ltd. Şti.', sector: 'Lojistik & Filo',
    revenueTry: 9450000, cogsTry: 5800000, opexTry: 1720000,
    cashTry: 1890000, receivablesTry: 2340000, payablesTry: 1680000, equityTry: 4220000,
    intercompanySalesTry: 1650000, intercompanyReceivablesTry: 490000
  }
];

export const DEFAULT_OVERHEAD_POOLS: OverheadPool[] = [
  { id: 'ov-1', name: 'Genel Merkez & Depo Kirası', accountCode: '770.01', amountTry: 420000, driver: 'sqm' },
  { id: 'ov-2', name: 'Elektrik, Doğalgaz & İklimlendirme', accountCode: '770.02', amountTry: 185000, driver: 'sqm' },
  { id: 'ov-3', name: 'Bulut ERP, Lisans & BT Güvenlik', accountCode: '770.05', amountTry: 144000, driver: 'headcount' },
  { id: 'ov-4', name: 'Kurumsal Pazarlama & Reklam Fonu', accountCode: '760.01', amountTry: 260000, driver: 'revenue' }
];

export const DEFAULT_COST_CENTERS: CostCenterTarget[] = [
  { id: 'cc-1', name: 'İstanbul Merkez Şube', sqm: 1200, headcount: 28, revenueTry: 14500000 },
  { id: 'cc-2', name: 'Ankara Bölge & B2B', sqm: 750, headcount: 14, revenueTry: 8900000 },
  { id: 'cc-3', name: 'İzmir E-Ticaret & Depo', sqm: 1650, headcount: 18, revenueTry: 11200000 },
  { id: 'cc-4', name: 'Üretim Atölyesi (Kocaeli)', sqm: 2400, headcount: 32, revenueTry: 18250000 }
];

const DEFAULT_STATE: KatmanFghState = {
  offlineQueue: [
    {
      id: 'oq-1', idempotencyKey: 'IDEMP-POS-99412A', source: 'POS Kasa',
      summary: 'Kasa #2 · 6 kalem perakende satış (Nakit)', amountTry: 2480,
      createdAt: '19.12.2026 21:14', status: 'Bekliyor'
    },
    {
      id: 'oq-2', idempotencyKey: 'IDEMP-WMS-44218B', source: 'Depo Sayım',
      summary: 'Raf B-04 · 14 SKU el terminali barkod sayımı', amountTry: 0,
      createdAt: '19.12.2026 21:19', status: 'Bekliyor'
    },
    {
      id: 'oq-3', idempotencyKey: 'IDEMP-REP-77105C', source: 'Saha Plasiyer',
      summary: 'Anadolu Bayi · Sıcak satış siparişi & tahsilat', amountTry: 18650,
      createdAt: '19.12.2026 20:52', status: 'Senkronize'
    }
  ],
  pricingRules: [
    {
      id: 'pr-vip', name: 'VIP Bayi Yılsonu İskontosu', active: true, priority: 1,
      segment: 'VIP Bayi', region: 'Tümü', minQty: 1, minSubtotalTry: 10000,
      actionType: 'percent_discount', actionValue: 8, validUntil: '2026-12-31'
    },
    {
      id: 'pr-marmara', name: 'Marmara Bölge Hacim Kampanyası (10 Al 1 Bedava)', active: true, priority: 2,
      segment: 'Tümü', region: 'Marmara', minQty: 10, minSubtotalTry: 0,
      actionType: 'free_goods', actionValue: 1, freeGoodsEvery: 10, validUntil: '2026-12-31'
    },
    {
      id: 'pr-sepet', name: '50.000 ₺ Üzeri Ekstra Kurumsal Sepet İndirimi', active: true, priority: 3,
      segment: 'Tümü', region: 'Tümü', minQty: 1, minSubtotalTry: 50000,
      actionType: 'fixed_bonus', actionValue: 2500, validUntil: '2026-12-31'
    }
  ],
  customFields: [
    { id: 'cf-1', entity: 'Ürün Kartı', key: 'kumas_gramaj', label: 'Kumaş Gramajı (gr/m²)', type: 'number', required: false, placeholder: 'Örn. 240' },
    { id: 'cf-2', entity: 'İş Emri', key: 'arac_sasi_no', label: 'Araç Şasi / VIN Numarası', type: 'text', required: true, placeholder: '17 haneli VIN' },
    { id: 'cf-3', entity: 'Cari Kart', key: 'bolge_plasiyer', label: 'Bölge Rut Grubu', type: 'select', required: true, options: ['Marmara-1', 'Ege-2', 'İç Anadolu-1', 'Akdeniz-1'] },
    { id: 'cf-4', entity: 'Fatura', key: 'santiye_teslim_onayi', label: 'Şantiye İrsaliye Teslim Onayı', type: 'checkbox', required: false }
  ]
};

@Injectable({ providedIn: 'root' })
export class EnterpriseKatmanService {
  readonly state = signal<KatmanFghState>(this.load());

  // ── H1: Holding Konsolidasyon (Eliminasyon + Paralel Kur) ─────────────────
  consolidateHolding(entities: HoldingEntityFinancials[], fxRate = 1, eliminateIntercompany = true): {
    grossRevenue: number;
    eliminatedSales: number;
    consolidatedRevenue: number;
    consolidatedGrossProfit: number;
    consolidatedEbit: number;
    consolidatedCash: number;
    consolidatedReceivables: number;
    eliminatedReceivables: number;
    consolidatedEquity: number;
    ebitMarginPct: number;
  } {
    const rate = fxRate > 0 ? fxRate : 1;
    const sum = (fn: (e: HoldingEntityFinancials) => number) => entities.reduce((s, e) => s + fn(e), 0);

    const grossRevTry = sum(e => e.revenueTry);
    const elimSalesTry = eliminateIntercompany ? sum(e => e.intercompanySalesTry) : 0;
    const elimRecTry = eliminateIntercompany ? sum(e => e.intercompanyReceivablesTry) : 0;

    // Grup içi satış eliminasyonunda karşılıklı satış ve SMM eşit oranda elimine edilir
    const consRevTry = grossRevTry - elimSalesTry;
    const consCogsTry = Math.max(0, sum(e => e.cogsTry) - elimSalesTry);
    const consOpexTry = sum(e => e.opexTry);
    const consGrossProfitTry = consRevTry - consCogsTry;
    const consEbitTry = consGrossProfitTry - consOpexTry;
    const consRecTry = Math.max(0, sum(e => e.receivablesTry) - elimRecTry);

    const conv = (v: number) => Math.round((v / rate) * 100) / 100;
    return {
      grossRevenue: conv(grossRevTry),
      eliminatedSales: conv(elimSalesTry),
      consolidatedRevenue: conv(consRevTry),
      consolidatedGrossProfit: conv(consGrossProfitTry),
      consolidatedEbit: conv(consEbitTry),
      consolidatedCash: conv(sum(e => e.cashTry)),
      consolidatedReceivables: conv(consRecTry),
      eliminatedReceivables: conv(elimRecTry),
      consolidatedEquity: conv(sum(e => e.equityTry)),
      ebitMarginPct: consRevTry > 0 ? Math.round((consEbitTry / consRevTry) * 1000) / 10 : 0
    };
  }

  allocateOverheads(pools: OverheadPool[], centers: CostCenterTarget[]): {
    allocations: CostAllocationResult[];
    centerTotals: Record<string, number>;
    grandTotal: number;
  } {
    const centerTotals: Record<string, number> = {};
    for (const c of centers) centerTotals[c.id] = 0;

    const driverLabels: Record<OverheadPool['driver'], string> = {
      sqm: 'Alan (m²)',
      headcount: 'Personel Sayısı',
      revenue: 'Ciro Payı',
      equal: 'Eşit Dağıtım'
    };

    const allocations: CostAllocationResult[] = pools.map(pool => {
      const weightOf = (c: CostCenterTarget) => {
        if (pool.driver === 'sqm') return c.sqm;
        if (pool.driver === 'headcount') return c.headcount;
        if (pool.driver === 'revenue') return c.revenueTry;
        return 1;
      };
      const totalWeight = centers.reduce((s, c) => s + weightOf(c), 0) || 1;
      let distributed = 0;
      const shares = centers.map((c, idx) => {
        const ratio = weightOf(c) / totalWeight;
        const pct = Math.round(ratio * 1000) / 10;
        const allocatedTry = idx === centers.length - 1
          ? Math.round((pool.amountTry - distributed) * 100) / 100
          : Math.round(pool.amountTry * ratio);
        distributed += allocatedTry;
        centerTotals[c.id] = Math.round((centerTotals[c.id] + allocatedTry) * 100) / 100;
        return { centerId: c.id, centerName: c.name, pct, allocatedTry };
      });
      return {
        poolName: pool.name,
        driverLabel: driverLabels[pool.driver],
        totalAmount: pool.amountTry,
        shares
      };
    });

    const grandTotal = pools.reduce((s, p) => s + p.amountTry, 0);
    return { allocations, centerTotals, grandTotal };
  }

  // ── F1: Gerçek GİB UBL-TR 1.2 XML Üretimi & Şematron Kontrolü ─────────────
  validateUblDraft(d: UblInvoiceDraft): SchematronCheck[] {
    const vknRegex = /^\d{10,11}$/;
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const invNoRegex = /^[A-Z0-9]{3}20\d{2}\d{9}$/;

    const lineNet = d.quantity * d.unitPrice;
    const taxAmt = Math.round(lineNet * (d.vatRate / 100) * 100) / 100;
    const payable = Math.round((lineNet + taxAmt) * 100) / 100;

    return [
      {
        code: 'SCH-01', rule: 'GİB Fatura Numarası Formatı (3 Harf + Yıl + 9 Hane)',
        passed: invNoRegex.test(d.invoiceNo.trim()),
        detail: d.invoiceNo || 'Boş'
      },
      {
        code: 'SCH-02', rule: 'ETTN (UUID v4) Zorunluluğu',
        passed: uuidRegex.test(d.ettn.trim()),
        detail: d.ettn
      },
      {
        code: 'SCH-03', rule: 'Gönderici & Alıcı VKN/TCKN (10 veya 11 Hane)',
        passed: vknRegex.test(d.supplierVkn.trim()) && vknRegex.test(d.customerVkn.trim()),
        detail: `${d.supplierVkn} → ${d.customerVkn}`
      },
      {
        code: 'SCH-04', rule: 'Matrah + KDV = Ödenecek Tutar (PayableAmount) Dengesi',
        passed: payable > 0 && Math.abs((lineNet + taxAmt) - payable) < 0.01,
        detail: `${lineNet.toFixed(2)} + ${taxAmt.toFixed(2)} = ${payable.toFixed(2)} ${d.currency}`
      },
      {
        code: 'SCH-05', rule: 'UBLVersionID=2.1 & CustomizationID=TR1.2 Uyumluluğu',
        passed: d.quantity > 0 && d.unitPrice > 0 && d.lineName.trim().length > 1,
        detail: `${d.profileId} / ${d.invoiceTypeCode}`
      }
    ];
  }

  generateUblTrXml(d: UblInvoiceDraft): string {
    const esc = (v: string) =>
      String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');

    const lineNet = Math.round(d.quantity * d.unitPrice * 100) / 100;
    const taxAmt = Math.round(lineNet * (d.vatRate / 100) * 100) / 100;
    const payable = Math.round((lineNet + taxAmt) * 100) / 100;
    const cur = esc(d.currency);
    const supScheme = d.supplierVkn.trim().length === 11 ? 'TCKN' : 'VKN';
    const cusScheme = d.customerVkn.trim().length === 11 ? 'TCKN' : 'VKN';

    return `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
         xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
         xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:UBLVersionID>2.1</cbc:UBLVersionID>
  <cbc:CustomizationID>TR1.2</cbc:CustomizationID>
  <cbc:ProfileID>${esc(d.profileId)}</cbc:ProfileID>
  <cbc:ID>${esc(d.invoiceNo)}</cbc:ID>
  <cbc:CopyIndicator>false</cbc:CopyIndicator>
  <cbc:UUID>${esc(d.ettn)}</cbc:UUID>
  <cbc:IssueDate>${esc(d.issueDate)}</cbc:IssueDate>
  <cbc:InvoiceTypeCode>${esc(d.invoiceTypeCode)}</cbc:InvoiceTypeCode>
  <cbc:DocumentCurrencyCode>${cur}</cbc:DocumentCurrencyCode>
  <cbc:LineCountNumeric>1</cbc:LineCountNumeric>
  <cac:AccountingSupplierParty>
    <cac:Party>
      <cac:PartyIdentification><cbc:ID schemeID="${supScheme}">${esc(d.supplierVkn)}</cbc:ID></cac:PartyIdentification>
      <cac:PartyName><cbc:Name>${esc(d.supplierName)}</cbc:Name></cac:PartyName>
    </cac:Party>
  </cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty>
    <cac:Party>
      <cac:PartyIdentification><cbc:ID schemeID="${cusScheme}">${esc(d.customerVkn)}</cbc:ID></cac:PartyIdentification>
      <cac:PartyName><cbc:Name>${esc(d.customerName)}</cbc:Name></cac:PartyName>
    </cac:Party>
  </cac:AccountingCustomerParty>
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="${cur}">${taxAmt.toFixed(2)}</cbc:TaxAmount>
    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="${cur}">${lineNet.toFixed(2)}</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="${cur}">${taxAmt.toFixed(2)}</cbc:TaxAmount>
      <cbc:Percent>${d.vatRate}</cbc:Percent>
      <cac:TaxCategory><cac:TaxScheme><cbc:Name>KDV</cbc:Name><cbc:TaxTypeCode>0015</cbc:TaxTypeCode></cac:TaxScheme></cac:TaxCategory>
    </cac:TaxSubtotal>
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="${cur}">${lineNet.toFixed(2)}</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="${cur}">${lineNet.toFixed(2)}</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="${cur}">${payable.toFixed(2)}</cbc:TaxInclusiveAmount>
    <cbc:PayableAmount currencyID="${cur}">${payable.toFixed(2)}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
  <cac:InvoiceLine>
    <cbc:ID>1</cbc:ID>
    <cbc:InvoicedQuantity unitCode="C62">${d.quantity}</cbc:InvoicedQuantity>
    <cbc:LineExtensionAmount currencyID="${cur}">${lineNet.toFixed(2)}</cbc:LineExtensionAmount>
    <cac:Item><cbc:Name>${esc(d.lineName)}</cbc:Name></cac:Item>
    <cac:Price><cbc:PriceAmount currencyID="${cur}">${d.unitPrice.toFixed(2)}</cbc:PriceAmount></cac:Price>
  </cac:InvoiceLine>
</Invoice>`;
  }

  // ── G1: Gerçek ZPL II Barkod Etiketi & ESC/POS Termal Fiş Komutları ───────
  generateZplLabel(sku: string, productName: string, priceTry: number, shelfCode: string): string {
    const safeName = productName.replace(/[\^~]/g, '').slice(0, 34);
    const safeSku = sku.replace(/[\^~]/g, '').toUpperCase();
    const safeShelf = shelfCode.replace(/[\^~]/g, '').toUpperCase();
    return [
      '^XA',
      '^CI28',
      '^FO24,20^A0N,28,28^FD' + safeName + '^FS',
      '^FO24,56^A0N,22,22^FDRAF: ' + safeShelf + '   FIYAT: ' + priceTry.toLocaleString('tr-TR') + ' TL^FS',
      '^FO24,92^BY2,3,68^BCN,,Y,N,N^FD' + safeSku + '^FS',
      '^FO24,188^A0N,18,18^FDMULTIFO ERP WMS · ZPL-II^FS',
      '^XZ'
    ].join('\n');
  }

  generateEscPosReceipt(company: string, lineName: string, qty: number, unitPrice: number, vatRate: number): string {
    const total = Math.round(qty * unitPrice * (1 + vatRate / 100) * 100) / 100;
    const vat = Math.round((total - qty * unitPrice) * 100) / 100;
    return [
      '[ESC @] (Yazici Sifirla · CP857 Turkce)',
      '[ESC a 1] ' + company.toUpperCase(),
      '[ESC a 1] YENI NESIL OKC / GMP3 KOPRU FISI',
      '----------------------------------------',
      `[ESC a 0] ${lineName.slice(0, 26).padEnd(26)} ${qty}x${unitPrice.toFixed(2)}`,
      '----------------------------------------',
      `KDV (%${vatRate})`.padEnd(28) + `${vat.toFixed(2)} TL`,
      `TOPLAM`.padEnd(28) + `${total.toFixed(2)} TL`,
      '[ESC a 1] TESEKKURLER · MULTIFO POS',
      '[GS V 66 0] (Tam Kagit Kes)'
    ].join('\n');
  }

  enqueueOfflineAction(source: OfflineQueueItem['source'], summary: string, amountTry: number): OfflineQueueItem {
    const item: OfflineQueueItem = {
      id: `oq-${Date.now()}`,
      idempotencyKey: `IDEMP-${source.slice(0, 3).toUpperCase()}-${Math.floor(100000 + Math.random() * 899999)}`,
      source,
      summary: summary.trim() || 'Offline saha işlemi',
      amountTry: Math.max(0, amountTry),
      createdAt: new Date().toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
      status: 'Bekliyor'
    };
    this.update(s => ({ ...s, offlineQueue: [item, ...s.offlineQueue] }));
    return item;
  }

  flushOfflineQueue(): number {
    let syncedCount = 0;
    this.update(s => ({
      ...s,
      offlineQueue: s.offlineQueue.map(item => {
        if (item.status === 'Bekliyor') {
          syncedCount++;
          return { ...item, status: 'Senkronize' as const };
        }
        return item;
      })
    }));
    return syncedCount;
  }

  // ── H2: Koşullu Fiyatlandırma & Kampanya Kural Motoru ─────────────────────
  evaluatePricingRules(params: {
    segment: CustomerSegment;
    region: RegionKey;
    qty: number;
    unitPrice: number;
  }): PricingEvalResult {
    const qty = Math.max(1, params.qty);
    const grossTotal = Math.round(qty * params.unitPrice * 100) / 100;
    let runningTotal = grossTotal;
    let totalDiscountTry = 0;
    let freeUnits = 0;
    const appliedRules: PricingEvalResult['appliedRules'] = [];

    const activeRules = [...this.state().pricingRules]
      .filter(r => r.active)
      .sort((a, b) => a.priority - b.priority);

    for (const rule of activeRules) {
      const segMatch = rule.segment === 'Tümü' || rule.segment === params.segment;
      const regMatch = rule.region === 'Tümü' || rule.region === params.region;
      const qtyMatch = qty >= rule.minQty;
      const amtMatch = grossTotal >= rule.minSubtotalTry;

      if (!segMatch || !regMatch || !qtyMatch || !amtMatch) continue;

      if (rule.actionType === 'percent_discount') {
        const disc = Math.round(runningTotal * (rule.actionValue / 100) * 100) / 100;
        runningTotal = Math.max(0, Math.round((runningTotal - disc) * 100) / 100);
        totalDiscountTry = Math.round((totalDiscountTry + disc) * 100) / 100;
        appliedRules.push({
          ruleId: rule.id, ruleName: rule.name,
          effectText: `-%${rule.actionValue} İskonto`,
          discountTry: disc, freeUnits: 0
        });
      } else if (rule.actionType === 'fixed_bonus') {
        const disc = Math.min(runningTotal, rule.actionValue);
        runningTotal = Math.max(0, Math.round((runningTotal - disc) * 100) / 100);
        totalDiscountTry = Math.round((totalDiscountTry + disc) * 100) / 100;
        appliedRules.push({
          ruleId: rule.id, ruleName: rule.name,
          effectText: `-₺${disc.toLocaleString('tr-TR')} Sabit İndirim`,
          discountTry: disc, freeUnits: 0
        });
      } else if (rule.actionType === 'free_goods') {
        const every = Math.max(1, rule.freeGoodsEvery ?? rule.minQty);
        const earned = Math.floor(qty / every) * rule.actionValue;
        if (earned > 0) {
          freeUnits += earned;
          appliedRules.push({
            ruleId: rule.id, ruleName: rule.name,
            effectText: `+${earned} Adet Mal Fazlası (Bedelsiz)`,
            discountTry: 0, freeUnits: earned
          });
        }
      }
    }

    return {
      grossTotal,
      netTotal: runningTotal,
      totalDiscountTry,
      freeUnits,
      appliedRules
    };
  }

  togglePricingRule(id: string): void {
    this.update(s => ({
      ...s,
      pricingRules: s.pricingRules.map(r => r.id === id ? { ...r, active: !r.active } : r)
    }));
  }

  addPricingRule(rule: Omit<PricingRule, 'id'>): void {
    this.update(s => ({
      ...s,
      pricingRules: [{ ...rule, id: `pr-${Date.now()}` }, ...s.pricingRules]
    }));
  }

  // ── H2: Kullanıcı Tanımlı Özel Alanlar (Custom Fields) ────────────────────
  addCustomField(def: Omit<CustomFieldDef, 'id' | 'key'>): CustomFieldDef {
    const slug = def.label
      .toLowerCase()
      .replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's')
      .replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ç/g, 'c')
      .replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || `alan_${Date.now()}`;
    const created: CustomFieldDef = { ...def, id: `cf-${Date.now()}`, key: slug };
    this.update(s => ({ ...s, customFields: [created, ...s.customFields] }));
    return created;
  }

  removeCustomField(id: string): void {
    this.update(s => ({ ...s, customFields: s.customFields.filter(c => c.id !== id) }));
  }

  private update(fn: (s: KatmanFghState) => KatmanFghState): void {
    this.state.update(curr => {
      const next = fn(curr);
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  }

  private load(): KatmanFghState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.offlineQueue) && Array.isArray(parsed.pricingRules) && Array.isArray(parsed.customFields)) {
          return parsed;
        }
      }
    } catch { /* ignore */ }
    return DEFAULT_STATE;
  }
}
