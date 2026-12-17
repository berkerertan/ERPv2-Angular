import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { ErpProject, ProjectStatus } from '../models/project-costing.model';

const STORAGE_KEY = 'multifo_projects_costing_v2';

const SEED_PROJECTS: ErpProject[] = [
    { id: 'prj-1', projectCode: 'PRJ-2026-01', name: 'Kuzey Tekstil Fabrika LED Aydınlatma',        customerName: 'Kuzey Tekstil Sanayi',              managerName: 'Emre Yılmaz',  startDate: '2026-11-01', dueDate: '2026-12-30', contractValue: 480000,  materialCost: 268000, laborAndExpenseCost: 74000,  progressPct: 78,  status: 'Active' },
    { id: 'prj-2', projectCode: 'PRJ-2026-02', name: 'İkitelli Depo Otomasyon Pano Kurulumu',       customerName: 'Anadolu Teknik A.Ş.',               managerName: 'Selim Arslan', startDate: '2026-11-18', dueDate: '2027-01-15', contractValue: 325000,  materialCost: 172000, laborAndExpenseCost: 58000,  progressPct: 45,  status: 'Active' },
    { id: 'prj-3', projectCode: 'PRJ-2026-03', name: 'Ankara Şube Raf & Barkod Altyapısı',          customerName: 'Marmara Yapı Market',               managerName: 'Mert Demir',   startDate: '2026-09-10', dueDate: '2026-11-25', contractValue: 210000,  materialCost: 118000, laborAndExpenseCost: 34000,  progressPct: 100, status: 'Completed' },
    { id: 'prj-4', projectCode: 'PRJ-2026-04', name: 'Teknosa 18 Mağaza Dijital Ekran Dönüşümü',    customerName: 'Teknosa İç ve Dış Ticaret A.Ş.',    managerName: 'Burak Karaca', startDate: '2026-10-15', dueDate: '2027-01-30', contractValue: 1250000, materialCost: 710000, laborAndExpenseCost: 185000, progressPct: 62,  status: 'Active' },
    { id: 'prj-5', projectCode: 'PRJ-2026-05', name: 'Koç Sistem Veri Merkezi UPS Yenileme',        customerName: 'Koç Sistem Bilgi ve İletişim A.Ş.', managerName: 'Selim Arslan', startDate: '2026-12-01', dueDate: '2027-02-20', contractValue: 740000,  materialCost: 425000, laborAndExpenseCost: 92000,  progressPct: 30,  status: 'Active' },
    { id: 'prj-6', projectCode: 'PRJ-2026-06', name: 'Migros Depo EV Şarj İstasyonu Kurulumu',      customerName: 'Migros Ticaret A.Ş.',               managerName: 'Emre Yılmaz',  startDate: '2026-11-22', dueDate: '2027-01-10', contractValue: 590000,  materialCost: 360000, laborAndExpenseCost: 78000,  progressPct: 55,  status: 'Active' },
    { id: 'prj-7', projectCode: 'PRJ-2026-07', name: 'İzmir Lojistik Merkezi Barkod & Wi-Fi Ağı',   customerName: 'Ege Lojistik A.Ş.',                 managerName: 'Mert Demir',   startDate: '2026-08-05', dueDate: '2026-10-20', contractValue: 340000,  materialCost: 194000, laborAndExpenseCost: 56000,  progressPct: 100, status: 'Completed' },
    { id: 'prj-8', projectCode: 'PRJ-2026-08', name: 'Turkcell Bayi Akıllı Raf & Güvenlik Sistemi', customerName: 'Turkcell Teknoloji A.Ş.',           managerName: 'Derya Şahin',  startDate: '2026-12-10', dueDate: '2027-03-01', contractValue: 860000,  materialCost: 180000, laborAndExpenseCost: 45000,  progressPct: 15,  status: 'Active' }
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
