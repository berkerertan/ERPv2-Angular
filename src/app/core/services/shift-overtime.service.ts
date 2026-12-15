import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export type ShiftSlot = 'Sabah (08-17)' | 'Akşam (16-01)' | 'Gece (00-09)' | 'İzinli';

export interface ShiftAttendanceRow {
    id: string;
    employeeCode: string;
    fullName: string;
    department: string;
    shift: ShiftSlot;
    hourlyRate: number;
    regularHours: number;
    weekdayOvertimeHours: number;
    weekendOvertimeHours: number;
    absenceDays: number;
}

export interface OvertimeCalculation {
    overtimePay: number;
    totalHours: number;
    overtimeRatioPct: number;
}

const STORAGE_KEY = 'stoknet_shift_overtime_v1';

const SEED_SHIFTS: ShiftAttendanceRow[] = [
    { id: 'sh-1', employeeCode: 'PRS-001', fullName: 'Emre Yılmaz', department: 'Depo & Üretim', shift: 'Sabah (08-17)', hourlyRate: 245, regularHours: 180, weekdayOvertimeHours: 12, weekendOvertimeHours: 4, absenceDays: 0 },
    { id: 'sh-2', employeeCode: 'PRS-002', fullName: 'Zeynep Kaya', department: 'Finans & Muhasebe', shift: 'Sabah (08-17)', hourlyRate: 265, regularHours: 180, weekdayOvertimeHours: 6, weekendOvertimeHours: 0, absenceDays: 0 },
    { id: 'sh-3', employeeCode: 'PRS-003', fullName: 'Mert Demir', department: 'Satış & Saha', shift: 'Akşam (16-01)', hourlyRate: 230, regularHours: 172, weekdayOvertimeHours: 14, weekendOvertimeHours: 6, absenceDays: 1 },
    { id: 'sh-4', employeeCode: 'PRS-005', fullName: 'Hakan Çelik', department: 'Üretim Hattı A', shift: 'Gece (00-09)', hourlyRate: 255, regularHours: 180, weekdayOvertimeHours: 18, weekendOvertimeHours: 8, absenceDays: 0 }
];

export function calculateOvertimePay(row: ShiftAttendanceRow): OvertimeCalculation {
    // Turkish Labor Law (4857): weekday overtime 1.5x, weekend/holiday overtime 2.0x
    const wdPay = Math.max(0, row.weekdayOvertimeHours) * row.hourlyRate * 1.5;
    const wePay = Math.max(0, row.weekendOvertimeHours) * row.hourlyRate * 2.0;
    const overtimePay = Number((wdPay + wePay).toFixed(2));
    const totalOvertime = Math.max(0, row.weekdayOvertimeHours) + Math.max(0, row.weekendOvertimeHours);
    const totalHours = Math.max(0, row.regularHours) + totalOvertime;
    const overtimeRatioPct = totalHours > 0 ? Number(((totalOvertime / totalHours) * 100).toFixed(1)) : 0;
    return { overtimePay, totalHours, overtimeRatioPct };
}

@Injectable({ providedIn: 'root' })
export class ShiftOvertimeService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/shift-overtime`;

    private readLocal(): ShiftAttendanceRow[] {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch { /* ignore */ }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_SHIFTS));
        return [...SEED_SHIFTS];
    }

    getAll(): Observable<ShiftAttendanceRow[]> {
        return this.http.get<ShiftAttendanceRow[]>(this.apiUrl).pipe(catchError(() => of(this.readLocal())));
    }

    addOvertime(id: string, weekdayHours: number, weekendHours: number): Observable<ShiftAttendanceRow | null> {
        return this.http.patch<ShiftAttendanceRow>(`${this.apiUrl}/${id}/overtime`, { weekdayHours, weekendHours }).pipe(
            catchError(() => {
                const next = this.readLocal().map(row =>
                    row.id === id
                        ? {
                            ...row,
                            weekdayOvertimeHours: Math.max(0, row.weekdayOvertimeHours + weekdayHours),
                            weekendOvertimeHours: Math.max(0, row.weekendOvertimeHours + weekendHours)
                        }
                        : row
                );
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(next.find(r => r.id === id) ?? null);
            })
        );
    }

    changeShift(id: string, shift: ShiftSlot): Observable<ShiftAttendanceRow | null> {
        return this.http.patch<ShiftAttendanceRow>(`${this.apiUrl}/${id}/shift`, { shift }).pipe(
            catchError(() => {
                const next = this.readLocal().map(row => row.id === id ? { ...row, shift } : row);
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(next.find(r => r.id === id) ?? null);
            })
        );
    }
}
