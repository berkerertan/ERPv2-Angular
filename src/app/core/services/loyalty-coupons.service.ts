import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export type LoyaltyTier = 'Bronze' | 'Silver' | 'Gold' | 'Platinum';

export interface LoyaltyMember {
    id: string;
    memberCode: string;
    customerName: string;
    phone: string;
    tier: LoyaltyTier;
    pointsBalance: number;
    lifetimeSpend: number;
    lastPurchaseDate: string;
}

export interface PromoCoupon {
    id: string;
    code: string;
    title: string;
    discountType: 'Percent' | 'Fixed';
    discountValue: number;
    minBasketAmount: number;
    usedCount: number;
    maxUses: number;
    validUntil: string;
    isActive: boolean;
}

const MEMBERS_KEY = 'multifo_loyalty_members_v2';
const COUPONS_KEY = 'multifo_promo_coupons_v2';

const SEED_MEMBERS: LoyaltyMember[] = [
    { id: 'loy-1', memberCode: 'SAD-101', customerName: 'Kuzey Yapı Market Ltd.',               phone: '0532 410 11 22', tier: 'Platinum', pointsBalance: 14800, lifetimeSpend: 1650000, lastPurchaseDate: '2026-12-14' },
    { id: 'loy-2', memberCode: 'SAD-102', customerName: 'Ege Elektrik A.Ş.',                    phone: '0533 702 33 44', tier: 'Gold',     pointsBalance: 6420,  lifetimeSpend: 780000,  lastPurchaseDate: '2026-12-13' },
    { id: 'loy-3', memberCode: 'SAD-103', customerName: 'Mavi Teknoloji Perakende',             phone: '0542 888 55 66', tier: 'Silver',   pointsBalance: 2150,  lifetimeSpend: 295000,  lastPurchaseDate: '2026-12-11' },
    { id: 'loy-4', memberCode: 'SAD-104', customerName: 'Anadolu Hırdavat',                     phone: '0535 119 77 88', tier: 'Bronze',   pointsBalance: 840,   lifetimeSpend: 92000,   lastPurchaseDate: '2026-12-09' },
    { id: 'loy-5', memberCode: 'SAD-105', customerName: 'Teknosa İç ve Dış Ticaret A.Ş.',      phone: '0850 200 96 00', tier: 'Platinum', pointsBalance: 32400, lifetimeSpend: 3420000, lastPurchaseDate: '2026-12-15' },
    { id: 'loy-6', memberCode: 'SAD-106', customerName: 'Koç Sistem Bilgi ve İletişim A.Ş.',   phone: '0850 225 56 00', tier: 'Platinum', pointsBalance: 19250, lifetimeSpend: 2140000, lastPurchaseDate: '2026-12-12' },
    { id: 'loy-7', memberCode: 'SAD-107', customerName: 'Media Markt Turkey A.Ş.',              phone: '0850 333 55 55', tier: 'Gold',     pointsBalance: 11600, lifetimeSpend: 1380000, lastPurchaseDate: '2026-12-10' },
    { id: 'loy-8', memberCode: 'SAD-108', customerName: 'Migros Ticaret A.Ş.',                  phone: '0850 200 50 00', tier: 'Silver',   pointsBalance: 4120,  lifetimeSpend: 465000,  lastPurchaseDate: '2026-12-08' }
];

const SEED_COUPONS: PromoCoupon[] = [
    { id: 'cpn-1', code: 'YILSONU10', title: 'Yıl Sonu Bayi İndirimi',         discountType: 'Percent', discountValue: 10,   minBasketAmount: 15000, usedCount: 18, maxUses: 100, validUntil: '2026-12-31', isActive: true },
    { id: 'cpn-2', code: 'B2B500TL',  title: 'Online Portal ₺500 Hoş Geldin',  discountType: 'Fixed',   discountValue: 500,  minBasketAmount: 5000,  usedCount: 34, maxUses: 50,  validUntil: '2027-01-31', isActive: true },
    { id: 'cpn-3', code: 'PESIN5',    title: 'Peşin Ödeme Ekstra %5',          discountType: 'Percent', discountValue: 5,    minBasketAmount: 2500,  usedCount: 41, maxUses: 200, validUntil: '2027-03-31', isActive: true },
    { id: 'cpn-4', code: 'VIP2500TL', title: 'Platinum Bayi ₺2.500 Çek',       discountType: 'Fixed',   discountValue: 2500, minBasketAmount: 50000, usedCount: 12, maxUses: 40,  validUntil: '2027-02-28', isActive: true },
    { id: 'cpn-5', code: 'SET12',     title: 'Bundle & Paket Ürünlerde %12',   discountType: 'Percent', discountValue: 12,   minBasketAmount: 10000, usedCount: 27, maxUses: 80,  validUntil: '2027-01-15', isActive: true },
    { id: 'cpn-6', code: 'KARGO0',    title: 'Şube Teslim ₺750 Lojistik Desteği', discountType: 'Fixed', discountValue: 750, minBasketAmount: 12000, usedCount: 9,  maxUses: 60,  validUntil: '2027-03-01', isActive: true }
];

export function tierEarnRatePct(tier: LoyaltyTier): number {
    switch (tier) {
        case 'Platinum': return 5;
        case 'Gold': return 3.5;
        case 'Silver': return 2;
        default: return 1;
    }
}

export function applyCouponDiscount(basketAmount: number, coupon: PromoCoupon): { eligible: boolean; discount: number; finalAmount: number } {
    const basket = Math.max(0, Number(basketAmount) || 0);
    if (!coupon.isActive || coupon.usedCount >= coupon.maxUses || basket < coupon.minBasketAmount) {
        return { eligible: false, discount: 0, finalAmount: basket };
    }
    const raw = coupon.discountType === 'Percent'
        ? (basket * coupon.discountValue) / 100
        : coupon.discountValue;
    const discount = Number(Math.min(basket, raw).toFixed(2));
    return { eligible: true, discount, finalAmount: Number((basket - discount).toFixed(2)) };
}

@Injectable({ providedIn: 'root' })
export class LoyaltyCouponsService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/loyalty`;

    private readMembers(): LoyaltyMember[] {
        try {
            const raw = localStorage.getItem(MEMBERS_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch { /* ignore */ }
        localStorage.setItem(MEMBERS_KEY, JSON.stringify(SEED_MEMBERS));
        return [...SEED_MEMBERS];
    }

    private readCoupons(): PromoCoupon[] {
        try {
            const raw = localStorage.getItem(COUPONS_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch { /* ignore */ }
        localStorage.setItem(COUPONS_KEY, JSON.stringify(SEED_COUPONS));
        return [...SEED_COUPONS];
    }

    getMembers(): Observable<LoyaltyMember[]> {
        return this.http.get<LoyaltyMember[]>(`${this.apiUrl}/members`).pipe(catchError(() => of(this.readMembers())));
    }

    getCoupons(): Observable<PromoCoupon[]> {
        return this.http.get<PromoCoupon[]>(`${this.apiUrl}/coupons`).pipe(catchError(() => of(this.readCoupons())));
    }

    adjustPoints(id: string, delta: number): Observable<LoyaltyMember | null> {
        return this.http.patch<LoyaltyMember>(`${this.apiUrl}/members/${id}/points`, { delta }).pipe(
            catchError(() => {
                const next = this.readMembers().map(m => {
                    if (m.id !== id) return m;
                    const pointsBalance = Math.max(0, m.pointsBalance + delta);
                    const lifetimeSpend = delta > 0 ? m.lifetimeSpend + Math.round(delta * 20) : m.lifetimeSpend;
                    const tier: LoyaltyTier = lifetimeSpend >= 1500000 ? 'Platinum' : lifetimeSpend >= 600000 ? 'Gold' : lifetimeSpend >= 200000 ? 'Silver' : 'Bronze';
                    return { ...m, pointsBalance, lifetimeSpend, tier };
                });
                localStorage.setItem(MEMBERS_KEY, JSON.stringify(next));
                return of(next.find(m => m.id === id) ?? null);
            })
        );
    }

    createCoupon(payload: Omit<PromoCoupon, 'id' | 'usedCount' | 'isActive'>): Observable<PromoCoupon> {
        const created: PromoCoupon = {
            ...payload,
            id: `cpn-${Date.now()}`,
            code: payload.code.trim().toUpperCase(),
            usedCount: 0,
            isActive: true
        };
        return this.http.post<PromoCoupon>(`${this.apiUrl}/coupons`, created).pipe(
            catchError(() => {
                const next = [created, ...this.readCoupons()];
                localStorage.setItem(COUPONS_KEY, JSON.stringify(next));
                return of(created);
            })
        );
    }

    toggleCoupon(id: string): Observable<PromoCoupon | null> {
        return this.http.patch<PromoCoupon>(`${this.apiUrl}/coupons/${id}/toggle`, {}).pipe(
            catchError(() => {
                const next = this.readCoupons().map(c => c.id === id ? { ...c, isActive: !c.isActive } : c);
                localStorage.setItem(COUPONS_KEY, JSON.stringify(next));
                return of(next.find(c => c.id === id) ?? null);
            })
        );
    }
}
