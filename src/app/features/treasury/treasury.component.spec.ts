import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { of } from 'rxjs';
import { BankTransactionDto, BankTransactionType, CashTransactionDto, CashTransactionType } from '../../core/models/accounting.model';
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

describe('Kasa mutabakatı', () => {
    it('Cari hareketi eşleştirir ve bağlantıyı kaldırırken hareket listesini yeniler', () => {
        const row: CashTransactionDto = {
            id: 'cash-tx', cashAccountId: 'cash', type: CashTransactionType.Income,
            amount: 100, transactionDateUtc: '', createdAtUtc: ''
        };
        const service = {
            getCashMatchCandidates: vi.fn(() => of([{ id: 'finance', cariName: 'Alıcı' }])),
            matchCashTransactionToFinanceMovement: vi.fn(() => of(undefined)),
            unmatchCashTransaction: vi.fn(() => of(undefined)),
            getCashTransactions: vi.fn(() => of([row]))
        };
        TestBed.configureTestingModule({
            providers: [
                { provide: AccountingService, useValue: service },
                { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn() } },
                { provide: ConfirmService, useValue: {} }
            ]
        });
        const treasury = TestBed.runInInjectionContext(() => new TreasuryComponent());
        treasury.selectedCashAccount.set({ id: 'cash', code: 'K1', name: 'Kasa', currency: 'TRY', balance: 100, createdAtUtc: '' });
        treasury.findCashMatches(row.id);
        expect(treasury.cashMatchCandidates()?.[0].id).toBe('finance');
        treasury.selectedCashCandidate = 'finance';
        treasury.reconcileCash(row);
        expect(service.matchCashTransactionToFinanceMovement).toHaveBeenCalledWith(row.id, 'finance');
        treasury.reconcileCash({ ...row, financeMovementId: 'finance', isReconciliationLink: true }, true);
        expect(service.unmatchCashTransaction).toHaveBeenCalledWith(row.id);
        expect(service.getCashTransactions).toHaveBeenCalledTimes(2);
    });
});