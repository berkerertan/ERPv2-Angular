import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { CariReconciliation, ReconciliationStatus } from '../models/reconciliation.model';

const STORAGE_KEY = 'multifo_reconciliations_v2';

const SEED_RECONCILIATIONS: CariReconciliation[] = [
    { id: 'rec-1', period: '2026-11', type: 'BS',      cariName: 'Anadolu Teknik A.Ş.',                 taxNumber: '1234567890', contactEmail: 'muhasebe@anadoluteknik.com.tr',  contactPhone: '+90 212 444 01 90', documentCount: 14, amount: 391991,  currency: 'TRY', status: 'Confirmed', sentAt: '2026-12-02', respondedAt: '2026-12-03' },
    { id: 'rec-2', period: '2026-11', type: 'BA',      cariName: 'Özdemir Hırdavat Tedarik',            taxNumber: '9876543210', contactEmail: 'finans@ozdemirhirdavat.com',     contactPhone: '+90 312 310 45 60', documentCount: 8,  amount: 164200,  currency: 'TRY', status: 'Sent',      sentAt: '2026-12-05' },
    { id: 'rec-3', period: '2026-11', type: 'Balance', cariName: 'Ege Otomasyon San. Tic.',             taxNumber: '4567891230', contactEmail: 'cari@egeotomasyon.com.tr',       contactPhone: '+90 232 456 78 90', documentCount: 5,  amount: 39400,   currency: 'TRY', status: 'Disputed',  sentAt: '2026-12-04', respondedAt: '2026-12-06', disputeNote: 'Fatura #GIB-812 iade tutarı (₺4.200) ekstrede düşülmemiş.' },
    { id: 'rec-4', period: '2026-12', type: 'BS',      cariName: 'Marmara Yapı Market Ltd.',            taxNumber: '6543219870', contactEmail: 'mutabakat@marmarayapi.com',      contactPhone: '+90 216 555 20 10', documentCount: 9,  amount: 215900,  currency: 'TRY', status: 'Draft' },
    { id: 'rec-5', period: '2026-11', type: 'BS',      cariName: 'Teknosa İç ve Dış Ticaret A.Ş.',      taxNumber: '2831459870', contactEmail: 'mutabakat@teknosa.com',          contactPhone: '+90 850 200 96 00', documentCount: 19, amount: 1585475, currency: 'TRY', status: 'Confirmed', sentAt: '2026-12-01', respondedAt: '2026-12-02' },
    { id: 'rec-6', period: '2026-11', type: 'BA',      cariName: 'Samsung Electronics Türkiye Ltd.',    taxNumber: '7410258963', contactEmail: 'ap@samsung.com.tr',              contactPhone: '+90 212 310 20 00', documentCount: 11, amount: 1450000, currency: 'TRY', status: 'Confirmed', sentAt: '2026-12-02', respondedAt: '2026-12-04' },
    { id: 'rec-7', period: '2026-12', type: 'Balance', cariName: 'Media Markt Turkey A.Ş.',             taxNumber: '9482130567', contactEmail: 'finans@mediamarkt.com.tr',       contactPhone: '+90 850 333 55 55', documentCount: 7,  amount: 285583,  currency: 'TRY', status: 'Sent',      sentAt: '2026-12-12' },
    { id: 'rec-8', period: '2026-12', type: 'BS',      cariName: 'Koç Sistem Bilgi ve İletişim A.Ş.',   taxNumber: '3619280457', contactEmail: 'muhasebe@kocsistem.com.tr',      contactPhone: '+90 850 225 56 00', documentCount: 6,  amount: 903987,  currency: 'TRY', status: 'Draft' },
    { id: 'rec-9', period: '2026-11', type: 'BA',      cariName: 'Apple Distribution International',    taxNumber: '8529637410', contactEmail: 'billing@apple.com',              contactPhone: '+90 212 282 15 00', documentCount: 9,  amount: 1800000, currency: 'TRY', status: 'Confirmed', sentAt: '2026-12-03', respondedAt: '2026-12-05' },
    { id: 'rec-10',period: '2026-12', type: 'Balance', cariName: 'ÇiçekSepeti E-Ticaret A.Ş.',          taxNumber: '7153924068', contactEmail: 'cari@ciceksepeti.com',           contactPhone: '+90 850 222 34 34', documentCount: 12, amount: 631954,  currency: 'TRY', status: 'Sent',      sentAt: '2026-12-14' }
];

@Injectable({ providedIn: 'root' })
export class ReconciliationService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/reconciliations`;

    private readLocal(): CariReconciliation[] {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch { /* ignore */ }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_RECONCILIATIONS));
        return [...SEED_RECONCILIATIONS];
    }

    getAll(): Observable<CariReconciliation[]> {
        return this.http.get<CariReconciliation[]>(this.apiUrl).pipe(
            tap(items => localStorage.setItem(STORAGE_KEY, JSON.stringify(items))),
            catchError(() => of(this.readLocal()))
        );
    }

    create(payload: Omit<CariReconciliation, 'id'>): Observable<CariReconciliation> {
        const created: CariReconciliation = { ...payload, id: `rec-${Date.now()}` };
        return this.http.post<CariReconciliation>(this.apiUrl, created).pipe(
            catchError(() => {
                const next = [created, ...this.readLocal()];
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(created);
            })
        );
    }

    updateStatus(id: string, status: ReconciliationStatus, disputeNote?: string): Observable<CariReconciliation | null> {
        const today = new Date().toISOString().split('T')[0];
        return this.http.patch<CariReconciliation>(`${this.apiUrl}/${id}/status`, { status, disputeNote }).pipe(
            catchError(() => {
                const list = this.readLocal();
                const updated = list.map(r => r.id === id ? {
                    ...r,
                    status,
                    sentAt: status === 'Sent' ? today : r.sentAt,
                    respondedAt: (status === 'Confirmed' || status === 'Disputed') ? today : r.respondedAt,
                    disputeNote: disputeNote !== undefined ? disputeNote : r.disputeNote
                } : r);
                localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
                return of(updated.find(r => r.id === id) ?? null);
            })
        );
    }
}
