import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export type ReorderUrgency = 'Critical' | 'Warning' | 'Healthy' | 'Ordered';

export interface ReorderRuleItem {
    id: string;
    sku: string;
    productName: string;
    warehouseName: string;
    supplierName: string;
    currentStock: number;
    incomingQty: number;
    minStock: number;
    maxStock: number;
    dailySalesRate: number;
    leadTimeDays: number;
    unitCost: number;
    unit: string;
    lastOrderedAt?: string;
}

export interface ReorderCalculation {
    daysOfCover: number;
    suggestedOrderQty: number;
    estimatedOrderCost: number;
    urgency: ReorderUrgency;
}

const STORAGE_KEY = 'stoknet_reorder_mrp_v1';

const SEED_ITEMS: ReorderRuleItem[] = [
    {
        id: 'mrp-1',
        sku: 'STK-0014',
        productName: 'Bosch GSR 18V-55 Akülü Vidalama',
        warehouseName: 'Merkez Depo',
        supplierName: 'Anadolu Hırdavat A.Ş.',
        currentStock: 6,
        incomingQty: 0,
        minStock: 15,
        maxStock: 45,
        dailySalesRate: 2.5,
        leadTimeDays: 4,
        unitCost: 4850,
        unit: 'Adet'
    },
    {
        id: 'mrp-2',
        sku: 'STK-0029',
        productName: 'Endüstriyel Streç Film 23 Mikron (300m)',
        warehouseName: 'Merkez Depo',
        supplierName: 'Marmara Ambalaj Ltd.',
        currentStock: 18,
        incomingQty: 0,
        minStock: 40,
        maxStock: 140,
        dailySalesRate: 6,
        leadTimeDays: 3,
        unitCost: 265,
        unit: 'Rulo'
    },
    {
        id: 'mrp-3',
        sku: 'STK-0041',
        productName: 'Zebra Termal Barkod Etiket 100x150mm',
        warehouseName: 'Kadıköy Şube',
        supplierName: 'EtiketPlus Tedarik',
        currentStock: 32,
        incomingQty: 20,
        minStock: 35,
        maxStock: 120,
        dailySalesRate: 4,
        leadTimeDays: 5,
        unitCost: 190,
        unit: 'Rulo'
    },
    {
        id: 'mrp-4',
        sku: 'STK-0082',
        productName: '3x2.5 NYM Antigron Kablo (100m)',
        warehouseName: 'Merkez Depo',
        supplierName: 'Ege Kablo Sanayi',
        currentStock: 4,
        incomingQty: 0,
        minStock: 12,
        maxStock: 36,
        dailySalesRate: 1.5,
        leadTimeDays: 6,
        unitCost: 2950,
        unit: 'Top'
    },
    {
        id: 'mrp-5',
        sku: 'STK-0105',
        productName: 'LED Projektör 100W IP66 Günışığı',
        warehouseName: 'Ankara Depo',
        supplierName: 'IşıkTek Elektronik',
        currentStock: 58,
        incomingQty: 0,
        minStock: 25,
        maxStock: 80,
        dailySalesRate: 1.8,
        leadTimeDays: 4,
        unitCost: 620,
        unit: 'Adet'
    },
    {
        id: 'mrp-6',
        sku: 'STK-0118',
        productName: 'Ağır Hizmet Koli Bandı Şeffaf (72li Koli)',
        warehouseName: 'Merkez Depo',
        supplierName: 'Marmara Ambalaj Ltd.',
        currentStock: 9,
        incomingQty: 15,
        minStock: 12,
        maxStock: 40,
        dailySalesRate: 1.2,
        leadTimeDays: 2,
        unitCost: 1420,
        unit: 'Koli',
        lastOrderedAt: '2026-12-14'
    }
];

export function evaluateReorder(item: ReorderRuleItem): ReorderCalculation {
    const rate = Math.max(0.01, item.dailySalesRate);
    const available = item.currentStock + item.incomingQty;
    const daysOfCover = Math.floor(item.currentStock / rate);
    const leadDemand = Math.ceil(rate * item.leadTimeDays);
    const reorderPoint = Math.max(item.minStock, leadDemand);

    let urgency: ReorderUrgency = 'Healthy';
    if (item.currentStock <= item.minStock * 0.5 || daysOfCover <= item.leadTimeDays) {
        urgency = item.incomingQty > 0 && available >= item.minStock ? 'Ordered' : 'Critical';
    } else if (item.currentStock <= reorderPoint) {
        urgency = item.incomingQty > 0 && available >= item.minStock ? 'Ordered' : 'Warning';
    }

    const rawNeed = item.maxStock + leadDemand - available;
    const suggestedOrderQty = urgency === 'Healthy' || urgency === 'Ordered' ? 0 : Math.max(1, Math.ceil(rawNeed));
    const estimatedOrderCost = Number((suggestedOrderQty * item.unitCost).toFixed(2));
    return { daysOfCover, suggestedOrderQty, estimatedOrderCost, urgency };
}

@Injectable({ providedIn: 'root' })
export class ReorderMrpService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/reorder-mrp`;

    private readLocal(): ReorderRuleItem[] {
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

    getAll(): Observable<ReorderRuleItem[]> {
        return this.http.get<ReorderRuleItem[]>(this.apiUrl).pipe(
            catchError(() => of(this.readLocal()))
        );
    }

    createRule(payload: Omit<ReorderRuleItem, 'id' | 'incomingQty' | 'lastOrderedAt'>): Observable<ReorderRuleItem> {
        const created: ReorderRuleItem = {
            ...payload,
            id: `mrp-${Date.now()}`,
            incomingQty: 0
        };
        return this.http.post<ReorderRuleItem>(this.apiUrl, created).pipe(
            catchError(() => {
                const next = [created, ...this.readLocal()];
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(created);
            })
        );
    }

    placePurchaseOrder(id: string, orderQty: number): Observable<ReorderRuleItem | null> {
        const qty = Math.max(1, Math.round(orderQty));
        return this.http.post<ReorderRuleItem>(`${this.apiUrl}/${id}/order`, { quantity: qty }).pipe(
            catchError(() => {
                const today = new Date().toISOString().split('T')[0];
                const next = this.readLocal().map(row =>
                    row.id === id ? { ...row, incomingQty: row.incomingQty + qty, lastOrderedAt: today } : row
                );
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(next.find(row => row.id === id) ?? null);
            })
        );
    }
}
