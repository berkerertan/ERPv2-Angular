import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { BankTransactionDto, BankTransactionType } from '../../core/models/accounting.model';
import { AccountingService } from '../../core/services/accounting.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmService } from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { TreasuryComponent } from './treasury.component';

describe('Banka mutabakatı özeti', () => {
    it('Yalnız açık tahsilat ve ödemeleri toplar ve filtreler', () => {
        TestBed.configureTestingModule({
            providers: [AccountingService, ToastService, ConfirmService].map(service => ({
                provide: service, useValue: {}
            }))
        });
        const treasury = TestBed.runInInjectionContext(() => new TreasuryComponent());
        const row = (id: string, type: BankTransactionType, amount: number, financeMovementId?: string): BankTransactionDto =>
            ({ id, type, amount, financeMovementId, bankAccountId: 'bank', transactionDateUtc: '', createdAtUtc: '' });
        treasury.bankTransactions.set([
            row('a', BankTransactionType.Deposit, 0.1),
            row('b', BankTransactionType.Deposit, 0.2),
            row('c', BankTransactionType.Withdrawal, 12.34),
            row('d', BankTransactionType.Deposit, 200, 'linked'),
            row('e', BankTransactionType.Transfer, 300)
        ]);

        expect(treasury.unmatchedSummary()).toEqual({ count: 3, collections: 0.3, payments: 12.34 });
        expect(treasury.visibleBankTransactions()).toHaveLength(5);
        treasury.onlyUnmatched.set(true);
        expect(treasury.visibleBankTransactions().map(tx => tx.id)).toEqual(['a', 'b', 'c']);
    });
});
