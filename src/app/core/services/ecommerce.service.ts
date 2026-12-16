import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { MarketplaceOrder, MarketplaceOrderStatus, ReturnRequest, ReturnStatus } from '../models/ecommerce.model';

const ORDERS_KEY = 'stoknet_ecom_orders_v2';
const RETURNS_KEY = 'stoknet_ecom_returns_v2';

const SEED_ORDERS: MarketplaceOrder[] = [
    {
        id: 'ec-1', orderNo: 'TY-98412044', channel: 'Trendyol', customerName: 'Burak Karaca', orderDate: '2026-12-14',
        itemCount: 3, grossAmount: 4250, commissionRate: 18, netPayout: 3485, cargoCompany: 'Trendyol Express', trackingCode: 'TEX774829104', status: 'New', invoiceCreated: false
    },
    {
        id: 'ec-2', orderNo: 'HB-55201891', channel: 'Hepsiburada', customerName: 'Selin Aksoy', orderDate: '2026-12-14',
        itemCount: 1, grossAmount: 3890, commissionRate: 15, netPayout: 3306, cargoCompany: 'HepsiJet', trackingCode: 'HJT229018412', status: 'Preparing', invoiceCreated: true
    },
    {
        id: 'ec-3', orderNo: 'N11-3019442', channel: 'N11', customerName: 'Kaan Özkan', orderDate: '2026-12-13',
        itemCount: 4, grossAmount: 6120, commissionRate: 12, netPayout: 5385, cargoCompany: 'Yurtiçi Kargo', trackingCode: 'YK991044821', status: 'Shipped', invoiceCreated: true
    },
    {
        id: 'ec-4', orderNo: 'WEB-2026-412', channel: 'Web', customerName: 'Merve Aydın', orderDate: '2026-12-12',
        itemCount: 2, grossAmount: 2480, commissionRate: 2.5, netPayout: 2418, cargoCompany: 'Aras Kargo', trackingCode: 'ARS55410982', status: 'ReturnRequested', invoiceCreated: true
    },
    {
        id: 'ec-5', orderNo: 'N11-3024992', channel: 'N11', customerName: 'Tolga Demirci', orderDate: '2026-12-15',
        itemCount: 2, grossAmount: 16998, commissionRate: 14, netPayout: 14618, cargoCompany: 'Kolay Gelsin', trackingCode: 'KLG88412091', status: 'New', invoiceCreated: false
    },
    {
        id: 'ec-6', orderNo: 'TY-98415902', channel: 'Trendyol', customerName: 'Elif Şimşek', orderDate: '2026-12-15',
        itemCount: 1, grossAmount: 13500, commissionRate: 16, netPayout: 11340, cargoCompany: 'Trendyol Express', trackingCode: 'TEX774899310', status: 'Preparing', invoiceCreated: true
    },
    {
        id: 'ec-7', orderNo: 'HB-55204410', channel: 'Hepsiburada', customerName: 'Caner Yıldırım', orderDate: '2026-12-13',
        itemCount: 2, grossAmount: 9498, commissionRate: 15, netPayout: 8073, cargoCompany: 'HepsiJet', trackingCode: 'HJT229055182', status: 'Delivered', invoiceCreated: true
    },
    {
        id: 'ec-8', orderNo: 'WEB-2026-419', channel: 'Web', customerName: 'Zeynep Koçak', orderDate: '2026-12-14',
        itemCount: 3, grossAmount: 21490, commissionRate: 2.5, netPayout: 20953, cargoCompany: 'Yurtiçi Kargo', trackingCode: 'YK991088412', status: 'Shipped', invoiceCreated: true
    },
    {
        id: 'ec-9', orderNo: 'TY-98408120', channel: 'Trendyol', customerName: 'Oğuzhan Arı', orderDate: '2026-12-11',
        itemCount: 1, grossAmount: 7499, commissionRate: 18, netPayout: 6149, cargoCompany: 'MNG Kargo', trackingCode: 'MNG44102938', status: 'Delivered', invoiceCreated: true
    },
    {
        id: 'ec-10', orderNo: 'HB-55197710', channel: 'Hepsiburada', customerName: 'Dilara Çetin', orderDate: '2026-12-10',
        itemCount: 2, grossAmount: 11998, commissionRate: 14, netPayout: 10318, cargoCompany: 'HepsiJet', trackingCode: 'HJT228901944', status: 'Delivered', invoiceCreated: true
    }
];

const SEED_RETURNS: ReturnRequest[] = [
    {
        id: 'ret-1', returnNo: 'IAD-2026-019', orderNo: 'WEB-2026-412', channel: 'Web', customerName: 'Merve Aydın',
        productName: 'Akrilik Dış Cephe Boyası 15L', reason: 'Yanlış renk tonu siparişi', refundAmount: 1240, requestDate: '2026-12-14', status: 'Pending', stockRestored: false
    },
    {
        id: 'ret-2', returnNo: 'IAD-2026-018', orderNo: 'TY-98409911', channel: 'Trendyol', customerName: 'Hakan Güneş',
        productName: 'LED Panel 60x60 40W', reason: 'Kargo hasarlı teslimat', refundAmount: 840, requestDate: '2026-12-11', status: 'Refunded', stockRestored: true, expenseVoucherNo: 'EGP20260000412'
    },
    {
        id: 'ret-3', returnNo: 'IAD-2026-020', orderNo: 'TY-98410455', channel: 'Trendyol', customerName: 'Sinem Polat',
        productName: 'Sony WH-1000XM5 ANC Kulaklık', reason: 'Cayma hakkı — kutu açılmamış', refundAmount: 8500, requestDate: '2026-12-15', status: 'Pending', stockRestored: false
    },
    {
        id: 'ret-4', returnNo: 'IAD-2026-017', orderNo: 'HB-55198220', channel: 'Hepsiburada', customerName: 'Emrah Kurt',
        productName: 'Logitech MX Keys S Klavye', reason: 'Türkçe Q düzen beklentisi', refundAmount: 1999, requestDate: '2026-12-09', status: 'Approved', stockRestored: true
    },
    {
        id: 'ret-5', returnNo: 'IAD-2026-016', orderNo: 'N11-3018110', channel: 'N11', customerName: 'Murat Akın',
        productName: 'JBL Charge 5 Hoparlör', reason: 'Farklı renk talep edildi', refundAmount: 2499, requestDate: '2026-12-08', status: 'Refunded', stockRestored: true, expenseVoucherNo: 'EGP20260000398'
    },
    {
        id: 'ret-6', returnNo: 'IAD-2026-015', orderNo: 'WEB-2026-398', channel: 'Web', customerName: 'Pınar Özdemir',
        productName: 'Philips Tam Otomatik Kahve Makinesi', reason: 'Kullanıcı hatası — garanti dışı', refundAmount: 5999, requestDate: '2026-12-06', status: 'Rejected', stockRestored: false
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
