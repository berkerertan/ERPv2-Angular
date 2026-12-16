import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { FleetVehicle, VehicleStatus } from '../models/fleet.model';

const STORAGE_KEY = 'stoknet_fleet_v2';

const SEED_FLEET: FleetVehicle[] = [
    { id: 'vh-1', plate: '34 KOB 418', model: 'Fiat Doblo Cargo 1.6 MJ',    driverName: 'Mehmet Kaya',   km: 84210,  monthlyFuelCost: 9400,  inspectionExpiry: '2027-01-08', insuranceExpiry: '2027-02-15', lastServiceDate: '2026-10-12', status: 'InspectionDue' },
    { id: 'vh-2', plate: '06 LOJ 215', model: 'Ford Transit 350L Panelvan', driverName: 'Serkan Yıldız', km: 142500, monthlyFuelCost: 14800, inspectionExpiry: '2027-08-20', insuranceExpiry: '2027-06-01', lastServiceDate: '2026-11-28', status: 'Active' },
    { id: 'vh-3', plate: '35 STK 004', model: 'Renault Kangoo Express',     driverName: 'Hasan Çelik',   km: 63900,  monthlyFuelCost: 7200,  inspectionExpiry: '2027-05-11', insuranceExpiry: '2027-04-30', lastServiceDate: '2026-12-09', status: 'InService' },
    { id: 'vh-4', plate: '34 ERP 890', model: 'Mercedes Sprinter 316 CDI',  driverName: 'Okan Aydın',    km: 118400, monthlyFuelCost: 17600, inspectionExpiry: '2027-09-14', insuranceExpiry: '2027-07-22', lastServiceDate: '2026-12-01', status: 'Active' },
    { id: 'vh-5', plate: '34 SAT 512', model: 'Volkswagen Caddy Cargo 2.0', driverName: 'Mert Demir',    km: 47800,  monthlyFuelCost: 8100,  inspectionExpiry: '2027-11-03', insuranceExpiry: '2027-10-10', lastServiceDate: '2026-11-18', status: 'Active' },
    { id: 'vh-6', plate: '16 SEV 307', model: 'Iveco Daily 35S16 Kamyonet', driverName: 'Cemil Koç',     km: 196300, monthlyFuelCost: 21400, inspectionExpiry: '2027-01-19', insuranceExpiry: '2027-03-05', lastServiceDate: '2026-09-25', status: 'InspectionDue' },
    { id: 'vh-7', plate: '34 KDK 721', model: 'Peugeot Partner Van 1.5',    driverName: 'Burak Şahin',   km: 52100,  monthlyFuelCost: 6850,  inspectionExpiry: '2027-06-28', insuranceExpiry: '2027-08-15', lastServiceDate: '2026-11-11', status: 'Active' },
    { id: 'vh-8', plate: '06 ANK 604', model: 'Renault Clio 1.0 Saha Aracı', driverName: 'Derya Şahin',  km: 38900,  monthlyFuelCost: 5400,  inspectionExpiry: '2027-12-01', insuranceExpiry: '2027-11-20', lastServiceDate: '2026-12-04', status: 'Active' }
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
