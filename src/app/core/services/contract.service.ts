import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { CustomerContract } from '../models/contract.model';

const STORAGE_KEY = 'stoknet_contracts_v1';

const SEED_CONTRACTS: CustomerContract[] = [
    { id: 'cnt-1', contractNo: 'SZL-2026-014', title: 'Yıllık Bakım & Yerinde Destek Sözleşmesi', cariName: 'Anadolu Teknik A.Ş.', billingCycle: 'Monthly', amountPerPeriod: 18500, startDate: '2026-01-01', endDate: '2026-12-31', autoRenew: true, lastInvoicedDate: '2026-12-01', status: 'ExpiringSoon' },
    { id: 'cnt-2', contractNo: 'SZL-2026-019', title: 'Depo Ekipman Periyodik Kalibrasyon', cariName: 'Kuzey Lojistik Ltd.', billingCycle: 'Quarterly', amountPerPeriod: 34000, startDate: '2026-04-01', endDate: '2027-03-31', autoRenew: true, lastInvoicedDate: '2026-10-01', status: 'Active' },
    { id: 'cnt-3', contractNo: 'SZL-2026-022', title: 'Bulut ERP & Barkod Destek Paketi', cariName: 'Marmara Yapı Market', billingCycle: 'Monthly', amountPerPeriod: 12400, startDate: '2026-06-01', endDate: '2027-05-31', autoRenew: false, lastInvoicedDate: '2026-11-01', status: 'Active' },
    { id: 'cnt-4', contractNo: 'SZL-2025-088', title: 'Otomasyon Bakım SLA Anlaşması', cariName: 'Ege Otomasyon San. Tic.', billingCycle: 'Yearly', amountPerPeriod: 96000, startDate: '2025-12-01', endDate: '2026-12-01', autoRenew: false, lastInvoicedDate: '2025-12-01', status: 'Expired' }
];

@Injectable({ providedIn: 'root' })
export class ContractService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/contracts`;

    private readLocal(): CustomerContract[] {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) return JSON.parse(raw);
        } catch { /* ignore */ }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_CONTRACTS));
        return [...SEED_CONTRACTS];
    }

    getAll(): Observable<CustomerContract[]> {
        return this.http.get<CustomerContract[]>(this.apiUrl).pipe(catchError(() => of(this.readLocal())));
    }

    create(payload: Omit<CustomerContract, 'id' | 'contractNo' | 'status'>): Observable<CustomerContract> {
        const current = this.readLocal();
        const created: CustomerContract = {
            ...payload,
            id: `cnt-${Date.now()}`,
            contractNo: `SZL-${new Date().getFullYear()}-${String(23 + current.length).padStart(3, '0')}`,
            status: 'Active'
        };
        return this.http.post<CustomerContract>(this.apiUrl, created).pipe(
            catchError(() => {
                const next = [created, ...current];
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(created);
            })
        );
    }

    issuePeriodInvoice(id: string): Observable<CustomerContract | null> {
        const today = new Date().toISOString().split('T')[0];
        return this.http.post<CustomerContract>(`${this.apiUrl}/${id}/invoice`, {}).pipe(
            catchError(() => {
                const updated = this.readLocal().map(c => c.id === id ? { ...c, lastInvoicedDate: today } : c);
                localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
                return of(updated.find(c => c.id === id) ?? null);
            })
        );
    }

    renewOneYear(id: string): Observable<CustomerContract | null> {
        return this.http.post<CustomerContract>(`${this.apiUrl}/${id}/renew`, {}).pipe(
            catchError(() => {
                const updated = this.readLocal().map(c => {
                    if (c.id !== id) return c;
                    const end = new Date(c.endDate);
                    end.setFullYear(end.getFullYear() + 1);
                    return { ...c, endDate: end.toISOString().split('T')[0], status: 'Renewed' as const };
                });
                localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
                return of(updated.find(c => c.id === id) ?? null);
            })
        );
    }
}
