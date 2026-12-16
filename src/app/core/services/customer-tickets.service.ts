import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export type TicketPriority = 'Urgent' | 'High' | 'Normal';
export type TicketStatus = 'Open' | 'Investigating' | 'WaitingCustomer' | 'Resolved';

export interface CustomerTicket {
    id: string;
    ticketNo: string;
    customerName: string;
    category: 'Kargo Hasarı' | 'Eksik Ürün' | 'Fatura İtirazı' | 'İade / Değişim' | 'Teknik Destek';
    subject: string;
    priority: TicketPriority;
    slaHours: number;
    elapsedHours: number;
    assignedTo: string;
    status: TicketStatus;
    createdDate: string;
}

const STORAGE_KEY = 'stoknet_customer_tickets_v2';

const SEED_TICKETS: CustomerTicket[] = [
    { id: 'tkt-1', ticketNo: 'DST-2026-301', customerName: 'Kuzey Yapı Market Ltd.',             category: 'Kargo Hasarı',   subject: '3 koliden 1 adedinin dış ambalajı ezilmiş, tutanak tutuldu',           priority: 'Urgent', slaHours: 4,  elapsedHours: 3,  assignedTo: 'Seda Arslan',  status: 'Investigating',   createdDate: '2026-12-15' },
    { id: 'tkt-2', ticketNo: 'DST-2026-302', customerName: 'Ege Elektrik A.Ş.',                  category: 'Fatura İtirazı', subject: 'E-Fatura iskonto satırı %8 yerine %5 kesilmiş, düzeltme talebi',       priority: 'High',   slaHours: 12, elapsedHours: 5,  assignedTo: 'Zeynep Kaya',  status: 'Open',            createdDate: '2026-12-15' },
    { id: 'tkt-3', ticketNo: 'DST-2026-303', customerName: 'Mavi Teknoloji Perakende',           category: 'Eksik Ürün',     subject: 'SIP-2026-411 sevkiyatında 2 adet barkod rulosu eksik çıktı',           priority: 'High',   slaHours: 24, elapsedHours: 14, assignedTo: 'Emre Yılmaz',  status: 'WaitingCustomer', createdDate: '2026-12-14' },
    { id: 'tkt-4', ticketNo: 'DST-2026-299', customerName: 'Anadolu Hırdavat',                   category: 'Teknik Destek',  subject: 'B2B bayi portalı şifre sıfırlama ve kredi limiti güncelleme',          priority: 'Normal', slaHours: 24, elapsedHours: 6,  assignedTo: 'Mert Demir',   status: 'Resolved',        createdDate: '2026-12-13' },
    { id: 'tkt-5', ticketNo: 'DST-2026-304', customerName: 'Teknosa İç ve Dış Ticaret A.Ş.',    category: 'İade / Değişim', subject: 'EF2026000018 kapsamında 2 adet arızalı telefon değişim onayı',         priority: 'Urgent', slaHours: 6,  elapsedHours: 2,  assignedTo: 'Burak Karaca', status: 'Open',            createdDate: '2026-12-15' },
    { id: 'tkt-6', ticketNo: 'DST-2026-300', customerName: 'Media Markt Turkey A.Ş.',            category: 'Kargo Hasarı',   subject: 'Palet streçleme yırtığı nedeniyle 1 adet TV kutusu hasarlı teslim',    priority: 'High',   slaHours: 8,  elapsedHours: 7,  assignedTo: 'Emre Yılmaz',  status: 'Investigating',   createdDate: '2026-12-14' },
    { id: 'tkt-7', ticketNo: 'DST-2026-298', customerName: 'Koç Sistem Bilgi ve İletişim A.Ş.',  category: 'Teknik Destek',  subject: 'Seri numarası bazlı garanti sertifikalarının toplu PDF çıktısı',       priority: 'Normal', slaHours: 24, elapsedHours: 9,  assignedTo: 'Selim Arslan', status: 'Resolved',        createdDate: '2026-12-12' },
    { id: 'tkt-8', ticketNo: 'DST-2026-297', customerName: 'Hepsiburada Elektronik Ticaret A.Ş.',category: 'Fatura İtirazı', subject: 'Pazaryeri komisyon faturası ile sevkiyat tutarı mutabakat farkı',      priority: 'Normal', slaHours: 16, elapsedHours: 11, assignedTo: 'Zeynep Kaya',  status: 'WaitingCustomer', createdDate: '2026-12-11' }
];

@Injectable({ providedIn: 'root' })
export class CustomerTicketsService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/customer-tickets`;

    private readLocal(): CustomerTicket[] {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch { /* ignore */ }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_TICKETS));
        return [...SEED_TICKETS];
    }

    getAll(): Observable<CustomerTicket[]> {
        return this.http.get<CustomerTicket[]>(this.apiUrl).pipe(
            catchError(() => of(this.readLocal()))
        );
    }

    create(payload: Omit<CustomerTicket, 'id' | 'ticketNo' | 'status' | 'elapsedHours' | 'createdDate'>): Observable<CustomerTicket> {
        const current = this.readLocal();
        const created: CustomerTicket = {
            ...payload,
            id: `tkt-${Date.now()}`,
            ticketNo: `DST-${new Date().getFullYear()}-${String(304 + current.length)}`,
            status: 'Open',
            elapsedHours: 0,
            createdDate: new Date().toISOString().split('T')[0]
        };
        return this.http.post<CustomerTicket>(this.apiUrl, created).pipe(
            catchError(() => {
                const next = [created, ...current];
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(created);
            })
        );
    }

    updateStatus(id: string, status: TicketStatus): Observable<CustomerTicket | null> {
        return this.http.patch<CustomerTicket>(`${this.apiUrl}/${id}/status`, { status }).pipe(
            catchError(() => {
                const next = this.readLocal().map(row => row.id === id ? { ...row, status } : row);
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(next.find(row => row.id === id) ?? null);
            })
        );
    }
}
