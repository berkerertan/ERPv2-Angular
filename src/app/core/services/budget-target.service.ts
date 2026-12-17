import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { BudgetTarget } from '../models/budget-target.model';

const STORAGE_KEY = 'multifo_budget_targets_v2';

const SEED_BUDGETS: BudgetTarget[] = [
    { id: 'bg-1', period: '2026-12', title: 'Toptan Satış Ciro Hedefi',               department: 'Satış & Saha',          kind: 'RevenueTarget', plannedAmount: 1500000, actualAmount: 1428900, ownerName: 'Mert Demir' },
    { id: 'bg-2', period: '2026-12', title: 'E-Ticaret & POS Satış Hedefi',           department: 'Perakende & E-Ticaret', kind: 'RevenueTarget', plannedAmount: 450000,  actualAmount: 382400,  ownerName: 'Seda Arslan' },
    { id: 'bg-3', period: '2026-12', title: 'Depo, Lojistik & Yakıt Bütçesi',         department: 'Depo & Lojistik',       kind: 'ExpenseBudget', plannedAmount: 95000,   actualAmount: 87240,   ownerName: 'Emre Yılmaz' },
    { id: 'bg-4', period: '2026-12', title: 'Pazarlama & Pazaryeri Komisyon Bütçesi', department: 'Satış & Pazarlama',     kind: 'ExpenseBudget', plannedAmount: 65000,   actualAmount: 71800,   ownerName: 'Zeynep Kaya' },
    { id: 'bg-5', period: '2026-12', title: 'BT, Bulut & e-Dönüşüm Bütçesi',          department: 'BT & Yazılım',          kind: 'ExpenseBudget', plannedAmount: 25000,   actualAmount: 16400,   ownerName: 'Zeynep Kaya' },
    { id: 'bg-6', period: '2026-12', title: 'B2B Bayi Portalı Ciro Hedefi',           department: 'Kurumsal Satış',        kind: 'RevenueTarget', plannedAmount: 950000,  actualAmount: 1042000, ownerName: 'Derya Şahin' },
    { id: 'bg-7', period: '2026-12', title: 'İhracat & Dış Ticaret Satış Hedefi',     department: 'Dış Ticaret',           kind: 'RevenueTarget', plannedAmount: 800000,  actualAmount: 748500,  ownerName: 'Burak Karaca' },
    { id: 'bg-8', period: '2026-12', title: 'Personel Eğitim & İSG Bütçesi',          department: 'İnsan Kaynakları',      kind: 'ExpenseBudget', plannedAmount: 42000,   actualAmount: 31500,   ownerName: 'Selin Aksoy' },
    { id: 'bg-9', period: '2026-12', title: 'Teknik Servis & Bakım Gelir Hedefi',     department: 'Satış Sonrası',         kind: 'RevenueTarget', plannedAmount: 180000,  actualAmount: 194200,  ownerName: 'Selim Arslan' },
    { id: 'bg-10', period: '2026-12', title: 'Şube Kira, Elektrik & Enerji Bütçesi',  department: 'İdari İşler',           kind: 'ExpenseBudget', plannedAmount: 210000,  actualAmount: 198400,  ownerName: 'Zeynep Kaya' }
];

@Injectable({ providedIn: 'root' })
export class BudgetTargetService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/budget-targets`;

    private readLocal(): BudgetTarget[] {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) return JSON.parse(raw);
        } catch { /* ignore */ }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_BUDGETS));
        return [...SEED_BUDGETS];
    }

    getAll(): Observable<BudgetTarget[]> {
        return this.http.get<BudgetTarget[]>(this.apiUrl).pipe(
            catchError(() => of(this.readLocal()))
        );
    }

    create(payload: Omit<BudgetTarget, 'id'>): Observable<BudgetTarget> {
        const created: BudgetTarget = { ...payload, id: `bg-${Date.now()}` };
        return this.http.post<BudgetTarget>(this.apiUrl, created).pipe(
            catchError(() => {
                const next = [created, ...this.readLocal()];
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(created);
            })
        );
    }

    updateActual(id: string, actualAmount: number): Observable<BudgetTarget | null> {
        return this.http.patch<BudgetTarget>(`${this.apiUrl}/${id}/actual`, { actualAmount }).pipe(
            catchError(() => {
                const updated = this.readLocal().map(b => b.id === id ? { ...b, actualAmount } : b);
                localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
                return of(updated.find(b => b.id === id) ?? null);
            })
        );
    }
}
