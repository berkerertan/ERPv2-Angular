import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { FleetVehicle, VehicleStatus } from '../models/fleet.model';

const STORAGE_KEY = 'stoknet_fleet_v1';

const SEED_FLEET: FleetVehicle[] = [
    { id: 'vh-1', plate: '34 KOB 418', model: 'Fiat Doblo Cargo 1.6 MJ', driverName: 'Mehmet Kaya', km: 84210, monthlyFuelCost: 9400, inspectionExpiry: '2027-01-08', insuranceExpiry: '2027-02-15', lastServiceDate: '2026-10-12', status: 'InspectionDue' },
    { id: 'vh-2', plate: '06 LOJ 215', model: 'Ford Transit 350L Panelvan', driverName: 'Serkan Yıldız', km: 142500, monthlyFuelCost: 14800, inspectionExpiry: '2027-08-20', insuranceExpiry: '2027-06-01', lastServiceDate: '2026-11-28', status: 'Active' },
    { id: 'vh-3', plate: '35 STK 004', model: 'Renault Kangoo Express', driverName: 'Hasan Çelik', km: 63900, monthlyFuelCost: 7200, inspectionExpiry: '2027-05-11', insuranceExpiry: '2027-04-30', lastServiceDate: '2026-12-09', status: 'InService' }
];

@Injectable({ providedIn: 'root' })
export class FleetService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/fleet`;

    private readLocal(): FleetVehicle[] {
        try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) return JSON.parse(raw); } catch { /* ignore */ }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_FLEET));
        return [...SEED_FLEET];
    }

    getAll(): Observable<FleetVehicle[]> {
        return this.http.get<FleetVehicle[]>(this.apiUrl).pipe(catchError(() => of(this.readLocal())));
    }

    create(payload: Omit<FleetVehicle, 'id'>): Observable<FleetVehicle> {
        const created: FleetVehicle = { ...payload, id: `vh-${Date.now()}` };
        return this.http.post<FleetVehicle>(this.apiUrl, created).pipe(
            catchError(() => {
                const next = [created, ...this.readLocal()];
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(created);
            })
        );
    }

    updateStatus(id: string, status: VehicleStatus): Observable<FleetVehicle | null> {
        const today = new Date().toISOString().split('T')[0];
        return this.http.patch<FleetVehicle>(`${this.apiUrl}/${id}/status`, { status }).pipe(
            catchError(() => {
                const updated = this.readLocal().map(v => v.id === id ? { ...v, status, lastServiceDate: status === 'Active' ? today : v.lastServiceDate } : v);
                localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
                return of(updated.find(v => v.id === id) ?? null);
            })
        );
    }

    logFuelAndKm(id: string, addedKm: number, addedFuelCost: number): Observable<FleetVehicle | null> {
        return this.http.patch<FleetVehicle>(`${this.apiUrl}/${id}/telemetry`, { addedKm, addedFuelCost }).pipe(
            catchError(() => {
                const updated = this.readLocal().map(v => v.id === id ? {
                    ...v,
                    km: Math.max(0, v.km + addedKm),
                    monthlyFuelCost: Math.max(0, v.monthlyFuelCost + addedFuelCost)
                } : v);
                localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
                return of(updated.find(v => v.id === id) ?? null);
            })
        );
    }
}
