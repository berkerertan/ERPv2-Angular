import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { FinanceMovementService } from '../../core/services/finance-movement.service';
import { CariAccountService } from '../../core/services/cari-account.service';
import { ConfirmService } from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { ToastService } from '../../core/services/toast.service';
import { FinanceMovementsComponent } from './finance-movements.component';

describe('Finans hareketi düzenleme', () => {
    it('bağlantılı hareketi düzenlemez, bağımsız hareketi günceller', () => {
        const update = vi.fn(() => of(undefined));
        const create = vi.fn();
        const getBuyers = vi.fn(() => of([{ id: 'buyer', name: 'Alıcı', type: 1 }]));
        TestBed.configureTestingModule({ providers: [
            { provide: FinanceMovementService, useValue: { update, create, getAll: () => of([]) } },
            { provide: CariAccountService, useValue: { getBuyers } },
            { provide: ConfirmService, useValue: {} },
            { provide: ToastService, useValue: {} }
        ] });
        const component = TestBed.runInInjectionContext(() => new FinanceMovementsComponent());
        const item = { id: 'movement', cariAccountId: 'buyer', type: 'Income', amount: 25, category: 'REF', description: 'Test' };
        component.openEditModal({ ...item, linkedSource: 'CheckNote' });
        expect(component.showModal()).toBe(false);
        component.searchCari('Alıcı');
        expect(getBuyers).toHaveBeenCalledWith({ q: 'Alıcı', pageSize: 50 });
        component.openEditModal(item);
        component.formData.amount = 30;
        component.save();
        expect(update).toHaveBeenCalledExactlyOnceWith('movement', expect.objectContaining({ cariAccountId: 'buyer', amount: 30, type: 1 }));
        expect(create).not.toHaveBeenCalled();
    });
});
