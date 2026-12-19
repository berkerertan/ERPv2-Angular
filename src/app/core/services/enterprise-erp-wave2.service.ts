import { Injectable, signal } from '@angular/core';

const STORAGE_KEY = 'multifo_enterprise_wave2_v1';

// ── 1. Gelen e-Fatura Kabul / Red (GİB 8 Gün Kuralı) ───────────────────────
export interface IncomingEInvoice {
  id: string;
  ettn: string;
  invoiceNo: string;
  supplierName: string;
  supplierVkn: string;
  scenario: 'TİCARİ' | 'TEMEL';
  issueDate: string;
  daysLeftToRespond: number; // 8 gün içinde yanıt zorunlu (Ticari)
  netAmount: number;
  vatAmount: number;
  totalAmount: number;
  status: 'Yanıt Bekliyor' | 'Kabul Edildi' | 'Reddedildi';
  rejectReason?: string;
  postedToStock: boolean;
}

// ── 2. 2026 GİB e-Gider Pusulası & e-Müstahsil Makbuzu (SMS Onaylı) ────────
export interface EVoucherDocument {
  id: string;
  docNo: string;
  voucherType: 'e-Gider Pusulası' | 'e-Müstahsil Makbuzu';
  personName: string;
  tckn: string;
  phone: string;
  description: string;
  grossAmount: number;
  stopajPct: number;
  extraDeductionPct: number; // Borsa/Bağ-Kur % (e-Müstahsil)
  smsCode: string;
  smsVerified: boolean;
  createdAt: string;
}

// ── 3. Banka Teminat Mektupları ────────────────────────────────────────────
export interface BankGuaranteeLetter {
  id: string;
  letterNo: string;
  direction: 'Verilen (Giden)' | 'Alınan (Gelen)';
  bankName: string;
  counterparty: string;
  purpose: string;
  amount: number;
  currency: 'TRY' | 'USD' | 'EUR';
  annualCommissionPct: number;
  expiryDate: string;
  daysToExpiry: number;
  status: 'Aktif' | 'İade Edildi' | 'Uzatıldı';
}

// ── 4. Konsinye Mal & Stok Rezervasyon (ATP) ───────────────────────────────
export interface ConsignmentRecord {
  id: string;
  docNo: string;
  dealerName: string;
  productName: string;
  sentQty: number;
  soldQty: number;
  returnedQty: number;
  unitPrice: number;
  daysOut: number;
  status: 'Bayide Açık' | 'Faturalandı' | 'İade Alındı';
}

export interface StockReservationItem {
  id: string;
  sku: string;
  productName: string;
  physicalStock: number;
  reservedECommerce: number;
  reservedB2B: number;
  reservedStore: number;
  incomingPo: number;
}

// ── 5. İthalat Maliyet Dağıtımı (Landed Cost) ──────────────────────────────
export interface LandedCostLine {
  id: string;
  sku: string;
  name: string;
  qty: number;
  unitFobUsd: number;
  totalWeightKg: number;
}

// ── 6. Gecikme Vade Farkı & Resmi Tahsilat Makbuzu ─────────────────────────
export interface OverdueLateFeeItem {
  id: string;
  customer: string;
  invoiceNo: string;
  dueDate: string;
  overdueDays: number;
  principalAmount: number;
  monthlyRatePct: number;
  invoiced: boolean;
}

export interface OfficialReceiptRecord {
  id: string;
  receiptNo: string;
  type: 'Tahsilat Makbuzu' | 'Tediye Makbuzu';
  cariName: string;
  method: 'Nakit' | 'Banka Havale/FAST' | 'Kredi Kartı (POS)' | 'Müşteri Çeki';
  amount: number;
  description: string;
  date: string;
}

export interface EnterpriseWave2State {
  incomingInvoices: IncomingEInvoice[];
  eVouchers: EVoucherDocument[];
  guarantees: BankGuaranteeLetter[];
  consignments: ConsignmentRecord[];
  reservations: StockReservationItem[];
  landedLines: LandedCostLine[];
  overdueItems: OverdueLateFeeItem[];
  receipts: OfficialReceiptRecord[];
}

const DEFAULT_STATE: EnterpriseWave2State = {
  incomingInvoices: [
    {
      id: 'in-1', ettn: '7F9A21C0-4B81-4E22-9104-8821A0F9C101', invoiceNo: 'BSH2026000048192',
      supplierName: 'Bosch Termoteknik Sanayi A.Ş.', supplierVkn: '1810049210', scenario: 'TİCARİ',
      issueDate: '17.12.2026', daysLeftToRespond: 6, netAmount: 142000, vatAmount: 28400, totalAmount: 170400,
      status: 'Yanıt Bekliyor', postedToStock: false
    },
    {
      id: 'in-2', ettn: '3D4E98A1-1C77-4099-B214-7741F3B20102', invoiceNo: 'HES2026000019442',
      supplierName: 'Hes Hacılar Elektrik Kablo A.Ş.', supplierVkn: '4610019823', scenario: 'TİCARİ',
      issueDate: '13.12.2026', daysLeftToRespond: 2, netAmount: 86500, vatAmount: 17300, totalAmount: 103800,
      status: 'Yanıt Bekliyor', postedToStock: false
    },
    {
      id: 'in-3', ettn: '9A11C4F2-8821-41F0-8022-4410E9D31103', invoiceNo: 'YKR2026000084115',
      supplierName: 'Yurtiçi Kargo Servisi A.Ş.', supplierVkn: '9860008925', scenario: 'TEMEL',
      issueDate: '16.12.2026', daysLeftToRespond: 0, netAmount: 19400, vatAmount: 3880, totalAmount: 23280,
      status: 'Kabul Edildi', postedToStock: true
    },
    {
      id: 'in-4', ettn: '1B66D9E3-3A14-4C91-9A77-2209C8B40104', invoiceNo: 'FLT2026000055910',
      supplierName: 'Filli Boya Betek A.Ş.', supplierVkn: '1670042188', scenario: 'TİCARİ',
      issueDate: '18.12.2026', daysLeftToRespond: 7, netAmount: 64200, vatAmount: 12840, totalAmount: 77040,
      status: 'Yanıt Bekliyor', postedToStock: false
    }
  ],
  eVouchers: [
    {
      id: 'ev-1', docNo: 'EGP20260000142', voucherType: 'e-Gider Pusulası',
      personName: 'Mehmet Çelik (Bağımsız Nakliyeci)', tckn: '28491038412', phone: '0532 410 88 12',
      description: 'Depo taşıma ve montaj işçiliği (Vergiden muaf esnaf)', grossAmount: 14500,
      stopajPct: 10, extraDeductionPct: 0, smsCode: '482916', smsVerified: true, createdAt: '18.12.2026'
    },
    {
      id: 'ev-2', docNo: 'EMM20260000089', voucherType: 'e-Müstahsil Makbuzu',
      personName: 'Hasan Aydın (Zeytin Üreticisi — Ayvalık)', tckn: '19384726104', phone: '0544 218 65 90',
      description: '600 kg Doğal Soğuk Sıkım Zeytin Alımı (Borsa Tescilli)', grossAmount: 84000,
      stopajPct: 2, extraDeductionPct: 2, smsCode: '739104', smsVerified: true, createdAt: '17.12.2026'
    }
  ],
  guarantees: [
    {
      id: 'bg-1', letterNo: 'GRN-TM-2026-4410', direction: 'Verilen (Giden)', bankName: 'Garanti BBVA',
      counterparty: 'İBB İhale Komisyonu', purpose: 'Kesin İhale Teminatı (Altyapı Malzeme)',
      amount: 450000, currency: 'TRY', annualCommissionPct: 2.2, expiryDate: '15.01.2027', daysToExpiry: 27, status: 'Aktif'
    },
    {
      id: 'bg-2', letterNo: 'ISB-TM-2026-8821', direction: 'Alınan (Gelen)', bankName: 'Türkiye İş Bankası',
      counterparty: 'Anadolu Bayi Dağıtım A.Ş.', purpose: 'Bayi Cari Kredi Limiti Teminatı',
      amount: 750000, currency: 'TRY', annualCommissionPct: 0, expiryDate: '30.06.2027', daysToExpiry: 193, status: 'Aktif'
    },
    {
      id: 'bg-3', letterNo: 'AKB-TM-2026-1904', direction: 'Verilen (Giden)', bankName: 'Akbank',
      counterparty: 'Siemens Türkiye A.Ş.', purpose: 'Distribütörlük Vadeli Alım Teminatı',
      amount: 25000, currency: 'EUR', annualCommissionPct: 1.8, expiryDate: '04.01.2027', daysToExpiry: 16, status: 'Aktif'
    }
  ],
  consignments: [
    { id: 'cns-1', docNo: 'KNS-2026-014', dealerName: 'Ege Yapı Market (İzmir)', productName: 'Bosch GSR 18V Akülü Matkap', sentQty: 20, soldQty: 14, returnedQty: 0, unitPrice: 5400, daysOut: 24, status: 'Bayide Açık' },
    { id: 'cns-2', docNo: 'KNS-2026-018', dealerName: 'Nişantaşı Butik Galeri', productName: 'Kaşmir Karışımlı Trençkot (Seri)', sentQty: 18, soldQty: 11, returnedQty: 2, unitPrice: 3250, daysOut: 38, status: 'Bayide Açık' },
    { id: 'cns-3', docNo: 'KNS-2026-021', dealerName: 'Anadolu Oto Parça', productName: 'Varta 72Ah Start-Stop Akü', sentQty: 15, soldQty: 15, returnedQty: 0, unitPrice: 4650, daysOut: 19, status: 'Faturalandı' }
  ],
  reservations: [
    { id: 'res-1', sku: 'ELK-325', productName: '3x2.5mm NYM Bakır Kablo (100m)', physicalStock: 86, reservedECommerce: 18, reservedB2B: 45, reservedStore: 12, incomingPo: 60 },
    { id: 'res-2', sku: 'ELN-ANC', productName: 'Sony WH-1000XM5 Kulaklık', physicalStock: 42, reservedECommerce: 29, reservedB2B: 8, reservedStore: 4, incomingPo: 30 },
    { id: 'res-3', sku: 'BOY-15L', productName: 'Silikonlu İç Cephe Boyası 15L', physicalStock: 120, reservedECommerce: 14, reservedB2B: 65, reservedStore: 15, incomingPo: 100 },
    { id: 'res-4', sku: 'TEK-GML', productName: 'Oversize Keten Gömlek (M)', physicalStock: 24, reservedECommerce: 19, reservedB2B: 0, reservedStore: 3, incomingPo: 50 }
  ],
  landedLines: [
    { id: 'lc-1', sku: 'IMP-CNC01', name: 'Yüksek Hassasiyetli Servo Motor 2.2kW', qty: 40, unitFobUsd: 215, totalWeightKg: 320 },
    { id: 'lc-2', sku: 'IMP-PLC02', name: 'Endüstriyel PLC Kontrol Ünitesi', qty: 65, unitFobUsd: 128, totalWeightKg: 130 },
    { id: 'lc-3', sku: 'IMP-SEN03', name: 'Lazer Mesafe Sensörü (IP67)', qty: 120, unitFobUsd: 42, totalWeightKg: 60 }
  ],
  overdueItems: [
    { id: 'ov-1', customer: 'Kuzey Yapı İnşaat A.Ş.', invoiceNo: 'FTR-2026-0641', dueDate: '04.11.2026', overdueDays: 45, principalAmount: 148000, monthlyRatePct: 4.5, invoiced: false },
    { id: 'ov-2', customer: 'Marmara Gıda Dağıtım Ltd.', invoiceNo: 'FTR-2026-0688', dueDate: '19.11.2026', overdueDays: 30, principalAmount: 82500, monthlyRatePct: 4.5, invoiced: false },
    { id: 'ov-3', customer: 'Beta Makine Sanayi', invoiceNo: 'FTR-2026-0612', dueDate: '25.10.2026', overdueDays: 55, principalAmount: 64000, monthlyRatePct: 5.0, invoiced: true }
  ],
  receipts: [
    { id: 'rcp-1', receiptNo: 'MKB-2026-0412', type: 'Tahsilat Makbuzu', cariName: 'Anadolu Teknoloji A.Ş.', method: 'Banka Havale/FAST', amount: 64800, description: 'FTR-2026-0842 kısmi tahsilatı', date: '19.12.2026' },
    { id: 'rcp-2', receiptNo: 'MKB-2026-0411', type: 'Tahsilat Makbuzu', cariName: 'Vega Mimarlık Ofisi', method: 'Kredi Kartı (POS)', amount: 18500, description: 'Online tahsilat linki (PAY-9043)', date: '17.12.2026' },
    { id: 'rcp-3', receiptNo: 'TDY-2026-0198', type: 'Tediye Makbuzu', cariName: 'Bosch Türkiye Tedarik', method: 'Banka Havale/FAST', amount: 27400, description: 'ALS-2026-0419 tedarikçi ödemesi', date: '19.12.2026' }
  ]
};

@Injectable({ providedIn: 'root' })
export class EnterpriseErpWave2Service {
  readonly state = signal<EnterpriseWave2State>(this.load());

  // ── 1. Gelen e-Fatura Kabul / Red ─────────────────────────────────────────
  acceptIncomingInvoice(id: string): void {
    this.update(curr => ({
      ...curr,
      incomingInvoices: curr.incomingInvoices.map(i =>
        i.id === id ? { ...i, status: 'Kabul Edildi', postedToStock: true, daysLeftToRespond: 0 } : i
      )
    }));
  }

  rejectIncomingInvoice(id: string, reason: string): void {
    this.update(curr => ({
      ...curr,
      incomingInvoices: curr.incomingInvoices.map(i =>
        i.id === id ? { ...i, status: 'Reddedildi', rejectReason: reason.trim() || 'Tutar / miktar uyuşmazlığı', daysLeftToRespond: 0 } : i
      )
    }));
  }

  // ── 2. 2026 e-Gider Pusulası & e-Müstahsil (SMS Doğrulamalı) ─────────────
  computeVoucherAmounts(gross: number, stopajPct: number, extraPct: number): {
    stopaj: number; extra: number; netPayable: number;
  } {
    const g = Math.max(0, gross);
    const stopaj = Math.round(g * (Math.max(0, stopajPct) / 100) * 100) / 100;
    const extra = Math.round(g * (Math.max(0, extraPct) / 100) * 100) / 100;
    return { stopaj, extra, netPayable: Math.round((g - stopaj - extra) * 100) / 100 };
  }

  createEVoucher(input: Omit<EVoucherDocument, 'id' | 'docNo' | 'createdAt'>): EVoucherDocument {
    const prefix = input.voucherType === 'e-Müstahsil Makbuzu' ? 'EMM' : 'EGP';
    const doc: EVoucherDocument = {
      ...input,
      id: `ev-${Date.now()}`,
      docNo: `${prefix}20260000${Math.floor(200 + Math.random() * 799)}`,
      createdAt: new Date().toLocaleDateString('tr-TR')
    };
    this.update(curr => ({ ...curr, eVouchers: [doc, ...curr.eVouchers] }));
    return doc;
  }

  // ── 3. Banka Teminat Mektupları ───────────────────────────────────────────
  addGuarantee(input: Omit<BankGuaranteeLetter, 'id' | 'status'>): void {
    this.update(curr => ({
      ...curr,
      guarantees: [{ ...input, id: `bg-${Date.now()}`, status: 'Aktif' }, ...curr.guarantees]
    }));
  }

  setGuaranteeStatus(id: string, status: BankGuaranteeLetter['status']): void {
    this.update(curr => ({
      ...curr,
      guarantees: curr.guarantees.map(g => g.id === id ? { ...g, status } : g)
    }));
  }

  // ── 4. Konsinye & Stok Rezervasyon (ATP) ──────────────────────────────────
  incrementConsignmentSold(id: string): void {
    this.update(curr => ({
      ...curr,
      consignments: curr.consignments.map(c => {
        if (c.id !== id) return c;
        const maxSold = c.sentQty - c.returnedQty;
        return { ...c, soldQty: Math.min(maxSold, c.soldQty + 1) };
      })
    }));
  }

  markConsignmentStatus(id: string, status: ConsignmentRecord['status']): void {
    this.update(curr => ({
      ...curr,
      consignments: curr.consignments.map(c => c.id === id ? { ...c, status } : c)
    }));
  }

  adjustReservation(id: string, channel: 'ecom' | 'b2b' | 'store', delta: number): void {
    this.update(curr => ({
      ...curr,
      reservations: curr.reservations.map(r => {
        if (r.id !== id) return r;
        const totalRes = r.reservedECommerce + r.reservedB2B + r.reservedStore;
        if (delta > 0 && totalRes >= r.physicalStock) return r; // Overbooking shield!
        if (channel === 'ecom') return { ...r, reservedECommerce: Math.max(0, r.reservedECommerce + delta) };
        if (channel === 'b2b') return { ...r, reservedB2B: Math.max(0, r.reservedB2B + delta) };
        return { ...r, reservedStore: Math.max(0, r.reservedStore + delta) };
      })
    }));
  }

  computeAvailableToPromise(r: StockReservationItem): number {
    return Math.max(0, r.physicalStock - r.reservedECommerce - r.reservedB2B - r.reservedStore);
  }

  // ── 5. İthalat Maliyet Dağıtımı (Landed Cost) ─────────────────────────────
  allocateLandedCosts(
    usdRate: number,
    totalImportExpensesTl: number,
    method: 'value' | 'weight' | 'qty'
  ): {
    line: LandedCostLine;
    fobTl: number;
    allocatedExpenseTl: number;
    totalLandedTl: number;
    unitLandedTl: number;
    upliftPct: number;
  }[] {
    const lines = this.state().landedLines;
    const rate = Math.max(1, usdRate);
    const expenses = Math.max(0, totalImportExpensesTl);

    const bases = lines.map(l => {
      if (method === 'weight') return Math.max(1, l.totalWeightKg);
      if (method === 'qty') return Math.max(1, l.qty);
      return Math.max(1, l.qty * l.unitFobUsd);
    });
    const sumBase = Math.max(1, bases.reduce((s, b) => s + b, 0));

    return lines.map((line, idx) => {
      const fobTl = Math.round(line.qty * line.unitFobUsd * rate);
      const allocatedExpenseTl = Math.round((bases[idx] / sumBase) * expenses);
      const totalLandedTl = fobTl + allocatedExpenseTl;
      const unitLandedTl = Math.round((totalLandedTl / Math.max(1, line.qty)) * 100) / 100;
      const upliftPct = Math.round((allocatedExpenseTl / Math.max(1, fobTl)) * 1000) / 10;
      return { line, fobTl, allocatedExpenseTl, totalLandedTl, unitLandedTl, upliftPct };
    });
  }

  // ── 6. Gecikme Vade Farkı & Tahsilat Makbuzu ──────────────────────────────
  computeLateFee(item: OverdueLateFeeItem): { interestNet: number; vat: number; totalFee: number } {
    const interestNet = Math.round(item.principalAmount * (item.monthlyRatePct / 100) * (item.overdueDays / 30) * 100) / 100;
    const vat = Math.round(interestNet * 0.2 * 100) / 100;
    return { interestNet, vat, totalFee: Math.round((interestNet + vat) * 100) / 100 };
  }

  markLateFeeInvoiced(id: string): void {
    this.update(curr => ({
      ...curr,
      overdueItems: curr.overdueItems.map(o => o.id === id ? { ...o, invoiced: true } : o)
    }));
  }

  createReceipt(input: Omit<OfficialReceiptRecord, 'id' | 'receiptNo' | 'date'>): OfficialReceiptRecord {
    const prefix = input.type === 'Tediye Makbuzu' ? 'TDY' : 'MKB';
    const rec: OfficialReceiptRecord = {
      ...input,
      id: `rcp-${Date.now()}`,
      receiptNo: `${prefix}-2026-0${Math.floor(420 + Math.random() * 500)}`,
      date: new Date().toLocaleDateString('tr-TR')
    };
    this.update(curr => ({ ...curr, receipts: [rec, ...curr.receipts] }));
    return rec;
  }

  private update(fn: (s: EnterpriseWave2State) => EnterpriseWave2State): void {
    this.state.update(curr => {
      const next = fn(curr);
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  }

  private load(): EnterpriseWave2State {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.incomingInvoices) && Array.isArray(parsed.guarantees)) {
          return { ...DEFAULT_STATE, ...parsed };
        }
      }
    } catch { /* ignore */ }
    return DEFAULT_STATE;
  }
}
