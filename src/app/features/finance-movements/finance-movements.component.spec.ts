import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AccountingService } from '../../core/services/accounting.service';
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

describe('Dövizli finans hareketi', () => {
    it('Orijinal tutarı ve kuru düzenleme isteğinde korur', () => {
        const update = vi.fn(() => of(undefined));
        TestBed.configureTestingModule({ providers: [
            { provide: FinanceMovementService, useValue: { update, getAll: () => of([]) } },
            { provide: CariAccountService, useValue: {} },
            { provide: ConfirmService, useValue: {} },
            { provide: ToastService, useValue: {} }
        ] });
        const component = TestBed.runInInjectionContext(() => new FinanceMovementsComponent());
        component.cariAccounts.set([{ id: 'buyer', name: 'Alıcı', type: 1 } as any]);
        component.openEditModal({ id: 'fx', cariAccountId: 'buyer', type: 'Income', amount: 321.25,
            originalAmount: 10, currency: 'USD', exchangeRate: 32.125, category: '', description: '' });
        expect(component.formData.amount).toBe(10);
        component.formData.exchangeRate = null;
        component.save();
        expect(update).not.toHaveBeenCalled();
        component.formData.exchangeRate = 32.125;
        component.save();
        expect(update).toHaveBeenCalledExactlyOnceWith('fx', expect.objectContaining({
            amount: 10, currency: 'USD', exchangeRate: 32.125
        }));
    });
});

describe('Kasa veya banka üzerinden döviz tahsilatı', () => {
    it('Hesap para birimini kullanır ve bağlı işlemi birlikte gönderir', () => {
        const createCollectionPayment = vi.fn(() => of({}));
        const create = vi.fn();
        TestBed.configureTestingModule({ providers: [
            { provide: AccountingService, useValue: { createCollectionPayment, getCashAccounts: () => of([{ id: 'cash', name: 'USD Kasa', currency: 'USD' }]), getBankAccounts: () => of([]) } },
            { provide: FinanceMovementService, useValue: { create, getAll: () => of([]) } },
            { provide: CariAccountService, useValue: {} },
            { provide: ConfirmService, useValue: {} },
            { provide: ToastService, useValue: {} }
        ] });
        const component = TestBed.runInInjectionContext(() => new FinanceMovementsComponent());
        component.openAddModal();
        component.loadTreasuryAccounts();
        component.chooseTreasuryAccount('1:cash');
        expect(component.formData.currency).toBe('USD');
        component.formData.cariAccountId = 'buyer';
        component.formData.amount = 100;
        component.formData.exchangeRate = 32.125;
        component.save();
        expect(createCollectionPayment).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
            amount: 100, currency: 'USD', exchangeRate: 32.125, channel: 1, treasuryAccountId: 'cash'
        }));
        expect(create).not.toHaveBeenCalled();
    });
});