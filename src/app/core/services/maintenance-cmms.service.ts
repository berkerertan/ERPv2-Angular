import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export interface MaintenanceTask {
    id: string;
    taskNo: string;
    equipmentName: string;
    location: string;
    maintenanceType: 'Periyodik Bakım' | 'Kalibrasyon' | 'Arıza Müdahale' | 'İSG Periyodik Kontrol';
    intervalDays: number;
    lastDoneDate: string;
    nextDueDate: string;
    estimatedCost: number;
    technician: string;
    downtimeHours: number;
}

const STORAGE_KEY = 'stoknet_maintenance_cmms_v1';

function isoOffset(daysOffset: number): string {
    const d = new Date();
    d.setDate(d.getDate() + daysOffset);
    return d.toISOString().split('T')[0];
}

function buildSeed(): MaintenanceTask[] {
    return [
        {
            id: 'cmms-1',
            taskNo: 'BKM-2026-01',
            equipmentName: 'Linde E25 Elektrikli Forklift',
            location: 'Merkez Depo',
            maintenanceType: 'Periyodik Bakım',
            intervalDays: 90,
            lastDoneDate: isoOffset(-86),
            nextDueDate: isoOffset(4),
            estimatedCost: 14500,
            technician: 'Linde Yetkili Servis',
            downtimeHours: 2
        },
        {
            id: 'cmms-2',
            taskNo: 'BKM-2026-02',
            equipmentName: 'Vidalı Hava Kompresörü 15kW',
            location: 'Üretim Hattı A',
            maintenanceType: 'İSG Periyodik Kontrol',
            intervalDays: 180,
            lastDoneDate: isoOffset(-185),
            nextDueDate: isoOffset(-5),
            estimatedCost: 6800,
            technician: 'TMMOB Makine Kontrol',
            downtimeHours: 1.5
        },
        {
            id: 'cmms-3',
            taskNo: 'BKM-2026-03',
            equipmentName: 'Dijital Palet Kantar Terazisi (3 Ton)',
            location: 'Sevkiyat Rampası',
            maintenanceType: 'Kalibrasyon',
            intervalDays: 365,
            lastDoneDate: isoOffset(-340),
            nextDueDate: isoOffset(25),
            estimatedCost: 4200,
            technician: 'Akredite Kalibrasyon Lab.',
            downtimeHours: 1
        }
    ];
}

@Injectable({ providedIn: 'root' })
export class MaintenanceCmmsService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/maintenance-cmms`;

    private readLocal(): MaintenanceTask[] {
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

    getAll(): Observable<MaintenanceTask[]> {
        return this.http.get<MaintenanceTask[]>(this.apiUrl).pipe(catchError(() => of(this.readLocal())));
    }

    completeAndReschedule(id: string): Observable<MaintenanceTask | null> {
        return this.http.post<MaintenanceTask>(`${this.apiUrl}/${id}/complete`, {}).pipe(
            catchError(() => {
                const today = isoOffset(0);
                const next = this.readLocal().map(row => {
                    if (row.id !== id) return row;
                    return {
                        ...row,
                        lastDoneDate: today,
                        nextDueDate: isoOffset(row.intervalDays)
                    };
                });
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(next.find(r => r.id === id) ?? null);
            })
        );
    }

    create(payload: Omit<MaintenanceTask, 'id' | 'taskNo'>): Observable<MaintenanceTask> {
        const current = this.readLocal();
        const created: MaintenanceTask = {
            ...payload,
            id: `cmms-${Date.now()}`,
            taskNo: `BKM-${new Date().getFullYear()}-${String(current.length + 1).padStart(2, '0')}`
        };
        return this.http.post<MaintenanceTask>(this.apiUrl, created).pipe(
            catchError(() => {
                const next = [created, ...current];
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(created);
            })
        );
    }
}
