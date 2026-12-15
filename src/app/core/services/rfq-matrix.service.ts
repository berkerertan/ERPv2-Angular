import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export interface RfqSupplierOffer {
    id: string;
    supplierName: string;
    unitPrice: number;
    paymentTermDays: number;
    leadTimeDays: number;
    shippingFee: number;
    warrantyMonths: number;
}

export interface RfqTender {
    id: string;
    tenderNo: string;
    title: string;
    itemName: string;
    quantity: number;
    unit: string;
    status: 'Open' | 'Awarded';
    awardedOfferId?: string;
    offers: RfqSupplierOffer[];
}

export interface ScoredOffer {
    offer: RfqSupplierOffer;
    totalLandedCost: number;
    score: number;
    isBest: boolean;
}

const STORAGE_KEY = 'stoknet_rfq_matrix_v1';

const SEED_TENDERS: RfqTender[] = [
    {
        id: 'rfq-1',
        tenderNo: 'IHL-2026-104',
        title: 'Kış Sezonu Akülü Vidalama Toptan Alımı',
        itemName: 'Bosch GSR 18V-55 Akülü Vidalama',
        quantity: 40,
        unit: 'Adet',
        status: 'Open',
        offers: [
            { id: 'off-1', supplierName: 'Anadolu Hırdavat A.Ş.', unitPrice: 4820, paymentTermDays: 45, leadTimeDays: 4, shippingFee: 0, warrantyMonths: 24 },
            { id: 'off-2', supplierName: 'Marmara El Aletleri Ltd.', unitPrice: 4690, paymentTermDays: 15, leadTimeDays: 7, shippingFee: 2400, warrantyMonths: 24 },
            { id: 'off-3', supplierName: 'Ege Teknik Dağıtım', unitPrice: 4760, paymentTermDays: 60, leadTimeDays: 3, shippingFee: 900, warrantyMonths: 24 }
        ]
    },
    {
        id: 'rfq-2',
        tenderNo: 'IHL-2026-105',
        title: 'Depo Ambalaj & Streç Film Yıllık Kontrat',
        itemName: 'Endüstriyel Streç Film 23 Mikron',
        quantity: 250,
        unit: 'Rulo',
        status: 'Open',
        offers: [
            { id: 'off-4', supplierName: 'Marmara Ambalaj Ltd.', unitPrice: 258, paymentTermDays: 30, leadTimeDays: 2, shippingFee: 0, warrantyMonths: 12 },
            { id: 'off-5', supplierName: 'Trakya Plastik A.Ş.', unitPrice: 249, paymentTermDays: 0, leadTimeDays: 6, shippingFee: 1850, warrantyMonths: 6 }
        ]
    }
];

export function scoreRfqOffers(tender: RfqTender): ScoredOffer[] {
    if (!tender.offers.length) return [];
    const totals = tender.offers.map(o => o.unitPrice * tender.quantity + o.shippingFee);
    const minCost = Math.min(...totals);
    const maxCost = Math.max(...totals);
    const maxTerm = Math.max(...tender.offers.map(o => o.paymentTermDays), 1);
    const minLead = Math.min(...tender.offers.map(o => o.leadTimeDays));
    const maxLead = Math.max(...tender.offers.map(o => o.leadTimeDays));

    const scored = tender.offers.map((offer, idx) => {
        const totalLandedCost = Number(totals[idx].toFixed(2));
        // 60% price weight, 25% payment term weight, 15% lead time weight
        const priceScore = maxCost === minCost ? 100 : ((maxCost - totalLandedCost) / (maxCost - minCost)) * 100;
        const termScore = (offer.paymentTermDays / maxTerm) * 100;
        const leadScore = maxLead === minLead ? 100 : ((maxLead - offer.leadTimeDays) / (maxLead - minLead)) * 100;
        const score = Math.round(priceScore * 0.6 + termScore * 0.25 + leadScore * 0.15);
        return { offer, totalLandedCost, score, isBest: false };
    });

    const topScore = Math.max(...scored.map(s => s.score));
    return scored
        .map(s => ({ ...s, isBest: s.score === topScore }))
        .sort((a, b) => b.score - a.score);
}

@Injectable({ providedIn: 'root' })
export class RfqMatrixService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/rfq-matrix`;

    private readLocal(): RfqTender[] {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch { /* ignore */ }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_TENDERS));
        return [...SEED_TENDERS];
    }

    getAll(): Observable<RfqTender[]> {
        return this.http.get<RfqTender[]>(this.apiUrl).pipe(
            catchError(() => of(this.readLocal()))
        );
    }

    addOffer(tenderId: string, offer: Omit<RfqSupplierOffer, 'id'>): Observable<RfqTender | null> {
        const createdOffer: RfqSupplierOffer = { ...offer, id: `off-${Date.now()}` };
        return this.http.post<RfqTender>(`${this.apiUrl}/${tenderId}/offers`, createdOffer).pipe(
            catchError(() => {
                const next = this.readLocal().map(t =>
                    t.id === tenderId ? { ...t, offers: [...t.offers, createdOffer] } : t
                );
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(next.find(t => t.id === tenderId) ?? null);
            })
        );
    }

    awardOffer(tenderId: string, offerId: string): Observable<RfqTender | null> {
        return this.http.post<RfqTender>(`${this.apiUrl}/${tenderId}/award`, { offerId }).pipe(
            catchError(() => {
                const next = this.readLocal().map(t =>
                    t.id === tenderId ? { ...t, status: 'Awarded' as const, awardedOfferId: offerId } : t
                );
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(next.find(t => t.id === tenderId) ?? null);
            })
        );
    }

    createTender(payload: Pick<RfqTender, 'title' | 'itemName' | 'quantity' | 'unit'>): Observable<RfqTender> {
        const current = this.readLocal();
        const created: RfqTender = {
            ...payload,
            id: `rfq-${Date.now()}`,
            tenderNo: `IHL-${new Date().getFullYear()}-${String(104 + current.length)}`,
            status: 'Open',
            offers: []
        };
        return this.http.post<RfqTender>(this.apiUrl, created).pipe(
            catchError(() => {
                const next = [created, ...current];
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(created);
            })
        );
    }
}
