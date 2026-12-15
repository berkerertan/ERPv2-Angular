import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { HrAssetsComponent } from './hr-assets.component';
import { HrAssetsService, PayrollPeriod } from '../../core/services/hr-assets.service';
import { ToastService } from '../../core/services/toast.service';
import { BranchService } from '../../core/services/branch.service';
import { FixedAssetService } from '../../core/services/fixed-asset.service';
import { EmployeeRecord } from '../../core/models/hr-assets.model';

const EMP: EmployeeRecord = {
    id: 'emp-1',
    employeeCode: 'PRS-001',
    fullName: 'Ayşe Demir',
    department: 'Finans',
    title: 'Muhasebe Uzmanı',
    phone: '05320000000',
    monthlySalary: 0,
    remainingLeaveDays: 0,
    pendingAdvance: 0,
    status: 'Active',
    branchId: 'b-1',
    branchName: 'Merkez'
};

describe('Personel dönem bordrosu akışı', () => {
    function setup(overrides: Partial<HrAssetsService> = {}) {
        const toast = { success: vi.fn(), warning: vi.fn(), error: vi.fn(), info: vi.fn() };
        const hrService = {
            isDemo: () => false,
            getEmployees: vi.fn(() => of([EMP])),
            getAssets: vi.fn(() => of([])),
            checkPayrollAccess: vi.fn(() => of(undefined)),
            getPayroll: vi.fn(() => of([] as PayrollPeriod[])),
            savePayroll: vi.fn(() => of({ id: 'p-1', period: '2026-12-01', grossAmount: 60000, deductions: 12000, netAmount: 48000 })),
            getLeave: vi.fn(() => of({ balance: 14, entries: [] })),
            ...overrides
        };
        TestBed.configureTestingModule({
            providers: [
                { provide: HrAssetsService, useValue: hrService },
                { provide: ToastService, useValue: toast },
                { provide: BranchService, useValue: { getAll: () => of([]) } },
                { provide: FixedAssetService, useValue: { getAll: () => of([]) } }
            ]
        });
        const comp = TestBed.runInInjectionContext(() => new HrAssetsComponent());
        return { comp, hrService, toast };
    }

    it('Bordro yetkisi varsa paneli açar, net önizlemeyi hesaplar ve dönemi kaydeder', () => {
        const row: PayrollPeriod = { id: 'p-1', period: '2026-11-01', grossAmount: 55000, deductions: 11000, netAmount: 44000 };
        const { comp, hrService, toast } = setup({
            getPayroll: vi.fn(() => of([row]))
        });

        comp.ngOnInit();
        expect(comp.canManagePayroll()).toBe(true);

        comp.openPayroll(EMP);
        expect(comp.payrollEmployee()).toEqual(EMP);
        expect(comp.payrollRows()).toEqual([row]);

        comp.editPayroll(row);
        expect(comp.payrollMonth).toBe('2026-11');
        expect(comp.payrollNetPreview()).toBe(44000);

        comp.payrollMonth = '2026-12';
        comp.payrollGross = 60000;
        comp.payrollDeductions = 12000;
        expect(comp.payrollNetPreview()).toBe(48000);

        comp.savePayroll(EMP);
        expect(hrService.savePayroll).toHaveBeenCalledWith('emp-1', '2026-12-01', 60000, 12000);
        expect(toast.success).toHaveBeenCalled();
    });

    it('Kesinti brüt tutarı aşarsa kaydetmez ve uyarı verir', () => {
        const { comp, hrService, toast } = setup();
        comp.payrollMonth = '2026-12';
        comp.payrollGross = 30000;
        comp.payrollDeductions = 35000;

        comp.savePayroll(EMP);
        expect(hrService.savePayroll).not.toHaveBeenCalled();
        expect(toast.warning).toHaveBeenCalled();
    });

    it('403 hatasında bordro yetkisini kapatır ve paneli temizler', () => {
        const { comp, toast } = setup({
            getPayroll: vi.fn(() => throwError(() => ({ status: 403, error: 'Yetkiniz yok' })))
        });
        comp.canManagePayroll.set(true);
        comp.openPayroll(EMP);

        expect(comp.canManagePayroll()).toBe(false);
        expect(comp.payrollEmployee()).toBeNull();
        expect(toast.error).toHaveBeenCalledWith('Bordro', 'Yetkiniz yok');
    });

    it('Bordro açıldığında izin panelini kapatır (karşılıklı temizleme)', () => {
        const { comp } = setup();
        comp.openLeave(EMP);
        expect(comp.leaveEmployee()).toEqual(EMP);

        comp.openPayroll(EMP);
        expect(comp.leaveEmployee()).toBeNull();
        expect(comp.payrollEmployee()).toEqual(EMP);
    });
});
