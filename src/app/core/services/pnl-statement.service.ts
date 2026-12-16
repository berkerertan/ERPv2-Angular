import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export interface MonthlyPnlPeriod {
    id: string;
    period: string;
    label: string;
    grossSales: number;
    salesReturnsAndDiscounts: number;
    cogs: number;
    payrollExpense: number;
    rentAndUtilities: number;
    logisticsAndMarketing: number;
    depreciationAndFinance: number;
}

export interface PnlDerivedMetrics {
    netSales: number;
    grossProfit: number;
    grossMarginPct: number;
    totalOpex: number;
    ebitda: number;
    ebitdaMarginPct: number;
    netIncome: number;
    netMarginPct: number;
}

const SEED_PNL: MonthlyPnlPeriod[] = [
    { id: 'pnl-01', period: '2026-01', label: 'Ocak 2026',    grossSales: 2940000, salesReturnsAndDiscounts: 102000, cogs: 1920000, payrollExpense: 365000, rentAndUtilities: 168000, logisticsAndMarketing: 118000, depreciationAndFinance: 86000 },
    { id: 'pnl-02', period: '2026-02', label: 'Şubat 2026',   grossSales: 3180000, salesReturnsAndDiscounts: 114000, cogs: 2075000, payrollExpense: 372000, rentAndUtilities: 171000, logisticsAndMarketing: 126000, depreciationAndFinance: 88000 },
    { id: 'pnl-03', period: '2026-03', label: 'Mart 2026',    grossSales: 3560000, salesReturnsAndDiscounts: 128000, cogs: 2310000, payrollExpense: 380000, rentAndUtilities: 174000, logisticsAndMarketing: 139000, depreciationAndFinance: 90000 },
    { id: 'pnl-04', period: '2026-04', label: 'Nisan 2026',   grossSales: 3420000, salesReturnsAndDiscounts: 121000, cogs: 2225000, payrollExpense: 388000, rentAndUtilities: 176000, logisticsAndMarketing: 134000, depreciationAndFinance: 91000 },
    { id: 'pnl-05', period: '2026-05', label: 'Mayıs 2026',   grossSales: 3790000, salesReturnsAndDiscounts: 132000, cogs: 2460000, payrollExpense: 395000, rentAndUtilities: 179000, logisticsAndMarketing: 148000, depreciationAndFinance: 92000 },
    { id: 'pnl-06', period: '2026-06', label: 'Haziran 2026', grossSales: 4050000, salesReturnsAndDiscounts: 141000, cogs: 2630000, payrollExpense: 402000, rentAndUtilities: 181000, logisticsAndMarketing: 155000, depreciationAndFinance: 94000 },
    { id: 'pnl-07', period: '2026-07', label: 'Temmuz 2026',  grossSales: 3890000, salesReturnsAndDiscounts: 136000, cogs: 2515000, payrollExpense: 408000, rentAndUtilities: 182000, logisticsAndMarketing: 151000, depreciationAndFinance: 95000 },
    { id: 'pnl-08', period: '2026-08', label: 'Ağustos 2026', grossSales: 3740000, salesReturnsAndDiscounts: 129000, cogs: 2420000, payrollExpense: 412000, rentAndUtilities: 183000, logisticsAndMarketing: 146000, depreciationAndFinance: 96000 },
    { id: 'pnl-09', period: '2026-09', label: 'Eylül 2026',   grossSales: 4290000, salesReturnsAndDiscounts: 151000, cogs: 2770000, payrollExpense: 416000, rentAndUtilities: 184000, logisticsAndMarketing: 168000, depreciationAndFinance: 97000 },
    { id: 'pnl-1',  period: '2026-10', label: 'Ekim 2026',    grossSales: 4120000, salesReturnsAndDiscounts: 145000, cogs: 2680000, payrollExpense: 420000, rentAndUtilities: 185000, logisticsAndMarketing: 162000, depreciationAndFinance: 98000 },
    { id: 'pnl-2',  period: '2026-11', label: 'Kasım 2026',   grossSales: 4680000, salesReturnsAndDiscounts: 170000, cogs: 3010000, payrollExpense: 435000, rentAndUtilities: 192000, logisticsAndMarketing: 198000, depreciationAndFinance: 104000 },
    { id: 'pnl-3',  period: '2026-12', label: 'Aralık 2026',  grossSales: 5390000, salesReturnsAndDiscounts: 182000, cogs: 3420000, payrollExpense: 455000, rentAndUtilities: 198000, logisticsAndMarketing: 224000, depreciationAndFinance: 112000 }
];

export function computePnlMetrics(p: MonthlyPnlPeriod): PnlDerivedMetrics {
    const netSales = Number((p.grossSales - p.salesReturnsAndDiscounts).toFixed(2));
    const grossProfit = Number((netSales - p.cogs).toFixed(2));
    const grossMarginPct = netSales > 0 ? Number(((grossProfit / netSales) * 100).toFixed(1)) : 0;
    const totalOpex = Number((p.payrollExpense + p.rentAndUtilities + p.logisticsAndMarketing).toFixed(2));
    const ebitda = Number((grossProfit - totalOpex).toFixed(2));
    const ebitdaMarginPct = netSales > 0 ? Number(((ebitda / netSales) * 100).toFixed(1)) : 0;
    const netIncome = Number((ebitda - p.depreciationAndFinance).toFixed(2));
    const netMarginPct = netSales > 0 ? Number(((netIncome / netSales) * 100).toFixed(1)) : 0;
    return { netSales, grossProfit, grossMarginPct, totalOpex, ebitda, ebitdaMarginPct, netIncome, netMarginPct };
}

@Injectable({ providedIn: 'root' })
export class PnlStatementService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/pnl-statement`;

    getPeriods(): Observable<MonthlyPnlPeriod[]> {
        return this.http.get<MonthlyPnlPeriod[]>(this.apiUrl).pipe(catchError(() => of([...SEED_PNL])));
    }
}
