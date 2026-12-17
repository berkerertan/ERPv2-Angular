import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export type CustomsStatus = 'InTransit' | 'AtCustoms' | 'Cleared' | 'Warehoused';

export interface TradeFile {
    id: string;
    fileNo: string;
    direction: 'Import' | 'Export';
    partnerName: string;
    country: string;
    incoterm: 'CIF' | 'FOB' | 'EXW' | 'DAP';
    currency: 'USD' | 'EUR';
    fxRate: number;
    goodsValueFx: number;
    totalUnits: number;
    freightTry: number;
    customsDutyTry: number;
    insuranceAndStorageTry: number;
    etaDate: string;
    status: CustomsStatus;
}

export interface LandedCostSummary {
    goodsTry: number;
    extraCostsTry: number;
    totalLandedTry: number;
    unitLandedTry: number;
    overheadPct: number;
}

const STORAGE_KEY = 'multifo_import_export_v2';

const SEED_FILES: TradeFile[] = [
    {
        id: 'trd-1', fileNo: 'ITH-2026-041', direction: 'Import', partnerName: 'Shenzhen PowerTools Co.', country: 'Çin',
        incoterm: 'CIF', currency: 'USD', fxRate: 35.4, goodsValueFx: 28000, totalUnits: 400, freightTry: 82000, customsDutyTry: 118500, insuranceAndStorageTry: 24500, etaDate: '2026-12-19', status: 'AtCustoms'
    },
    {
        id: 'trd-2', fileNo: 'ITH-2026-042', direction: 'Import', partnerName: 'Bavaria Cable GmbH', country: 'Almanya',
        incoterm: 'EXW', currency: 'EUR', fxRate: 38.2, goodsValueFx: 19500, totalUnits: 250, freightTry: 64000, customsDutyTry: 42000, insuranceAndStorageTry: 18000, etaDate: '2026-12-24', status: 'InTransit'
    },
    {
        id: 'trd-3', fileNo: 'IHR-2026-019', direction: 'Export', partnerName: 'Balkan Elektro DOO', country: 'Bulgaristan',
        incoterm: 'DAP', currency: 'EUR', fxRate: 38.2, goodsValueFx: 24200, totalUnits: 320, freightTry: 41000, customsDutyTry: 0, insuranceAndStorageTry: 9500, etaDate: '2026-12-14', status: 'Warehoused'
    },
    {
        id: 'trd-4', fileNo: 'ITH-2026-043', direction: 'Import', partnerName: 'Seoul Semiconductor Corp.', country: 'Güney Kore',
        incoterm: 'FOB', currency: 'USD', fxRate: 35.4, goodsValueFx: 41500, totalUnits: 1200, freightTry: 96000, customsDutyTry: 148000, insuranceAndStorageTry: 31200, etaDate: '2026-12-28', status: 'InTransit'
    },
    {
        id: 'trd-5', fileNo: 'IHR-2026-020', direction: 'Export', partnerName: 'Bucharest SmartTech SRL', country: 'Romanya',
        incoterm: 'DAP', currency: 'EUR', fxRate: 38.2, goodsValueFx: 31800, totalUnits: 450, freightTry: 48500, customsDutyTry: 0, insuranceAndStorageTry: 11200, etaDate: '2026-12-21', status: 'Cleared'
    },
    {
        id: 'trd-6', fileNo: 'ITH-2026-039', direction: 'Import', partnerName: 'Milano Lighting S.p.A.', country: 'İtalya',
        incoterm: 'CIF', currency: 'EUR', fxRate: 38.2, goodsValueFx: 26400, totalUnits: 180, freightTry: 54000, customsDutyTry: 38000, insuranceAndStorageTry: 16400, etaDate: '2026-12-10', status: 'Warehoused'
    },
    {
        id: 'trd-7', fileNo: 'IHR-2026-021', direction: 'Export', partnerName: 'Baku Energy Systems LLC', country: 'Azerbaycan',
        incoterm: 'FOB', currency: 'USD', fxRate: 35.4, goodsValueFx: 36500, totalUnits: 290, freightTry: 58000, customsDutyTry: 0, insuranceAndStorageTry: 13800, etaDate: '2026-12-26', status: 'AtCustoms'
    },
    {
        id: 'trd-8', fileNo: 'ITH-2026-037', direction: 'Import', partnerName: 'Taipei Precision Components', country: 'Tayvan',
        incoterm: 'CIF', currency: 'USD', fxRate: 35.4, goodsValueFx: 18900, totalUnits: 850, freightTry: 69000, customsDutyTry: 74200, insuranceAndStorageTry: 19000, etaDate: '2026-12-06', status: 'Warehoused'
    }
];

export function calculateLandedCost(f: TradeFile): LandedCostSummary {
    const goodsTry = Number((f.goodsValueFx * f.fxRate).toFixed(2));
    const extraCostsTry = Number((f.freightTry + f.customsDutyTry + f.insuranceAndStorageTry).toFixed(2));
    const totalLandedTry = Number((goodsTry + extraCostsTry).toFixed(2));
    const unitLandedTry = f.totalUnits > 0 ? Number((totalLandedTry / f.totalUnits).toFixed(2)) : 0;
    const overheadPct = goodsTry > 0 ? Number(((extraCostsTry / goodsTry) * 100).toFixed(1)) : 0;
    return { goodsTry, extraCostsTry, totalLandedTry, unitLandedTry, overheadPct };
}

@Injectable({ providedIn: 'root' })
export class ImportExportService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/import-export`;

    private readLocal(): TradeFile[] {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch { /* ignore */ }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_FILES));
        return [...SEED_FILES];
    }

    getAll(): Observable<TradeFile[]> {
        return this.http.get<TradeFile[]>(this.apiUrl).pipe(catchError(() => of(this.readLocal())));
    }

    create(payload: Omit<TradeFile, 'id' | 'fileNo' | 'status'>): Observable<TradeFile> {
        const current = this.readLocal();
        const prefix = payload.direction === 'Import' ? 'ITH' : 'IHR';
        const created: TradeFile = {
            ...payload,
            id: `trd-${Date.now()}`,
            fileNo: `${prefix}-${new Date().getFullYear()}-${String(43 + current.length).padStart(3, '0')}`,
            status: 'InTransit'
        };
        return this.http.post<TradeFile>(this.apiUrl, created).pipe(
            catchError(() => {
                const next = [created, ...current];
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(created);
            })
        );
    }

    advance(id: string, status: CustomsStatus): Observable<TradeFile | null> {
        return this.http.patch<TradeFile>(`${this.apiUrl}/${id}/status`, { status }).pipe(
            catchError(() => {
                const next = this.readLocal().map(row => row.id === id ? { ...row, status } : row);
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(next.find(r => r.id === id) ?? null);
            })
        );
    }
}
