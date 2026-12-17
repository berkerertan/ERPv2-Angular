import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export type TaxFilingStatus = 'Pending' | 'SentToAdvisor' | 'Filed' | 'Paid';

export interface TaxCalendarEntry {
    id: string;
    code: string;
    title: string;
    authority: 'GİB' | 'SGK' | 'Belediye';
    dueDate: string;
    estimatedAmount: number;
    status: TaxFilingStatus;
    responsible: string;
    notes?: string;
}

const STORAGE_KEY = 'multifo_tax_calendar_v2';

function isoOffset(daysOffset: number): string {
    const d = new Date();
    d.setDate(d.getDate() + daysOffset);
    return d.toISOString().split('T')[0];
}

function buildSeed(): TaxCalendarEntry[] {
    return [
        {
            id: 'tax-1',
            code: 'MUHSGK',
            title: 'Muhtasar ve Prim Hizmet Beyannamesi',
            authority: 'GİB',
            dueDate: isoOffset(4),
            estimatedAmount: 68400,
            status: 'SentToAdvisor',
            responsible: 'SMMM Ofisi',
            notes: 'Personel stopaj + SGK bildirgesi'
        },
        {
            id: 'tax-2',
            code: 'KDV-1',
            title: 'Katma Değer Vergisi Beyannamesi (KDV-1)',
            authority: 'GİB',
            dueDate: isoOffset(6),
            estimatedAmount: 114200,
            status: 'Pending',
            responsible: 'Ön Muhasebe',
            notes: 'e-Fatura & masraf KDV mahsubu dahil'
        },
        {
            id: 'tax-3',
            code: 'SGK-PRM',
            title: 'SGK 4A Aylık Prim Ödemesi',
            authority: 'SGK',
            dueDate: isoOffset(11),
            estimatedAmount: 92600,
            status: 'Pending',
            responsible: 'Finans',
            notes: '%5 düzenli ödeme indirimi aktif'
        },
        {
            id: 'tax-4',
            code: 'BA-BS',
            title: 'Cari Mutabakat & Form BA / BS Kontrolü',
            authority: 'GİB',
            dueDate: isoOffset(11),
            estimatedAmount: 0,
            status: 'Filed',
            responsible: 'Ön Muhasebe',
            notes: '5.000 TL üstü cari mutabakatlar tamam'
        },
        {
            id: 'tax-5',
            code: 'DAMGA',
            title: 'Sözleşme Damga Vergisi Tahakkuku',
            authority: 'GİB',
            dueDate: isoOffset(-2),
            estimatedAmount: 4850,
            status: 'Paid',
            responsible: 'Finans',
            notes: 'İnteraktif Vergi Dairesi üzerinden ödendi'
        },
        {
            id: 'tax-6', code: 'GEG-VER', title: '4. Dönem Geçici Kurumlar Vergisi Beyannamesi', authority: 'GİB',
            dueDate: isoOffset(32), estimatedAmount: 245000, status: 'Pending', responsible: 'SMMM Ofisi', notes: 'Q4 dönem sonu stok ve amortisman sonrası netleşecek'
        },
        {
            id: 'tax-7', code: 'E-DEFTER', title: 'Eylül-Kasım Dönemi e-Defter Berat Yüklemesi', authority: 'GİB',
            dueDate: isoOffset(16), estimatedAmount: 0, status: 'SentToAdvisor', responsible: 'Ön Muhasebe', notes: 'Yevmiye ve Kebir beratları GİB portalına hazırlanıyor'
        },
        {
            id: 'tax-8', code: 'KDV-2', title: 'Tevkifatlı Alımlar KDV-2 Beyannamesi', authority: 'GİB',
            dueDate: isoOffset(6), estimatedAmount: 28400, status: 'Pending', responsible: 'Ön Muhasebe', notes: 'Nakliye ve fason tevkifat faturaları dahil'
        },
        {
            id: 'tax-9', code: 'CEV-TEM', title: 'İkitelli & Kadıköy Şube Çevre Temizlik Vergisi', authority: 'Belediye',
            dueDate: isoOffset(19), estimatedAmount: 6200, status: 'Pending', responsible: 'İdari İşler', notes: '2. taksit belediye online ödeme'
        },
        {
            id: 'tax-10', code: 'MTV-FILO', title: '8 Ticari Araç 2027/1. Taksit MTV Ödemesi', authority: 'GİB',
            dueDate: isoOffset(44), estimatedAmount: 38900, status: 'Pending', responsible: 'Lojistik & Filo', notes: '34 KOB 418 ve 7 filo aracı dahil'
        }
    ];
}

export function daysUntilDue(dueDate: string, now: Date = new Date()): number {
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const parts = dueDate.split('-').map(Number);
    const target = new Date(parts[0], (parts[1] || 1) - 1, parts[2] || 1).getTime();
    return Math.round((target - startOfToday) / 86400000);
}

@Injectable({ providedIn: 'root' })
export class TaxCalendarService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/tax-calendar`;

    private readLocal(): TaxCalendarEntry[] {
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

    getAll(): Observable<TaxCalendarEntry[]> {
        return this.http.get<TaxCalendarEntry[]>(this.apiUrl).pipe(
            catchError(() => of(this.readLocal()))
        );
    }

    create(payload: Omit<TaxCalendarEntry, 'id' | 'status'>): Observable<TaxCalendarEntry> {
        const created: TaxCalendarEntry = {
            ...payload,
            id: `tax-${Date.now()}`,
            status: 'Pending'
        };
        return this.http.post<TaxCalendarEntry>(this.apiUrl, created).pipe(
            catchError(() => {
                const next = [created, ...this.readLocal()];
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(created);
            })
        );
    }

    advanceStatus(id: string, status: TaxFilingStatus): Observable<TaxCalendarEntry | null> {
        return this.http.patch<TaxCalendarEntry>(`${this.apiUrl}/${id}/status`, { status }).pipe(
            catchError(() => {
                const next = this.readLocal().map(row => row.id === id ? { ...row, status } : row);
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(next.find(row => row.id === id) ?? null);
            })
        );
    }
}
