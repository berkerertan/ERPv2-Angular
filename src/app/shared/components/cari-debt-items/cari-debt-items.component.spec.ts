import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { CariAccountService } from '../../../core/services/cari-account.service';
import { ConfirmService } from '../confirm-dialog/confirm-dialog.component';
import { ToastService } from '../../../core/services/toast.service';
import { CariDebtItemsComponent } from './cari-debt-items.component';

describe('Veresiye bakiyesi', () => {
    it('birikimli bakiyeleri toplamaz ve yeni satırı önceki bakiyeye ekler', () => {
        TestBed.configureTestingModule({ providers: [
            { provide: CariAccountService, useValue: {} },
            { provide: ConfirmService, useValue: {} },
            { provide: ToastService, useValue: {} }
        ] });
        const component = TestBed.runInInjectionContext(() => new CariDebtItemsComponent());
        component.items.set([
            { id: 'recent', cariAccountId: 'buyer', transactionDate: '2025-01-02', quantity: 1, listPrice: 50, salePrice: 50, totalAmount: 50, payment: 0, remainingBalance: 150 },
            { id: 'prior', cariAccountId: 'buyer', transactionDate: '2025-01-01', quantity: 1, listPrice: 100, salePrice: 100, totalAmount: 100, payment: 0, remainingBalance: 100 }
        ]);
        expect(component.totalRemaining).toBe(150);
        component.openAddModal();
        expect(component.formData.remainingBalance).toBe(150);
        component.formData.quantity = 2;
        component.formData.salePrice = 20;
        component.formData.payment = 10;
        component.recalculate();
        expect(component.formData.remainingBalance).toBe(180);
        component.openEditModal(component.items()[0]);
        component.formData.salePrice = 100;
        component.recalculate();
        expect(component.formData.remainingBalance).toBe(150);
    });
});
