import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { CurrencyRate, VatSummaryPeriod } from '../models/fx-advisor.model';

const RATES_KEY = 'multifo_fx_rates_v2';
const VAT_KEY = 'multifo_vat_periods_v2';

const SEED_RATES: CurrencyRate[] = [
    { code: 'USD', name: 'ABD Doları',       buying: 34.82, selling: 34.96, changePct:  0.42, updatedAt: '15.12.2026 15:30 (TCMB)' },
    { code: 'EUR', name: 'Euro',             buying: 36.74, selling: 36.91, changePct: -0.18, updatedAt: '15.12.2026 15:30 (TCMB)' },
    { code: 'GBP', name: 'İngiliz Sterlini', buying: 44.18, selling: 44.41, changePct:  0.25, updatedAt: '15.12.2026 15:30 (TCMB)' }
];

const SEED_VAT: VatSummaryPeriod[] = [
    { period: '2026-12', salesVat: 285780, purchaseVat: 194200, carryOverVat: 18500, payableVat: 73080,  withholdingTax: 41200, invoiceCount: 84, status: 'Preparing' },
    { period: '2026-11', salesVat: 242100, purchaseVat: 215400, carryOverVat: 45200, payableVat: 0,      withholdingTax: 38900, invoiceCount: 79, status: 'SentToAdvisor' },
    { period: '2026-10', salesVat: 219500, purchaseVat: 171000, carryOverVat: 0,     payableVat: 48500,  withholdingTax: 36500, invoiceCount: 71, status: 'Declared' },
    { period: '2026-09', salesVat: 234800, purchaseVat: 162400, carryOverVat: 0,     payableVat: 72400,  withholdingTax: 35800, invoiceCount: 74, status: 'Declared' },
    { period: '2026-08', salesVat: 198400, purchaseVat: 149200, carryOverVat: 0,     payableVat: 49200,  withholdingTax: 34200, invoiceCount: 66, status: 'Declared' },
    { period: '2026-07', salesVat: 211600, purchaseVat: 158900, carryOverVat: 0,     payableVat: 52700,  withholdingTax: 34900, invoiceCount: 68, status: 'Declared' }
];

@Injectable({ providedIn: 'root' })
export class FxAdvisorService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/fx-advisor`;

    getRates(): Observable<CurrencyRate[]> {
        return this.http.get<CurrencyRate[]>(`${this.apiUrl}/rates`).pipe(
            catchError(() => {
                try {
                    const raw = localStorage.getItem(RATES_KEY);
                    if (raw) return of(JSON.parse(raw));
                } catch { /* ignore */ }
                localStorage.setItem(RATES_KEY, JSON.stringify(SEED_RATES));
                return of([...SEED_RATES]);
            })
        );
    }

    refreshRates(): Observable<CurrencyRate[]> {
        const nowStr = new Date().toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' (TCMB)';
        return this.http.post<CurrencyRate[]>(`${this.apiUrl}/rates/refresh`, {}).pipe(
            catchError(() => {
                const updated = SEED_RATES.map(r => ({ ...r, updatedAt: nowStr }));
                localStorage.setItem(RATES_KEY, JSON.stringify(updated));
                return of(updated);
            })
        );
    }

    getVatPeriods(): Observable<VatSummaryPeriod[]> {
        return this.http.get<VatSummaryPeriod[]>(`${this.apiUrl}/vat-summary`).pipe(
            catchError(() => {
                try {
                    const raw = localStorage.getItem(VAT_KEY);
                    if (raw) return of(JSON.parse(raw));
                } catch { /* ignore */ }
                localStorage.setItem(VAT_KEY, JSON.stringify(SEED_VAT));
                return of([...SEED_VAT]);
            })
        );
    }

    markSentToAdvisor(period: string): Observable<VatSummaryPeriod[]> {
        return this.http.post<VatSummaryPeriod[]>(`${this.apiUrl}/vat-summary/${period}/send`, {}).pipe(
            catchError(() => {
                const raw = localStorage.getItem(VAT_KEY);
                const list: VatSummaryPeriod[] = raw ? JSON.parse(raw) : [...SEED_VAT];
                const updated = list.map(v => v.period === period ? { ...v, status: 'SentToAdvisor' as const } : v);
                localStorage.setItem(VAT_KEY, JSON.stringify(updated));
                return of(updated);
            })
        );
    }
}
