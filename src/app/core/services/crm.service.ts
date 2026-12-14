import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { CrmDeal, DealStage } from '../models/crm.model';

const STORAGE_KEY = 'stoknet_crm_deals_v1';

const SEED_DEALS: CrmDeal[] = [
    {
        id: 'dl-1',
        dealCode: 'FRS-2026-081',
        title: 'Yıllık Endüstriyel Boya Tedarik Anlaşması',
        companyName: 'Anadolu İnşaat & Yapı A.Ş.',
        contactPerson: 'Hakan Tunç',
        phone: '+90 532 410 99 12',
        stage: 'Negotiation',
        value: 420000,
        probability: 80,
        ownerName: 'Mert Demir',
        expectedCloseDate: '2026-12-22',
        source: 'Saha Satış',
        nextAction: 'Fiyat revizyonu & vade onayı görüşmesi'
    },
    {
        id: 'dl-2',
        dealCode: 'FRS-2026-082',
        title: 'Fabrika Aydınlatma LED Dönüşüm Projesi',
        companyName: 'Kuzey Tekstil Sanayi',
        contactPerson: 'Deniz Akın',
        phone: '+90 533 780 44 20',
        stage: 'Proposal',
        value: 185000,
        probability: 60,
        ownerName: 'Mert Demir',
        expectedCloseDate: '2026-12-28',
        source: 'Web Sitesi',
        nextAction: 'Numune armatür teslimi'
    },
    {
        id: 'dl-3',
        dealCode: 'FRS-2026-083',
        title: 'Depo Ekipman & Hırdavat Toplu Alımı',
        companyName: 'Marmara Soğuk Zincir Ltd.',
        contactPerson: 'Orhan Yıldırım',
        phone: '+90 542 301 55 18',
        stage: 'Lead',
        value: 96000,
        probability: 25,
        ownerName: 'Seda Arslan',
        expectedCloseDate: '2027-01-10',
        source: 'Referans',
        nextAction: 'İlk keşif araması yapılacak'
    },
    {
        id: 'dl-4',
        dealCode: 'FRS-2026-084',
        title: 'Otomasyon Pano & Kablo Paketi',
        companyName: 'Ege Makine Mühendislik',
        contactPerson: 'Cemil Kaya',
        phone: '+90 535 612 73 40',
        stage: 'Contacted',
        value: 245000,
        probability: 40,
        ownerName: 'Mert Demir',
        expectedCloseDate: '2027-01-05',
        source: 'Fuar',
        nextAction: 'Teknik şartname bekleniyor'
    },
    {
        id: 'dl-5',
        dealCode: 'FRS-2026-079',
        title: 'İş Güvenliği Ekipmanları 2027 Paketi',
        companyName: 'Delta Lojistik A.Ş.',
        contactPerson: 'Selma Aydın',
        phone: '+90 532 990 11 45',
        stage: 'Won',
        value: 158000,
        probability: 100,
        ownerName: 'Seda Arslan',
        expectedCloseDate: '2026-12-10',
        source: 'Saha Satış',
        nextAction: 'Satış siparişine aktarıldı ✓'
    }
];

@Injectable({ providedIn: 'root' })
export class CrmService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/crm/deals`;

    private readLocal(): CrmDeal[] {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) return JSON.parse(raw);
        } catch { /* ignore */ }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_DEALS));
        return [...SEED_DEALS];
    }

    getAll(): Observable<CrmDeal[]> {
        return this.http.get<CrmDeal[]>(this.apiUrl).pipe(
            catchError(() => of(this.readLocal()))
        );
    }

    create(payload: Omit<CrmDeal, 'id' | 'dealCode'>): Observable<CrmDeal> {
        const current = this.readLocal();
        const created: CrmDeal = {
            ...payload,
            id: `dl-${Date.now()}`,
            dealCode: `FRS-${new Date().getFullYear()}-${String(85 + current.length).padStart(3, '0')}`
        };
        return this.http.post<CrmDeal>(this.apiUrl, created).pipe(
            catchError(() => {
                const next = [created, ...current];
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(created);
            })
        );
    }

    moveStage(id: string, stage: DealStage): Observable<CrmDeal | null> {
        const probMap: Record<DealStage, number> = { Lead: 20, Contacted: 40, Proposal: 60, Negotiation: 80, Won: 100, Lost: 0 };
        return this.http.patch<CrmDeal>(`${this.apiUrl}/${id}/stage`, { stage }).pipe(
            catchError(() => {
                const updated = this.readLocal().map(d => d.id === id ? { ...d, stage, probability: probMap[stage] } : d);
                localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
                return of(updated.find(d => d.id === id) ?? null);
            })
        );
    }
}
