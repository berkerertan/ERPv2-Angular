import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export type TransferStatus = 'Requested' | 'Approved' | 'InTransit' | 'Received';

export interface BranchTransferOrder {
    id: string;
    transferNo: string;
    fromWarehouse: string;
    toWarehouse: string;
    requestedBy: string;
    requestDate: string;
    itemSummary: string;
    totalUnits: number;
    estimatedValue: number;
    status: TransferStatus;
    notes?: string;
}

const STORAGE_KEY = 'stoknet_branch_transfers_v1';

const SEED_TRANSFERS: BranchTransferOrder[] = [
    {
        id: 'trf-1',
        transferNo: 'TRF-2026-201',
        fromWarehouse: 'Merkez Depo',
        toWarehouse: 'Kadıköy Şube',
        requestedBy: 'Mert Demir',
        requestDate: '2026-12-15',
        itemSummary: 'Bosch GSR 18V (8 ad), Termal Etiket (25 rulo)',
        totalUnits: 33,
        estimatedValue: 43550,
        status: 'InTransit',
        notes: 'Mağaza vitrin ve hafta sonu stoğu'
    },
    {
        id: 'trf-2',
        transferNo: 'TRF-2026-202',
        fromWarehouse: 'Merkez Depo',
        toWarehouse: 'Ankara Depo',
        requestedBy: 'Derya Şahin',
        requestDate: '2026-12-15',
        itemSummary: '3x2.5 NYM Kablo (12 top), LED Projektör (20 ad)',
        totalUnits: 32,
        estimatedValue: 47800,
        status: 'Requested',
        notes: 'Bölge bayisi acil sevkiyatı için'
    },
    {
        id: 'trf-3',
        transferNo: 'TRF-2026-198',
        fromWarehouse: 'Ankara Depo',
        toWarehouse: 'Merkez Depo',
        requestedBy: 'Emre Yılmaz',
        requestDate: '2026-12-12',
        itemSummary: 'Zebra El Terminali Yedek Batarya (10 ad)',
        totalUnits: 10,
        estimatedValue: 16500,
        status: 'Received',
        notes: 'Eksiksiz teslim alındı'
    }
];

@Injectable({ providedIn: 'root' })
export class BranchTransferService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/branch-transfers`;

    private readLocal(): BranchTransferOrder[] {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch { /* ignore */ }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_TRANSFERS));
        return [...SEED_TRANSFERS];
    }

    getAll(): Observable<BranchTransferOrder[]> {
        return this.http.get<BranchTransferOrder[]>(this.apiUrl).pipe(catchError(() => of(this.readLocal())));
    }

    create(payload: Omit<BranchTransferOrder, 'id' | 'transferNo' | 'status'>): Observable<BranchTransferOrder> {
        const current = this.readLocal();
        const created: BranchTransferOrder = {
            ...payload,
            id: `trf-${Date.now()}`,
            transferNo: `TRF-${new Date().getFullYear()}-${String(203 + current.length)}`,
            status: 'Requested'
        };
        return this.http.post<BranchTransferOrder>(this.apiUrl, created).pipe(
            catchError(() => {
                const next = [created, ...current];
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(created);
            })
        );
    }

    advance(id: string, status: TransferStatus): Observable<BranchTransferOrder | null> {
        return this.http.patch<BranchTransferOrder>(`${this.apiUrl}/${id}/status`, { status }).pipe(
            catchError(() => {
                const next = this.readLocal().map(row => row.id === id ? { ...row, status } : row);
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(next.find(row => row.id === id) ?? null);
            })
        );
    }
}
