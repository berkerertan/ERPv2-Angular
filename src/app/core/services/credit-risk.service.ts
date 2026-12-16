import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export type CreditGrade = 'AAA' | 'A' | 'B' | 'C' | 'D';
export type CreditPolicyAction = 'Open' | 'ManagerApproval' | 'Blocked';

export interface CariCreditProfile {
    id: string;
    cariCode: string;
    companyName: string;
    creditLimit: number;
    openBalance: number;
    openChecksAmount: number;
    collateralAmount: number;
    overdueDays: number;
    bouncedChecksCount: number;
    manuallyBlocked: boolean;
}

export interface CreditRiskAssessment {
    totalExposure: number;
    utilizationPct: number;
    score: number;
    grade: CreditGrade;
    policy: CreditPolicyAction;
}

const STORAGE_KEY = 'stoknet_credit_risk_v2';

const SEED_PROFILES: CariCreditProfile[] = [
    { id: 'cr-1', cariCode: 'CRI-001', companyName: 'Kuzey Yapı Market Ltd.',               creditLimit: 600000,  openBalance: 185000, openChecksAmount: 140000, collateralAmount: 250000, overdueDays: 0,  bouncedChecksCount: 0, manuallyBlocked: false },
    { id: 'cr-2', cariCode: 'CRI-002', companyName: 'Ege Elektrik A.Ş.',                    creditLimit: 450000,  openBalance: 310000, openChecksAmount: 115000, collateralAmount: 100000, overdueDays: 14, bouncedChecksCount: 0, manuallyBlocked: false },
    { id: 'cr-3', cariCode: 'CRI-003', companyName: 'Delta İnşaat Malzemeleri',             creditLimit: 300000,  openBalance: 265000, openChecksAmount: 95000,  collateralAmount: 0,      overdueDays: 42, bouncedChecksCount: 1, manuallyBlocked: true },
    { id: 'cr-4', cariCode: 'CRI-004', companyName: 'Mavi Teknoloji Perakende',             creditLimit: 350000,  openBalance: 120000, openChecksAmount: 65000,  collateralAmount: 150000, overdueDays: 4,  bouncedChecksCount: 0, manuallyBlocked: false },
    { id: 'cr-5', cariCode: 'MUS-001', companyName: 'Teknosa İç ve Dış Ticaret A.Ş.',      creditLimit: 1200000, openBalance: 661488, openChecksAmount: 463993, collateralAmount: 500000, overdueDays: 8,  bouncedChecksCount: 0, manuallyBlocked: false },
    { id: 'cr-6', cariCode: 'MUS-004', companyName: 'Amazon Türkiye Perakende Ltd. Şti.',   creditLimit: 2000000, openBalance: 1150000,openChecksAmount: 420000, collateralAmount: 1000000,overdueDays: 0,  bouncedChecksCount: 0, manuallyBlocked: false },
    { id: 'cr-7', cariCode: 'MUS-003', companyName: 'Vatan Bilgisayar Ticaret A.Ş.',        creditLimit: 500000,  openBalance: 215000, openChecksAmount: 126939, collateralAmount: 100000, overdueDays: 22, bouncedChecksCount: 1, manuallyBlocked: false },
    { id: 'cr-8', cariCode: 'HEM-001', companyName: 'Turkcell Teknoloji A.Ş.',              creditLimit: 1500000, openBalance: 379957, openChecksAmount: 200000, collateralAmount: 750000, overdueDays: 0,  bouncedChecksCount: 0, manuallyBlocked: false },
    { id: 'cr-9', cariCode: 'MUS-007', companyName: 'ÇiçekSepeti E-Ticaret A.Ş.',          creditLimit: 550000,  openBalance: 410000, openChecksAmount: 185000, collateralAmount: 120000, overdueDays: 19, bouncedChecksCount: 0, manuallyBlocked: false }
];

export function computeCreditRisk(p: CariCreditProfile): CreditRiskAssessment {
    const totalExposure = Math.max(0, p.openBalance + p.openChecksAmount);
    const utilizationPct = p.creditLimit > 0 ? Math.round((totalExposure / p.creditLimit) * 100) : 100;
    const netRiskRatio = p.creditLimit > 0 ? Math.max(0, totalExposure - p.collateralAmount) / p.creditLimit : 1;

    let score = 100;
    score -= Math.min(35, Math.round(netRiskRatio * 30));
    score -= Math.min(35, p.overdueDays * 0.9);
    score -= p.bouncedChecksCount * 28;
    if (utilizationPct > 100) score -= 12;
    score = Math.max(5, Math.min(100, Math.round(score)));

    const grade: CreditGrade = score >= 85 ? 'AAA' : score >= 70 ? 'A' : score >= 55 ? 'B' : score >= 40 ? 'C' : 'D';
    let policy: CreditPolicyAction = 'Open';
    if (p.manuallyBlocked || score < 40 || p.bouncedChecksCount > 0) {
        policy = 'Blocked';
    } else if (score < 70 || utilizationPct >= 90) {
        policy = 'ManagerApproval';
    }
    return { totalExposure, utilizationPct, score, grade, policy };
}

@Injectable({ providedIn: 'root' })
export class CreditRiskService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/credit-risk`;

    private readLocal(): CariCreditProfile[] {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch { /* ignore */ }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_PROFILES));
        return [...SEED_PROFILES];
    }

    getAll(): Observable<CariCreditProfile[]> {
        return this.http.get<CariCreditProfile[]>(this.apiUrl).pipe(catchError(() => of(this.readLocal())));
    }

    toggleBlock(id: string): Observable<CariCreditProfile | null> {
        return this.http.patch<CariCreditProfile>(`${this.apiUrl}/${id}/toggle-block`, {}).pipe(
            catchError(() => {
                const next = this.readLocal().map(row => row.id === id ? { ...row, manuallyBlocked: !row.manuallyBlocked } : row);
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(next.find(r => r.id === id) ?? null);
            })
        );
    }

    updateLimit(id: string, creditLimit: number): Observable<CariCreditProfile | null> {
        const safeLimit = Math.max(10000, Math.round(creditLimit));
        return this.http.patch<CariCreditProfile>(`${this.apiUrl}/${id}/limit`, { creditLimit: safeLimit }).pipe(
            catchError(() => {
                const next = this.readLocal().map(row => row.id === id ? { ...row, creditLimit: safeLimit } : row);
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(next.find(r => r.id === id) ?? null);
            })
        );
    }
}
