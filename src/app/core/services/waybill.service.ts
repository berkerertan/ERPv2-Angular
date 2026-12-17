import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { Waybill, WaybillStatus } from '../models/waybill.model';

const STORAGE_KEY = 'multifo_waybills_v2';

const SEED_WAYBILLS: Waybill[] = [
    {
        id: 'wb-1001', waybillNo: 'IRS202600000142', direction: 'Sales', status: 'Delivered', cariName: 'Anadolu Teknik A.Ş.',
        warehouseName: 'Merkez Depo', dispatchDate: '2026-12-13', carrierName: 'Yurtiçi Lojistik', vehiclePlate: '34 KOB 418', driverName: 'Mehmet Kaya',
        isEWaybill: true, linkedOrderNo: 'SIP-2026-0841', notes: 'Müşteri deposuna eksiksiz teslim edildi. Faturalandırılmayı bekliyor.',
        items: [
            { productName: 'Endüstriyel Matkap Seti 18V', sku: 'SKU-1042', quantity: 12, unit: 'Adet', unitPrice: 3890 },
            { productName: 'Akrilik Dış Cephe Boyası 15L', sku: 'SKU-4012', quantity: 25, unit: 'Kova', unitPrice: 1240 }
        ],
        totalAmount: 77680
    },
    {
        id: 'wb-1002', waybillNo: 'IRS202600000141', direction: 'Purchase', status: 'Dispatched', cariName: 'Özdemir Hırdavat Tedarik',
        warehouseName: 'Merkez Depo', dispatchDate: '2026-12-14', carrierName: 'Kendi Aracı', vehiclePlate: '06 HIR 902', driverName: 'Ali Demir',
        isEWaybill: true, linkedOrderNo: 'SA-2026-0109', notes: 'Yolda — saat 15:30 mal kabul planlandı.',
        items: [{ productName: 'Bakır Kablo 3x2.5mm 100m', sku: 'SKU-1189', quantity: 30, unit: 'Top', unitPrice: 1650 }],
        totalAmount: 49500
    },
    {
        id: 'wb-1003', waybillNo: 'IRS202600000139', direction: 'Sales', status: 'Invoiced', cariName: 'Kuzey Lojistik Ltd.',
        warehouseName: 'Ankara Şube Deposu', dispatchDate: '2026-12-11', carrierName: 'MNG Kurumsal', vehiclePlate: '06 LOJ 215', driverName: 'Serkan Yıldız',
        isEWaybill: true, linkedOrderNo: 'SIP-2026-0840', linkedInvoiceNo: 'GIB202600000902',
        items: [{ productName: 'LED Panel 60x60 40W', sku: 'SKU-9021', quantity: 60, unit: 'Adet', unitPrice: 420 }],
        totalAmount: 25200
    },
    {
        id: 'wb-1004', waybillNo: 'TRF202600000028', direction: 'Transfer', status: 'Draft', cariName: 'Depolar Arası Transfer',
        warehouseName: 'Merkez Depo → İzmir Depo', dispatchDate: '2026-12-14', carrierName: 'Şirket Filosu', vehiclePlate: '35 STK 004', driverName: 'Hasan Çelik',
        isEWaybill: false, notes: 'Haftalık şube stok takviyesi',
        items: [{ productName: 'Pirinç Küresel Vana 1/2', sku: 'SKU-3304', quantity: 80, unit: 'Adet', unitPrice: 210 }],
        totalAmount: 16800
    },
    {
        id: 'wb-1005', waybillNo: 'IRS202600000143', direction: 'Sales', status: 'Dispatched', cariName: 'Teknosa İç ve Dış Ticaret A.Ş.',
        warehouseName: 'Merkez Depo', dispatchDate: '2026-12-15', carrierName: 'Şirket Filosu', vehiclePlate: '34 ERP 890', driverName: 'Okan Aydın',
        isEWaybill: true, linkedOrderNo: 'SS-2026-019', notes: 'Kağıthane ana depo randevulu teslimat',
        items: [
            { productName: 'Apple iPhone 15 Pro 256GB', sku: 'PHN-001', quantity: 5, unit: 'Adet', unitPrice: 59999 },
            { productName: 'Samsung Galaxy Watch 6 Classic', sku: 'SAT-001', quantity: 10, unit: 'Adet', unitPrice: 7499 }
        ],
        totalAmount: 374985
    },
    {
        id: 'wb-1006', waybillNo: 'IRS202600000138', direction: 'Sales', status: 'Invoiced', cariName: 'Media Markt Turkey A.Ş.',
        warehouseName: 'Kadıköy Şube Deposu', dispatchDate: '2026-12-10', carrierName: 'Horoz Lojistik', vehiclePlate: '34 HRZ 551', driverName: 'Kemal Öz',
        isEWaybill: true, linkedOrderNo: 'SS-2026-010', linkedInvoiceNo: 'EF2026000002',
        items: [{ productName: 'Samsung 65" Neo QLED 4K QN90C', sku: 'TV-001', quantity: 6, unit: 'Adet', unitPrice: 27500 }],
        totalAmount: 165000
    },
    {
        id: 'wb-1007', waybillNo: 'IRS202600000137', direction: 'Purchase', status: 'Delivered', cariName: 'Samsung Electronics Türkiye Ltd. Şti.',
        warehouseName: 'Merkez Depo', dispatchDate: '2026-12-09', carrierName: 'Ekol Lojistik', vehiclePlate: '34 EKL 772', driverName: 'Fatih Arı',
        isEWaybill: true, linkedOrderNo: 'AS-2026-012', notes: 'Kalite kontrol onaylı mal kabul yapıldı',
        items: [{ productName: 'Samsung Galaxy S24 Ultra 512GB', sku: 'PHN-002', quantity: 15, unit: 'Adet', unitPrice: 38000 }],
        totalAmount: 570000
    },
    {
        id: 'wb-1008', waybillNo: 'IRS202600000135', direction: 'Sales', status: 'Delivered', cariName: 'Koç Sistem Bilgi ve İletişim A.Ş.',
        warehouseName: 'Merkez Depo', dispatchDate: '2026-12-12', carrierName: 'Şirket Filosu', vehiclePlate: '34 SAT 512', driverName: 'Mert Demir',
        isEWaybill: true, linkedOrderNo: 'SS-2026-018', notes: 'IT birimine seri no tutanağı ile teslim edildi',
        items: [{ productName: 'Apple MacBook Pro M3 14" 512GB', sku: 'LPT-001', quantity: 4, unit: 'Adet', unitPrice: 79999 }],
        totalAmount: 319996
    },
    {
        id: 'wb-1009', waybillNo: 'IRS202600000134', direction: 'Sales', status: 'Invoiced', cariName: 'Turkcell Teknoloji A.Ş.',
        warehouseName: 'Merkez Depo', dispatchDate: '2026-12-08', carrierName: 'Aras Kurumsal', vehiclePlate: '34 ARS 208', driverName: 'Yusuf Tan',
        isEWaybill: true, linkedOrderNo: 'SS-2026-017', linkedInvoiceNo: 'EF2026000004',
        items: [{ productName: 'Apple iPad Pro 13" M2 WiFi 256GB', sku: 'TAB-001', quantity: 8, unit: 'Adet', unitPrice: 39999 }],
        totalAmount: 319992
    },
    {
        id: 'wb-1010', waybillNo: 'TRF202600000029', direction: 'Transfer', status: 'Dispatched', cariName: 'Depolar Arası Transfer',
        warehouseName: 'Merkez Depo → Ankara Depo', dispatchDate: '2026-12-15', carrierName: 'Şirket Filosu', vehiclePlate: '06 LOJ 215', driverName: 'Serkan Yıldız',
        isEWaybill: true, notes: 'Ankara kurumsal proje sevkiyat stoku',
        items: [{ productName: 'Dell XPS 15 9530 i7 32GB', sku: 'LPT-002', quantity: 5, unit: 'Adet', unitPrice: 55000 }],
        totalAmount: 275000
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
