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
    { id: 'pnl-1', period: '2026-10', label: 'Ekim 2026', grossSales: 4120000, salesReturnsAndDiscounts: 145000, cogs: 2680000, payrollExpense: 420000, rentAndUtilities: 185000, logisticsAndMarketing: 162000, depreciationAndFinance: 98000 },
    { id: 'pnl-2', period: '2026-11', label: 'Kasım 2026', grossSales: 4680000, salesReturnsAndDiscounts: 170000, cogs: 3010000, payrollExpense: 435000, rentAndUtilities: 192000, logisticsAndMarketing: 198000, depreciationAndFinance: 104000 },
    { id: 'pnl-3', period: '2026-12', label: 'Aralık 2026', grossSales: 5390000, salesReturnsAndDiscounts: 182000, cogs: 3420000, payrollExpense: 455000, rentAndUtilities: 198000, logisticsAndMarketing: 224000, depreciationAndFinance: 112000 }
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
