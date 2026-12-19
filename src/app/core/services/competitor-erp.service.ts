import { Injectable, signal } from '@angular/core';

const STORAGE_KEY = 'multifo_competitor_erp_v1';

// ── 1. Açık Bankacılık ──────────────────────────────────────────────────────
export interface OpenBankAccount {
  id: string;
  bankName: string;
  iban: string;
  currency: 'TRY' | 'USD' | 'EUR';
  balance: number;
  lastSynced: string;
  color: string;
}

export interface OpenBankTransaction {
  id: string;
  bankId: string;
  bankName: string;
  date: string;
  direction: 'IN' | 'OUT';
  amount: number;
  currency: 'TRY' | 'USD' | 'EUR';
  counterparty: string;
  description: string;
  suggestedCari: string;
  suggestedDocNo: string;
  matchConfidence: number; // 0..100
  status: 'Unmatched' | 'Matched';
  matchedAt?: string;
}

// ── 2. Online Tahsilat Linki & Sanal POS ────────────────────────────────────
export interface PaymentLinkRecord {
  code: string;
  customer: string;
  invoiceNo: string;
  description: string;
  amount: number;
  provider: 'iyzico' | 'PayTR' | 'ParamPOS';
  maxInstallments: 1 | 3 | 6 | 9;
  commissionPct: number;
  status: 'Created' | 'Viewed' | 'Paid' | 'Expired';
  createdAt: string;
  paidAt?: string;
  paidInstallments?: number;
  cardLast4?: string;
}

// ── 3. Tekrarlayan Faturalar ────────────────────────────────────────────────
export interface RecurringInvoiceTemplate {
  id: string;
  customer: string;
  title: string;
  docType: 'e-Fatura' | 'e-Arşiv' | 'e-SMM';
  period: 'Aylık' | '3 Aylık' | 'Yıllık';
  amount: number;
  vatRate: 20 | 10 | 1;
  escalation: 'Sabit' | 'TÜFE Endeks' | 'USD Endeks';
  nextRunDate: string;
  dueToday: boolean;
  active: boolean;
  generatedCount: number;
  lastGeneratedNo?: string;
}

// ── 4. Kur Farkı Faturası & KDV Tevkifatı ───────────────────────────────────
export interface FxDifferenceRecord {
  id: string;
  customer: string;
  invoiceNo: string;
  currency: 'USD' | 'EUR';
  fxAmount: number;
  invoiceRate: number;
  paymentRate: number;
  invoiced: boolean;
}

export interface GibTevkifatCode {
  code: string;
  label: string;
  numerator: number;
  denominator: number;
}

export const GIB_TEVKIFAT_CODES: GibTevkifatCode[] = [
  { code: '601', label: 'Yapım İşleri ve Mühendislik (4/10)', numerator: 4, denominator: 10 },
  { code: '602', label: 'Etüt, Plan-Proje, Danışmanlık (9/10)', numerator: 9, denominator: 10 },
  { code: '603', label: 'Makine, Teçhizat Bakım & Onarım (7/10)', numerator: 7, denominator: 10 },
  { code: '604', label: 'Yemek Servis & Organizasyon (5/10)', numerator: 5, denominator: 10 },
  { code: '606', label: 'İşgücü Temin Hizmetleri (9/10)', numerator: 9, denominator: 10 },
  { code: '609', label: 'Temizlik, Çevre & Bahçe Bakım (9/10)', numerator: 9, denominator: 10 },
  { code: '614', label: 'Servis Taşımacılığı Hizmeti (5/10)', numerator: 5, denominator: 10 },
  { code: '616', label: 'Fason Tekstil & Konfeksiyon (7/10)', numerator: 7, denominator: 10 },
  { code: '624', label: 'Yük Taşımacılığı Hizmeti (2/10)', numerator: 2, denominator: 10 },
  { code: '625', label: 'Ticari Reklam Hizmetleri (3/10)', numerator: 3, denominator: 10 },
  { code: '627', label: 'Demir-Çelik Ürünleri Teslimi (5/10)', numerator: 5, denominator: 10 }
];

// ── 5. Mali Müşavir (SMMM) & e-Defter Beratı ────────────────────────────────
export interface ELedgerBeratRecord {
  id: string;
  period: string;
  ledgerType: 'Yevmiye + Kebir Beratı';
  dueDate: string;
  voucherCount: number;
  status: 'Hazırlanıyor' | 'SMMM Onayında' | 'GİB Yüklendi';
}

export interface SmmmChecklistItem {
  id: string;
  title: string;
  detail: string;
  done: boolean;
}

// ── 6. Toplu Fiyat & Kur Güncelleme ─────────────────────────────────────────
export interface BulkPriceProduct {
  id: string;
  sku: string;
  name: string;
  category: 'Elektronik' | 'Hırdavat' | 'Gıda' | 'Tekstil' | 'Yedek Parça' | 'Boya';
  brand: string;
  cost: number;
  salePrice: number;
  vatRate: 20 | 10 | 1;
}

export interface CompetitorErpState {
  bankAccounts: OpenBankAccount[];
  bankTransactions: OpenBankTransaction[];
  paymentLinks: PaymentLinkRecord[];
  recurringTemplates: RecurringInvoiceTemplate[];
  fxDifferences: FxDifferenceRecord[];
  eLedgerBerats: ELedgerBeratRecord[];
  smmmChecklist: SmmmChecklistItem[];
  bulkProducts: BulkPriceProduct[];
  lastBulkBackup: BulkPriceProduct[] | null;
}

const DEFAULT_STATE: CompetitorErpState = {
  bankAccounts: [
    { id: 'bnk-1', bankName: 'Garanti BBVA Ticari', iban: 'TR62 0006 2000 4120 0006 2948 11', currency: 'TRY', balance: 482650, lastSynced: '2 dk önce', color: '#22c55e' },
    { id: 'bnk-2', bankName: 'Türkiye İş Bankası', iban: 'TR18 0006 4000 0011 2048 9310 04', currency: 'TRY', balance: 319400, lastSynced: '2 dk önce', color: '#3b82f6' },
    { id: 'bnk-3', bankName: 'Akbank Döviz (USD)', iban: 'TR44 0004 6001 9888 8000 1425 09', currency: 'USD', balance: 18450, lastSynced: '5 dk önce', color: '#ef4444' },
    { id: 'bnk-4', bankName: 'Yapı Kredi (EUR)', iban: 'TR88 0006 7010 0000 0091 2044 72', currency: 'EUR', balance: 9600, lastSynced: '5 dk önce', color: '#8b5cf6' },
    { id: 'bnk-5', bankName: 'Ziraat POS Bloke', iban: 'TR12 0001 0019 4200 5518 3001 01', currency: 'TRY', balance: 124900, lastSynced: 'Anlık', color: '#f59e0b' }
  ],
  bankTransactions: [
    {
      id: 'tx-1', bankId: 'bnk-1', bankName: 'Garanti BBVA', date: '19.12.2026 14:22', direction: 'IN',
      amount: 64800, currency: 'TRY', counterparty: 'ANADOLU TEKNOLOJİ A.Ş.',
      description: 'FAST GELEN — FTR20260842 TAHSİLAT', suggestedCari: 'Anadolu Teknoloji A.Ş.',
      suggestedDocNo: 'FTR-2026-0842', matchConfidence: 99, status: 'Unmatched'
    },
    {
      id: 'tx-2', bankId: 'bnk-2', bankName: 'İş Bankası', date: '19.12.2026 11:05', direction: 'IN',
      amount: 38250, currency: 'TRY', counterparty: 'MARMARA GIDA LTD.',
      description: 'HAVALE — ARALIK CARİ ÖDEME', suggestedCari: 'Marmara Gıda Dağıtım Ltd.',
      suggestedDocNo: 'FTR-2026-0835', matchConfidence: 95, status: 'Unmatched'
    },
    {
      id: 'tx-3', bankId: 'bnk-1', bankName: 'Garanti BBVA', date: '19.12.2026 09:40', direction: 'OUT',
      amount: 27400, currency: 'TRY', counterparty: 'BOSCH TÜRKİYE SANAYİ',
      description: 'EFT GİDEN — TEDARİKÇİ ÖDEMESİ', suggestedCari: 'Bosch Türkiye Tedarik',
      suggestedDocNo: 'ALS-2026-0419', matchConfidence: 96, status: 'Unmatched'
    },
    {
      id: 'tx-4', bankId: 'bnk-3', bankName: 'Akbank (USD)', date: '18.12.2026 16:18', direction: 'IN',
      amount: 4200, currency: 'USD', counterparty: 'EUROTRADE GMBH',
      description: 'SWIFT EXPORT INV-2026-119', suggestedCari: 'EuroTrade GmbH (İhracat)',
      suggestedDocNo: 'IHR-2026-0119', matchConfidence: 98, status: 'Unmatched'
    },
    {
      id: 'tx-5', bankId: 'bnk-5', bankName: 'Ziraat POS', date: '18.12.2026 08:00', direction: 'IN',
      amount: 41680, currency: 'TRY', counterparty: 'POS GÜN SONU VALÖR ÇÖZÜMÜ',
      description: '17.12 POS ÇÖZÜLEN NET TUTAR', suggestedCari: 'Perakende Kasa (POS)',
      suggestedDocNo: 'POS-2026-1217', matchConfidence: 92, status: 'Matched', matchedAt: '18.12.2026 08:15'
    },
    {
      id: 'tx-6', bankId: 'bnk-2', bankName: 'İş Bankası', date: '18.12.2026 13:50', direction: 'OUT',
      amount: 14950, currency: 'TRY', counterparty: 'YURTİÇİ KARGO A.Ş.',
      description: 'KASIM-ARALIK KARGO FATURASI', suggestedCari: 'Yurtiçi Kargo A.Ş.',
      suggestedDocNo: 'MSR-2026-0291', matchConfidence: 88, status: 'Unmatched'
    }
  ],
  paymentLinks: [
    {
      code: 'PAY-9041', customer: 'Anadolu Teknoloji A.Ş.', invoiceNo: 'FTR-2026-0842',
      description: 'Aralık Donanım & Bakım Faturası', amount: 48500, provider: 'iyzico',
      maxInstallments: 6, commissionPct: 2.69, status: 'Viewed', createdAt: '19.12.2026 10:15'
    },
    {
      code: 'PAY-9042', customer: 'Kuzey Yapı İnşaat', invoiceNo: 'FTR-2026-0838',
      description: 'Şantiye Boya & Mantolama 2. Hakediş', amount: 72000, provider: 'PayTR',
      maxInstallments: 9, commissionPct: 2.49, status: 'Created', createdAt: '19.12.2026 09:05'
    },
    {
      code: 'PAY-9043', customer: 'Vega Mimarlık Ofisi', invoiceNo: 'FTR-2026-0829',
      description: 'Aylık IT & Yazılım Bakım SLA', amount: 18500, provider: 'iyzico',
      maxInstallments: 3, commissionPct: 2.69, status: 'Paid', createdAt: '17.12.2026 14:20',
      paidAt: '17.12.2026 14:38', paidInstallments: 3, cardLast4: '4812'
    },
    {
      code: 'PAY-9044', customer: 'Ege Tekstil Mağazaları', invoiceNo: 'FTR-2026-0814',
      description: 'Kış Koleksiyonu Asorti Sevkiyatı', amount: 34900, provider: 'ParamPOS',
      maxInstallments: 6, commissionPct: 2.39, status: 'Paid', createdAt: '15.12.2026 11:10',
      paidAt: '15.12.2026 16:04', paidInstallments: 1, cardLast4: '9024'
    }
  ],
  recurringTemplates: [
    {
      id: 'rec-1', customer: 'Vega Teknoloji A.Ş.', title: 'Aylık Sunucu & ERP Bakım SLA',
      docType: 'e-Fatura', period: 'Aylık', amount: 24500, vatRate: 20, escalation: 'TÜFE Endeks',
      nextRunDate: '19.12.2026', dueToday: true, active: true, generatedCount: 11, lastGeneratedNo: 'FTR-2026-0798'
    },
    {
      id: 'rec-2', customer: 'Poyraz Lojistik Ltd.', title: 'Depo Raf & Forklift Kira Bedeli',
      docType: 'e-Fatura', period: 'Aylık', amount: 42000, vatRate: 20, escalation: 'Sabit',
      nextRunDate: '19.12.2026', dueToday: true, active: true, generatedCount: 8, lastGeneratedNo: 'FTR-2026-0801'
    },
    {
      id: 'rec-3', customer: 'Atlas Hukuk Danışmanlık', title: 'Kurumsal Hukuk Retainer (10 Saat)',
      docType: 'e-SMM', period: 'Aylık', amount: 35000, vatRate: 20, escalation: 'TÜFE Endeks',
      nextRunDate: '01.01.2027', dueToday: false, active: true, generatedCount: 12, lastGeneratedNo: 'SMM-2026-0144'
    },
    {
      id: 'rec-4', customer: 'Yıldız Filo A.Ş.', title: '12 Araçlık Periyodik Bakım Anlaşması',
      docType: 'e-Fatura', period: '3 Aylık', amount: 68400, vatRate: 20, escalation: 'USD Endeks',
      nextRunDate: '01.01.2027', dueToday: false, active: true, generatedCount: 4, lastGeneratedNo: 'FTR-2026-0612'
    },
    {
      id: 'rec-5', customer: 'Bireysel Abone — Bulut Paket', title: 'Yıllık SSL & Yedekleme Lisansı',
      docType: 'e-Arşiv', period: 'Yıllık', amount: 9600, vatRate: 20, escalation: 'USD Endeks',
      nextRunDate: '15.01.2027', dueToday: false, active: false, generatedCount: 2, lastGeneratedNo: 'EAR-2026-0041'
    }
  ],
  fxDifferences: [
    { id: 'fx-1', customer: 'Delta Makine Sanayi A.Ş.', invoiceNo: 'FTR-2026-0712', currency: 'USD', fxAmount: 14500, invoiceRate: 36.40, paymentRate: 39.15, invoiced: false },
    { id: 'fx-2', customer: 'Nordic Aydınlatma Ltd.', invoiceNo: 'FTR-2026-0738', currency: 'EUR', fxAmount: 8200, invoiceRate: 39.80, paymentRate: 42.35, invoiced: false },
    { id: 'fx-3', customer: 'Akdeniz Kimya A.Ş.', invoiceNo: 'FTR-2026-0751', currency: 'USD', fxAmount: 9800, invoiceRate: 39.50, paymentRate: 38.90, invoiced: false },
    { id: 'fx-4', customer: 'Kaya Otomotiv Yedek Parça', invoiceNo: 'FTR-2026-0689', currency: 'EUR', fxAmount: 5400, invoiceRate: 38.60, paymentRate: 41.20, invoiced: true }
  ],
  eLedgerBerats: [
    { id: 'eb-1', period: '2026 / Eylül', ledgerType: 'Yevmiye + Kebir Beratı', dueDate: '10.01.2027', voucherCount: 418, status: 'GİB Yüklendi' },
    { id: 'eb-2', period: '2026 / Ekim', ledgerType: 'Yevmiye + Kebir Beratı', dueDate: '10.02.2027', voucherCount: 462, status: 'SMMM Onayında' },
    { id: 'eb-3', period: '2026 / Kasım', ledgerType: 'Yevmiye + Kebir Beratı', dueDate: '10.03.2027', voucherCount: 504, status: 'Hazırlanıyor' }
  ],
  smmmChecklist: [
    { id: 'sc-1', title: 'Satış e-Fatura & e-Arşiv XML Havuzu Tamamlandı', detail: '142 adet satış faturası GİB onaylı eşleştirildi', done: true },
    { id: 'sc-2', title: 'Alış Faturaları & Masraf Fişleri (OCR) İşlendi', detail: '89 adet alış faturası ve 34 akaryakıt/yemek fişi eklendi', done: true },
    { id: 'sc-3', title: 'Açık Bankacılık Ekstreleri Mutabık', detail: '5 ticari banka hesabı ay sonu bakiyeleri doğrulandı', done: false },
    { id: 'sc-4', title: 'Personel SGK & Muhtasar Bordro İcmali Onaylı', detail: '14 personel puantaj & mesai dökümü SMMM’ye hazır', done: false },
    { id: 'sc-5', title: 'Dövizli Cari Değerleme & Kur Farkı Faturaları Kesildi', detail: 'Açık dövizli bakiyeler TCMB efektif alış kuruna değerlendi', done: false }
  ],
  bulkProducts: [
    { id: 'bp-1', sku: 'ELK-325', name: '3x2.5mm NYM Bakır Kablo (100m)', category: 'Hırdavat', brand: 'Hes Kablo', cost: 2450, salePrice: 3290, vatRate: 20 },
    { id: 'bp-2', sku: 'HRD-840', name: 'Hilti SDS-Plus Kırıcı Delici Set', category: 'Hırdavat', brand: 'Hilti', cost: 11200, salePrice: 14900, vatRate: 20 },
    { id: 'bp-3', sku: 'BOY-15L', name: 'Silikonlu İç Cephe Boyası 15L', category: 'Boya', brand: 'Filli Boya', cost: 1980, salePrice: 2850, vatRate: 20 },
    { id: 'bp-4', sku: 'BOY-AST', name: 'Üniversal Geçiş Astarı 10L', category: 'Boya', brand: 'Marshall', cost: 890, salePrice: 1350, vatRate: 20 },
    { id: 'bp-5', sku: 'ELN-S24', name: 'Samsung Galaxy A55 256GB', category: 'Elektronik', brand: 'Samsung', cost: 16400, salePrice: 21490, vatRate: 20 },
    { id: 'bp-6', sku: 'ELN-ANC', name: 'Sony WH-1000XM5 Kulaklık', category: 'Elektronik', brand: 'Sony', cost: 9800, salePrice: 13490, vatRate: 20 },
    { id: 'bp-7', sku: 'OTO-FRN', name: 'Bosch Ön Fren Disk + Balata Seti', category: 'Yedek Parça', brand: 'Bosch', cost: 2850, salePrice: 4290, vatRate: 20 },
    { id: 'bp-8', sku: 'OTO-AKU', name: 'Varta 72Ah EFB Start-Stop Akü', category: 'Yedek Parça', brand: 'Varta', cost: 3400, salePrice: 4850, vatRate: 20 },
    { id: 'bp-9', sku: 'GDA-ZYT', name: 'Sızma Zeytinyağı 5L Teneke', category: 'Gıda', brand: 'Tariş', cost: 1320, salePrice: 1790, vatRate: 1 },
    { id: 'bp-10', sku: 'GDA-PEY', name: 'Tam Yağlı Ezine Peyniri 650g', category: 'Gıda', brand: 'Sütaş', cost: 138, salePrice: 189.9, vatRate: 1 },
    { id: 'bp-11', sku: 'TEK-GML', name: 'Oversize Keten Gömlek (Seri)', category: 'Tekstil', brand: 'Multifo Line', cost: 520, salePrice: 1299, vatRate: 10 },
    { id: 'bp-12', sku: 'TEK-TRN', name: 'Kaşmir Karışımlı Trençkot', category: 'Tekstil', brand: 'Multifo Line', cost: 1450, salePrice: 3690, vatRate: 10 }
  ],
  lastBulkBackup: null
};

@Injectable({ providedIn: 'root' })
export class CompetitorErpService {
  readonly state = signal<CompetitorErpState>(this.load());

  // ── 1. Açık Bankacılık Metotları ──────────────────────────────────────────
  matchBankTransaction(txId: string, cariName?: string, docNo?: string): void {
    this.update(curr => ({
      ...curr,
      bankTransactions: curr.bankTransactions.map(tx =>
        tx.id === txId
          ? {
              ...tx,
              suggestedCari: cariName?.trim() || tx.suggestedCari,
              suggestedDocNo: docNo?.trim() || tx.suggestedDocNo,
              status: 'Matched',
              matchedAt: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
            }
          : tx
      )
    }));
  }

  autoMatchHighConfidence(minScore = 94): number {
    let matchedCount = 0;
    const now = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    this.update(curr => ({
      ...curr,
      bankTransactions: curr.bankTransactions.map(tx => {
        if (tx.status === 'Unmatched' && tx.matchConfidence >= minScore) {
          matchedCount++;
          return { ...tx, status: 'Matched', matchedAt: now };
        }
        return tx;
      })
    }));
    return matchedCount;
  }

  syncNewBankFeed(): OpenBankTransaction {
    const seq = Math.floor(850 + Math.random() * 140);
    const amount = Math.round((12000 + Math.random() * 48000) / 100) * 100;
    const newTx: OpenBankTransaction = {
      id: `tx-${Date.now()}`,
      bankId: 'bnk-1',
      bankName: 'Garanti BBVA',
      date: `Bugün ${new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}`,
      direction: 'IN',
      amount,
      currency: 'TRY',
      counterparty: 'KUZEY İNŞAAT MALZEMELERİ A.Ş.',
      description: `FAST ANLIK TAHSİLAT — FTR20260${seq}`,
      suggestedCari: 'Kuzey İnşaat Malzemeleri A.Ş.',
      suggestedDocNo: `FTR-2026-0${seq}`,
      matchConfidence: 97,
      status: 'Unmatched'
    };
    this.update(curr => ({
      ...curr,
      bankAccounts: curr.bankAccounts.map(a =>
        a.id === 'bnk-1' ? { ...a, balance: a.balance + amount, lastSynced: 'Şimdi' } : { ...a, lastSynced: 'Şimdi' }
      ),
      bankTransactions: [newTx, ...curr.bankTransactions]
    }));
    return newTx;
  }

  // ── 2. Online Tahsilat Linki Metotları ────────────────────────────────────
  createPaymentLink(input: {
    customer: string;
    invoiceNo: string;
    description: string;
    amount: number;
    provider: 'iyzico' | 'PayTR' | 'ParamPOS';
    maxInstallments: 1 | 3 | 6 | 9;
  }): PaymentLinkRecord {
    const code = `PAY-${Math.floor(1000 + Math.random() * 8999)}`;
    const feeMap: Record<string, number> = { iyzico: 2.69, PayTR: 2.49, ParamPOS: 2.39 };
    const rec: PaymentLinkRecord = {
      code,
      customer: input.customer.trim() || 'Müşteri',
      invoiceNo: input.invoiceNo.trim() || `FTR-2026-${Math.floor(850 + Math.random() * 99)}`,
      description: input.description.trim() || 'Fatura Online Tahsilatı',
      amount: Math.max(10, Number(input.amount) || 1000),
      provider: input.provider,
      maxInstallments: input.maxInstallments,
      commissionPct: feeMap[input.provider] ?? 2.59,
      status: 'Created',
      createdAt: new Date().toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    };
    this.update(curr => ({
      ...curr,
      paymentLinks: [rec, ...curr.paymentLinks]
    }));
    return rec;
  }

  resolvePaymentLink(rawCode: string): PaymentLinkRecord | null {
    const key = (rawCode || '').trim().toUpperCase();
    return this.state().paymentLinks.find(p => p.code.toUpperCase() === key) ?? null;
  }

  markPaymentLinkPaid(code: string, installments = 1, cardLast4 = '4242'): boolean {
    const key = code.trim().toUpperCase();
    let found = false;
    const now = new Date().toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    this.update(curr => ({
      ...curr,
      paymentLinks: curr.paymentLinks.map(p => {
        if (p.code.toUpperCase() === key) {
          found = true;
          return { ...p, status: 'Paid', paidAt: now, paidInstallments: installments, cardLast4 };
        }
        return p;
      })
    }));
    return found;
  }

  // ── 3. Tekrarlayan Fatura Metotları ───────────────────────────────────────
  addRecurringTemplate(input: Omit<RecurringInvoiceTemplate, 'id' | 'generatedCount' | 'dueToday' | 'active'>): void {
    const item: RecurringInvoiceTemplate = {
      ...input,
      id: `rec-${Date.now()}`,
      dueToday: true,
      active: true,
      generatedCount: 0
    };
    this.update(curr => ({ ...curr, recurringTemplates: [item, ...curr.recurringTemplates] }));
  }

  toggleRecurringActive(id: string): void {
    this.update(curr => ({
      ...curr,
      recurringTemplates: curr.recurringTemplates.map(r => r.id === id ? { ...r, active: !r.active } : r)
    }));
  }

  runDueRecurringInvoices(): { count: number; totalAmount: number } {
    let count = 0;
    let totalAmount = 0;
    let seq = Math.floor(860 + Math.random() * 100);
    this.update(curr => ({
      ...curr,
      recurringTemplates: curr.recurringTemplates.map(r => {
        if (r.active && r.dueToday) {
          count++;
          totalAmount += r.amount * (1 + r.vatRate / 100);
          const prefix = r.docType === 'e-SMM' ? 'SMM' : r.docType === 'e-Arşiv' ? 'EAR' : 'FTR';
          return {
            ...r,
            dueToday: false,
            nextRunDate: '19.01.2027',
            generatedCount: r.generatedCount + 1,
            lastGeneratedNo: `${prefix}-2026-0${seq++}`
          };
        }
        return r;
      })
    }));
    return { count, totalAmount: Math.round(totalAmount) };
  }

  // ── 4. Kur Farkı & KDV Tevkifatı Metotları ────────────────────────────────
  computeFxDifference(item: FxDifferenceRecord): {
    diffTl: number;
    vatTl: number;
    totalTl: number;
    direction: 'Lehine (Gelir)' | 'Aleyhine (Gider)';
  } {
    const rawDiff = (item.paymentRate - item.invoiceRate) * item.fxAmount;
    const absDiff = Math.abs(rawDiff);
    const vatTl = Math.round(absDiff * 0.2 * 100) / 100;
    const diffTl = Math.round(absDiff * 100) / 100;
    return {
      diffTl,
      vatTl,
      totalTl: Math.round((diffTl + vatTl) * 100) / 100,
      direction: rawDiff >= 0 ? 'Lehine (Gelir)' : 'Aleyhine (Gider)'
    };
  }

  markFxInvoiced(id: string): void {
    this.update(curr => ({
      ...curr,
      fxDifferences: curr.fxDifferences.map(f => f.id === id ? { ...f, invoiced: true } : f)
    }));
  }

  addFxDifference(input: Omit<FxDifferenceRecord, 'id' | 'invoiced'>): void {
    this.update(curr => ({
      ...curr,
      fxDifferences: [{ ...input, id: `fx-${Date.now()}`, invoiced: false }, ...curr.fxDifferences]
    }));
  }

  calculateTevkifat(netAmount: number, vatRate: number, numerator: number, denominator = 10): {
    netAmount: number;
    totalVat: number;
    buyerWithheldVat: number;
    sellerCollectedVat: number;
    payableToSeller: number;
  } {
    const net = Math.max(0, netAmount);
    const totalVat = Math.round(net * (vatRate / 100) * 100) / 100;
    const buyerWithheldVat = Math.round(totalVat * (numerator / denominator) * 100) / 100;
    const sellerCollectedVat = Math.round((totalVat - buyerWithheldVat) * 100) / 100;
    const payableToSeller = Math.round((net + sellerCollectedVat) * 100) / 100;
    return { netAmount: net, totalVat, buyerWithheldVat, sellerCollectedVat, payableToSeller };
  }

  // ── 5. SMMM & e-Defter Metotları ──────────────────────────────────────────
  toggleSmmmCheck(id: string): void {
    this.update(curr => ({
      ...curr,
      smmmChecklist: curr.smmmChecklist.map(c => c.id === id ? { ...c, done: !c.done } : c)
    }));
  }

  advanceBeratStatus(id: string): void {
    const nextMap: Record<ELedgerBeratRecord['status'], ELedgerBeratRecord['status']> = {
      'Hazırlanıyor': 'SMMM Onayında',
      'SMMM Onayında': 'GİB Yüklendi',
      'GİB Yüklendi': 'GİB Yüklendi'
    };
    this.update(curr => ({
      ...curr,
      eLedgerBerats: curr.eLedgerBerats.map(b => b.id === id ? { ...b, status: nextMap[b.status] } : b)
    }));
  }

  // ── 6. Toplu Fiyat & Kur Güncelleme ───────────────────────────────────────
  previewBulkPrice(
    product: BulkPriceProduct,
    mode: 'percent' | 'fixed' | 'fx' | 'margin',
    value: number,
    rounding: 'none' | '90' | '99' | '5' | '10'
  ): number {
    let raw = product.salePrice;
    if (mode === 'percent') raw = product.salePrice * (1 + value / 100);
    else if (mode === 'fixed') raw = product.salePrice + value;
    else if (mode === 'fx') raw = product.salePrice * Math.max(0.2, value);
    else if (mode === 'margin') raw = product.cost * (1 + Math.max(1, value) / 100);

    raw = Math.max(1, raw);
    if (rounding === '90') return Math.floor(raw) + 0.9;
    if (rounding === '99') return Math.floor(raw) + 0.99;
    if (rounding === '5') return Math.ceil(raw / 5) * 5;
    if (rounding === '10') return Math.ceil(raw / 10) * 10;
    return Math.round(raw * 100) / 100;
  }

  applyBulkPriceChange(
    category: string,
    mode: 'percent' | 'fixed' | 'fx' | 'margin',
    value: number,
    rounding: 'none' | '90' | '99' | '5' | '10'
  ): number {
    let updated = 0;
    this.update(curr => {
      const backup = curr.bulkProducts.map(p => ({ ...p }));
      const bulkProducts = curr.bulkProducts.map(p => {
        if (category !== 'Tümü' && p.category !== category) return p;
        updated++;
        return { ...p, salePrice: this.previewBulkPrice(p, mode, value, rounding) };
      });
      return { ...curr, bulkProducts, lastBulkBackup: backup };
    });
    return updated;
  }

  undoLastBulkChange(): boolean {
    const backup = this.state().lastBulkBackup;
    if (!backup) return false;
    this.update(curr => ({ ...curr, bulkProducts: backup, lastBulkBackup: null }));
    return true;
  }

  private update(fn: (s: CompetitorErpState) => CompetitorErpState): void {
    this.state.update(curr => {
      const next = fn(curr);
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  }

  private load(): CompetitorErpState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.bankAccounts) && Array.isArray(parsed.paymentLinks)) {
          return { ...DEFAULT_STATE, ...parsed };
        }
      }
    } catch { /* ignore */ }
    return DEFAULT_STATE;
  }
}
