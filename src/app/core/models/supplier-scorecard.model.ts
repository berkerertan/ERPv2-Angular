export interface SupplierScore {
    id: string;
    supplierName: string;
    category: string;
    onTimeRatePct: number;
    qualityPassPct: number;
    priceIndex: number; // 100 = piyasa ortalaması, düşük = daha ekonomik
    avgLeadTimeDays: number;
    annualVolume: number;
    overallScore: number; // 0-100
    grade: 'A+' | 'A' | 'B' | 'C';
}
