import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { CampaignRule, PriceList } from '../models/price-list.model';

const LISTS_KEY = 'stoknet_price_lists_v2';
const CAMPS_KEY = 'stoknet_campaigns_v2';

const SEED_LISTS: PriceList[] = [
    { id: 'pl-1', code: 'FYT-PRK', name: '2026 Perakende Standart Liste',    segment: 'Perakende',     currency: 'TRY', discountPercent: 0,  productCount: 420, validUntil: '2027-06-30', isActive: true },
    { id: 'pl-2', code: 'FYT-TPT', name: 'Anadolu Toptan Bayi Listesi',      segment: 'Toptan Bayi',   currency: 'TRY', discountPercent: 14, productCount: 380, validUntil: '2027-03-31', isActive: true },
    { id: 'pl-3', code: 'FYT-VIP', name: 'VIP Kurumsal Anahtar Müşteri',     segment: 'VIP Kurumsal',  currency: 'TRY', discountPercent: 20, productCount: 420, validUntil: '2027-12-31', isActive: true },
    { id: 'pl-4', code: 'FYT-EXP', name: 'Avrupa / İhracat EUR Listesi',     segment: 'İhracat',       currency: 'EUR', discountPercent: 10, productCount: 195, validUntil: '2027-12-31', isActive: true },
    { id: 'pl-5', code: 'FYT-MKT', name: 'Pazaryeri (Trendyol/HB) Liste',    segment: 'Perakende',     currency: 'TRY', discountPercent: 4,  productCount: 310, validUntil: '2027-06-30', isActive: true },
    { id: 'pl-6', code: 'FYT-B2B', name: 'B2B Online Portal Peşin Liste',    segment: 'Toptan Bayi',   currency: 'TRY', discountPercent: 18, productCount: 390, validUntil: '2027-12-31', isActive: true },
    { id: 'pl-7', code: 'FYT-USD', name: 'Orta Doğu / USD Dış Ticaret',      segment: 'İhracat',       currency: 'USD', discountPercent: 12, productCount: 160, validUntil: '2027-09-30', isActive: true },
    { id: 'pl-8', code: 'FYT-KMP', name: 'Yıl Sonu Outlet & Tasfiye Liste',  segment: 'Perakende',     currency: 'TRY', discountPercent: 25, productCount: 64,  validUntil: '2027-01-31', isActive: false }
];

const SEED_CAMPAIGNS: CampaignRule[] = [
    { id: 'cmp-1', name: 'Yıl Sonu Toptan Sepet İndirimi',       ruleType: 'MinBasketDiscount', conditionText: '₺50.000 üzeri tek sipariş',        discountLabel: '%8 Ek İskonto',   validRange: '01 Ara – 31 Ara 2026', usageCount: 27, isActive: true },
    { id: 'cmp-2', name: 'LED Panel 10 Al 1 Bedava',             ruleType: 'BuyXGetY',          conditionText: 'SKU-9021 10 adet ve katları',      discountLabel: '+1 Adet Bedelsiz',validRange: '10 Ara – 15 Oca 2027', usageCount: 14, isActive: true },
    { id: 'cmp-3', name: 'İş Güvenliği Sezon Kampanyası',        ruleType: 'CategoryDiscount',  conditionText: 'İş Güvenliği kategorisi',          discountLabel: '%12 İndirim',     validRange: '01 Kas – 31 Oca 2027', usageCount: 41, isActive: false },
    { id: 'cmp-4', name: 'B2B Portal Peşin Havale Fırsatı',      ruleType: 'MinBasketDiscount', conditionText: '₺100.000 üzeri peşin B2B sipariş', discountLabel: '%5 Ek İskonto',   validRange: '01 Ara – 31 Oca 2027', usageCount: 19, isActive: true },
    { id: 'cmp-5', name: 'Akıllı Telefon + Saat Bundle Fırsatı', ruleType: 'BuyXGetY',          conditionText: '5 adet S24 Ultra alımına',         discountLabel: '+1 Watch 6 %50',  validRange: '05 Ara – 20 Oca 2027', usageCount: 11, isActive: true },
    { id: 'cmp-6', name: 'Ses Sistemleri Kış İndirimi',          ruleType: 'CategoryDiscount',  conditionText: 'Ses Sistemleri kategorisi',        discountLabel: '%10 İndirim',     validRange: '01 Ara – 28 Şub 2027', usageCount: 33, isActive: true }
];

@Injectable({ providedIn: 'root' })
export class PriceListService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/price-lists`;

    private readLists(): PriceList[] {
        try {
            const raw = localStorage.getItem(LISTS_KEY);
            if (raw) return JSON.parse(raw);
        } catch { /* ignore */ }
        localStorage.setItem(LISTS_KEY, JSON.stringify(SEED_LISTS));
        return [...SEED_LISTS];
    }

    private readCampaigns(): CampaignRule[] {
        try {
            const raw = localStorage.getItem(CAMPS_KEY);
            if (raw) return JSON.parse(raw);
        } catch { /* ignore */ }
        localStorage.setItem(CAMPS_KEY, JSON.stringify(SEED_CAMPAIGNS));
        return [...SEED_CAMPAIGNS];
    }

    getPriceLists(): Observable<PriceList[]> {
        return this.http.get<PriceList[]>(this.apiUrl).pipe(catchError(() => of(this.readLists())));
    }

    getCampaigns(): Observable<CampaignRule[]> {
        return this.http.get<CampaignRule[]>(`${this.apiUrl}/campaigns`).pipe(catchError(() => of(this.readCampaigns())));
    }

    createPriceList(payload: Omit<PriceList, 'id'>): Observable<PriceList> {
        const created: PriceList = { ...payload, id: `pl-${Date.now()}` };
        return this.http.post<PriceList>(this.apiUrl, created).pipe(
            catchError(() => {
                const next = [created, ...this.readLists()];
                localStorage.setItem(LISTS_KEY, JSON.stringify(next));
                return of(created);
            })
        );
    }

    adjustDiscount(id: string, deltaPercent: number): Observable<PriceList | null> {
        return this.http.patch<PriceList>(`${this.apiUrl}/${id}/adjust`, { deltaPercent }).pipe(
            catchError(() => {
                const updated = this.readLists().map(p => p.id === id ? { ...p, discountPercent: Math.max(0, Math.min(60, p.discountPercent + deltaPercent)) } : p);
                localStorage.setItem(LISTS_KEY, JSON.stringify(updated));
                return of(updated.find(p => p.id === id) ?? null);
            })
        );
    }

    toggleCampaign(id: string): Observable<CampaignRule | null> {
        return this.http.patch<CampaignRule>(`${this.apiUrl}/campaigns/${id}/toggle`, {}).pipe(
            catchError(() => {
                const updated = this.readCampaigns().map(c => c.id === id ? { ...c, isActive: !c.isActive } : c);
                localStorage.setItem(CAMPS_KEY, JSON.stringify(updated));
                return of(updated.find(c => c.id === id) ?? null);
            })
        );
    }

    createCampaign(payload: Omit<CampaignRule, 'id' | 'usageCount'>): Observable<CampaignRule> {
        const created: CampaignRule = { ...payload, id: `cmp-${Date.now()}`, usageCount: 0 };
        return this.http.post<CampaignRule>(`${this.apiUrl}/campaigns`, created).pipe(
            catchError(() => {
                const next = [created, ...this.readCampaigns()];
                localStorage.setItem(CAMPS_KEY, JSON.stringify(next));
                return of(created);
            })
        );
    }

    bulkAdjustAll(deltaPercent: number): Observable<PriceList[]> {
        return this.http.patch<PriceList[]>(`${this.apiUrl}/bulk-adjust`, { deltaPercent }).pipe(
            catchError(() => {
                const updated = this.readLists().map(p => ({
                    ...p,
                    discountPercent: Math.max(0, Math.min(60, p.discountPercent + deltaPercent))
                }));
                localStorage.setItem(LISTS_KEY, JSON.stringify(updated));
                return of(updated);
            })
        );
    }
}
