import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export interface CorporateCardTx {
    id: string;
    cardHolder: string;
    bankAndLast4: string;
    txDate: string;
    merchant: string;
    category: 'Yakıt & Filo' | 'Dijital Reklam' | 'Yazılım & Bulut' | 'Seyahat & Konaklama' | 'Temsil & İkram';
    amount: number;
    receiptMatched: boolean;
    receiptNo?: string;
}

const STORAGE_KEY = 'stoknet_corporate_cards_v2';

const SEED_TX: CorporateCardTx[] = [
    { id: 'cc-1', cardHolder: 'Mert Demir',   bankAndLast4: 'Garanti · 4821',    txDate: '2026-12-15', merchant: 'Opet İstasyonu Kartal',        category: 'Yakıt & Filo',        amount: 3450,  receiptMatched: true,  receiptNo: 'FIS-90124' },
    { id: 'cc-2', cardHolder: 'Zeynep Kaya',  bankAndLast4: 'İş Bankası · 1904', txDate: '2026-12-14', merchant: 'Google Ads Ireland',           category: 'Dijital Reklam',      amount: 18900, receiptMatched: false },
    { id: 'cc-3', cardHolder: 'Emre Yılmaz',  bankAndLast4: 'Akbank · 7732',     txDate: '2026-12-13', merchant: 'Microsoft Azure Turkey',       category: 'Yazılım & Bulut',     amount: 6420,  receiptMatched: true,  receiptNo: 'INV-AZ-881' },
    { id: 'cc-4', cardHolder: 'Mert Demir',   bankAndLast4: 'Garanti · 4821',    txDate: '2026-12-12', merchant: 'THY İstanbul-İzmir Bilet',     category: 'Seyahat & Konaklama', amount: 4850,  receiptMatched: false },
    { id: 'cc-5', cardHolder: 'Derya Şahin',  bankAndLast4: 'Yapı Kredi · 3310', txDate: '2026-12-11', merchant: 'Meta Business Ads (Instagram)',category: 'Dijital Reklam',      amount: 14250, receiptMatched: true,  receiptNo: 'META-4491' },
    { id: 'cc-6', cardHolder: 'Serkan Yıldız',bankAndLast4: 'Garanti · 6618',    txDate: '2026-12-10', merchant: 'Shell Ankara Ostim İstasyon',  category: 'Yakıt & Filo',        amount: 5180,  receiptMatched: true,  receiptNo: 'FIS-88412' },
    { id: 'cc-7', cardHolder: 'Burak Karaca', bankAndLast4: 'İş Bankası · 1904', txDate: '2026-12-09', merchant: 'Hilton Ankara Konaklama',      category: 'Seyahat & Konaklama', amount: 8900,  receiptMatched: true,  receiptNo: 'FLT-2026-71' },
    { id: 'cc-8', cardHolder: 'Seda Arslan',  bankAndLast4: 'Akbank · 7732',     txDate: '2026-12-08', merchant: 'Bayi Toplantısı Öğle Yemeği',  category: 'Temsil & İkram',      amount: 4650,  receiptMatched: false },
    { id: 'cc-9', cardHolder: 'Emre Yılmaz',  bankAndLast4: 'Akbank · 7732',     txDate: '2026-12-07', merchant: 'Cloudflare Pro & DNS',         category: 'Yazılım & Bulut',     amount: 2150,  receiptMatched: true,  receiptNo: 'CF-2026-12' },
    { id: 'cc-10',cardHolder: 'Okan Aydın',   bankAndLast4: 'Garanti · 6618',    txDate: '2026-12-06', merchant: 'HGS / Otoyol Geçiş Yükleme',   category: 'Yakıt & Filo',        amount: 3900,  receiptMatched: true,  receiptNo: 'HGS-99210' }
];

@Injectable({ providedIn: 'root' })
export class CorporateCardsService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/corporate-cards`;

    private readLocal(): CorporateCardTx[] {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch { /* ignore */ }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_TX));
        return [...SEED_TX];
    }

    getAll(): Observable<CorporateCardTx[]> {
        return this.http.get<CorporateCardTx[]>(this.apiUrl).pipe(catchError(() => of(this.readLocal())));
    }

    addTx(payload: Omit<CorporateCardTx, 'id' | 'receiptMatched'>): Observable<CorporateCardTx> {
        const created: CorporateCardTx = {
            ...payload,
            id: `cc-${Date.now()}`,
            receiptMatched: !!payload.receiptNo?.trim()
        };
        return this.http.post<CorporateCardTx>(this.apiUrl, created).pipe(
            catchError(() => {
                const next = [created, ...this.readLocal()];
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(created);
            })
        );
    }

    matchReceipt(id: string, receiptNo: string): Observable<CorporateCardTx | null> {
        const code = receiptNo.trim() || `FIS-${Math.floor(10000 + Math.random() * 89999)}`;
        return this.http.patch<CorporateCardTx>(`${this.apiUrl}/${id}/match-receipt`, { receiptNo: code }).pipe(
            catchError(() => {
                const next = this.readLocal().map(row => row.id === id ? { ...row, receiptMatched: true, receiptNo: code } : row);
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(next.find(r => r.id === id) ?? null);
            })
        );
    }
}
