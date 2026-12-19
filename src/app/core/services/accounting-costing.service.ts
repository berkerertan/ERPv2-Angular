import { Injectable, signal } from '@angular/core';

const STORAGE_KEY = 'multifo_accounting_costing_v1';

// ── A1: Stok Maliyetlendirme Motoru (FIFO / Hareketli Ort. / Dönemsel Ort.) ──
export interface CostingMovement {
  id: string;
  date: string; // YYYY-MM-DD
  docNo: string;
  type: 'IN' | 'OUT';
  qty: number;
  unitCost?: number; // Alış (IN) için birim alış maliyeti
  unitSalePrice?: number; // Satış (OUT) için birim satış fiyatı
  note: string;
}

export interface CostingStepResult {
  movement: CostingMovement;
  fifoUnitCost: number;
  fifoCogs: number;
  mwaUnitCost: number;
  mwaCogs: number;
  endingQty: number;
  negativeWarning: boolean;
}

export interface CostingSummary {
  steps: CostingStepResult[];
  endingQty: number;
  totalRevenue: number;
  fifoCogs: number;
  fifoEndingInventory: number;
  fifoGrossProfit: number;
  mwaCogs: number;
  mwaEndingInventory: number;
  mwaGrossProfit: number;
  periodAvgUnitCost: number;
  periodAvgCogs: number;
  periodAvgEndingInventory: number;
  periodAvgGrossProfit: number;
  taxDiffFifoVsMwa: number; // %25 Kurumlar Vergisi farkı
  hasNegativeStock: boolean;
}

// ── A2: Gelişmiş Fatura Hesaplama & Özel Vergi Motoru ───────────────────────
export type InvoiceTaxScenario =
  | 'STANDARD'
  | 'ISTISNA'
  | 'IHRAC_KAYITLI'
  | 'OZEL_MATRAH'
  | 'TEVKIFAT';

export interface GibExemptCode {
  code: string;
  label: string;
}

export const GIB_EXEMPT_CODES: GibExemptCode[] = [
  { code: '301', label: '301 — Mal İhracatı (KDVK 11/1-a)' },
  { code: '302', label: '302 — Hizmet İhracatı (KDVK 11/1-a)' },
  { code: '308', label: '308 — Yatırım Teşvik Belgeli Makine-Teçhizat (13/d)' },
  { code: '312', label: '312 — Basılı Kitap ve Süreli Yayın Teslimleri (13/n)' },
  { code: '350', label: '350 — Diğer KDV İstisnaları' }
];

export interface AdvancedInvoiceLine {
  id: string;
  name: string;
  qty: number;
  unitPrice: number;
  buyCostForSpecialBase?: number; // Özel Matrah (2. el) için alış bedeli
  d1: number; // 1. Satır İskontosu %
  d2: number; // 2. Satır İskontosu %
  d3: number; // 3. Satır İskontosu %
  otvPct: number; // ÖTV % (KDV matrahına dahil!)
  vatPct: number; // KDV %
  isFreeGoods: boolean; // Mal Fazlası / Promosyon
}

export interface AdvancedInvoiceSummary {
  grossTotal: number;
  lineDiscountTotal: number;
  generalDiscountTotal: number;
  allocatedFreightTotal: number;
  netMerchandiseTotal: number;
  otvTotal: number;
  vatBaseTotal: number;
  calculatedVatTotal: number;
  deferredVatTotal: number; // İhraç Kayıtlı Tecil Edilecek KDV
  withheldVatTotal: number; // Tevkif Edilen KDV
  accommodationTax: number; // Konaklama Vergisi (%2)
  oivTax: number; // Özel İletişim Vergisi (%10)
  grandPayableTotal: number;
  legalNote: string;
}

// ── A3: Genel Muhasebe (Yevmiye Fişi, Bilanço, Enflasyon TMS 29, Kur Değerleme)
export interface JournalLine {
  accountCode: string;
  accountName: string;
  debit: number;
  credit: number;
  costCenter?: string;
}

export interface JournalVoucher {
  id: string;
  voucherNo: string;
  date: string;
  voucherType: 'Mahsup' | 'Tahsil' | 'Tediye' | 'Açılış' | 'Kapanış / 7A Yansıtma' | 'Cari Virman';
  description: string;
  lines: JournalLine[];
  totalDebit: number;
  totalCredit: number;
}

export interface NonMonetaryAssetRow {
  id: string;
  accountCode: string;
  name: string;
  acquisitionMonth: string;
  historicalValue: number;
  startIndex: number; // Giriş ayı Yİ-ÜFE
  endIndex: number; // Dönem sonu Yİ-ÜFE
}

export interface FxValuationAccountRow {
  id: string;
  accountCode: string;
  name: string;
  currency: 'USD' | 'EUR';
  fxBalance: number;
  bookRate: number;
  tcmbEndRate: number;
}

export interface AccountingCostingState {
  productName: string;
  costingMovements: CostingMovement[];
  vouchers: JournalVoucher[];
  nonMonetaryAssets: NonMonetaryAssetRow[];
  fxValuationAccounts: FxValuationAccountRow[];
}

export const TDHP_QUICK_ACCOUNTS: { code: string; name: string }[] = [
  { code: '100', name: '100 Kasa' },
  { code: '102', name: '102 Bankalar' },
  { code: '120', name: '120 Alıcılar' },
  { code: '153', name: '153 Ticari Mallar' },
  { code: '191', name: '191 İndirilecek KDV' },
  { code: '320', name: '320 Satıcılar' },
  { code: '391', name: '391 Hesaplanan KDV' },
  { code: '600', name: '600 Yurt İçi Satışlar' },
  { code: '621', name: '621 Satılan Ticari Mallar Maliyeti' },
  { code: '632', name: '632 Genel Yönetim Giderleri' },
  { code: '646', name: '646 Kambiyo Kârları' },
  { code: '656', name: '656 Kambiyo Zararları' },
  { code: '690', name: '690 Dönem Kârı veya Zararı' },
  { code: '698', name: '698 Enflasyon Düzeltme Hesabı' },
  { code: '770', name: '770 Genel Yönetim Giderleri (7/A)' },
  { code: '771', name: '771 Genel Yönetim Gid. Yansıtma' }
];

const DEFAULT_STATE: AccountingCostingState = {
  productName: '3x2.5mm NYM Bakır Kablo (100m Top)',
  costingMovements: [
    { id: 'cm-1', date: '2026-10-02', docNo: 'DEV-2026-001', type: 'IN', qty: 100, unitCost: 2100, note: 'Dönem Başı Devir Stoğu' },
    { id: 'cm-2', date: '2026-10-18', docNo: 'ALS-2026-114', type: 'IN', qty: 150, unitCost: 2420, note: 'Tedarikçi 1. Parti Alım (+%15 Zam)' },
    { id: 'cm-3', date: '2026-11-05', docNo: 'SAT-2026-402', type: 'OUT', qty: 140, unitSalePrice: 3150, note: 'Şantiye Toplu Satış' },
    { id: 'cm-4', date: '2026-11-22', docNo: 'ALS-2026-188', type: 'IN', qty: 120, unitCost: 2780, note: 'Döviz Artışlı 2. Parti Alım' },
    { id: 'cm-5', date: '2026-12-10', docNo: 'SAT-2026-519', type: 'OUT', qty: 130, unitSalePrice: 3390, note: 'Bayi & Perakende Çıkış' }
  ],
  vouchers: [
    {
      id: 'jv-1', voucherNo: 'YEV-2026-0412', date: '2026-12-18', voucherType: 'Mahsup',
      description: 'Anadolu Teknoloji A.Ş. satış faturası muhasebe kaydı',
      lines: [
        { accountCode: '120', accountName: '120 Alıcılar', debit: 120000, credit: 0, costCenter: 'Merkez' },
        { accountCode: '600', accountName: '600 Yurt İçi Satışlar', debit: 0, credit: 100000, costCenter: 'Satış' },
        { accountCode: '391', accountName: '391 Hesaplanan KDV', debit: 0, credit: 20000, costCenter: 'Vergi' }
      ],
      totalDebit: 120000, totalCredit: 120000
    },
    {
      id: 'jv-2', voucherNo: 'YEV-2026-0413', date: '2026-12-19', voucherType: 'Tahsil',
      description: 'Garanti BBVA FAST tahsilat kaydı',
      lines: [
        { accountCode: '102', accountName: '102 Bankalar', debit: 64800, credit: 0, costCenter: 'Finans' },
        { accountCode: '120', accountName: '120 Alıcılar', debit: 0, credit: 64800, costCenter: 'Finans' }
      ],
      totalDebit: 64800, totalCredit: 64800
    }
  ],
  nonMonetaryAssets: [
    { id: 'nm-1', accountCode: '153', name: 'Ticari Mallar (Ortalama Stok Yaş: 3 Ay)', acquisitionMonth: '2026-09', historicalValue: 1850000, startIndex: 3420, endIndex: 3695 },
    { id: 'nm-2', accountCode: '253', name: 'CNC Dik İşleme & Lazer Tezgâhı', acquisitionMonth: '2024-06', historicalValue: 2400000, startIndex: 2510, endIndex: 3695 },
    { id: 'nm-3', accountCode: '254', name: 'Ticari Sevkiyat Filosu (2 Kamyonet)', acquisitionMonth: '2025-03', historicalValue: 1650000, startIndex: 2980, endIndex: 3695 },
    { id: 'nm-4', accountCode: '500', name: 'Ödenmiş Sermaye (Öz Kaynak Düzeltmesi)', acquisitionMonth: '2023-12', historicalValue: 2000000, startIndex: 2200, endIndex: 3695 }
  ],
  fxValuationAccounts: [
    { id: 'fv-1', accountCode: '102.03', name: 'Akbank Ticari USD Hesabı', currency: 'USD', fxBalance: 18450, bookRate: 36.8, tcmbEndRate: 39.2 },
    { id: 'fv-2', accountCode: '102.04', name: 'Yapı Kredi EUR Hesabı', currency: 'EUR', fxBalance: 9600, bookRate: 40.1, tcmbEndRate: 42.5 },
    { id: 'fv-3', accountCode: '120.09', name: 'EuroTrade GmbH (İhracat Alacağı)', currency: 'EUR', fxBalance: 14200, bookRate: 40.4, tcmbEndRate: 42.5 },
    { id: 'fv-4', accountCode: '320.04', name: 'Shenzhen Tech Ltd. (İthalat Borcu)', currency: 'USD', fxBalance: -11500, bookRate: 37.1, tcmbEndRate: 39.2 }
  ]
};

@Injectable({ providedIn: 'root' })
export class AccountingCostingService {
  readonly state = signal<AccountingCostingState>(this.load());

  // ── A1: Gerçek Kronolojik FIFO + Hareketli Ağırlıklı Ort. + Dönemsel Ort. ──
  runCostingEngine(movements?: CostingMovement[]): CostingSummary {
    const raw = [...(movements ?? this.state().costingMovements)];
    // Logo/DİA Kuralı: Tarihe göre sırala; aynı günde önce GİRİŞ (IN), sonra ÇIKIŞ (OUT)
    raw.sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      if (a.type === b.type) return 0;
      return a.type === 'IN' ? -1 : 1;
    });

    const fifoQueue: { qty: number; cost: number }[] = [];
    let mwaQty = 0;
    let mwaTotalVal = 0;
    let totalInQty = 0;
    let totalInVal = 0;
    let totalOutQty = 0;
    let totalRevenue = 0;
    let fifoCogs = 0;
    let mwaCogs = 0;
    let hasNegativeStock = false;
    const steps: CostingStepResult[] = [];

    for (const m of raw) {
      if (m.type === 'IN') {
        const unit = Math.max(0, Number(m.unitCost) || 0);
        const qty = Math.max(0, Number(m.qty) || 0);
        fifoQueue.push({ qty, cost: unit });
        mwaTotalVal += qty * unit;
        mwaQty += qty;
        totalInQty += qty;
        totalInVal += qty * unit;
        const mwaUnit = mwaQty > 0 ? mwaTotalVal / mwaQty : unit;
        steps.push({
          movement: m,
          fifoUnitCost: unit,
          fifoCogs: 0,
          mwaUnitCost: Math.round(mwaUnit * 100) / 100,
          mwaCogs: 0,
          endingQty: mwaQty,
          negativeWarning: false
        });
      } else {
        const qty = Math.max(0, Number(m.qty) || 0);
        const salePrice = Math.max(0, Number(m.unitSalePrice) || 0);
        totalOutQty += qty;
        totalRevenue += qty * salePrice;

        // FIFO kuyruğundan tüketim
        let rem = qty;
        let stepFifoCost = 0;
        let lastKnownCost = fifoQueue[fifoQueue.length - 1]?.cost ?? (totalInQty > 0 ? totalInVal / totalInQty : 0);
        while (rem > 0 && fifoQueue.length > 0) {
          const head = fifoQueue[0];
          lastKnownCost = head.cost;
          const take = Math.min(rem, head.qty);
          stepFifoCost += take * head.cost;
          head.qty -= take;
          rem -= take;
          if (head.qty <= 0) fifoQueue.shift();
        }
        const neg = rem > 0 || mwaQty < qty;
        if (neg) {
          hasNegativeStock = true;
          stepFifoCost += rem * lastKnownCost;
        }

        const curMwaUnit = mwaQty > 0 ? mwaTotalVal / mwaQty : lastKnownCost;
        const stepMwaCost = qty * curMwaUnit;
        mwaQty -= qty;
        mwaTotalVal = Math.max(0, mwaQty * curMwaUnit);

        fifoCogs += stepFifoCost;
        mwaCogs += stepMwaCost;

        steps.push({
          movement: m,
          fifoUnitCost: qty > 0 ? Math.round((stepFifoCost / qty) * 100) / 100 : 0,
          fifoCogs: Math.round(stepFifoCost * 100) / 100,
          mwaUnitCost: Math.round(curMwaUnit * 100) / 100,
          mwaCogs: Math.round(stepMwaCost * 100) / 100,
          endingQty: mwaQty,
          negativeWarning: neg
        });
      }
    }

    const fifoEndingInventory = Math.round(fifoQueue.reduce((s, l) => s + l.qty * l.cost, 0));
    const mwaEndingInventory = Math.round(Math.max(0, mwaTotalVal));
    const periodAvgUnitCost = totalInQty > 0 ? Math.round((totalInVal / totalInQty) * 100) / 100 : 0;
    const periodAvgCogs = Math.round(totalOutQty * periodAvgUnitCost);
    const periodAvgEndingInventory = Math.round(Math.max(0, mwaQty) * periodAvgUnitCost);

    const fifoGrossProfit = Math.round(totalRevenue - fifoCogs);
    const mwaGrossProfit = Math.round(totalRevenue - mwaCogs);
    const periodAvgGrossProfit = Math.round(totalRevenue - periodAvgCogs);
    // %25 Kurumlar Vergisi farkı (FIFO enflasyonda daha düşük SMM → daha yüksek vergi matrahı çıkarabilir!)
    const taxDiffFifoVsMwa = Math.round((fifoGrossProfit - mwaGrossProfit) * 0.25);

    return {
      steps,
      endingQty: mwaQty,
      totalRevenue: Math.round(totalRevenue),
      fifoCogs: Math.round(fifoCogs),
      fifoEndingInventory,
      fifoGrossProfit,
      mwaCogs: Math.round(mwaCogs),
      mwaEndingInventory,
      mwaGrossProfit,
      periodAvgUnitCost,
      periodAvgCogs,
      periodAvgEndingInventory,
      periodAvgGrossProfit,
      taxDiffFifoVsMwa,
      hasNegativeStock
    };
  }

  addCostingMovement(m: Omit<CostingMovement, 'id'>): void {
    this.update(curr => ({
      ...curr,
      costingMovements: [...curr.costingMovements, { ...m, id: `cm-${Date.now()}` }]
    }));
  }

  removeCostingMovement(id: string): void {
    this.update(curr => ({
      ...curr,
      costingMovements: curr.costingMovements.filter(m => m.id !== id)
    }));
  }

  // ── A2: 7 Adımlı GİB UBL-TR Fatura İskonto & Özel Vergi Motoru ─────────────
  calculateAdvancedInvoice(
    lines: AdvancedInvoiceLine[],
    opts: {
      generalDiscountPct: number;
      freightExpenseTl: number;
      scenario: InvoiceTaxScenario;
      exemptCode?: string;
      tevkifatNumerator?: number; // /10
      applyAccommodation2Pct?: boolean;
      applyOiv10Pct?: boolean;
    }
  ): AdvancedInvoiceSummary {
    const genDisc = Math.min(90, Math.max(0, opts.generalDiscountPct)) / 100;
    const freight = Math.max(0, opts.freightExpenseTl);

    let grossTotal = 0;
    let lineNetSum = 0;
    const lineNets = lines.map(l => {
      if (l.isFreeGoods) return { line: l, gross: 0, afterLineDisc: 0 };
      const gross = Math.max(0, l.qty) * Math.max(0, l.unitPrice);
      const afterLineDisc = gross * (1 - l.d1 / 100) * (1 - l.d2 / 100) * (1 - l.d3 / 100);
      grossTotal += gross;
      lineNetSum += afterLineDisc;
      return { line: l, gross, afterLineDisc };
    });

    const lineDiscountTotal = grossTotal - lineNetSum;
    const generalDiscountTotal = lineNetSum * genDisc;
    const netAfterAllDisc = lineNetSum - generalDiscountTotal;

    let otvTotal = 0;
    let vatBaseTotal = 0;
    let calculatedVatTotal = 0;

    for (const item of lineNets) {
      if (item.line.isFreeGoods || item.afterLineDisc <= 0) continue;
      const share = lineNetSum > 0 ? item.afterLineDisc / lineNetSum : 0;
      const lineAfterGen = item.afterLineDisc * (1 - genDisc);
      const lineFreight = freight * share;
      const lineMerchNet = lineAfterGen + lineFreight;

      const lineOtv = lineMerchNet * (Math.max(0, item.line.otvPct) / 100);
      otvTotal += lineOtv;

      // KDVK m.24: ÖTV, KDV matrahına dahildir!
      let vatBase = lineMerchNet + lineOtv;
      if (opts.scenario === 'OZEL_MATRAH') {
        const buyTotal = Math.max(0, item.line.buyCostForSpecialBase ?? 0) * Math.max(0, item.line.qty);
        vatBase = Math.max(0, lineMerchNet - buyTotal);
      }

      const effVatRate = opts.scenario === 'ISTISNA' ? 0 : Math.max(0, item.line.vatPct) / 100;
      vatBaseTotal += vatBase;
      calculatedVatTotal += vatBase * effVatRate;
    }

    const netMerchandiseTotal = netAfterAllDisc + freight;
    const accommodationTax = opts.applyAccommodation2Pct ? netMerchandiseTotal * 0.02 : 0;
    const oivTax = opts.applyOiv10Pct ? netMerchandiseTotal * 0.1 : 0;

    let deferredVatTotal = 0;
    let withheldVatTotal = 0;
    let legalNote = 'Standart GİB UBL-TR Satış Faturası (ÖTV dahil KDV matrahı).';

    if (opts.scenario === 'ISTISNA') {
      legalNote = `GİB KDV İstisna Kodu ${opts.exemptCode || '301'} gereği KDV %0 istisna uygulanmıştır.`;
    } else if (opts.scenario === 'IHRAC_KAYITLI') {
      deferredVatTotal = calculatedVatTotal;
      legalNote = '3065 sayılı KDVK 11/1-c maddesi uyarınca ihraç edilmek şartıyla teslim edildiğinden KDV tahsil edilmemiştir (Tecil-Terkin).';
    } else if (opts.scenario === 'OZEL_MATRAH') {
      legalNote = 'KDVK m.23/f Özel Matrah Şekli: KDV yalnızca (Satış − Alış) kâr farkı matrahı üzerinden hesaplanmıştır.';
    } else if (opts.scenario === 'TEVKIFAT') {
      const num = Math.min(9, Math.max(1, opts.tevkifatNumerator ?? 5));
      withheldVatTotal = calculatedVatTotal * (num / 10);
      legalNote = `GİB Kısmi Tevkifat (${num}/10): ₺${Math.round(withheldVatTotal).toLocaleString('tr-TR')} alıcı tarafından 2 No'lu KDV ile beyan edilecektir.`;
    }

    const collectibleVat = calculatedVatTotal - deferredVatTotal - withheldVatTotal;
    const grandPayableTotal = netMerchandiseTotal + otvTotal + collectibleVat + accommodationTax + oivTax;

    const r = (x: number) => Math.round(x * 100) / 100;
    return {
      grossTotal: r(grossTotal),
      lineDiscountTotal: r(lineDiscountTotal),
      generalDiscountTotal: r(generalDiscountTotal),
      allocatedFreightTotal: r(freight),
      netMerchandiseTotal: r(netMerchandiseTotal),
      otvTotal: r(otvTotal),
      vatBaseTotal: r(vatBaseTotal),
      calculatedVatTotal: r(calculatedVatTotal),
      deferredVatTotal: r(deferredVatTotal),
      withheldVatTotal: r(withheldVatTotal),
      accommodationTax: r(accommodationTax),
      oivTax: r(oivTax),
      grandPayableTotal: r(grandPayableTotal),
      legalNote
    };
  }

  // ── A3: Yevmiye Fişi (Borç = Alacak Kilidi), 7/A Yansıtma, Enflasyon & Değerleme
  postJournalVoucher(input: Omit<JournalVoucher, 'id' | 'voucherNo' | 'totalDebit' | 'totalCredit'>): {
    ok: boolean;
    error?: string;
    voucher?: JournalVoucher;
  } {
    const cleanLines = input.lines.filter(l => l.accountCode.trim() && (l.debit > 0 || l.credit > 0));
    if (cleanLines.length < 2) {
      return { ok: false, error: 'Yevmiye fişinde en az 2 satır (Borç ve Alacak) bulunmalıdır.' };
    }
    const totalDebit = Math.round(cleanLines.reduce((s, l) => s + Math.max(0, l.debit), 0) * 100) / 100;
    const totalCredit = Math.round(cleanLines.reduce((s, l) => s + Math.max(0, l.credit), 0) * 100) / 100;
    if (Math.abs(totalDebit - totalCredit) > 0.01) {
      return { ok: false, error: `Fiş dengesiz! Borç (₺${totalDebit}) ≠ Alacak (₺${totalCredit}). Fark: ₺${Math.abs(totalDebit - totalCredit).toFixed(2)}` };
    }
    const voucher: JournalVoucher = {
      ...input,
      id: `jv-${Date.now()}`,
      voucherNo: `YEV-2026-0${Math.floor(415 + Math.random() * 550)}`,
      lines: cleanLines,
      totalDebit,
      totalCredit
    };
    this.update(curr => ({ ...curr, vouchers: [voucher, ...curr.vouchers] }));
    return { ok: true, voucher };
  }

  generate7AClosingVoucher(adminExpense770: number): JournalVoucher {
    const amt = Math.max(1000, adminExpense770);
    const res = this.postJournalVoucher({
      date: '2026-12-31',
      voucherType: 'Kapanış / 7A Yansıtma',
      description: 'Dönem Sonu 7/A Maliyet Yansıtma (770 → 771 → 632 → 690)',
      lines: [
        { accountCode: '632', accountName: '632 Genel Yönetim Giderleri', debit: amt, credit: 0, costCenter: 'Dönem Sonu' },
        { accountCode: '771', accountName: '771 Genel Yönetim Gid. Yansıtma', debit: 0, credit: amt, costCenter: 'Dönem Sonu' },
        { accountCode: '771', accountName: '771 Genel Yönetim Gid. Yansıtma', debit: amt, credit: 0, costCenter: 'Kapanış' },
        { accountCode: '770', accountName: '770 Genel Yönetim Giderleri (7/A)', debit: 0, credit: amt, costCenter: 'Kapanış' }
      ]
    });
    return res.voucher!;
  }

  computeInflationAdjustment(): {
    rows: { asset: NonMonetaryAssetRow; factor: number; adjustedValue: number; diff698: number; isEquity: boolean }[];
    totalAssetIncrease: number;
    totalEquityIncrease: number;
    net698GainOrLoss: number;
  } {
    let totalAssetIncrease = 0;
    let totalEquityIncrease = 0;
    const rows = this.state().nonMonetaryAssets.map(asset => {
      const factor = Math.round((asset.endIndex / Math.max(1, asset.startIndex)) * 100000) / 100000;
      const adjustedValue = Math.round(asset.historicalValue * factor);
      const diff698 = adjustedValue - asset.historicalValue;
      const isEquity = asset.accountCode.startsWith('5');
      if (isEquity) totalEquityIncrease += diff698;
      else totalAssetIncrease += diff698;
      return { asset, factor, adjustedValue, diff698, isEquity };
    });
    // Varlık değer artışı 698 Alacak (+), Öz kaynak artışı 698 Borç (-) yazar!
    const net698GainOrLoss = totalAssetIncrease - totalEquityIncrease;
    return { rows, totalAssetIncrease, totalEquityIncrease, net698GainOrLoss };
  }

  computePeriodEndFxValuation(): {
    rows: { row: FxValuationAccountRow; bookTl: number; endTl: number; diffTl: number; account646or656: '646 Kambiyo Kârı' | '656 Kambiyo Zararı' }[];
    totalGain646: number;
    totalLoss656: number;
    netFxImpact: number;
  } {
    let totalGain646 = 0;
    let totalLoss656 = 0;
    const rows = this.state().fxValuationAccounts.map(row => {
      const bookTl = Math.round(row.fxBalance * row.bookRate);
      const endTl = Math.round(row.fxBalance * row.tcmbEndRate);
      const diffTl = endTl - bookTl;
      const isGain = diffTl >= 0;
      if (isGain) totalGain646 += diffTl;
      else totalLoss656 += Math.abs(diffTl);
      return {
        row,
        bookTl,
        endTl,
        diffTl,
        account646or656: (isGain ? '646 Kambiyo Kârı' : '656 Kambiyo Zararı') as '646 Kambiyo Kârı' | '656 Kambiyo Zararı'
      };
    });
    return { rows, totalGain646, totalLoss656, netFxImpact: totalGain646 - totalLoss656 };
  }

  private update(fn: (s: AccountingCostingState) => AccountingCostingState): void {
    this.state.update(curr => {
      const next = fn(curr);
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  }

  private load(): AccountingCostingState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.costingMovements) && Array.isArray(parsed.vouchers)) {
          return { ...DEFAULT_STATE, ...parsed };
        }
      }
    } catch { /* ignore */ }
    return DEFAULT_STATE;
  }
}
