import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { AccountType } from '../../core/models/accounting.model';
import { AccountingService } from '../../core/services/accounting.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmService } from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { ChartOfAccountsComponent } from './chart-of-accounts.component';

describe('Yevmiye tabanlı dönem gelir/gider', () => {
    it('Dönem hareketlerini ters yönlü kayıtlarla netleştirir ve devir ile varlıkları dışarıda bırakır', () => {
        TestBed.configureTestingModule({
            providers: [AccountingService, ToastService, ConfirmService]
                .map(service => ({ provide: service, useValue: {} }))
        });
        const component = TestBed.runInInjectionContext(() => new ChartOfAccountsComponent());
        component.trialRows.set([
            { accountId: 'revenue', code: '600', name: 'Gelir', accountType: AccountType.Revenue,
                openingBalance: -100, debit: 5, credit: 150, closingBalance: -245 },
            { accountId: 'expense', code: '770', name: 'Gider', accountType: AccountType.Expense,
                openingBalance: 20, debit: 60, credit: 10, closingBalance: 70 },
            { accountId: 'asset', code: '100', name: 'Kasa', accountType: AccountType.Asset,
                openingBalance: 80, debit: 160, credit: 65, closingBalance: 175 }
        ]);
        expect(component.incomeExpenseTotals()).toEqual({ revenue: 145, expense: 50, result: 95 });
        expect(component.incomeExpenseRows().map(row => row.accountId)).toEqual(['revenue', 'expense']);
    });
});
