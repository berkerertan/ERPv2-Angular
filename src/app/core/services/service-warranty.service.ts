import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { ServiceStage, ServiceTicket } from '../models/service-warranty.model';

const STORAGE_KEY = 'stoknet_service_tickets_v1';

const SEED_TICKETS: ServiceTicket[] = [
    {
        id: 'srv-1',
        ticketNo: 'SRV-2026-0312',
        customerName: 'Anadolu Teknik A.Ş.',
        phone: '+90 212 444 01 90',
        productName: 'Endüstriyel Matkap Seti 18V',
        serialNo: 'SN-104212',
        underWarranty: true,
        warrantyExpiry: '2028-04-15',
        issueDescription: 'Şarj ünitesi akım kesiyor, batarya dolum LED\'i yanmıyor.',
        technicianName: 'Emre Yılmaz',
        receivedDate: '2026-12-13',
        partsCost: 0,
        laborCost: 0,
        stage: 'Diagnosing'
    },
    {
        id: 'srv-2',
        ticketNo: 'SRV-2026-0311',
        customerName: 'Kuzey Lojistik Ltd.',
        phone: '+90 312 310 22 40',
        productName: 'Zebra ZD220 Barkod Yazıcı',
        serialNo: 'ZD220-44120',
        underWarranty: false,
        warrantyExpiry: '2025-11-01',
        issueDescription: 'Termal yazıcı kafa çizik basıyor — kafa değişimi gerekli.',
        technicianName: 'Selim Arslan',
        receivedDate: '2026-12-11',
        partsCost: 2450,
        laborCost: 650,
        stage: 'WaitingPart'
    },
    {
        id: 'srv-3',
        ticketNo: 'SRV-2026-0309',
        customerName: 'Marmara Yapı Market',
        phone: '+90 216 555 20 10',
        productName: 'LED Panel Sürücü 40W (10 Adet)',
        serialNo: 'LOT-2026-M310',
        underWarranty: true,
        warrantyExpiry: '2028-10-15',
        issueDescription: 'Voltaj dalgalanması sonrası 2 sürücü değişti, test edildi.',
        technicianName: 'Emre Yılmaz',
        receivedDate: '2026-12-08',
        partsCost: 0,
        laborCost: 0,
        stage: 'Repaired'
    }
];

@Injectable({ providedIn: 'root' })
export class ServiceWarrantyService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/service-tickets`;

    private readLocal(): ServiceTicket[] {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) return JSON.parse(raw);
        } catch { /* ignore */ }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_TICKETS));
        return [...SEED_TICKETS];
    }

    getAll(): Observable<ServiceTicket[]> {
        return this.http.get<ServiceTicket[]>(this.apiUrl).pipe(
            catchError(() => of(this.readLocal()))
        );
    }

    create(payload: Omit<ServiceTicket, 'id' | 'ticketNo'>): Observable<ServiceTicket> {
        const current = this.readLocal();
        const created: ServiceTicket = {
            ...payload,
            id: `srv-${Date.now()}`,
            ticketNo: `SRV-${new Date().getFullYear()}-${String(313 + current.length).padStart(4, '0')}`
        };
        return this.http.post<ServiceTicket>(this.apiUrl, created).pipe(
            catchError(() => {
                const next = [created, ...current];
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(created);
            })
        );
    }

    updateStage(id: string, stage: ServiceStage): Observable<ServiceTicket | null> {
        return this.http.patch<ServiceTicket>(`${this.apiUrl}/${id}/stage`, { stage }).pipe(
            catchError(() => {
                const updated = this.readLocal().map(t => t.id === id ? { ...t, stage } : t);
                localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
                return of(updated.find(t => t.id === id) ?? null);
            })
        );
    }
}
