import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export type ShipmentStatus = 'Preparing' | 'InTransit' | 'OutForDelivery' | 'Delivered' | 'Returned';

export interface CargoShipment {
    id: string;
    shipmentNo: string;
    orderNo: string;
    customerName: string;
    city: string;
    carrier: 'Yurtiçi Kargo' | 'Aras Kargo' | 'MNG Kargo' | 'HepsiJet' | 'Horoz Lojistik' | 'Kendi Filo';
    trackingNo: string;
    desi: number;
    shippingCost: number;
    codAmount: number;
    shipDate: string;
    status: ShipmentStatus;
}

const STORAGE_KEY = 'stoknet_shipment_cargo_v2';

const SEED_SHIPMENTS: CargoShipment[] = [
    { id: 'shp-1',  shipmentNo: 'KRG-2026-801', orderNo: 'SIP-2026-412', customerName: 'Kuzey Yapı Market Ltd.',               city: 'Bursa',    carrier: 'Yurtiçi Kargo',  trackingNo: 'YK9048120394', desi: 18, shippingCost: 345,  codAmount: 0,     shipDate: '2026-12-14', status: 'OutForDelivery' },
    { id: 'shp-2',  shipmentNo: 'KRG-2026-802', orderNo: 'SIP-2026-415', customerName: 'Ege Elektrik A.Ş.',                    city: 'İzmir',    carrier: 'Horoz Lojistik', trackingNo: 'HRZ4481029',   desi: 64, shippingCost: 1280, codAmount: 18500, shipDate: '2026-12-15', status: 'InTransit' },
    { id: 'shp-3',  shipmentNo: 'KRG-2026-803', orderNo: 'SIP-2026-418', customerName: 'Mavi Teknoloji Perakende',             city: 'Ankara',   carrier: 'HepsiJet',       trackingNo: 'HJ772190441',  desi: 6,  shippingCost: 145,  codAmount: 4200,  shipDate: '2026-12-15', status: 'Preparing' },
    { id: 'shp-4',  shipmentNo: 'KRG-2026-799', orderNo: 'SIP-2026-409', customerName: 'Anadolu Hırdavat',                     city: 'Konya',    carrier: 'Aras Kargo',     trackingNo: 'AR512900412',  desi: 12, shippingCost: 260,  codAmount: 0,     shipDate: '2026-12-12', status: 'Delivered' },
    { id: 'shp-5',  shipmentNo: 'KRG-2026-804', orderNo: 'SS-2026-019',  customerName: 'Teknosa İç ve Dış Ticaret A.Ş.',      city: 'İstanbul', carrier: 'Kendi Filo',     trackingNo: 'FLO-34ERP890', desi: 45, shippingCost: 620,  codAmount: 0,     shipDate: '2026-12-15', status: 'OutForDelivery' },
    { id: 'shp-6',  shipmentNo: 'KRG-2026-805', orderNo: 'SS-2026-018',  customerName: 'Koç Sistem Bilgi ve İletişim A.Ş.',   city: 'İstanbul', carrier: 'Kendi Filo',     trackingNo: 'FLO-34SAT512', desi: 22, shippingCost: 410,  codAmount: 0,     shipDate: '2026-12-14', status: 'Delivered' },
    { id: 'shp-7',  shipmentNo: 'KRG-2026-806', orderNo: 'TY-98412044',  customerName: 'Burak Karaca (Trendyol)',              city: 'Antalya',  carrier: 'MNG Kargo',      trackingNo: 'MNG88310294',  desi: 4,  shippingCost: 98,   codAmount: 0,     shipDate: '2026-12-14', status: 'InTransit' },
    { id: 'shp-8',  shipmentNo: 'KRG-2026-807', orderNo: 'HB-55201891',  customerName: 'Selin Aksoy (Hepsiburada)',            city: 'Eskişehir',carrier: 'HepsiJet',       trackingNo: 'HJ772199821',  desi: 5,  shippingCost: 112,  codAmount: 0,     shipDate: '2026-12-13', status: 'Delivered' },
    { id: 'shp-9',  shipmentNo: 'KRG-2026-796', orderNo: 'WEB-2026-412', customerName: 'Merve Aydın (Web)',                    city: 'Kocaeli',  carrier: 'Aras Kargo',     trackingNo: 'AR512844109',  desi: 8,  shippingCost: 185,  codAmount: 0,     shipDate: '2026-12-11', status: 'Returned' },
    { id: 'shp-10', shipmentNo: 'KRG-2026-808', orderNo: 'SS-2026-017',  customerName: 'Turkcell Teknoloji A.Ş.',              city: 'İstanbul', carrier: 'Horoz Lojistik', trackingNo: 'HRZ4485910',   desi: 92, shippingCost: 1740, codAmount: 0,     shipDate: '2026-12-13', status: 'Delivered' }
];

@Injectable({ providedIn: 'root' })
export class ShipmentCargoService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/shipments`;

    private readLocal(): CargoShipment[] {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch { /* ignore */ }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_SHIPMENTS));
        return [...SEED_SHIPMENTS];
    }

    getAll(): Observable<CargoShipment[]> {
        return this.http.get<CargoShipment[]>(this.apiUrl).pipe(
            catchError(() => of(this.readLocal()))
        );
    }

    create(payload: Omit<CargoShipment, 'id' | 'shipmentNo' | 'status'>): Observable<CargoShipment> {
        const current = this.readLocal();
        const created: CargoShipment = {
            ...payload,
            id: `shp-${Date.now()}`,
            shipmentNo: `KRG-${new Date().getFullYear()}-${String(804 + current.length)}`,
            status: 'Preparing'
        };
        return this.http.post<CargoShipment>(this.apiUrl, created).pipe(
            catchError(() => {
                const next = [created, ...current];
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(created);
            })
        );
    }

    advanceStatus(id: string, status: ShipmentStatus): Observable<CargoShipment | null> {
        return this.http.patch<CargoShipment>(`${this.apiUrl}/${id}/status`, { status }).pipe(
            catchError(() => {
                const next = this.readLocal().map(row => row.id === id ? { ...row, status } : row);
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(next.find(row => row.id === id) ?? null);
            })
        );
    }
}
