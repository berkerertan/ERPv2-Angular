import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { ServiceStage, ServiceTicket } from '../models/service-warranty.model';

const STORAGE_KEY = 'multifo_service_tickets_v2';

const SEED_TICKETS: ServiceTicket[] = [
    {
        id: 'srv-1', ticketNo: 'SRV-2026-0312', customerName: 'Anadolu Teknik A.Ş.', phone: '+90 212 444 01 90',
        productName: 'Endüstriyel Matkap Seti 18V', serialNo: 'SN-104212', underWarranty: true, warrantyExpiry: '2028-04-15',
        issueDescription: 'Şarj ünitesi akım kesiyor, batarya dolum LED\'i yanmıyor.', technicianName: 'Emre Yılmaz', receivedDate: '2026-12-13', partsCost: 0, laborCost: 0, stage: 'Diagnosing'
    },
    {
        id: 'srv-2', ticketNo: 'SRV-2026-0311', customerName: 'Kuzey Lojistik Ltd.', phone: '+90 312 310 22 40',
        productName: 'Zebra ZD220 Barkod Yazıcı', serialNo: 'ZD220-44120', underWarranty: false, warrantyExpiry: '2025-11-01',
        issueDescription: 'Termal yazıcı kafa çizik basıyor — kafa değişimi gerekli.', technicianName: 'Selim Arslan', receivedDate: '2026-12-11', partsCost: 2450, laborCost: 650, stage: 'WaitingPart'
    },
    {
        id: 'srv-3', ticketNo: 'SRV-2026-0309', customerName: 'Marmara Yapı Market', phone: '+90 216 555 20 10',
        productName: 'LED Panel Sürücü 40W (10 Adet)', serialNo: 'LOT-2026-M310', underWarranty: true, warrantyExpiry: '2028-10-15',
        issueDescription: 'Voltaj dalgalanması sonrası 2 sürücü değişti, test edildi.', technicianName: 'Emre Yılmaz', receivedDate: '2026-12-08', partsCost: 0, laborCost: 0, stage: 'Repaired'
    },
    {
        id: 'srv-4', ticketNo: 'SRV-2026-0313', customerName: 'Teknosa İç ve Dış Ticaret A.Ş.', phone: '+90 850 200 96 00',
        productName: 'Samsung 65" Neo QLED 4K QN90C', serialNo: 'SM-QN90-88412', underWarranty: true, warrantyExpiry: '2028-08-20',
        issueDescription: 'HDMI-2 portunda sinyal kopması, anakart firmware kontrolü yapılıyor.', technicianName: 'Burak Karaca', receivedDate: '2026-12-14', partsCost: 0, laborCost: 0, stage: 'Received'
    },
    {
        id: 'srv-5', ticketNo: 'SRV-2026-0310', customerName: 'Koç Sistem Bilgi ve İletişim A.Ş.', phone: '+90 850 225 56 00',
        productName: 'Online UPS 3kVA Güç Kaynağı', serialNo: 'UPS-3K-20911', underWarranty: false, warrantyExpiry: '2026-02-01',
        issueDescription: 'Akü grubu ömrünü doldurdu — 6 adet 12V 9Ah akü değişimi tamamlandı.', technicianName: 'Selim Arslan', receivedDate: '2026-12-09', partsCost: 3480, laborCost: 900, stage: 'Delivered'
    },
    {
        id: 'srv-6', ticketNo: 'SRV-2026-0308', customerName: 'Media Markt Turkey A.Ş.', phone: '+90 850 333 55 55',
        productName: 'Dyson V15 Detect Absolute Süpürge', serialNo: 'DYS-V15-77410', underWarranty: true, warrantyExpiry: '2028-06-11',
        issueDescription: 'Lazer başlık fırça motoru sıkışmış, başlık garantiden değiştirildi.', technicianName: 'Murat Şen', receivedDate: '2026-12-07', partsCost: 0, laborCost: 0, stage: 'Delivered'
    },
    {
        id: 'srv-7', ticketNo: 'SRV-2026-0314', customerName: 'Ege Otomasyon San. Tic.', phone: '+90 232 456 78 90',
        productName: 'Endüstriyel Otomasyon Panosu IP65', serialNo: 'PNL-65-00412', underWarranty: false, warrantyExpiry: '2025-12-30',
        issueDescription: 'Kontaktör bobini yanık, röle bloğu ve termik yenilenecek.', technicianName: 'Burak Karaca', receivedDate: '2026-12-15', partsCost: 1850, laborCost: 750, stage: 'Diagnosing'
    },
    {
        id: 'srv-8', ticketNo: 'SRV-2026-0306', customerName: 'Migros Ticaret A.Ş.', phone: '+90 850 200 50 00',
        productName: 'Zebra TC21 Barkod El Terminali', serialNo: 'ZBR-9920811', underWarranty: true, warrantyExpiry: '2027-11-30',
        issueDescription: 'Dokunmatik ekran kalibrasyonu ve koruyucu cam değişimi yapıldı.', technicianName: 'Emre Yılmaz', receivedDate: '2026-12-05', partsCost: 0, laborCost: 0, stage: 'Repaired'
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
