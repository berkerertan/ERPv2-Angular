import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { ExpenseRecord, ExpenseStatus } from '../models/expense.model';

const STORAGE_KEY = 'stoknet_expenses_v1';

const SEED_EXPENSES: ExpenseRecord[] = [
    {
        id: 'exp-101',
        expenseNo: 'MSR-2026-0084',
        title: 'Merkez Depo Aralık Kirası',
        category: 'Kira',
        costCenter: 'Depo & Lojistik',
        vendorName: 'İkitelli OSB Yönetimi',
        expenseDate: '2026-12-01',
        amountNet: 45000,
        vatRate: 20,
        amountGross: 54000,
        status: 'Paid',
        recurrence: 'Monthly',
        paymentMethod: 'Banka',
        receiptNo: 'DK-2026-1201',
        notes: 'Otomatik havale talimatı ile ödendi.'
    },
    {
        id: 'exp-102',
        expenseNo: 'MSR-2026-0085',
        title: 'Sevkiyat Filosu Akaryakıt (UTTS)',
        category: 'Yakıt & Araç',
        costCenter: 'Depo & Lojistik',
        vendorName: 'OPET Kurumsal Taşıt',
        expenseDate: '2026-12-10',
        amountNet: 18500,
        vatRate: 20,
        amountGross: 22200,
        status: 'Approved',
        recurrence: 'Monthly',
        paymentMethod: 'Kredi Kartı',
        receiptNo: 'OPT-88412'
    },
    {
        id: 'exp-103',
        expenseNo: 'MSR-2026-0086',
        title: 'Bulut Sunucu & E-Dönüşüm Kontör',
        category: 'Yazılım & Bulut',
        costCenter: 'BT & Yazılım',
        vendorName: 'Azure / GİB Entegratör',
        expenseDate: '2026-12-12',
        amountNet: 6400,
        vatRate: 20,
        amountGross: 7680,
        status: 'Pending',
        recurrence: 'Monthly',
        paymentMethod: 'Kredi Kartı',
        receiptNo: 'CLD-9921'
    },
    {
        id: 'exp-104',
        expenseNo: 'MSR-2026-0087',
        title: 'Müşteri Kargo & Palet Sevkiyatı',
        category: 'Kargo & Nakliye',
        costCenter: 'Satış & Pazarlama',
        vendorName: 'Yurtiçi Kargo Kurumsal',
        expenseDate: '2026-12-13',
        amountNet: 9200,
        vatRate: 20,
        amountGross: 11040,
        status: 'Pending',
        recurrence: 'OneTime',
        paymentMethod: 'Banka',
        receiptNo: 'YK-44109'
    },
    {
        id: 'exp-105',
        expenseNo: 'MSR-2026-0088',
        title: 'Ofis Elektrik & Doğalgaz Faturası',
        category: 'Elektrik & Su',
        costCenter: 'Merkez Ofis',
        vendorName: 'CK Boğaziçi Elektrik',
        expenseDate: '2026-12-08',
        amountNet: 7800,
        vatRate: 20,
        amountGross: 9360,
        status: 'Paid',
        recurrence: 'Monthly',
        paymentMethod: 'Banka'
    }
];

@Injectable({ providedIn: 'root' })
export class ExpenseService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/expenses`;

    private readLocal(): ExpenseRecord[] {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch { /* ignore */ }
        this.saveLocal(SEED_EXPENSES);
        return [...SEED_EXPENSES];
    }

    private saveLocal(items: ExpenseRecord[]): void {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
        } catch { /* ignore */ }
    }

    getAll(): Observable<ExpenseRecord[]> {
        return this.http.get<ExpenseRecord[]>(this.apiUrl).pipe(
            tap(items => this.saveLocal(items)),
            catchError(() => of(this.readLocal()))
        );
    }

    create(payload: Omit<ExpenseRecord, 'id' | 'expenseNo' | 'amountGross'>): Observable<ExpenseRecord> {
        const current = this.readLocal();
        const amountGross = Math.round(payload.amountNet * (1 + payload.vatRate / 100) * 100) / 100;
        const created: ExpenseRecord = {
            ...payload,
            id: `exp-${Date.now()}`,
            expenseNo: `MSR-${new Date().getFullYear()}-${String(89 + current.length).padStart(4, '0')}`,
            amountGross
        };

        return this.http.post<ExpenseRecord>(this.apiUrl, created).pipe(
            catchError(() => {
                const next = [created, ...current];
                this.saveLocal(next);
                return of(created);
            })
        );
    }

    updateStatus(id: string, status: ExpenseStatus): Observable<ExpenseRecord | null> {
        return this.http.patch<ExpenseRecord>(`${this.apiUrl}/${id}/status`, { status }).pipe(
            catchError(() => {
                const list = this.readLocal();
                const updated = list.map(e => e.id === id ? { ...e, status } : e);
                this.saveLocal(updated);
                return of(updated.find(e => e.id === id) ?? null);
            })
        );
    }

    delete(id: string): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/${id}`).pipe(
            catchError(() => {
                const list = this.readLocal().filter(e => e.id !== id);
                this.saveLocal(list);
                return of(void 0);
            })
        );
    }
}
