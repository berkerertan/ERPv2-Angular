import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export interface BranchMetrics {
    id: string;
    branchCode: string;
    branchName: string;
    city: string;
    headcount: number;
    monthlyRevenue: number;
    grossProfit: number;
    operatingExpense: number;
    rentExpense: number;
    monthlyTarget: number;
}

export interface BranchBenchmarkRow {
    branch: BranchMetrics;
    netProfit: number;
    netMarginPct: number;
    revenuePerHead: number;
    rentToRevenuePct: number;
    targetAttainmentPct: number;
    grade: 'A+' | 'A' | 'B' | 'C';
}

const STORAGE_KEY = 'multifo_branch_benchmark_v2';

const SEED_BRANCHES: BranchMetrics[] = [
    { id: 'br-1', branchCode: 'SB-01', branchName: 'İstanbul Tuzla Merkez',    city: 'İstanbul', headcount: 14, monthlyRevenue: 2450000, grossProfit: 686000, operatingExpense: 365000, rentExpense: 95000, monthlyTarget: 2200000 },
    { id: 'br-2', branchCode: 'SB-02', branchName: 'Kadıköy Perakende & POS',  city: 'İstanbul', headcount: 6,  monthlyRevenue: 980000,  grossProfit: 313600, operatingExpense: 195000, rentExpense: 85000, monthlyTarget: 950000 },
    { id: 'br-3', branchCode: 'SB-03', branchName: 'Ankara Ostim Bölge',       city: 'Ankara',   headcount: 8,  monthlyRevenue: 1320000, grossProfit: 343200, operatingExpense: 215000, rentExpense: 52000, monthlyTarget: 1250000 },
    { id: 'br-4', branchCode: 'SB-04', branchName: 'İzmir Karabağlar Şube',    city: 'İzmir',    headcount: 5,  monthlyRevenue: 640000,  grossProfit: 160000, operatingExpense: 142000, rentExpense: 48000, monthlyTarget: 800000 },
    { id: 'br-5', branchCode: 'SB-05', branchName: 'Bursa Nilüfer Sanayi',     city: 'Bursa',    headcount: 7,  monthlyRevenue: 1180000, grossProfit: 318600, operatingExpense: 184000, rentExpense: 46000, monthlyTarget: 1050000 },
    { id: 'br-6', branchCode: 'SB-06', branchName: 'Antalya Akdeniz Bayi',     city: 'Antalya',  headcount: 5,  monthlyRevenue: 890000,  grossProfit: 249200, operatingExpense: 158000, rentExpense: 54000, monthlyTarget: 850000 },
    { id: 'br-7', branchCode: 'SB-07', branchName: 'Kocaeli Gebze Lojistik',   city: 'Kocaeli',  headcount: 9,  monthlyRevenue: 1640000, grossProfit: 442800, operatingExpense: 238000, rentExpense: 62000, monthlyTarget: 1500000 },
    { id: 'br-8', branchCode: 'SB-08', branchName: 'Gaziantep Güneydoğu Hub',  city: 'Gaziantep',headcount: 6,  monthlyRevenue: 760000,  grossProfit: 197600, operatingExpense: 148000, rentExpense: 36000, monthlyTarget: 750000 }
];

export function scoreBranchPerformance(b: BranchMetrics): BranchBenchmarkRow {
    const netProfit = Number((b.grossProfit - b.operatingExpense).toFixed(2));
    const netMarginPct = b.monthlyRevenue > 0 ? Number(((netProfit / b.monthlyRevenue) * 100).toFixed(1)) : 0;
    const revenuePerHead = b.headcount > 0 ? Math.round(b.monthlyRevenue / b.headcount) : 0;
    const rentToRevenuePct = b.monthlyRevenue > 0 ? Number(((b.rentExpense / b.monthlyRevenue) * 100).toFixed(1)) : 0;
    const targetAttainmentPct = b.monthlyTarget > 0 ? Math.round((b.monthlyRevenue / b.monthlyTarget) * 100) : 0;
    const grade: BranchBenchmarkRow['grade'] =
        targetAttainmentPct >= 105 && netMarginPct >= 12 ? 'A+'
            : targetAttainmentPct >= 95 && netMarginPct >= 8 ? 'A'
                : targetAttainmentPct >= 80 && netMarginPct >= 3 ? 'B' : 'C';

    return { branch: b, netProfit, netMarginPct, revenuePerHead, rentToRevenuePct, targetAttainmentPct, grade };
}

@Injectable({ providedIn: 'root' })
export class BranchBenchmarkService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/branch-benchmark`;

    private readLocal(): BranchMetrics[] {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch { /* ignore */ }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_BRANCHES));
        return [...SEED_BRANCHES];
    }

    getAll(): Observable<BranchMetrics[]> {
        return this.http.get<BranchMetrics[]>(this.apiUrl).pipe(catchError(() => of(this.readLocal())));
    }
}
