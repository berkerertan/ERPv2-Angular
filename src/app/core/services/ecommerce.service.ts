import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { MarketplaceOrder, MarketplaceOrderStatus, ReturnRequest, ReturnStatus } from '../models/ecommerce.model';

const ORDERS_KEY = 'stoknet_ecom_orders_v1';
const RETURNS_KEY = 'stoknet_ecom_returns_v1';

const SEED_ORDERS: MarketplaceOrder[] = [
    {
        id: 'ec-1',
        orderNo: 'TY-98412044',
        channel: 'Trendyol',
        customerName: 'Burak Karaca',
        orderDate: '2026-12-14',
        itemCount: 3,
        grossAmount: 4250,
        commissionRate: 18,
        netPayout: 3485,
        cargoCompany: 'Trendyol Express',
        trackingCode: 'TEX774829104',
        status: 'New',
        invoiceCreated: false
    },
    {
        id: 'ec-2',
        orderNo: 'HB-55201891',
        channel: 'Hepsiburada',
        customerName: 'Selin Aksoy',
        orderDate: '2026-12-14',
        itemCount: 1,
        grossAmount: 3890,
        commissionRate: 15,
        netPayout: 3306,
        cargoCompany: 'HepsiJet',
        trackingCode: 'HJT229018412',
        status: 'Preparing',
        invoiceCreated: true
    },
    {
        id: 'ec-3',
        orderNo: 'N11-3019442',
        channel: 'N11',
        customerName: 'Kaan Özkan',
        orderDate: '2026-12-13',
        itemCount: 4,
        grossAmount: 6120,
        commissionRate: 12,
        netPayout: 5385,
        cargoCompany: 'Yurtiçi Kargo',
        trackingCode: 'YK991044821',
        status: 'Shipped',
        invoiceCreated: true
    },
    {
        id: 'ec-4',
        orderNo: 'WEB-2026-412',
        channel: 'Web',
        customerName: 'Merve Aydın',
        orderDate: '2026-12-12',
        itemCount: 2,
        grossAmount: 2480,
        commissionRate: 2.5,
        netPayout: 2418,
        cargoCompany: 'Aras Kargo',
        trackingCode: 'ARS55410982',
        status: 'ReturnRequested',
        invoiceCreated: true
    }
];

const SEED_RETURNS: ReturnRequest[] = [
    {
        id: 'ret-1',
        returnNo: 'IAD-2026-019',
        orderNo: 'WEB-2026-412',
        channel: 'Web',
        customerName: 'Merve Aydın',
        productName: 'Akrilik Dış Cephe Boyası 15L',
        reason: 'Yanlış renk tonu siparişi',
        refundAmount: 1240,
        requestDate: '2026-12-14',
        status: 'Pending',
        stockRestored: false
    },
    {
        id: 'ret-2',
        returnNo: 'IAD-2026-018',
        orderNo: 'TY-98409911',
        channel: 'Trendyol',
        customerName: 'Hakan Güneş',
        productName: 'LED Panel 60x60 40W',
        reason: 'Kargo hasarlı teslimat',
        refundAmount: 840,
        requestDate: '2026-12-11',
        status: 'Refunded',
        stockRestored: true,
        expenseVoucherNo: 'EGP20260000412'
    }
];

@Injectable({ providedIn: 'root' })
export class EcommerceService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/ecommerce`;

    private readOrders(): MarketplaceOrder[] {
        try {
            const raw = localStorage.getItem(ORDERS_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch { /* ignore */ }
        localStorage.setItem(ORDERS_KEY, JSON.stringify(SEED_ORDERS));
        return [...SEED_ORDERS];
    }

    private readReturns(): ReturnRequest[] {
        try {
            const raw = localStorage.getItem(RETURNS_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch { /* ignore */ }
        localStorage.setItem(RETURNS_KEY, JSON.stringify(SEED_RETURNS));
        return [...SEED_RETURNS];
    }

    getOrders(): Observable<MarketplaceOrder[]> {
        return this.http.get<MarketplaceOrder[]>(`${this.apiUrl}/orders`).pipe(
            tap(items => localStorage.setItem(ORDERS_KEY, JSON.stringify(items))),
            catchError(() => of(this.readOrders()))
        );
    }

    getReturns(): Observable<ReturnRequest[]> {
        return this.http.get<ReturnRequest[]>(`${this.apiUrl}/returns`).pipe(
            tap(items => localStorage.setItem(RETURNS_KEY, JSON.stringify(items))),
            catchError(() => of(this.readReturns()))
        );
    }

    updateOrder(id: string, patch: Partial<MarketplaceOrder>): Observable<MarketplaceOrder | null> {
        return this.http.patch<MarketplaceOrder>(`${this.apiUrl}/orders/${id}`, patch).pipe(
            catchError(() => {
                const updated = this.readOrders().map(o => o.id === id ? { ...o, ...patch } : o);
                localStorage.setItem(ORDERS_KEY, JSON.stringify(updated));
                return of(updated.find(o => o.id === id) ?? null);
            })
        );
    }

    processReturn(id: string, status: ReturnStatus): Observable<ReturnRequest | null> {
        const voucher = status === 'Refunded'
            ? `EGP${new Date().getFullYear()}${String(Math.floor(100000 + Math.random() * 899999))}`
            : undefined;
        return this.http.patch<ReturnRequest>(`${this.apiUrl}/returns/${id}`, { status }).pipe(
            catchError(() => {
                const updated = this.readReturns().map(r => r.id === id ? {
                    ...r,
                    status,
                    stockRestored: status === 'Approved' || status === 'Refunded' ? true : r.stockRestored,
                    expenseVoucherNo: voucher ?? r.expenseVoucherNo
                } : r);
                localStorage.setItem(RETURNS_KEY, JSON.stringify(updated));
                return of(updated.find(r => r.id === id) ?? null);
            })
        );
    }

    syncNow(): Observable<{ syncedOrders: number; syncedStock: number }> {
        return this.http.post<{ syncedOrders: number; syncedStock: number }>(`${this.apiUrl}/sync`, {}).pipe(
            catchError(() => of({ syncedOrders: this.readOrders().length, syncedStock: 148 }))
        );
    }
}
