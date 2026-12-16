import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { FixedAsset } from '../models/fixed-asset.model';
import { AuthService } from './auth.service';

export interface AssetReconciliation {
    asOf: string;
    recorded: number;
    posted: number;
    open: number;
    rows: {
        assetId: string;
        assetName: string;
        period: number;
        periodDate: string;
        amount: number;
        voucherNo: string | null;
        status: 'Posted' | 'Draft' | 'Reversed' | 'Missing';
    }[];
}

const STORAGE_KEY = 'stoknet_fixed_assets_v2';

const SEED_ASSETS: FixedAsset[] = [
    { id: 'fa-1', assetNo: 'SK-2024-001', name: 'Forklift 2.5 Ton Elektrikli (Linde)',        category: 'Makine & Teçhizat', purchaseDate: '2024-03-15', purchaseCost: 980000,  usefulLifeYears: 5,  method: 'StraightLine',     accumulatedDepreciation: 392000, location: 'Merkez Depo',      status: 'Active' },
    { id: 'fa-2', assetNo: 'SK-2025-004', name: 'Fiat Doblo Cargo 34 KOB 418',                category: 'Taşıtlar',          purchaseDate: '2025-01-20', purchaseCost: 1120000, usefulLifeYears: 5,  method: 'StraightLine',     accumulatedDepreciation: 224000, location: 'Sevkiyat Filosu',  status: 'Active' },
    { id: 'fa-3', assetNo: 'SK-2025-009', name: 'Ağır Yük Depo Raf Sistemi (400 Palet)',      category: 'Depo Altyapı',      purchaseDate: '2025-06-10', purchaseCost: 640000,  usefulLifeYears: 10, method: 'StraightLine',     accumulatedDepreciation: 64000,  location: 'Merkez Depo',      status: 'Active' },
    { id: 'fa-4', assetNo: 'SK-2026-012', name: 'Zebra El Terminali & Yazıcı Seti (6 Adet)',  category: 'Demirbaş & IT',     purchaseDate: '2026-02-01', purchaseCost: 185000,  usefulLifeYears: 4,  method: 'DecliningBalance', accumulatedDepreciation: 46250,  location: 'Depo & POS',       status: 'Active' },
    { id: 'fa-5', assetNo: 'SK-2025-014', name: 'CNC Fiber Lazer Kesim Tezgahı 3kW',          category: 'Makine & Teçhizat', purchaseDate: '2025-04-12', purchaseCost: 1850000, usefulLifeYears: 8,  method: 'StraightLine',     accumulatedDepreciation: 231250, location: 'Üretim Hattı B',   status: 'Active' },
    { id: 'fa-6', assetNo: 'SK-2025-018', name: 'Mercedes Sprinter 316 CDI (34 ERP 890)',     category: 'Taşıtlar',          purchaseDate: '2025-08-05', purchaseCost: 2150000, usefulLifeYears: 5,  method: 'StraightLine',     accumulatedDepreciation: 430000, location: 'Sevkiyat Filosu',  status: 'Active' },
    { id: 'fa-7', assetNo: 'SK-2026-015', name: 'Dell PowerEdge R750 ERP Sunucu Kabini',      category: 'Demirbaş & IT',     purchaseDate: '2026-01-10', purchaseCost: 420000,  usefulLifeYears: 4,  method: 'DecliningBalance', accumulatedDepreciation: 105000, location: 'Merkez Sistem Odası', status: 'Active' },
    { id: 'fa-8', assetNo: 'SK-2024-008', name: 'Aksa 110kVA Dizel Yedek Jeneratör',          category: 'Makine & Teçhizat', purchaseDate: '2024-09-18', purchaseCost: 560000,  usefulLifeYears: 10, method: 'StraightLine',     accumulatedDepreciation: 112000, location: 'Merkez Bina Bahçe',status: 'Active' }
];

@Injectable({ providedIn: 'root' })
export class FixedAssetService {
    private http = inject(HttpClient);
    private auth = inject(AuthService);
    readonly isDemo = () => this.auth.currentUser()?.userName === 'demo';
    private apiUrl = `${environment.apiUrl}/fixed-assets`;

    private readLocal(): FixedAsset[] {
        try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) return JSON.parse(raw); } catch { /* ignore */ }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_ASSETS));
        return [...SEED_ASSETS];
    }

    getAll(): Observable<FixedAsset[]> {
        if (!this.isDemo()) return this.http.get<FixedAsset[]>(`${environment.apiUrl}/api/fixed-assets`);
        return this.http.get<FixedAsset[]>(this.apiUrl).pipe(catchError(() => of(this.readLocal())));
    }

    create(payload: Omit<FixedAsset, 'id' | 'assetNo' | 'accumulatedDepreciation' | 'status'>): Observable<FixedAsset> {
        if (!this.isDemo()) return this.http.post<FixedAsset>(`${environment.apiUrl}/api/fixed-assets`, payload);
        const current = this.readLocal();
        const created: FixedAsset = {
            ...payload,
            id: `fa-${Date.now()}`,
            assetNo: `SK-${new Date().getFullYear()}-${String(13 + current.length).padStart(3, '0')}`,
            accumulatedDepreciation: 0,
            status: 'Active'
        };
        return this.http.post<FixedAsset>(this.apiUrl, created).pipe(
            catchError(() => {
                const next = [created, ...current];
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(created);
            })
        );
    }

    runAnnualDepreciation(id: string, period?: number | null): Observable<FixedAsset | null> {
        if (!this.isDemo()) return this.http.post<FixedAsset>(`${environment.apiUrl}/api/fixed-assets/${id}/depreciate`, { period });
        return this.http.post<FixedAsset>(`${this.apiUrl}/${id}/depreciate`, {}).pipe(
            catchError(() => {
                const updated = this.readLocal().map(a => {
                    if (a.id !== id) return a;
                    const annual = a.method === 'StraightLine'
                        ? Math.round(a.purchaseCost / a.usefulLifeYears)
                        : Math.round(((a.purchaseCost - a.accumulatedDepreciation) * 2) / a.usefulLifeYears);
                    return { ...a, accumulatedDepreciation: Math.min(a.purchaseCost, a.accumulatedDepreciation + annual) };
                });
                localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
                return of(updated.find(a => a.id === id) ?? null);
            })
        );
    }

    createDepreciationJournal(id: string, period: number, expenseAccountId: string, accumulatedAccountId: string): Observable<string> {
        return this.http.post<string>(
            `${environment.apiUrl}/api/fixed-assets/${id}/depreciations/${period}/journal`,
            { expenseAccountId, accumulatedAccountId }
        );
    }

    reconcile(asOf: string): Observable<AssetReconciliation> {
        return this.http.get<AssetReconciliation>(`${environment.apiUrl}/api/fixed-assets/reconciliation`, { params: { asOf } });
    }
}
