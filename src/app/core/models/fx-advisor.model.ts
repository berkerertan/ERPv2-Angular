export interface CurrencyRate {
    code: 'USD' | 'EUR' | 'GBP';
    name: string;
    buying: number;
    selling: number;
    changePct: number;
    updatedAt: string;
}

export interface VatSummaryPeriod {
    period: string; // YYYY-MM
    salesVat: number; // Hesaplanan KDV
    purchaseVat: number; // İndirilecek KDV
    carryOverVat: number; // Önceki Dönemden Devreden KDV
    payableVat: number; // Ödenecek KDV
    withholdingTax: number; // Muhtasar Tahmini
    invoiceCount: number;
    status: 'Preparing' | 'SentToAdvisor' | 'Declared';
}
