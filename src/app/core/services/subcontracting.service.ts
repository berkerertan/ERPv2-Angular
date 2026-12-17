import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export type SubcontractStatus = 'MaterialsSent' | 'InWorkshop' | 'PartialReturn' | 'Completed';

export interface SubcontractOrder {
    id: string;
    orderNo: string;
    workshopName: string;
    processType: 'Elektrostatik Boya' | 'CNC Lazer Kesim' | 'Dikim / Konfeksiyon' | 'Montaj & Paketleme' | 'Galvaniz Kaplama';
    rawMaterialSummary: string;
    outputProduct: string;
    plannedQty: number;
    receivedQty: number;
    laborUnitCost: number;
    expectedReturnDate: string;
    status: SubcontractStatus;
}

const STORAGE_KEY = 'multifo_subcontracting_v2';

const SEED_ORDERS: SubcontractOrder[] = [
    { id: 'sub-1', orderNo: 'FSN-2026-601', workshopName: 'Yıldız Elektrostatik Boya Atölyesi', processType: 'Elektrostatik Boya', rawMaterialSummary: 'Ham Sac Pano Gövdesi (120 ad) + RAL7035 Toz Boya', outputProduct: 'Boyalı Pano Gövdesi 60x80',          plannedQty: 120, receivedQty: 60,  laborUnitCost: 145, expectedReturnDate: '2026-12-18', status: 'PartialReturn' },
    { id: 'sub-2', orderNo: 'FSN-2026-602', workshopName: 'Marmara CNC Lazer Ltd.',             processType: 'CNC Lazer Kesim',    rawMaterialSummary: '2mm DKP Sac Levha (40 plaka)',                     outputProduct: 'Montaj Braketi Tip-B',               plannedQty: 800, receivedQty: 0,   laborUnitCost: 22,  expectedReturnDate: '2026-12-19', status: 'InWorkshop' },
    { id: 'sub-3', orderNo: 'FSN-2026-603', workshopName: 'Ege Galvaniz Sanayi',                processType: 'Galvaniz Kaplama',   rawMaterialSummary: 'Ağır Yük Raf Traversi (200 ad)',                   outputProduct: 'Sıcak Daldırma Galvaniz Travers',    plannedQty: 200, receivedQty: 0,   laborUnitCost: 95,  expectedReturnDate: '2026-12-22', status: 'MaterialsSent' },
    { id: 'sub-4', orderNo: 'FSN-2026-598', workshopName: 'Anadolu Paketleme Fason',            processType: 'Montaj & Paketleme', rawMaterialSummary: 'LED Sürücü + Alüminyum Gövde (300 set)',           outputProduct: 'Kutu Hazır 100W Projektör',          plannedQty: 300, receivedQty: 300, laborUnitCost: 38,  expectedReturnDate: '2026-12-11', status: 'Completed' },
    { id: 'sub-5', orderNo: 'FSN-2026-604', workshopName: 'İkitelli Metal İşleme A.Ş.',         processType: 'CNC Lazer Kesim',    rawMaterialSummary: '3mm Alüminyum Levha (25 plaka)',                   outputProduct: 'EV Şarj İstasyonu Ön Paneli',        plannedQty: 150, receivedQty: 90,  laborUnitCost: 110, expectedReturnDate: '2026-12-20', status: 'PartialReturn' },
    { id: 'sub-6', orderNo: 'FSN-2026-605', workshopName: 'Kuzey Tekstil İş Elbiseleri',        processType: 'Dikim / Konfeksiyon',rawMaterialSummary: 'Reflektör Şerit + Su Geçirmez Kumaş (400m)',       outputProduct: 'İş Güvenliği Montu Reflektörlü',     plannedQty: 220, receivedQty: 0,   laborUnitCost: 215, expectedReturnDate: '2026-12-26', status: 'InWorkshop' },
    { id: 'sub-7', orderNo: 'FSN-2026-596', workshopName: 'Yıldız Elektrostatik Boya Atölyesi', processType: 'Elektrostatik Boya', rawMaterialSummary: 'UPS Metal Kasa (80 ad) + Mat Siyah Boya',          outputProduct: 'Statik Boyalı 3kVA UPS Kasası',      plannedQty: 80,  receivedQty: 80,  laborUnitCost: 125, expectedReturnDate: '2026-12-09', status: 'Completed' },
    { id: 'sub-8', orderNo: 'FSN-2026-606', workshopName: 'Anadolu Paketleme Fason',            processType: 'Montaj & Paketleme', rawMaterialSummary: 'Kablo Demeti + Konnektör + Etiket (500 set)',      outputProduct: 'Barkodlu Kablo Demeti Seti 5m',      plannedQty: 500, receivedQty: 0,   laborUnitCost: 26,  expectedReturnDate: '2026-12-23', status: 'MaterialsSent' }
];

@Injectable({ providedIn: 'root' })
export class SubcontractingService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/subcontracting`;

    private readLocal(): SubcontractOrder[] {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch { /* ignore */ }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_ORDERS));
        return [...SEED_ORDERS];
    }

    getAll(): Observable<SubcontractOrder[]> {
        return this.http.get<SubcontractOrder[]>(this.apiUrl).pipe(catchError(() => of(this.readLocal())));
    }

    create(payload: Omit<SubcontractOrder, 'id' | 'orderNo' | 'receivedQty' | 'status'>): Observable<SubcontractOrder> {
        const current = this.readLocal();
        const created: SubcontractOrder = {
            ...payload,
            id: `sub-${Date.now()}`,
            orderNo: `FSN-${new Date().getFullYear()}-${String(604 + current.length)}`,
            receivedQty: 0,
            status: 'MaterialsSent'
        };
        return this.http.post<SubcontractOrder>(this.apiUrl, created).pipe(
            catchError(() => {
                const next = [created, ...current];
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(created);
            })
        );
    }

    receiveDelivery(id: string, qty: number): Observable<SubcontractOrder | null> {
        const add = Math.max(1, Math.round(qty));
        return this.http.post<SubcontractOrder>(`${this.apiUrl}/${id}/receive`, { quantity: add }).pipe(
            catchError(() => {
                const next = this.readLocal().map(row => {
                    if (row.id !== id) return row;
                    const receivedQty = Math.min(row.plannedQty, row.receivedQty + add);
                    const status: SubcontractStatus = receivedQty >= row.plannedQty ? 'Completed' : 'PartialReturn';
                    return { ...row, receivedQty, status };
                });
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(next.find(r => r.id === id) ?? null);
            })
        );
    }
}
