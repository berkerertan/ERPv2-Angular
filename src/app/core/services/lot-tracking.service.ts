import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { LotBatch, LotStatus, ProductVariantRow } from '../models/lot-tracking.model';

const LOTS_KEY = 'multifo_lots_v2';
const VARIANTS_KEY = 'multifo_variants_v2';

const SEED_LOTS: LotBatch[] = [
    { id: 'lot-1', lotNo: 'LOT-2026-A104', serialRange: 'SN-401201 — SN-401240', sku: 'SKU-4012', productName: 'Akrilik Dış Cephe Boyası 15L (Beyaz)', warehouseName: 'Merkez Depo',        shelfCode: 'A-04-02', quantity: 40,  unit: 'Kova', productionDate: '2026-01-10', expiryDate: '2027-01-05', status: 'ExpiringSoon' },
    { id: 'lot-2', lotNo: 'LOT-2025-K882', serialRange: 'SN-882001 — SN-882012', sku: 'SKU-5510', productName: 'Epoksi Yapıştırıcı Kartuş 400ml',     warehouseName: 'Merkez Depo',        shelfCode: 'B-02-01', quantity: 12,  unit: 'Adet', productionDate: '2025-06-01', expiryDate: '2026-12-01', status: 'Expired' },
    { id: 'lot-3', lotNo: 'LOT-2026-M310', serialRange: 'SN-902101 — SN-902220', sku: 'SKU-9021', productName: 'LED Panel 60x60 40W (4000K)',         warehouseName: 'Ankara Şube Deposu', shelfCode: 'C-01-04', quantity: 120, unit: 'Adet', productionDate: '2026-10-15', expiryDate: '2029-10-15', status: 'Active' },
    { id: 'lot-4', lotNo: 'LOT-2026-S019', serialRange: 'SN-104201 — SN-104218', sku: 'SKU-1042', productName: 'Endüstriyel Matkap Seti 18V',         warehouseName: 'Merkez Depo',        shelfCode: 'A-01-01', quantity: 18,  unit: 'Set',  productionDate: '2026-11-01', expiryDate: '2028-11-01', status: 'Active' },
    { id: 'lot-5', lotNo: 'LOT-2026-SL44', serialRange: 'SN-610101 — SN-610165', sku: 'SKU-6101', productName: 'Poliüretan Mastik 310ml (Gri)',       warehouseName: 'Kadıköy Şube Deposu',shelfCode: 'B-01-03', quantity: 65,  unit: 'Adet', productionDate: '2026-02-15', expiryDate: '2027-01-12', status: 'ExpiringSoon' },
    { id: 'lot-6', lotNo: 'LOT-2026-AK90', serialRange: 'SN-120901 — SN-120948', sku: 'HM-AKU-12V',productName: '12V 9Ah Kuru Tip UPS Aküsü',         warehouseName: 'Merkez Depo',        shelfCode: 'C-02-02', quantity: 48,  unit: 'Adet', productionDate: '2026-09-20', expiryDate: '2028-09-20', status: 'Active' },
    { id: 'lot-7', lotNo: 'LOT-2026-STR2', serialRange: 'SN-002901 — SN-002990', sku: 'STK-0029', productName: 'Endüstriyel Streç Film 23 Mikron',    warehouseName: 'İzmir Ege Deposu',   shelfCode: 'D-01-01', quantity: 90,  unit: 'Rulo', productionDate: '2026-11-18', expiryDate: '2028-11-18', status: 'Active' },
    { id: 'lot-8', lotNo: 'LOT-2026-KRM1', serialRange: 'SN-774001 — SN-774015', sku: 'SKU-7740', productName: 'Termal Macun & Kontak Sprey 500ml',   warehouseName: 'Ankara Şube Deposu', shelfCode: 'B-03-01', quantity: 15,  unit: 'Adet', productionDate: '2025-12-20', expiryDate: '2026-12-28', status: 'ExpiringSoon' }
];

const SEED_VARIANTS: ProductVariantRow[] = [
    { id: 'v-1', parentProduct: 'İş Güvenliği Montu (Reflektörlü)', variantSku: 'IGM-NVY-M',  color: 'Lacivert', size: 'M',  stockQty: 24, price: 1450, barcode: '8690001001012' },
    { id: 'v-2', parentProduct: 'İş Güvenliği Montu (Reflektörlü)', variantSku: 'IGM-NVY-L',  color: 'Lacivert', size: 'L',  stockQty: 38, price: 1450, barcode: '8690001001029' },
    { id: 'v-3', parentProduct: 'İş Güvenliği Montu (Reflektörlü)', variantSku: 'IGM-ORG-XL', color: 'Turuncu',  size: 'XL', stockQty: 7,  price: 1520, barcode: '8690001001036' },
    { id: 'v-4', parentProduct: 'Çelik Burunlu İş Ayakkabısı S3',   variantSku: 'CBA-BLK-42', color: 'Siyah',    size: '42', stockQty: 19, price: 1890, barcode: '8690002004210' },
    { id: 'v-5', parentProduct: 'Çelik Burunlu İş Ayakkabısı S3',   variantSku: 'CBA-BLK-43', color: 'Siyah',    size: '43', stockQty: 4,  price: 1890, barcode: '8690002004319' },
    { id: 'v-6', parentProduct: 'Çelik Burunlu İş Ayakkabısı S3',   variantSku: 'CBA-BLK-44', color: 'Siyah',    size: '44', stockQty: 14, price: 1890, barcode: '8690002004418' },
    { id: 'v-7', parentProduct: 'Apple iPhone 15 Pro 256GB',        variantSku: 'IP15P-TIT-256', color: 'Doğal Titanyum', size: '256GB', stockQty: 9,  price: 59999, barcode: '1901995205005' },
    { id: 'v-8', parentProduct: 'Apple iPhone 15 Pro 256GB',        variantSku: 'IP15P-BLK-512', color: 'Siyah Titanyum', size: '512GB', stockQty: 6,  price: 67999, barcode: '1901995205012' },
    { id: 'v-9', parentProduct: 'Samsung Galaxy S24 Ultra',         variantSku: 'S24U-GRY-512',  color: 'Titanyum Gri',   size: '512GB', stockQty: 10, price: 47999, barcode: '8806094206006' },
    { id: 'v-10',parentProduct: 'LED Panel Armatür 60x60 40W',      variantSku: 'LED60-4000K',   color: 'Gün Işığı',      size: '60x60', stockQty: 120,price: 420,   barcode: '8690009021040' }
];

@Injectable({ providedIn: 'root' })
export class LotTrackingService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/lot-tracking`;

    private readLots(): LotBatch[] {
        try {
            const raw = localStorage.getItem(LOTS_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch { /* ignore */ }
        localStorage.setItem(LOTS_KEY, JSON.stringify(SEED_LOTS));
        return [...SEED_LOTS];
    }

    private readVariants(): ProductVariantRow[] {
        try {
            const raw = localStorage.getItem(VARIANTS_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch { /* ignore */ }
        localStorage.setItem(VARIANTS_KEY, JSON.stringify(SEED_VARIANTS));
        return [...SEED_VARIANTS];
    }

    getLots(): Observable<LotBatch[]> {
        return this.http.get<LotBatch[]>(`${this.apiUrl}/lots`).pipe(
            tap(items => localStorage.setItem(LOTS_KEY, JSON.stringify(items))),
            catchError(() => of(this.readLots()))
        );
    }

    getVariants(): Observable<ProductVariantRow[]> {
        return this.http.get<ProductVariantRow[]>(`${this.apiUrl}/variants`).pipe(
            tap(items => localStorage.setItem(VARIANTS_KEY, JSON.stringify(items))),
            catchError(() => of(this.readVariants()))
        );
    }

    createLot(payload: Omit<LotBatch, 'id' | 'status'>): Observable<LotBatch> {
        const exp = new Date(payload.expiryDate).getTime();
        const now = Date.now();
        const days = Math.ceil((exp - now) / (1000 * 60 * 60 * 24));
        const status: LotStatus = days < 0 ? 'Expired' : days <= 30 ? 'ExpiringSoon' : 'Active';
        const created: LotBatch = { ...payload, id: `lot-${Date.now()}`, status };

        return this.http.post<LotBatch>(`${this.apiUrl}/lots`, created).pipe(
            catchError(() => {
                const next = [created, ...this.readLots()];
                localStorage.setItem(LOTS_KEY, JSON.stringify(next));
                return of(created);
            })
        );
    }

    updateLotStatus(id: string, status: LotStatus): Observable<LotBatch | null> {
        return this.http.patch<LotBatch>(`${this.apiUrl}/lots/${id}/status`, { status }).pipe(
            catchError(() => {
                const updated = this.readLots().map(l => l.id === id ? { ...l, status } : l);
                localStorage.setItem(LOTS_KEY, JSON.stringify(updated));
                return of(updated.find(l => l.id === id) ?? null);
            })
        );
    }
}
