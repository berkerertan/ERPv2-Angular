import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export type FacilityKind = 'CommercialLoan' | 'Leasing' | 'CreditLine';

export interface LoanFacility {
    id: string;
    code: string;
    bankName: string;
    title: string;
    kind: FacilityKind;
    principalAmount: number;
    monthlyInterestRatePct: number;
    totalInstallments: number;
    paidInstallments: number;
    monthlyInstallment: number;
    nextDueDate: string;
    notes?: string;
}

const STORAGE_KEY = 'stoknet_loan_leasing_v1';

function isoOffset(daysOffset: number): string {
    const d = new Date();
    d.setDate(d.getDate() + daysOffset);
    return d.toISOString().split('T')[0];
}

export function calculateAnnuityPayment(principal: number, monthlyRatePct: number, months: number): number {
    const p = Math.max(0, Number(principal) || 0);
    const n = Math.max(1, Math.round(Number(months) || 1));
    const r = Math.max(0, Number(monthlyRatePct) || 0) / 100;
    if (r === 0) return Number((p / n).toFixed(2));
    const factor = Math.pow(1 + r, n);
    return Number(((p * r * factor) / (factor - 1)).toFixed(2));
}

export function loanSummaryMetrics(facility: LoanFacility) {
    const remainingInstallments = Math.max(0, facility.totalInstallments - facility.paidInstallments);
    const remainingTotalPayable = Number((remainingInstallments * facility.monthlyInstallment).toFixed(2));
    const totalPayable = Number((facility.totalInstallments * facility.monthlyInstallment).toFixed(2));
    const totalInterestCost = Math.max(0, Number((totalPayable - facility.principalAmount).toFixed(2)));
    const progressPct = facility.totalInstallments > 0
        ? Math.min(100, Math.round((facility.paidInstallments / facility.totalInstallments) * 100))
        : 100;
    return { remainingInstallments, remainingTotalPayable, totalInterestCost, progressPct };
}

function buildSeed(): LoanFacility[] {
    return [
        {
            id: 'ln-1',
            code: 'KRD-2025-01',
            bankName: 'Garanti BBVA',
            title: 'KOSGEB İşletme Sermayesi Kredisi',
            kind: 'CommercialLoan',
            principalAmount: 1200000,
            monthlyInterestRatePct: 2.85,
            totalInstallments: 24,
            paidInstallments: 10,
            monthlyInstallment: calculateAnnuityPayment(1200000, 2.85, 24),
            nextDueDate: isoOffset(5),
            notes: 'Otomatik ödeme talimatı aktif'
        },
        {
            id: 'ln-2',
            code: 'LSG-2025-04',
            bankName: 'İş Leasing',
            title: 'Linde Elektrikli Forklift Finansal Kiralama',
            kind: 'Leasing',
            principalAmount: 950000,
            monthlyInterestRatePct: 2.4,
            totalInstallments: 36,
            paidInstallments: 14,
            monthlyInstallment: calculateAnnuityPayment(950000, 2.4, 36),
            nextDueDate: isoOffset(12),
            notes: '%1 KDV avantajlı makine leasing'
        },
        {
            id: 'ln-3',
            code: 'KRD-2026-02',
            bankName: 'Akbank',
            title: 'Stok Finansmanı Rotatif Taksitli',
            kind: 'CreditLine',
            principalAmount: 600000,
            monthlyInterestRatePct: 3.25,
            totalInstallments: 12,
            paidInstallments: 3,
            monthlyInstallment: calculateAnnuityPayment(600000, 3.25, 12),
            nextDueDate: isoOffset(2),
            notes: 'Sezon öncesi toplu alım finansmanı'
        }
    ];
}

@Injectable({ providedIn: 'root' })
export class LoanLeasingService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/loan-leasing`;

    private readLocal(): LoanFacility[] {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch { /* ignore */ }
        const seed = buildSeed();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
        return seed;
    }

    getAll(): Observable<LoanFacility[]> {
        return this.http.get<LoanFacility[]>(this.apiUrl).pipe(
            catchError(() => of(this.readLocal()))
        );
    }

    create(payload: Omit<LoanFacility, 'id' | 'code' | 'monthlyInstallment'>): Observable<LoanFacility> {
        const current = this.readLocal();
        const monthlyInstallment = calculateAnnuityPayment(
            payload.principalAmount,
            payload.monthlyInterestRatePct,
            payload.totalInstallments
        );
        const prefix = payload.kind === 'Leasing' ? 'LSG' : 'KRD';
        const created: LoanFacility = {
            ...payload,
            id: `ln-${Date.now()}`,
            code: `${prefix}-${new Date().getFullYear()}-${String(current.length + 5).padStart(2, '0')}`,
            monthlyInstallment
        };
        return this.http.post<LoanFacility>(this.apiUrl, created).pipe(
            catchError(() => {
                const next = [created, ...current];
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(created);
            })
        );
    }

    payNextInstallment(id: string): Observable<LoanFacility | null> {
        return this.http.post<LoanFacility>(`${this.apiUrl}/${id}/pay-installment`, {}).pipe(
            catchError(() => {
                const next = this.readLocal().map(row => {
                    if (row.id !== id || row.paidInstallments >= row.totalInstallments) return row;
                    const dt = new Date(row.nextDueDate);
                    dt.setMonth(dt.getMonth() + 1);
                    return {
                        ...row,
                        paidInstallments: row.paidInstallments + 1,
                        nextDueDate: dt.toISOString().split('T')[0]
                    };
                });
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(next.find(r => r.id === id) ?? null);
            })
        );
    }
}
