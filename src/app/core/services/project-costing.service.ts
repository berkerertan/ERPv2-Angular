import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { ErpProject, ProjectStatus } from '../models/project-costing.model';

const STORAGE_KEY = 'stoknet_projects_costing_v1';

const SEED_PROJECTS: ErpProject[] = [
    { id: 'prj-1', projectCode: 'PRJ-2026-01', name: 'Kuzey Tekstil Fabrika LED Aydınlatma', customerName: 'Kuzey Tekstil Sanayi', managerName: 'Emre Yılmaz', startDate: '2026-11-01', dueDate: '2026-12-30', contractValue: 480000, materialCost: 268000, laborAndExpenseCost: 74000, progressPct: 78, status: 'Active' },
    { id: 'prj-2', projectCode: 'PRJ-2026-02', name: 'İkitelli Depo Otomasyon Pano Kurulumu', customerName: 'Anadolu Teknik A.Ş.', managerName: 'Selim Arslan', startDate: '2026-11-18', dueDate: '2027-01-15', contractValue: 325000, materialCost: 172000, laborAndExpenseCost: 58000, progressPct: 45, status: 'Active' },
    { id: 'prj-3', projectCode: 'PRJ-2026-03', name: 'Ankara Şube Raf & Barkod Altyapısı', customerName: 'Marmara Yapı Market', managerName: 'Mert Demir', startDate: '2026-09-10', dueDate: '2026-11-25', contractValue: 210000, materialCost: 118000, laborAndExpenseCost: 34000, progressPct: 100, status: 'Completed' }
];

@Injectable({ providedIn: 'root' })
export class ProjectCostingService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/projects-costing`;

    private readLocal(): ErpProject[] {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) return JSON.parse(raw);
        } catch { /* ignore */ }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_PROJECTS));
        return [...SEED_PROJECTS];
    }

    getAll(): Observable<ErpProject[]> {
        return this.http.get<ErpProject[]>(this.apiUrl).pipe(catchError(() => of(this.readLocal())));
    }

    create(payload: Omit<ErpProject, 'id' | 'projectCode'>): Observable<ErpProject> {
        const current = this.readLocal();
        const created: ErpProject = {
            ...payload,
            id: `prj-${Date.now()}`,
            projectCode: `PRJ-${new Date().getFullYear()}-${String(current.length + 1).padStart(2, '0')}`
        };
        return this.http.post<ErpProject>(this.apiUrl, created).pipe(
            catchError(() => {
                const next = [created, ...current];
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(created);
            })
        );
    }

    updateProgress(id: string, progressPct: number, status?: ProjectStatus): Observable<ErpProject | null> {
        return this.http.patch<ErpProject>(`${this.apiUrl}/${id}`, { progressPct, status }).pipe(
            catchError(() => {
                const updated = this.readLocal().map(p => p.id === id ? {
                    ...p,
                    progressPct: Math.min(100, progressPct),
                    status: status ?? (progressPct >= 100 ? 'Completed' : p.status)
                } : p);
                localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
                return of(updated.find(p => p.id === id) ?? null);
            })
        );
    }

    addCost(id: string, materialDelta: number, laborDelta: number): Observable<ErpProject | null> {
        return this.http.patch<ErpProject>(`${this.apiUrl}/${id}/cost`, { materialDelta, laborDelta }).pipe(
            catchError(() => {
                const updated = this.readLocal().map(p => p.id === id ? {
                    ...p,
                    materialCost: Math.max(0, p.materialCost + materialDelta),
                    laborAndExpenseCost: Math.max(0, p.laborAndExpenseCost + laborDelta)
                } : p);
                localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
                return of(updated.find(p => p.id === id) ?? null);
            })
        );
    }
}
