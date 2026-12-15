import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export interface BundleComponentItem {
    sku: string;
    name: string;
    qtyPerBundle: number;
    availableStock: number;
    unitCost: number;
}

export interface ProductBundle {
    id: string;
    bundleSku: string;
    title: string;
    channel: 'Tümü' | 'Pazaryeri' | 'B2B Bayi' | 'Mağaza POS';
    salePrice: number;
    isActive: boolean;
    components: BundleComponentItem[];
}

export interface BundleMetrics {
    buildableSets: number;
    bundleCost: number;
    grossProfit: number;
    marginPct: number;
}

const STORAGE_KEY = 'stoknet_product_bundles_v1';

const SEED_BUNDLES: ProductBundle[] = [
    {
        id: 'bnd-1',
        bundleSku: 'SET-001',
        title: 'Profesyonel Şantiye Başlangıç Seti',
        channel: 'Pazaryeri',
        salePrice: 7490,
        isActive: true,
        components: [
            { sku: 'STK-0014', name: 'Bosch GSR 18V Akülü Vidalama', qtyPerBundle: 1, availableStock: 24, unitCost: 4850 },
            { sku: 'STK-0244', name: 'Yedek Batarya + Şarj Ünitesi', qtyPerBundle: 1, availableStock: 18, unitCost: 920 },
            { sku: 'STK-0301', name: '32 Parça Uç & Taşıma Çantası', qtyPerBundle: 1, availableStock: 45, unitCost: 410 }
        ]
    },
    {
        id: 'bnd-2',
        bundleSku: 'SET-002',
        title: 'E-Ticaret Depo Paketleme Kiti (10lu)',
        channel: 'B2B Bayi',
        salePrice: 3950,
        isActive: true,
        components: [
            { sku: 'STK-0029', name: 'Endüstriyel Streç Film 23 Mikron', qtyPerBundle: 6, availableStock: 90, unitCost: 265 },
            { sku: 'STK-0041', name: 'Zebra Termal Barkod Etiket', qtyPerBundle: 4, availableStock: 32, unitCost: 190 },
            { sku: 'STK-0118', name: 'Koli Bandı 6lı Paket', qtyPerBundle: 2, availableStock: 40, unitCost: 240 }
        ]
    }
];

export function computeBundleCapacity(bundle: ProductBundle): BundleMetrics {
    if (!bundle.components.length) {
        return { buildableSets: 0, bundleCost: 0, grossProfit: bundle.salePrice, marginPct: 100 };
    }
    const buildableSets = Math.min(
        ...bundle.components.map(c => c.qtyPerBundle > 0 ? Math.floor(c.availableStock / c.qtyPerBundle) : 0)
    );
    const bundleCost = Number(
        bundle.components.reduce((s, c) => s + c.qtyPerBundle * c.unitCost, 0).toFixed(2)
    );
    const grossProfit = Number((bundle.salePrice - bundleCost).toFixed(2));
    const marginPct = bundle.salePrice > 0 ? Number(((grossProfit / bundle.salePrice) * 100).toFixed(1)) : 0;
    return { buildableSets: Math.max(0, buildableSets), bundleCost, grossProfit, marginPct };
}

@Injectable({ providedIn: 'root' })
export class ProductBundlesService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/product-bundles`;

    private readLocal(): ProductBundle[] {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch { /* ignore */ }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_BUNDLES));
        return [...SEED_BUNDLES];
    }

    getAll(): Observable<ProductBundle[]> {
        return this.http.get<ProductBundle[]>(this.apiUrl).pipe(catchError(() => of(this.readLocal())));
    }

    toggle(id: string): Observable<ProductBundle | null> {
        return this.http.patch<ProductBundle>(`${this.apiUrl}/${id}/toggle`, {}).pipe(
            catchError(() => {
                const next = this.readLocal().map(b => b.id === id ? { ...b, isActive: !b.isActive } : b);
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(next.find(b => b.id === id) ?? null);
            })
        );
    }

    create(payload: Omit<ProductBundle, 'id' | 'bundleSku' | 'isActive'>): Observable<ProductBundle> {
        const current = this.readLocal();
        const created: ProductBundle = {
            ...payload,
            id: `bnd-${Date.now()}`,
            bundleSku: `SET-${String(current.length + 1).padStart(3, '0')}`,
            isActive: true
        };
        return this.http.post<ProductBundle>(this.apiUrl, created).pipe(
            catchError(() => {
                const next = [created, ...current];
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(created);
            })
        );
    }
}
