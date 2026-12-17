import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { ExpenseRecord, ExpenseStatus } from '../models/expense.model';

const STORAGE_KEY = 'multifo_expenses_v2';

const SEED_EXPENSES: ExpenseRecord[] = [
    { id: 'exp-101', expenseNo: 'MSR-2026-0084', title: 'Merkez Depo Aralık Kirası',               category: 'Kira',            costCenter: 'Depo & Lojistik',   vendorName: 'İkitelli OSB Yönetimi',    expenseDate: '2026-12-01', amountNet: 45000, vatRate: 20, amountGross: 54000, status: 'Paid',     recurrence: 'Monthly', paymentMethod: 'Banka',       receiptNo: 'DK-2026-1201', notes: 'Otomatik havale talimatı ile ödendi.' },
    { id: 'exp-102', expenseNo: 'MSR-2026-0085', title: 'Sevkiyat Filosu Akaryakıt (UTTS)',        category: 'Yakıt & Araç',    costCenter: 'Depo & Lojistik',   vendorName: 'OPET Kurumsal Taşıt',      expenseDate: '2026-12-10', amountNet: 18500, vatRate: 20, amountGross: 22200, status: 'Approved', recurrence: 'Monthly', paymentMethod: 'Kredi Kartı', receiptNo: 'OPT-88412' },
    { id: 'exp-103', expenseNo: 'MSR-2026-0086', title: 'Bulut Sunucu & E-Dönüşüm Kontör',         category: 'Yazılım & Bulut', costCenter: 'BT & Yazılım',      vendorName: 'Azure / GİB Entegratör',   expenseDate: '2026-12-12', amountNet: 6400,  vatRate: 20, amountGross: 7680,  status: 'Pending',  recurrence: 'Monthly', paymentMethod: 'Kredi Kartı', receiptNo: 'CLD-9921' },
    { id: 'exp-104', expenseNo: 'MSR-2026-0087', title: 'Müşteri Kargo & Palet Sevkiyatı',         category: 'Kargo & Nakliye', costCenter: 'Satış & Pazarlama', vendorName: 'Yurtiçi Kargo Kurumsal',   expenseDate: '2026-12-13', amountNet: 9200,  vatRate: 20, amountGross: 11040, status: 'Pending',  recurrence: 'OneTime', paymentMethod: 'Banka',       receiptNo: 'YK-44109' },
    { id: 'exp-105', expenseNo: 'MSR-2026-0088', title: 'Ofis Elektrik & Doğalgaz Faturası',       category: 'Elektrik & Su',   costCenter: 'Merkez Ofis',       vendorName: 'CK Boğaziçi Elektrik',     expenseDate: '2026-12-08', amountNet: 7800,  vatRate: 20, amountGross: 9360,  status: 'Paid',     recurrence: 'Monthly', paymentMethod: 'Banka' },
    { id: 'exp-106', expenseNo: 'MSR-2026-0089', title: 'Kadıköy Şube Aralık Mağaza Kirası',       category: 'Kira',            costCenter: 'Perakende & POS',   vendorName: 'Kadıköy Çarşı Gayrimenkul',expenseDate: '2026-12-02', amountNet: 32000, vatRate: 20, amountGross: 38400, status: 'Paid',     recurrence: 'Monthly', paymentMethod: 'Banka',       receiptNo: 'KDK-1202' },
    { id: 'exp-107', expenseNo: 'MSR-2026-0090', title: 'Personel Yemek Kartı Yüklemesi (18 Kişi)',category: 'Personel & İK',   costCenter: 'Merkez Ofis',       vendorName: 'Multinet Up Kurumsal',     expenseDate: '2026-12-03', amountNet: 46800, vatRate: 10, amountGross: 51480, status: 'Paid',     recurrence: 'Monthly', paymentMethod: 'Banka',       receiptNo: 'MLT-202612' },
    { id: 'exp-108', expenseNo: 'MSR-2026-0091', title: 'Google Ads & Trendyol Sponsorlu Reklam',  category: 'Pazarlama',       costCenter: 'Satış & Pazarlama', vendorName: 'Google / Trendyol Ads',    expenseDate: '2026-12-14', amountNet: 24500, vatRate: 20, amountGross: 29400, status: 'Approved', recurrence: 'Monthly', paymentMethod: 'Kredi Kartı', receiptNo: 'ADS-7782' },
    { id: 'exp-109', expenseNo: 'MSR-2026-0092', title: 'SMMM Mali Müşavirlik & Denetim Hizmeti',  category: 'Danışmanlık',     costCenter: 'Finans & Muhasebe', vendorName: 'Kaya YMM & Müşavirlik',    expenseDate: '2026-12-05', amountNet: 19500, vatRate: 20, amountGross: 23400, status: 'Paid',     recurrence: 'Monthly', paymentMethod: 'Banka',       receiptNo: 'SMM-2026-12' },
    { id: 'exp-110', expenseNo: 'MSR-2026-0093', title: 'Forklift Periyodik Bakım & Akü Kontrolü', category: 'Bakım & Onarım',  costCenter: 'Depo & Lojistik',   vendorName: 'Linde Yetkili Servis',     expenseDate: '2026-12-15', amountNet: 12100, vatRate: 20, amountGross: 14520, status: 'Pending',  recurrence: 'OneTime', paymentMethod: 'Banka',       receiptNo: 'LND-4420' }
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
