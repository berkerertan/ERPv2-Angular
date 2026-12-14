import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { Waybill, WaybillStatus } from '../models/waybill.model';

const STORAGE_KEY = 'stoknet_waybills_v1';

const SEED_WAYBILLS: Waybill[] = [
    {
        id: 'wb-1001',
        waybillNo: 'IRS202600000142',
        direction: 'Sales',
        status: 'Delivered',
        cariName: 'Anadolu Teknik A.Ş.',
        warehouseName: 'Merkez Depo',
        dispatchDate: '2026-12-13',
        carrierName: 'Yurtiçi Lojistik',
        vehiclePlate: '34 KOB 418',
        driverName: 'Mehmet Kaya',
        isEWaybill: true,
        linkedOrderNo: 'SIP-2026-0841',
        notes: 'Müşteri deposuna eksiksiz teslim edildi. Faturalandırılmayı bekliyor.',
        items: [
            { productName: 'Endüstriyel Matkap Seti 18V', sku: 'SKU-1042', quantity: 12, unit: 'Adet', unitPrice: 3890 },
            { productName: 'Akrilik Dış Cephe Boyası 15L', sku: 'SKU-4012', quantity: 25, unit: 'Kova', unitPrice: 1240 }
        ],
        totalAmount: 77680
    },
    {
        id: 'wb-1002',
        waybillNo: 'IRS202600000141',
        direction: 'Purchase',
        status: 'Dispatched',
        cariName: 'Özdemir Hırdavat Tedarik',
        warehouseName: 'Merkez Depo',
        dispatchDate: '2026-12-14',
        carrierName: 'Kendi Aracı',
        vehiclePlate: '06 HIR 902',
        driverName: 'Ali Demir',
        isEWaybill: true,
        linkedOrderNo: 'SA-2026-0109',
        notes: 'Yolda — saat 15:30 mal kabul planlandı.',
        items: [
            { productName: 'Bakır Kablo 3x2.5mm 100m', sku: 'SKU-1189', quantity: 30, unit: 'Top', unitPrice: 1650 }
        ],
        totalAmount: 49500
    },
    {
        id: 'wb-1003',
        waybillNo: 'IRS202600000139',
        direction: 'Sales',
        status: 'Invoiced',
        cariName: 'Kuzey Lojistik Ltd.',
        warehouseName: 'Ankara Şube Deposu',
        dispatchDate: '2026-12-11',
        carrierName: 'MNG Kurumsal',
        vehiclePlate: '06 LOJ 215',
        driverName: 'Serkan Yıldız',
        isEWaybill: true,
        linkedOrderNo: 'SIP-2026-0840',
        linkedInvoiceNo: 'GIB202600000902',
        items: [
            { productName: 'LED Panel 60x60 40W', sku: 'SKU-9021', quantity: 60, unit: 'Adet', unitPrice: 420 }
        ],
        totalAmount: 25200
    },
    {
        id: 'wb-1004',
        waybillNo: 'TRF202600000028',
        direction: 'Transfer',
        status: 'Draft',
        cariName: 'Depolar Arası Transfer',
        warehouseName: 'Merkez Depo → İzmir Depo',
        dispatchDate: '2026-12-14',
        carrierName: 'Şirket Filosu',
        vehiclePlate: '35 STK 004',
        driverName: 'Hasan Çelik',
        isEWaybill: false,
        notes: 'Haftalık şube stok takviyesi',
        items: [
            { productName: 'Pirinç Küresel Vana 1/2', sku: 'SKU-3304', quantity: 80, unit: 'Adet', unitPrice: 210 }
        ],
        totalAmount: 16800
    }
];

@Injectable({ providedIn: 'root' })
export class WaybillService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/waybills`;

    private readLocal(): Waybill[] {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch { /* ignore */ }
        this.saveLocal(SEED_WAYBILLS);
        return [...SEED_WAYBILLS];
    }

    private saveLocal(items: Waybill[]): void {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
        } catch { /* ignore */ }
    }

    getAll(): Observable<Waybill[]> {
        return this.http.get<Waybill[]>(this.apiUrl).pipe(
            tap(items => this.saveLocal(items)),
            catchError(() => of(this.readLocal()))
        );
    }

    create(payload: Omit<Waybill, 'id' | 'waybillNo' | 'totalAmount'>): Observable<Waybill> {
        const current = this.readLocal();
        const totalAmount = payload.items.reduce((s, i) => s + (i.quantity * i.unitPrice), 0);
        const prefix = payload.direction === 'Transfer' ? 'TRF' : 'IRS';
        const seq = String(143 + current.length).padStart(9, '0');
        const created: Waybill = {
            ...payload,
            id: `wb-${Date.now()}`,
            waybillNo: `${prefix}${new Date().getFullYear()}${seq}`,
            totalAmount
        };

        return this.http.post<Waybill>(this.apiUrl, created).pipe(
            catchError(() => {
                const next = [created, ...current];
                this.saveLocal(next);
                return of(created);
            })
        );
    }

    updateStatus(id: string, status: WaybillStatus, linkedInvoiceNo?: string): Observable<Waybill | null> {
        return this.http.patch<Waybill>(`${this.apiUrl}/${id}/status`, { status, linkedInvoiceNo }).pipe(
            catchError(() => {
                const list = this.readLocal();
                const updated = list.map(w => w.id === id ? { ...w, status, linkedInvoiceNo: linkedInvoiceNo ?? w.linkedInvoiceNo } : w);
                this.saveLocal(updated);
                return of(updated.find(w => w.id === id) ?? null);
            })
        );
    }

    convertToInvoice(id: string): Observable<{ invoiceNo: string }> {
        const invoiceNo = `GIB${new Date().getFullYear()}${String(Math.floor(100000 + Math.random() * 899999))}`;
        return this.http.post<{ invoiceNo: string }>(`${this.apiUrl}/${id}/convert-invoice`, {}).pipe(
            catchError(() => {
                const list = this.readLocal();
                const updated = list.map(w => w.id === id ? { ...w, status: 'Invoiced' as WaybillStatus, linkedInvoiceNo: invoiceNo } : w);
                this.saveLocal(updated);
                return of({ invoiceNo });
            })
        );
    }

    delete(id: string): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/${id}`).pipe(
            catchError(() => {
                const list = this.readLocal().filter(w => w.id !== id);
                this.saveLocal(list);
                return of(void 0);
            })
        );
    }
}
