import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export type AbcClass = 'A' | 'B' | 'C';

export interface StockVelocityItem {
    id: string;
    sku: string;
    productName: string;
    category: string;
    stockQty: number;
    stockValue: number;
    annualRevenue: number;
    daysSinceLastSale: number;
    suggestedClearancePct: number;
}

export interface ClassifiedStockItem {
    item: StockVelocityItem;
    abcClass: AbcClass;
    revenueSharePct: number;
    isDeadStock: boolean;
    recommendedAction: string;
}

const STORAGE_KEY = 'multifo_abc_stock_v2';

const SEED_ITEMS: StockVelocityItem[] = [
    { id: 'abc-1',  sku: 'STK-0014', productName: 'Bosch GSR 18V-55 Akülü Vidalama',          category: 'El Aletleri',  stockQty: 42,  stockValue: 203700, annualRevenue: 1480000, daysSinceLastSale: 1,   suggestedClearancePct: 0 },
    { id: 'abc-2',  sku: 'STK-0082', productName: '3x2.5 NYM Antigron Kablo (100m)',          category: 'Elektrik',     stockQty: 65,  stockValue: 191750, annualRevenue: 920000,  daysSinceLastSale: 2,   suggestedClearancePct: 0 },
    { id: 'abc-3',  sku: 'STK-0105', productName: 'LED Projektör 100W IP66 Günışığı',         category: 'Aydınlatma',   stockQty: 110, stockValue: 68200,  annualRevenue: 340000,  daysSinceLastSale: 6,   suggestedClearancePct: 0 },
    { id: 'abc-4',  sku: 'STK-0029', productName: 'Endüstriyel Streç Film 23 Mikron',         category: 'Ambalaj',      stockQty: 90,  stockValue: 23850,  annualRevenue: 215000,  daysSinceLastSale: 3,   suggestedClearancePct: 0 },
    { id: 'abc-5',  sku: 'STK-0211', productName: 'Eski Seri Halojen Şantiye Lambası 500W',   category: 'Aydınlatma',   stockQty: 84,  stockValue: 54600,  annualRevenue: 18000,   daysSinceLastSale: 142, suggestedClearancePct: 30 },
    { id: 'abc-6',  sku: 'STK-0244', productName: '14V Ni-Cd Yedek Batarya Paketi',           category: 'Aksesuar',     stockQty: 48,  stockValue: 38400,  annualRevenue: 9500,    daysSinceLastSale: 118, suggestedClearancePct: 25 },
    { id: 'abc-7',  sku: 'STK-0270', productName: 'Kışlık PVC Yağmurluk Takım (XXL)',         category: 'İş Güvenliği', stockQty: 60,  stockValue: 27000,  annualRevenue: 14200,   daysSinceLastSale: 96,  suggestedClearancePct: 20 },
    { id: 'abc-8',  sku: 'PHN-001',  productName: 'Apple iPhone 15 Pro 256GB Titanyum',       category: 'Akıllı Telefon',stockQty: 9,  stockValue: 432000, annualRevenue: 3359944, daysSinceLastSale: 1,   suggestedClearancePct: 0 },
    { id: 'abc-9',  sku: 'PHN-002',  productName: 'Samsung Galaxy S24 Ultra 512GB',           category: 'Akıllı Telefon',stockQty: 10, stockValue: 380000, annualRevenue: 2399950, daysSinceLastSale: 1,   suggestedClearancePct: 0 },
    { id: 'abc-10', sku: 'LPT-001',  productName: 'Apple MacBook Pro M3 14" 512GB',           category: 'Bilgisayar',   stockQty: 5,   stockValue: 325000, annualRevenue: 1439982, daysSinceLastSale: 2,   suggestedClearancePct: 0 },
    { id: 'abc-11', sku: 'SES-001',  productName: 'Sony WH-1000XM5 ANC Kulaklık',             category: 'Ses Sistemi',  stockQty: 16,  stockValue: 104000, annualRevenue: 323000,  daysSinceLastSale: 4,   suggestedClearancePct: 0 },
    { id: 'abc-12', sku: 'STK-0318', productName: 'Analog Voltmetre Panel Tipi 72x72 (Eski)', category: 'Elektrik',     stockQty: 115, stockValue: 34500,  annualRevenue: 6400,    daysSinceLastSale: 168, suggestedClearancePct: 35 }
];

export function classifyAbcStock(items: StockVelocityItem[]): ClassifiedStockItem[] {
    const totalRev = items.reduce((s, i) => s + Math.max(0, i.annualRevenue), 0) || 1;
    const sorted = [...items].sort((a, b) => b.annualRevenue - a.annualRevenue);
    let cumulative = 0;

    return sorted.map(item => {
        const share = (Math.max(0, item.annualRevenue) / totalRev) * 100;
        const prevCum = cumulative;
        cumulative += share;
        const abcClass: AbcClass = prevCum < 75 ? 'A' : prevCum < 94 ? 'B' : 'C';
        const isDeadStock = item.daysSinceLastSale >= 90 && item.stockQty > 0;
        const recommendedAction = isDeadStock
            ? `%${item.suggestedClearancePct || 20} eritme kampanyası aç`
            : abcClass === 'A'
                ? 'Sıfır stok riski — haftalık takip'
                : abcClass === 'B'
                    ? 'Aylık emniyet stoğu kontrolü'
                    : 'Sipariş üzerine tedarik et';

        return {
            item,
            abcClass,
            revenueSharePct: Number(share.toFixed(1)),
            isDeadStock,
            recommendedAction
        };
    });
}

@Injectable({ providedIn: 'root' })
export class AbcStockService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/abc-stock`;

    private readLocal(): StockVelocityItem[] {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch { /* ignore */ }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_ITEMS));
        return [...SEED_ITEMS];
    }

    getAll(): Observable<StockVelocityItem[]> {
        return this.http.get<StockVelocityItem[]>(this.apiUrl).pipe(catchError(() => of(this.readLocal())));
    }
}
