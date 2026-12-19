import { Injectable, signal } from '@angular/core';

const STORAGE_KEY = 'multifo_paket_b_v1';

// ── B1: 12 Aylık Kümülatif Türk SGK Bordro Motoru (Logo Bordro Plus) ─────────
export interface PayrollCalcOptions {
  minWageGross: number;
  apply5510Incentive: boolean; // %5 Hazine teşviki (işveren SGK %20.75 -> %15.75)
  includeBes3Pct: boolean;
  overtimeHours: number; // Aylık fazla mesai saati (x1.5)
}

export interface MonthlyPayrollRow {
  monthIndex: number; // 1..12
  monthName: string;
  grossSalary: number;
  overtimeGross: number;
  totalGross: number;
  sgkWorker: number;
  unempWorker: number;
  taxBase: number;
  cumulativeTaxBase: number;
  effectiveBracketPct: number;
  incomeTaxBeforeExempt: number;
  minWageTaxExempt: number;
  payableIncomeTax: number;
  payableStampTax: number;
  besDeduction: number;
  netSalary: number;
  employerSgk: number;
  employerUnemp: number;
  totalEmployerCost: number;
}

export interface PayrollEmployeeRow {
  id: string;
  fullName: string;
  department: string;
  tckn: string;
  iban: string;
  monthlyGross: number;
  overtimeHours: number;
  besEnabled: boolean;
}

const TR_MONTHS = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'
];

// 2026 Gelir Vergisi Ücret Dilimleri (Kümülatif Matrah)
const TAX_BRACKETS: { limit: number; rate: number }[] = [
  { limit: 190000, rate: 0.15 },
  { limit: 400000, rate: 0.20 },
  { limit: 1500000, rate: 0.27 },
  { limit: 5300000, rate: 0.35 },
  { limit: Infinity, rate: 0.40 }
];

// ── B2: 7 Türlü Resmi Çek / Senet Bordro Merkezi & Faktoring ────────────────
export type CheckPortfolioStatus =
  | 'Portföyde'
  | 'Ciro Edildi'
  | 'Bankada Tahsilde'
  | 'Bankada Teminatta'
  | 'Tahsil Edildi'
  | 'Karşılıksız / Protesto';

export type CheckBordroType =
  | '01 Giriş Bordrosu'
  | '02 Cariye Ciro Bordrosu'
  | '03 Bankaya Tahsile Çıkış'
  | '04 Bankaya Teminata Çıkış'
  | '05 Kendi Çekimiz Çıkış'
  | '06 Karşılıksız / Protesto İade'
  | '07 Şube Virman / Devir';

export interface PortfolioCheckItem {
  id: string;
  serialNo: string;
  issuer: string;
  bankName: string;
  dueDate: string;
  daysToMaturity: number;
  amount: number;
  status: CheckPortfolioStatus;
  lastBordroNo?: string;
  counterpartyNote?: string;
}

export interface OfficialCheckBordro {
  id: string;
  bordroNo: string;
  type: CheckBordroType;
  targetAccount: string;
  date: string;
  checkCount: number;
  totalAmount: number;
  weightedAvgDays: number;
  serialNumbers: string[];
}

// ── B3: Kıst Amortisman & 549 Yenileme Fonu ─────────────────────────────────
export interface DepreciationYearRow {
  year: number;
  openingNet: number;
  annualDepreciation: number;
  accumulatedDep: number;
  endingNet: number;
  note: string;
}

export interface PaketBState {
  employees: PayrollEmployeeRow[];
  checks: PortfolioCheckItem[];
  bordros: OfficialCheckBordro[];
}

const DEFAULT_STATE: PaketBState = {
  employees: [
    { id: 'emp-1', fullName: 'Ahmet Yılmaz', department: 'Yazılım & ERP', tckn: '24819203812', iban: 'TR14 0006 2000 1122 3344 5566 01', monthlyGross: 82000, overtimeHours: 4, besEnabled: true },
    { id: 'emp-2', fullName: 'Zeynep Kaya', department: 'Finans & Muhasebe', tckn: '31904827104', iban: 'TR28 0006 4000 8821 0044 1299 02', monthlyGross: 64000, overtimeHours: 0, besEnabled: false },
    { id: 'emp-3', fullName: 'Mehmet Demir', department: 'Depo & Lojistik', tckn: '19283746508', iban: 'TR52 0001 0019 4410 2288 7731 03', monthlyGross: 42500, overtimeHours: 8, besEnabled: true },
    { id: 'emp-4', fullName: 'Elif Arslan', department: 'Satış & Plasiyer', tckn: '41827364516', iban: 'TR84 0004 6001 9912 3300 4418 04', monthlyGross: 54000, overtimeHours: 2, besEnabled: false }
  ],
  checks: [
    { id: 'chk-1', serialNo: 'ÇK-4821901', issuer: 'Anadolu Teknoloji A.Ş.', bankName: 'Garanti BBVA', dueDate: '15.01.2027', daysToMaturity: 27, amount: 125000, status: 'Portföyde' },
    { id: 'chk-2', serialNo: 'ÇK-4821902', issuer: 'Kuzey Yapı İnşaat', bankName: 'İş Bankası', dueDate: '14.02.2027', daysToMaturity: 57, amount: 180000, status: 'Portföyde' },
    { id: 'chk-3', serialNo: 'ÇK-4821903', issuer: 'Marmara Gıda Ltd.', bankName: 'Akbank', dueDate: '16.03.2027', daysToMaturity: 87, amount: 94000, status: 'Portföyde' },
    { id: 'chk-4', serialNo: 'ÇK-4821904', issuer: 'Delta Makine A.Ş.', bankName: 'Yapı Kredi', dueDate: '28.01.2027', daysToMaturity: 40, amount: 210000, status: 'Bankada Teminatta', lastBordroNo: 'BRD-2026-0118', counterpartyNote: 'Akbank Kredi Teminatı' },
    { id: 'chk-5', serialNo: 'ÇK-4821905', issuer: 'Ege Tekstil A.Ş.', bankName: 'Ziraat Bankası', dueDate: '05.01.2027', daysToMaturity: 17, amount: 76000, status: 'Bankada Tahsilde', lastBordroNo: 'BRD-2026-0121', counterpartyNote: 'Garanti Tahsil Havuzu' }
  ],
  bordros: [
    {
      id: 'brd-1', bordroNo: 'BRD-2026-0121', type: '03 Bankaya Tahsile Çıkış',
      targetAccount: 'Garanti BBVA Ticari Hesap', date: '18.12.2026',
      checkCount: 1, totalAmount: 76000, weightedAvgDays: 17, serialNumbers: ['ÇK-4821905']
    },
    {
      id: 'brd-2', bordroNo: 'BRD-2026-0118', type: '04 Bankaya Teminata Çıkış',
      targetAccount: 'Akbank Kredi Teminat Limit', date: '14.12.2026',
      checkCount: 1, totalAmount: 210000, weightedAvgDays: 40, serialNumbers: ['ÇK-4821904']
    }
  ]
};

@Injectable({ providedIn: 'root' })
export class PayrollBordroAssetService {
  readonly state = signal<PaketBState>(this.load());

  // ── B1: Kümülatif Vergi Dilimi Hesaplayıcı (Parçalı Dilim Atlama!) ─────────
  private progressiveTaxForSlice(prevCum: number, slice: number): { tax: number; topRate: number } {
    if (slice <= 0) return { tax: 0, topRate: 0.15 };
    let remaining = slice;
    let cursor = prevCum;
    let tax = 0;
    let topRate = 0.15;

    for (const b of TAX_BRACKETS) {
      if (cursor >= b.limit) continue;
      const room = b.limit - cursor;
      const taxableHere = Math.min(remaining, room);
      tax += taxableHere * b.rate;
      topRate = b.rate;
      cursor += taxableHere;
      remaining -= taxableHere;
      if (remaining <= 0) break;
    }
    return { tax, topRate };
  }

  simulate12MonthGrossToNet(monthlyGross: number, opts: PayrollCalcOptions): MonthlyPayrollRow[] {
    const grossBase = Math.max(opts.minWageGross, monthlyGross);
    const sgkCeiling = opts.minWageGross * 7.5;
    const minWageTaxBasePerMonth = opts.minWageGross * 0.85; // %14 SGK + %1 İşsizlik düşülmüş
    const minWageStampPerMonth = opts.minWageGross * 0.00759;

    const hourlyRate = grossBase / 225;
    const overtimeGross = Math.round(hourlyRate * 1.5 * Math.max(0, opts.overtimeHours) * 100) / 100;

    let cumBase = 0;
    let minWageCumBase = 0;
    const rows: MonthlyPayrollRow[] = [];

    for (let m = 1; m <= 12; m++) {
      const totalGross = grossBase + overtimeGross;
      const sgkBase = Math.min(totalGross, sgkCeiling);
      const sgkWorker = sgkBase * 0.14;
      const unempWorker = sgkBase * 0.01;
      const taxBase = totalGross - sgkWorker - unempWorker;

      const empTax = this.progressiveTaxForSlice(cumBase, taxBase);
      const minTax = this.progressiveTaxForSlice(minWageCumBase, minWageTaxBasePerMonth);

      cumBase += taxBase;
      minWageCumBase += minWageTaxBasePerMonth;

      const payableIncomeTax = Math.max(0, empTax.tax - minTax.tax);
      const payableStampTax = Math.max(0, totalGross * 0.00759 - minWageStampPerMonth);
      const besDeduction = opts.includeBes3Pct ? sgkBase * 0.03 : 0;

      const netSalary = totalGross - sgkWorker - unempWorker - payableIncomeTax - payableStampTax - besDeduction;
      const empSgkRate = opts.apply5510Incentive ? 0.1575 : 0.2075;
      const employerSgk = sgkBase * empSgkRate;
      const employerUnemp = sgkBase * 0.02;
      const totalEmployerCost = totalGross + employerSgk + employerUnemp;

      const r = (x: number) => Math.round(x * 100) / 100;
      rows.push({
        monthIndex: m,
        monthName: TR_MONTHS[m - 1],
        grossSalary: r(grossBase),
        overtimeGross: r(overtimeGross),
        totalGross: r(totalGross),
        sgkWorker: r(sgkWorker),
        unempWorker: r(unempWorker),
        taxBase: r(taxBase),
        cumulativeTaxBase: r(cumBase),
        effectiveBracketPct: Math.round(empTax.topRate * 100),
        incomeTaxBeforeExempt: r(empTax.tax),
        minWageTaxExempt: r(minTax.tax),
        payableIncomeTax: r(payableIncomeTax),
        payableStampTax: r(payableStampTax),
        besDeduction: r(besDeduction),
        netSalary: r(netSalary),
        employerSgk: r(employerSgk),
        employerUnemp: r(employerUnemp),
        totalEmployerCost: r(totalEmployerCost)
      });
    }
    return rows;
  }

  // Netten Brüte 12 Aylık İteratif Çözücü (Sabit Net Maaş Anlaşmaları İçin!)
  solve12MonthNetToGross(targetNet: number, opts: PayrollCalcOptions): MonthlyPayrollRow[] {
    const sgkCeiling = opts.minWageGross * 7.5;
    const minWageTaxBasePerMonth = opts.minWageGross * 0.85;
    const minWageStampPerMonth = opts.minWageGross * 0.00759;

    let cumBase = 0;
    let minWageCumBase = 0;
    const rows: MonthlyPayrollRow[] = [];

    for (let m = 1; m <= 12; m++) {
      const minTax = this.progressiveTaxForSlice(minWageCumBase, minWageTaxBasePerMonth);
      let lo = opts.minWageGross;
      let hi = Math.max(opts.minWageGross * 2, targetNet * 2.4);

      for (let iter = 0; iter < 36; iter++) {
        const mid = (lo + hi) / 2;
        const sgkBase = Math.min(mid, sgkCeiling);
        const sgkW = sgkBase * 0.14;
        const unempW = sgkBase * 0.01;
        const tb = mid - sgkW - unempW;
        const empT = this.progressiveTaxForSlice(cumBase, tb);
        const payInc = Math.max(0, empT.tax - minTax.tax);
        const payStamp = Math.max(0, mid * 0.00759 - minWageStampPerMonth);
        const bes = opts.includeBes3Pct ? sgkBase * 0.03 : 0;
        const net = mid - sgkW - unempW - payInc - payStamp - bes;
        if (net < targetNet) lo = mid;
        else hi = mid;
      }

      const solvedGross = (lo + hi) / 2;
      const sgkBase = Math.min(solvedGross, sgkCeiling);
      const sgkWorker = sgkBase * 0.14;
      const unempWorker = sgkBase * 0.01;
      const taxBase = solvedGross - sgkWorker - unempWorker;
      const empTax = this.progressiveTaxForSlice(cumBase, taxBase);

      cumBase += taxBase;
      minWageCumBase += minWageTaxBasePerMonth;

      const payableIncomeTax = Math.max(0, empTax.tax - minTax.tax);
      const payableStampTax = Math.max(0, solvedGross * 0.00759 - minWageStampPerMonth);
      const besDeduction = opts.includeBes3Pct ? sgkBase * 0.03 : 0;
      const netSalary = solvedGross - sgkWorker - unempWorker - payableIncomeTax - payableStampTax - besDeduction;
      const empSgkRate = opts.apply5510Incentive ? 0.1575 : 0.2075;
      const employerSgk = sgkBase * empSgkRate;
      const employerUnemp = sgkBase * 0.02;

      const r = (x: number) => Math.round(x * 100) / 100;
      rows.push({
        monthIndex: m,
        monthName: TR_MONTHS[m - 1],
        grossSalary: r(solvedGross),
        overtimeGross: 0,
        totalGross: r(solvedGross),
        sgkWorker: r(sgkWorker),
        unempWorker: r(unempWorker),
        taxBase: r(taxBase),
        cumulativeTaxBase: r(cumBase),
        effectiveBracketPct: Math.round(empTax.topRate * 100),
        incomeTaxBeforeExempt: r(empTax.tax),
        minWageTaxExempt: r(minTax.tax),
        payableIncomeTax: r(payableIncomeTax),
        payableStampTax: r(payableStampTax),
        besDeduction: r(besDeduction),
        netSalary: r(netSalary),
        employerSgk: r(employerSgk),
        employerUnemp: r(employerUnemp),
        totalEmployerCost: r(solvedGross + employerSgk + employerUnemp)
      });
    }
    return rows;
  }

  // ── B2: Resmi Çek / Senet Bordro & Faktoring / Kırdırma ──────────────────
  issueCheckBordro(
    checkIds: string[],
    type: CheckBordroType,
    targetAccount: string
  ): OfficialCheckBordro | null {
    const selected = this.state().checks.filter(c => checkIds.includes(c.id));
    if (selected.length === 0) return null;

    const statusMap: Record<CheckBordroType, CheckPortfolioStatus> = {
      '01 Giriş Bordrosu': 'Portföyde',
      '02 Cariye Ciro Bordrosu': 'Ciro Edildi',
      '03 Bankaya Tahsile Çıkış': 'Bankada Tahsilde',
      '04 Bankaya Teminata Çıkış': 'Bankada Teminatta',
      '05 Kendi Çekimiz Çıkış': 'Ciro Edildi',
      '06 Karşılıksız / Protesto İade': 'Karşılıksız / Protesto',
      '07 Şube Virman / Devir': 'Portföyde'
    };
    const nextStatus = statusMap[type];
    const totalAmount = selected.reduce((s, c) => s + c.amount, 0);
    const weightedAvgDays = totalAmount > 0
      ? Math.round(selected.reduce((s, c) => s + c.amount * c.daysToMaturity, 0) / totalAmount)
      : 0;

    const bordro: OfficialCheckBordro = {
      id: `brd-${Date.now()}`,
      bordroNo: `BRD-2026-0${Math.floor(130 + Math.random() * 850)}`,
      type,
      targetAccount: targetAccount.trim() || 'Merkez Portföy',
      date: new Date().toLocaleDateString('tr-TR'),
      checkCount: selected.length,
      totalAmount,
      weightedAvgDays,
      serialNumbers: selected.map(c => c.serialNo)
    };

    this.update(curr => ({
      ...curr,
      checks: curr.checks.map(c =>
        checkIds.includes(c.id)
          ? { ...c, status: nextStatus, lastBordroNo: bordro.bordroNo, counterpartyNote: bordro.targetAccount }
          : c
      ),
      bordros: [bordro, ...curr.bordros]
    }));

    return bordro;
  }

  calculateFactoringDiscount(
    nominalAmount: number,
    daysToMaturity: number,
    annualInterestPct: number,
    commissionPct: number
  ): {
    interestCost: number;
    commissionCost: number;
    bsmv5Pct: number;
    totalDeduction: number;
    netCashReceived: number;
    effectiveCostPct: number;
  } {
    const nom = Math.max(0, nominalAmount);
    const days = Math.max(1, daysToMaturity);
    const interestCost = nom * (Math.max(0, annualInterestPct) / 100) * (days / 365);
    const commissionCost = nom * (Math.max(0, commissionPct) / 100);
    const bsmv5Pct = (interestCost + commissionCost) * 0.05; // %5 BSMV
    const totalDeduction = interestCost + commissionCost + bsmv5Pct;
    const netCashReceived = Math.max(0, nom - totalDeduction);
    const r = (x: number) => Math.round(x * 100) / 100;
    return {
      interestCost: r(interestCost),
      commissionCost: r(commissionCost),
      bsmv5Pct: r(bsmv5Pct),
      totalDeduction: r(totalDeduction),
      netCashReceived: r(netCashReceived),
      effectiveCostPct: nom > 0 ? Math.round((totalDeduction / nom) * 1000) / 10 : 0
    };
  }

  // ── B3: VUK m.320 Kıst Amortisman (Binek Oto) & 549 Yenileme Fonu ────────
  calculateKistDepreciationSchedule(
    cost: number,
    usefulLifeYears: number,
    acquisitionMonth: number, // 1..12
    method: 'Normal' | 'Azalan Bakiyeler',
    isPassengerCarKist: boolean
  ): DepreciationYearRow[] {
    const years = Math.max(2, Math.min(20, Math.round(usefulLifeYears)));
    const month = Math.max(1, Math.min(12, Math.round(acquisitionMonth)));
    const normalRate = 1 / years;
    const rate = method === 'Azalan Bakiyeler' ? Math.min(0.5, normalRate * 2) : normalRate;

    const rows: DepreciationYearRow[] = [];
    let remaining = Math.max(1, cost);
    let accumulated = 0;
    let deferredFirstYearDiff = 0;

    for (let y = 1; y <= years; y++) {
      const opening = remaining;
      let annual = 0;
      let note = method === 'Azalan Bakiyeler' ? `Hızlandırılmış %${Math.round(rate * 100)}` : `Normal %${Math.round(rate * 100)}`;

      if (y === 1) {
        const fullYear1 = method === 'Azalan Bakiyeler' ? opening * rate : cost * rate;
        if (isPassengerCarKist && month > 1) {
          const activeMonths = 13 - month; // Alım ayı tam sayılır!
          annual = fullYear1 * (activeMonths / 12);
          deferredFirstYearDiff = fullYear1 - annual;
          note = `Kıst Amortisman (${activeMonths}/12 ay · ₺${Math.round(deferredFirstYearDiff).toLocaleString('tr-TR')} son yıla aktarıldı)`;
        } else {
          annual = fullYear1;
        }
      } else if (y === years) {
        // Son yılda kalan tüm net değer (ve 1. yıldan devreden kıst farkı dahil) itfa edilir
        annual = opening;
        note = deferredFirstYearDiff > 0
          ? `Son Yıl + 1. Yıldan Devreden Kıst Farkı (+₺${Math.round(deferredFirstYearDiff).toLocaleString('tr-TR')})`
          : 'Son Yıl Tam İtfa';
      } else {
        annual = method === 'Azalan Bakiyeler' ? opening * rate : cost * rate;
        annual = Math.min(annual, opening);
      }

      annual = Math.round(annual * 100) / 100;
      accumulated = Math.round((accumulated + annual) * 100) / 100;
      remaining = Math.max(0, Math.round((cost - accumulated) * 100) / 100);

      rows.push({
        year: y,
        openingNet: Math.round(opening * 100) / 100,
        annualDepreciation: annual,
        accumulatedDep: accumulated,
        endingNet: remaining,
        note
      });
    }
    return rows;
  }

  calculateAssetSaleAnd549Fund(
    originalCost: number,
    accumulatedDep: number,
    salePriceExVat: number
  ): {
    netBookValue: number;
    gainOrLoss: number;
    immediateCorpTax25: number;
    deferredTaxVia549: number;
    accountPosting: string;
  } {
    const nbv = Math.max(0, originalCost - accumulatedDep);
    const gainOrLoss = Math.round((salePriceExVat - nbv) * 100) / 100;
    const immediateCorpTax25 = gainOrLoss > 0 ? Math.round(gainOrLoss * 0.25 * 100) / 100 : 0;
    return {
      netBookValue: Math.round(nbv * 100) / 100,
      gainOrLoss,
      immediateCorpTax25,
      deferredTaxVia549: immediateCorpTax25,
      accountPosting: gainOrLoss > 0
        ? '549 Özel Fonlar (Yenileme Fonu — 3 Yıl Kurumlar Vergisi Ertelemesi)'
        : gainOrLoss < 0
          ? '689 Diğer Olağandışı Gider ve Zararlar'
          : 'Başabaş Satış (Kâr/Zarar Yok)'
    };
  }

  private update(fn: (s: PaketBState) => PaketBState): void {
    this.state.update(curr => {
      const next = fn(curr);
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  }

  private load(): PaketBState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.checks) && Array.isArray(parsed.bordros)) {
          return { ...DEFAULT_STATE, ...parsed };
        }
      }
    } catch { /* ignore */ }
    return DEFAULT_STATE;
  }
}
