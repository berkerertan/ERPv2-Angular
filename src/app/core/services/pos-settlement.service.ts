import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export type PosSettlementStatus = 'Blocked' | 'DueToday' | 'Settled';

export interface PosSettlementBatch {
    id: string;
    batchNo: string;
    bankName: string;
    terminalNo: string;
    txDate: string;
    valueDate: string;
    installments: number;
    grossAmount: number;
    commissionRate: number;
    commissionAmount: number;
    netAmount: number;
    status: PosSettlementStatus;
    notes?: string;
}

const STORAGE_KEY = 'multifo_pos_settlement_v2';

function isoOffset(daysOffset: number): string {
    const d = new Date();
    d.setDate(d.getDate() + daysOffset);
    return d.toISOString().split('T')[0];
}

function buildSeed(): PosSettlementBatch[] {
    return [
        {
            id: 'pos-1',
            batchNo: 'POS-2026-410',
            bankName: 'Garanti BBVA',
            terminalNo: 'GBB-00142',
            txDate: isoOffset(-1),
            valueDate: isoOffset(0),
            installments: 1,
            grossAmount: 68400,
            commissionRate: 1.85,
            commissionAmount: 1265.4,
            netAmount: 67134.6,
            status: 'DueToday',
            notes: 'Mağaza gün sonu tek çekim'
        },
        {
            id: 'pos-2',
            batchNo: 'POS-2026-411',
            bankName: 'İş Bankası',
            terminalNo: 'ISB-00881',
            txDate: isoOffset(-3),
            valueDate: isoOffset(4),
            installments: 3,
            grossAmount: 112500,
            commissionRate: 4.2,
            commissionAmount: 4725,
            netAmount: 107775,
            status: 'Blocked',
            notes: '3 taksitli bayi tahsilatı'
        },
        {
            id: 'pos-3',
            batchNo: 'POS-2026-412',
            bankName: 'Akbank',
            terminalNo: 'AKB-00319',
            txDate: isoOffset(-5),
            valueDate: isoOffset(16),
            installments: 6,
            grossAmount: 84000,
            commissionRate: 7.9,
            commissionAmount: 6636,
            netAmount: 77364,
            status: 'Blocked',
            notes: '6 taksit sanal POS tahsilatı'
        },
        {
            id: 'pos-4',
            batchNo: 'POS-2026-409',
            bankName: 'Yapı Kredi',
            terminalNo: 'YKB-00507',
            txDate: isoOffset(-2),
            valueDate: isoOffset(-1),
            installments: 1,
            grossAmount: 53200,
            commissionRate: 1.75,
            commissionAmount: 931,
            netAmount: 52269,
            status: 'Settled',
            notes: 'Hesaba aktarıldı'
        },
        {
            id: 'pos-5',
            batchNo: 'POS-2026-413',
            bankName: 'Garanti BBVA',
            terminalNo: 'GBB-00142',
            txDate: isoOffset(0),
            valueDate: isoOffset(0),
            installments: 2,
            grossAmount: 41600,
            commissionRate: 3.1,
            commissionAmount: 1289.6,
            netAmount: 40310.4,
            status: 'DueToday',
            notes: 'Ertesi gün valörlü tahsilat'
        },
        {
            id: 'pos-6', batchNo: 'POS-2026-414', bankName: 'Yapı Kredi', terminalNo: 'YKB-00507',
            txDate: isoOffset(-4), valueDate: isoOffset(11), installments: 4, grossAmount: 96800,
            commissionRate: 5.4, commissionAmount: 5227.2, netAmount: 91572.8, status: 'Blocked', notes: 'Kadıköy şube 4 taksit POS'
        },
        {
            id: 'pos-7', batchNo: 'POS-2026-408', bankName: 'İş Bankası', terminalNo: 'ISB-00881',
            txDate: isoOffset(-6), valueDate: isoOffset(-2), installments: 1, grossAmount: 128400,
            commissionRate: 1.8, commissionAmount: 2311.2, netAmount: 126088.8, status: 'Settled', notes: 'Otomatik hesaba aktarıldı'
        },
        {
            id: 'pos-8', batchNo: 'POS-2026-415', bankName: 'QNB Finansbank', terminalNo: 'QNB-00214',
            txDate: isoOffset(-1), valueDate: isoOffset(2), installments: 2, grossAmount: 74200,
            commissionRate: 3.0, commissionAmount: 2226, netAmount: 71974, status: 'Blocked', notes: 'B2B Sanal POS tahsilatı'
        },
        {
            id: 'pos-9', batchNo: 'POS-2026-407', bankName: 'Akbank', terminalNo: 'AKB-00319',
            txDate: isoOffset(-8), valueDate: isoOffset(-3), installments: 3, grossAmount: 64500,
            commissionRate: 4.1, commissionAmount: 2644.5, netAmount: 61855.5, status: 'Settled', notes: 'Hesaba yattı · mutabık'
        },
        {
            id: 'pos-10', batchNo: 'POS-2026-416', bankName: 'Garanti BBVA', terminalNo: 'GBB-00291',
            txDate: isoOffset(0), valueDate: isoOffset(0), installments: 1, grossAmount: 89300,
            commissionRate: 1.85, commissionAmount: 1652.05, netAmount: 87647.95, status: 'DueToday', notes: 'Ankara şube gün sonu tek çekim'
        }
    ];
}

export function calculatePosNet(grossAmount: number, commissionRate: number): { commissionAmount: number; netAmount: number } {
    const safeGross = Math.max(0, Number(grossAmount) || 0);
    const safeRate = Math.max(0, Math.min(100, Number(commissionRate) || 0));
    const commissionAmount = Number(((safeGross * safeRate) / 100).toFixed(2));
    const netAmount = Number((safeGross - commissionAmount).toFixed(2));
    return { commissionAmount, netAmount };
}

@Injectable({ providedIn: 'root' })
export class PosSettlementService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/pos-settlement`;

    private readLocal(): PosSettlementBatch[] {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch { /* ignore */ }
        const seed = buildSeed();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
        return seed;
    }

    getAll(): Observable<PosSettlementBatch[]> {
        return this.http.get<PosSettlementBatch[]>(this.apiUrl).pipe(
            catchError(() => of(this.readLocal()))
        );
    }

    create(payload: Omit<PosSettlementBatch, 'id' | 'batchNo' | 'commissionAmount' | 'netAmount' | 'status'>): Observable<PosSettlementBatch> {
        const current = this.readLocal();
        const { commissionAmount, netAmount } = calculatePosNet(payload.grossAmount, payload.commissionRate);
        const today = isoOffset(0);
        const status: PosSettlementStatus = payload.valueDate <= today ? 'DueToday' : 'Blocked';
        const created: PosSettlementBatch = {
            ...payload,
            id: `pos-${Date.now()}`,
            batchNo: `POS-${new Date().getFullYear()}-${String(414 + current.length).padStart(3, '0')}`,
            commissionAmount,
            netAmount,
            status
        };
        return this.http.post<PosSettlementBatch>(this.apiUrl, created).pipe(
            catchError(() => {
                const next = [created, ...current];
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(created);
            })
        );
    }

    markSettled(id: string): Observable<PosSettlementBatch | null> {
        return this.http.patch<PosSettlementBatch>(`${this.apiUrl}/${id}/settle`, {}).pipe(
            catchError(() => {
                const updated = this.readLocal().map(row =>
                    row.id === id ? { ...row, status: 'Settled' as const } : row
                );
                localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
                return of(updated.find(row => row.id === id) ?? null);
            })
        );
    }
}
