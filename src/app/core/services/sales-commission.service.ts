import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export type PayoutStatus = 'Accrued' | 'Approved' | 'Paid';

export interface SalesRepQuota {
    id: string;
    repCode: string;
    fullName: string;
    region: string;
    period: string;
    monthlyQuota: number;
    billedSales: number;
    collectedSales: number;
    baseRatePct: number;
    activeClients: number;
    status: PayoutStatus;
}

export interface CommissionBreakdown {
    attainmentPct: number;
    effectiveRatePct: number;
    tierLabel: string;
    earnedCommission: number;
    pendingCollectionCommission: number;
}

const STORAGE_KEY = 'stoknet_sales_commission_v2';

const SEED_REPS: SalesRepQuota[] = [
    { id: 'rep-1', repCode: 'PLS-01', fullName: 'Mert Demir',    region: 'İstanbul Anadolu',    period: '2026-12', monthlyQuota: 850000,  billedSales: 1080000, collectedSales: 960000,  baseRatePct: 2.0,  activeClients: 34, status: 'Accrued' },
    { id: 'rep-2', repCode: 'PLS-02', fullName: 'Burcu Aydın',   region: 'İstanbul Avrupa',     period: '2026-12', monthlyQuota: 900000,  billedSales: 945000,  collectedSales: 820000,  baseRatePct: 2.0,  activeClients: 29, status: 'Approved' },
    { id: 'rep-3', repCode: 'PLS-03', fullName: 'Kaan Yıldız',   region: 'Ege & İzmir',         period: '2026-12', monthlyQuota: 650000,  billedSales: 560000,  collectedSales: 510000,  baseRatePct: 1.75, activeClients: 21, status: 'Accrued' },
    { id: 'rep-4', repCode: 'PLS-04', fullName: 'Derya Şahin',   region: 'İç Anadolu & Ankara', period: '2026-12', monthlyQuota: 700000,  billedSales: 725000,  collectedSales: 725000,  baseRatePct: 2.0,  activeClients: 26, status: 'Paid' },
    { id: 'rep-5', repCode: 'PLS-05', fullName: 'Kerem Soylu',   region: 'Marmara & Bursa',     period: '2026-12', monthlyQuota: 750000,  billedSales: 920000,  collectedSales: 845000,  baseRatePct: 2.0,  activeClients: 28, status: 'Approved' },
    { id: 'rep-6', repCode: 'PLS-06', fullName: 'Selin Aksoy',   region: 'Akdeniz & Antalya',   period: '2026-12', monthlyQuota: 600000,  billedSales: 685000,  collectedSales: 610000,  baseRatePct: 1.85, activeClients: 19, status: 'Accrued' },
    { id: 'rep-7', repCode: 'PLS-07', fullName: 'Tolga Arıkan',  region: 'Karadeniz & Samsun',  period: '2026-12', monthlyQuota: 500000,  billedSales: 470000,  collectedSales: 440000,  baseRatePct: 1.75, activeClients: 16, status: 'Accrued' },
    { id: 'rep-8', repCode: 'PLS-08', fullName: 'Nilay Erdem',   region: 'Kurumsal / B2B VIP',  period: '2026-12', monthlyQuota: 1400000, billedSales: 1740000, collectedSales: 1580000, baseRatePct: 2.25, activeClients: 14, status: 'Approved' }
];

export function computeCommission(rep: SalesRepQuota): CommissionBreakdown {
    const attainmentPct = rep.monthlyQuota > 0 ? Math.round((rep.billedSales / rep.monthlyQuota) * 100) : 0;
    let multiplier = 1;
    let tierLabel = 'Standart (<%100)';
    if (attainmentPct >= 120) {
        multiplier = 1.5;
        tierLabel = 'Süper Hedef (%120+)';
    } else if (attainmentPct >= 100) {
        multiplier = 1.25;
        tierLabel = 'Hedef Üstü (%100+)';
    }
    const effectiveRatePct = Number((rep.baseRatePct * multiplier).toFixed(2));
    const earnedCommission = Number(((rep.collectedSales * effectiveRatePct) / 100).toFixed(2));
    const uncollected = Math.max(0, rep.billedSales - rep.collectedSales);
    const pendingCollectionCommission = Number(((uncollected * effectiveRatePct) / 100).toFixed(2));
    return { attainmentPct, effectiveRatePct, tierLabel, earnedCommission, pendingCollectionCommission };
}

@Injectable({ providedIn: 'root' })
export class SalesCommissionService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/sales-commission`;

    private readLocal(): SalesRepQuota[] {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch { /* ignore */ }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_REPS));
        return [...SEED_REPS];
    }

    getAll(): Observable<SalesRepQuota[]> {
        return this.http.get<SalesRepQuota[]>(this.apiUrl).pipe(
            catchError(() => of(this.readLocal()))
        );
    }

    addRep(payload: Omit<SalesRepQuota, 'id' | 'repCode' | 'status'>): Observable<SalesRepQuota> {
        const current = this.readLocal();
        const created: SalesRepQuota = {
            ...payload,
            id: `rep-${Date.now()}`,
            repCode: `PLS-${String(current.length + 1).padStart(2, '0')}`,
            status: 'Accrued'
        };
        return this.http.post<SalesRepQuota>(this.apiUrl, created).pipe(
            catchError(() => {
                const next = [created, ...current];
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(created);
            })
        );
    }

    updateStatus(id: string, status: PayoutStatus): Observable<SalesRepQuota | null> {
        return this.http.patch<SalesRepQuota>(`${this.apiUrl}/${id}/status`, { status }).pipe(
            catchError(() => {
                const next = this.readLocal().map(r => r.id === id ? { ...r, status } : r);
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(next.find(r => r.id === id) ?? null);
            })
        );
    }

    recordCollection(id: string, amount: number): Observable<SalesRepQuota | null> {
        return this.http.patch<SalesRepQuota>(`${this.apiUrl}/${id}/collect`, { amount }).pipe(
            catchError(() => {
                const next = this.readLocal().map(r => r.id === id
                    ? { ...r, collectedSales: Math.min(r.billedSales, Math.max(0, r.collectedSales + amount)) }
                    : r);
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(next.find(r => r.id === id) ?? null);
            })
        );
    }
}
