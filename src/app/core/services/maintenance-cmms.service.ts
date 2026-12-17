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

const STORAGE_KEY = 'multifo_maintenance_cmms_v2';

function isoOffset(daysOffset: number): string {
    const d = new Date();
    d.setDate(d.getDate() + daysOffset);
    return d.toISOString().split('T')[0];
}

function buildSeed(): MaintenanceTask[] {
    return [
        {
            id: 'cmms-1', taskNo: 'BKM-2026-01', equipmentName: 'Linde E25 Elektrikli Forklift', location: 'Merkez Depo',
            maintenanceType: 'Periyodik Bakım', intervalDays: 90, lastDoneDate: isoOffset(-86), nextDueDate: isoOffset(4),
            estimatedCost: 14500, technician: 'Linde Yetkili Servis', downtimeHours: 2
        },
        {
            id: 'cmms-2', taskNo: 'BKM-2026-02', equipmentName: 'Vidalı Hava Kompresörü 15kW', location: 'Üretim Hattı A',
            maintenanceType: 'İSG Periyodik Kontrol', intervalDays: 180, lastDoneDate: isoOffset(-185), nextDueDate: isoOffset(-5),
            estimatedCost: 6800, technician: 'TMMOB Makine Kontrol', downtimeHours: 1.5
        },
        {
            id: 'cmms-3', taskNo: 'BKM-2026-03', equipmentName: 'Dijital Palet Kantar Terazisi (3 Ton)', location: 'Sevkiyat Rampası',
            maintenanceType: 'Kalibrasyon', intervalDays: 365, lastDoneDate: isoOffset(-340), nextDueDate: isoOffset(25),
            estimatedCost: 4200, technician: 'Akredite Kalibrasyon Lab.', downtimeHours: 1
        },
        {
            id: 'cmms-4', taskNo: 'BKM-2026-04', equipmentName: 'CNC Fiber Lazer Kesim Tezgahı 3kW', location: 'Üretim Hattı B',
            maintenanceType: 'Periyodik Bakım', intervalDays: 60, lastDoneDate: isoOffset(-52), nextDueDate: isoOffset(8),
            estimatedCost: 28500, technician: 'Durmazlar Teknik Servis', downtimeHours: 4
        },
        {
            id: 'cmms-5', taskNo: 'BKM-2026-05', equipmentName: 'Aksa 110kVA Dizel Yedek Jeneratör', location: 'Merkez Bina Bahçe',
            maintenanceType: 'Periyodik Bakım', intervalDays: 120, lastDoneDate: isoOffset(-114), nextDueDate: isoOffset(6),
            estimatedCost: 11200, technician: 'Aksa Enerji Servis', downtimeHours: 1
        },
        {
            id: 'cmms-6', taskNo: 'BKM-2026-06', equipmentName: 'Elektrikli Transpalet #2 (2 Ton)', location: 'Kadıköy Şube Deposu',
            maintenanceType: 'Arıza Müdahale', intervalDays: 90, lastDoneDate: isoOffset(-92), nextDueDate: isoOffset(-2),
            estimatedCost: 8900, technician: 'Emre Yılmaz (İç Bakım)', downtimeHours: 3
        },
        {
            id: 'cmms-7', taskNo: 'BKM-2026-07', equipmentName: 'Zebra ZT411 Endüstriyel Barkod Yazıcı', location: 'Sevkiyat Masası #1',
            maintenanceType: 'Kalibrasyon', intervalDays: 180, lastDoneDate: isoOffset(-150), nextDueDate: isoOffset(30),
            estimatedCost: 3400, technician: 'Otomasyon Destek Ekibi', downtimeHours: 0.5
        },
        {
            id: 'cmms-8', taskNo: 'BKM-2026-08', equipmentName: 'Yangın Söndürme Sprinkler & Pompa Grubu', location: 'Tüm Depolar',
            maintenanceType: 'İSG Periyodik Kontrol', intervalDays: 180, lastDoneDate: isoOffset(-168), nextDueDate: isoOffset(12),
            estimatedCost: 9600, technician: 'OSGB Yetkili Mühendis', downtimeHours: 0.5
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
