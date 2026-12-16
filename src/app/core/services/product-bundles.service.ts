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

const STORAGE_KEY = 'stoknet_product_bundles_v2';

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
    },
    {
        id: 'bnd-3',
        bundleSku: 'SET-003',
        title: 'Kurumsal Yönetici Ofis Kurulum Paketi',
        channel: 'B2B Bayi',
        salePrice: 92500,
        isActive: true,
        components: [
            { sku: 'LPT-001', name: 'Apple MacBook Pro M3 14" 512GB', qtyPerBundle: 1, availableStock: 11, unitCost: 65000 },
            { sku: 'SES-001', name: 'Sony WH-1000XM5 ANC Kulaklık', qtyPerBundle: 1, availableStock: 16, unitCost: 6500 },
            { sku: 'ACC-001', name: 'Logitech MX Keys S Advanced Klavye', qtyPerBundle: 1, availableStock: 35, unitCost: 1400 }
        ]
    },
    {
        id: 'bnd-4',
        bundleSku: 'SET-004',
        title: 'Akıllı Ev Sinema & Ses Paketi',
        channel: 'Mağaza POS',
        salePrice: 36900,
        isActive: true,
        components: [
            { sku: 'TV-001', name: 'Samsung 65" Neo QLED 4K QN90C', qtyPerBundle: 1, availableStock: 12, unitCost: 22000 },
            { sku: 'SES-003', name: 'JBL Charge 5 Bluetooth Hoparlör', qtyPerBundle: 2, availableStock: 28, unitCost: 1800 }
        ]
    },
    {
        id: 'bnd-5',
        bundleSku: 'SET-005',
        title: 'Yeni Evli Çeyiz Beyaz Eşya Seti (3lü)',
        channel: 'Tümü',
        salePrice: 42900,
        isActive: true,
        components: [
            { sku: 'BE-001', name: 'LG 600L No-Frost Buzdolabı', qtyPerBundle: 1, availableStock: 8, unitCost: 15000 },
            { sku: 'BE-002', name: 'Bosch 10kg Çamaşır Makinesi', qtyPerBundle: 1, availableStock: 10, unitCost: 12000 },
            { sku: 'BE-003', name: 'Beko DIN 28430 Bulaşık Makinesi', qtyPerBundle: 1, availableStock: 12, unitCost: 7800 }
        ]
    },
    {
        id: 'bnd-6',
        bundleSku: 'SET-006',
        title: 'Mobil Saha Ekibi Ekosistem Paketi',
        channel: 'B2B Bayi',
        salePrice: 53500,
        isActive: true,
        components: [
            { sku: 'PHN-002', name: 'Samsung Galaxy S24 Ultra 512GB', qtyPerBundle: 1, availableStock: 14, unitCost: 38000 },
            { sku: 'SAT-001', name: 'Samsung Galaxy Watch 6 Classic 47mm', qtyPerBundle: 1, availableStock: 14, unitCost: 5500 }
        ]
    },
    {
        id: 'bnd-7',
        bundleSku: 'SET-007',
        title: 'Ofis Kahve & Mutfak Konfor Seti',
        channel: 'Pazaryeri',
        salePrice: 9490,
        isActive: true,
        components: [
            { sku: 'KEA-003', name: 'Philips Tam Otomatik Kahve Makinesi', qtyPerBundle: 1, availableStock: 18, unitCost: 4200 },
            { sku: 'KEA-002', name: 'Tefal ActiFry Genius XL 1.7kg', qtyPerBundle: 1, availableStock: 25, unitCost: 2800 }
        ]
    },
    {
        id: 'bnd-8',
        bundleSku: 'SET-008',
        title: 'Kış Sezonu İş Güvenliği & Depo Seti',
        channel: 'Tümü',
        salePrice: 4850,
        isActive: false,
        components: [
            { sku: 'SKU-7741', name: 'İş Güvenliği Montu Reflektörlü', qtyPerBundle: 1, availableStock: 42, unitCost: 1850 },
            { sku: 'SKU-7742', name: 'Çelik Burunlu İş Ayakkabısı S3', qtyPerBundle: 1, availableStock: 36, unitCost: 1420 }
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
