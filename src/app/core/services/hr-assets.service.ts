import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { AssetAssignment, AssetStatus, EmployeeRecord, EmployeeStatus } from '../models/hr-assets.model';
import { AuthService } from './auth.service';

export interface EmployeeLeaveOverview {
    balance: number;
    entries: {
        id: string;
        grantYear: number | null;
        startDate: string | null;
        endDate: string | null;
        days: number;
        status: 'Granted' | 'Pending' | 'Approved' | 'Rejected' | 'Cancelled';
    }[];
}

export interface PayrollPeriod {
    id: string;
    period: string;
    grossAmount: number;
    deductions: number;
    netAmount: number;
}

const EMP_KEY = 'multifo_employees_v2';
const ASSET_KEY = 'multifo_assets_v2';

const SEED_EMPLOYEES: EmployeeRecord[] = [
    { id: 'emp-1', employeeCode: 'PRS-001', fullName: 'Emre Yılmaz',   department: 'Depo & Üretim',      title: 'Depo Sorumlusu',         phone: '+90 532 411 20 10', monthlySalary: 44500, remainingLeaveDays: 12, pendingAdvance: 5000, status: 'Active' },
    { id: 'emp-2', employeeCode: 'PRS-002', fullName: 'Zeynep Kaya',   department: 'Finans & Muhasebe',  title: 'Ön Muhasebe Uzmanı',     phone: '+90 533 822 19 45', monthlySalary: 48000, remainingLeaveDays: 16, pendingAdvance: 0,    status: 'Active' },
    { id: 'emp-3', employeeCode: 'PRS-003', fullName: 'Mert Demir',    department: 'Satış & Saha',       title: 'Bölge Satış Temsilcisi', phone: '+90 542 710 66 31', monthlySalary: 42000, remainingLeaveDays: 8,  pendingAdvance: 3500, status: 'Active' },
    { id: 'emp-4', employeeCode: 'PRS-004', fullName: 'Seda Arslan',   department: 'Müşteri İlişkileri', title: 'Tahsilat Uzmanı',        phone: '+90 535 304 88 12', monthlySalary: 39500, remainingLeaveDays: 4,  pendingAdvance: 0,    status: 'OnLeave' },
    { id: 'emp-5', employeeCode: 'PRS-005', fullName: 'Derya Şahin',   department: 'Satış & Saha',       title: 'Kurumsal Satış Müdürü',  phone: '+90 532 601 44 80', monthlySalary: 64000, remainingLeaveDays: 14, pendingAdvance: 0,    status: 'Active' },
    { id: 'emp-6', employeeCode: 'PRS-006', fullName: 'Burak Karaca',  department: 'Üretim & Kalite',    title: 'Elektrik & Test Mühendisi', phone: '+90 533 490 12 75', monthlySalary: 56500, remainingLeaveDays: 11, pendingAdvance: 4000, status: 'Active' },
    { id: 'emp-7', employeeCode: 'PRS-007', fullName: 'Selim Arslan',  department: 'Teknik Servis',      title: 'Kıdemli Servis Teknisyeni', phone: '+90 544 218 90 33', monthlySalary: 43000, remainingLeaveDays: 9,  pendingAdvance: 0,    status: 'Active' },
    { id: 'emp-8', employeeCode: 'PRS-008', fullName: 'Caner Öztürk',  department: 'Perakende & POS',    title: 'Kadıköy Şube Sorumlusu', phone: '+90 536 774 28 19', monthlySalary: 46000, remainingLeaveDays: 15, pendingAdvance: 2500, status: 'Active' },
    { id: 'emp-9', employeeCode: 'PRS-009', fullName: 'Okan Aydın',    department: 'Depo & Lojistik',    title: 'Sevkiyat Şoförü',        phone: '+90 538 312 55 04', monthlySalary: 36500, remainingLeaveDays: 6,  pendingAdvance: 0,    status: 'Active' },
    { id: 'emp-10',employeeCode: 'PRS-010', fullName: 'Ayşe Kılıç',    department: 'Depo & Üretim',      title: 'Kalite Kontrol Uzmanı',  phone: '+90 535 901 63 27', monthlySalary: 41000, remainingLeaveDays: 13, pendingAdvance: 0,    status: 'Active' }
];

const SEED_ASSETS: AssetAssignment[] = [
    { id: 'ast-1', assetCode: 'ZMT-101', assetName: 'Zebra TC21 Barkod El Terminali',      category: 'El Terminali', serialNo: 'ZBR-9920144', assignedTo: 'Emre Yılmaz',   assignedDate: '2026-03-12', status: 'Assigned' },
    { id: 'ast-2', assetCode: 'ZMT-102', assetName: 'Lenovo ThinkPad E14 Gen 5',           category: 'Bilgisayar',   serialNo: 'PF4K8812',    assignedTo: 'Zeynep Kaya',   assignedDate: '2025-11-04', status: 'Assigned' },
    { id: 'ast-3', assetCode: 'ZMT-103', assetName: 'Fiat Doblo Cargo 34 KOB 418',         category: 'Araç',         serialNo: 'NM4263000091',assignedTo: 'Mert Demir',    assignedDate: '2026-01-20', status: 'Assigned' },
    { id: 'ast-4', assetCode: 'ZMT-104', assetName: 'Zebra ZD220 Barkod Yazıcı',           category: 'Ekipman',      serialNo: 'ZD220-44120', assignedTo: 'Depo Masa #1',  assignedDate: '2026-02-15', status: 'Maintenance' },
    { id: 'ast-5', assetCode: 'ZMT-105', assetName: 'Apple MacBook Pro M3 14" 512GB',      category: 'Bilgisayar',   serialNo: 'C02YM412Q6L', assignedTo: 'Derya Şahin',   assignedDate: '2026-04-01', status: 'Assigned' },
    { id: 'ast-6', assetCode: 'ZMT-106', assetName: 'Fluke 179 Dijital Multimetre Seti',   category: 'Ekipman',      serialNo: 'FLK-8820194', assignedTo: 'Burak Karaca',  assignedDate: '2026-05-10', status: 'Assigned' },
    { id: 'ast-7', assetCode: 'ZMT-107', assetName: 'Mercedes Sprinter 316 (34 ERP 890)',  category: 'Araç',         serialNo: 'WDB9066351S', assignedTo: 'Okan Aydın',    assignedDate: '2025-09-01', status: 'Assigned' },
    { id: 'ast-8', assetCode: 'ZMT-108', assetName: 'Apple iPad Pro 13" M2 + Kalem',       category: 'Bilgisayar',   serialNo: 'DLX9941028K', assignedTo: 'Caner Öztürk',  assignedDate: '2026-06-18', status: 'Assigned' },
    { id: 'ast-9', assetCode: 'ZMT-109', assetName: 'Zebra TC21 Barkod El Terminali #2',   category: 'El Terminali', serialNo: 'ZBR-9920289', assignedTo: 'Ayşe Kılıç',    assignedDate: '2026-07-22', status: 'Assigned' }
];

@Injectable({ providedIn: 'root' })
export class HrAssetsService {
    private http = inject(HttpClient);
    private auth = inject(AuthService);
    readonly isDemo = () => this.auth.currentUser()?.userName === 'demo';
    private employeeUrl = `${environment.apiUrl}/api/hr-assets/employees`;
    private apiUrl = `${environment.apiUrl}/hr-assets`;

    private readEmployees(): EmployeeRecord[] {
        try {
            const raw = localStorage.getItem(EMP_KEY);
            if (raw) return JSON.parse(raw);
        } catch { /* ignore */ }
        localStorage.setItem(EMP_KEY, JSON.stringify(SEED_EMPLOYEES));
        return [...SEED_EMPLOYEES];
    }

    private readAssets(): AssetAssignment[] {
        try {
            const raw = localStorage.getItem(ASSET_KEY);
            if (raw) return JSON.parse(raw);
        } catch { /* ignore */ }
        localStorage.setItem(ASSET_KEY, JSON.stringify(SEED_ASSETS));
        return [...SEED_ASSETS];
    }

    getEmployees(): Observable<EmployeeRecord[]> {
        if (!this.isDemo()) return this.http.get<EmployeeRecord[]>(this.employeeUrl);
        return this.http.get<EmployeeRecord[]>(`${this.apiUrl}/employees`).pipe(
            catchError(() => of(this.readEmployees()))
        );
    }

    getAssets(): Observable<AssetAssignment[]> {
        if (!this.isDemo()) return this.http.get<AssetAssignment[]>(`${environment.apiUrl}/api/hr-assets/assets`);
        return this.http.get<AssetAssignment[]>(`${this.apiUrl}/assets`).pipe(
            catchError(() => of(this.readAssets()))
        );
    }

    addEmployee(payload: Omit<EmployeeRecord, 'id' | 'employeeCode'> & { employeeCode?: string }): Observable<EmployeeRecord> {
        if (!this.isDemo()) {
            const { employeeCode, fullName, department, title, phone, branchId } = payload;
            return this.http.post<EmployeeRecord>(this.employeeUrl, { employeeCode, fullName, department, title, phone, branchId });
        }
        const current = this.readEmployees();
        const created: EmployeeRecord = {
            ...payload,
            id: `emp-${Date.now()}`,
            employeeCode: `PRS-${String(current.length + 1).padStart(3, '0')}`
        };
        return this.http.post<EmployeeRecord>(`${this.apiUrl}/employees`, created).pipe(
            catchError(() => {
                const next = [created, ...current];
                localStorage.setItem(EMP_KEY, JSON.stringify(next));
                return of(created);
            })
        );
    }

    approveAdvance(id: string): Observable<EmployeeRecord | null> {
        return this.http.post<EmployeeRecord>(`${this.apiUrl}/employees/${id}/approve-advance`, {}).pipe(
            catchError(() => {
                const updated = this.readEmployees().map(e => e.id === id ? { ...e, pendingAdvance: 0 } : e);
                localStorage.setItem(EMP_KEY, JSON.stringify(updated));
                return of(updated.find(e => e.id === id) ?? null);
            })
        );
    }

    updateEmployeeStatus(id: string, status: EmployeeStatus): Observable<EmployeeRecord> {
        return this.http.patch<EmployeeRecord>(this.employeeUrl + '/' + id + '/status', { status });
    }

    updateEmployee(id: string, payload: Pick<EmployeeRecord, 'employeeCode' | 'fullName' | 'department' | 'title' | 'phone' | 'branchId'>): Observable<EmployeeRecord> {
        const { employeeCode, fullName, department, title, phone, branchId } = payload;
        return this.http.put<EmployeeRecord>(this.employeeUrl + '/' + id, { employeeCode, fullName, department, title, phone, branchId });
    }

    getLeave(id: string): Observable<EmployeeLeaveOverview> {
        return this.http.get<EmployeeLeaveOverview>(this.employeeUrl + '/' + id + '/leave');
    }

    checkPayrollAccess(): Observable<void> {
        return this.http.get<void>(`${environment.apiUrl}/api/payroll/access`);
    }

    getPayroll(employeeId: string): Observable<PayrollPeriod[]> {
        return this.http.get<PayrollPeriod[]>(`${environment.apiUrl}/api/payroll/employees/${employeeId}`);
    }

    savePayroll(employeeId: string, period: string, grossAmount: number, deductions: number): Observable<PayrollPeriod> {
        return this.http.put<PayrollPeriod>(`${environment.apiUrl}/api/payroll/employees/${employeeId}`,
            { period, grossAmount, deductions });
    }

    grantLeave(id: string, year: number, days: number): Observable<unknown> {
        return this.http.post(this.employeeUrl + '/' + id + '/leave/grants', { year, days });
    }

    requestLeave(id: string, startDate: string, endDate: string, days: number): Observable<unknown> {
        return this.http.post(this.employeeUrl + '/' + id + '/leave/requests', { startDate, endDate, days });
    }

    decideLeave(employeeId: string, id: string, status: 'Approved' | 'Rejected' | 'Cancelled'): Observable<unknown> {
        return this.http.patch(this.employeeUrl + '/' + employeeId + '/leave/requests/' + id, { status });
    }

    addAsset(payload: Omit<AssetAssignment, 'id' | 'assetCode'>): Observable<AssetAssignment> {
        if (!this.isDemo()) {
            const { fixedAssetId, employeeId, serialNo } = payload;
            return this.http.post<AssetAssignment>(`${environment.apiUrl}/api/hr-assets/assets`, { fixedAssetId, employeeId, serialNo });
        }
        const current = this.readAssets();
        const created: AssetAssignment = {
            ...payload,
            id: `ast-${Date.now()}`,
            assetCode: `ZMT-${105 + current.length}`
        };
        return this.http.post<AssetAssignment>(`${this.apiUrl}/assets`, created).pipe(
            catchError(() => {
                const next = [created, ...current];
                localStorage.setItem(ASSET_KEY, JSON.stringify(next));
                return of(created);
            })
        );
    }

    updateAssetStatus(id: string, status: AssetStatus): Observable<AssetAssignment | null> {
        if (!this.isDemo()) return this.http.patch<AssetAssignment>(`${environment.apiUrl}/api/hr-assets/assets/${id}/status`, { status });
        return this.http.patch<AssetAssignment>(`${this.apiUrl}/assets/${id}/status`, { status }).pipe(
            catchError(() => {
                const updated = this.readAssets().map(a => a.id === id ? { ...a, status } : a);
                localStorage.setItem(ASSET_KEY, JSON.stringify(updated));
                return of(updated.find(a => a.id === id) ?? null);
            })
        );
    }
}
