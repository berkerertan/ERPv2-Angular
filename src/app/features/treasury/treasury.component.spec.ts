import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { of } from 'rxjs';
import { BankTransactionDto, BankTransactionType, CashTransactionDto, CashTransactionType, TreasuryChannel } from '../../core/models/accounting.model';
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
            row('e', BankTransactionType.TransferIn, 300)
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
describe('Hesaplar arası virman', () => {
    it('Farklı para birimleri için kuru zorunlu tutar ve aynı para birimi transferini gönderir', () => {
        const createTreasuryTransfer = vi.fn(() => of('transfer'));
        TestBed.configureTestingModule({
            providers: [
                { provide: AccountingService, useValue: { createTreasuryTransfer, getBankAccounts: () => of([]), getCashAccounts: () => of([]) } },
                { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn() } },
                { provide: ConfirmService, useValue: {} }
            ]
        });
        const treasury = TestBed.runInInjectionContext(() => new TreasuryComponent());
        treasury.bankAccounts.set([{ id: 'bank', bankName: 'Banka', iban: 'IBAN', currency: 'TRY', balance: 20, createdAtUtc: '' }]);
        treasury.cashAccounts.set([
            { id: 'cash', name: 'Kasa', code: 'K1', currency: 'TRY', balance: 100, createdAtUtc: '' },
            { id: 'fx', name: 'Döviz', code: 'K2', currency: 'USD', balance: 5, createdAtUtc: '' }
        ]);
        treasury.openTransferModal();
        treasury.transferForm.source = 'cash:cash';
        treasury.transferForm.target = 'cash:fx';
        treasury.transferForm.amount = 10;
        treasury.saveTransfer();
        expect(createTreasuryTransfer).not.toHaveBeenCalled();
        treasury.transferForm.exchangeRate = 0.03125;
        expect(treasury.projectedTransferAmount).toBe(0.3125);
        expect(treasury.transferRateLabel({
            id: 'row', cashAccountId: 'cash', type: CashTransactionType.TransferOut,
            amount: 10, createdAtUtc: '', transactionDateUtc: '', treasuryExchangeRate: 0.03125,
            treasurySourceCurrency: 'TRY', treasuryTargetCurrency: 'USD'
        })).toBe('1 TRY = 0,03125 USD');
        treasury.transferForm.exchangeRate = null;
        treasury.transferForm.target = 'bank:bank';
        const transferId = treasury.transferForm.transferId;
        treasury.saveTransfer();
        expect(createTreasuryTransfer).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
            transferId, sourceChannel: TreasuryChannel.Cash, sourceAccountId: 'cash',
            targetChannel: TreasuryChannel.Bank, targetAccountId: 'bank', amount: 10, exchangeRate: 1
        }));
    });
});
describe('Döviz virmanı', () => {
    it('Hedef para birimi kurunu API isteğiyle gönderir', () => {
        const createTreasuryTransfer = vi.fn(() => of('transfer'));
        TestBed.configureTestingModule({
            providers: [
                { provide: AccountingService, useValue: { createTreasuryTransfer, getBankAccounts: () => of([]), getCashAccounts: () => of([]) } },
                { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn() } },
                { provide: ConfirmService, useValue: {} }
            ]
        });
        const treasury = TestBed.runInInjectionContext(() => new TreasuryComponent());
        treasury.cashAccounts.set([
            { id: 'try', name: 'TL Kasa', code: 'TL', currency: 'TRY', balance: 1000, createdAtUtc: '' },
            { id: 'usd', name: 'USD Kasa', code: 'USD', currency: 'USD', balance: 0, createdAtUtc: '' }
        ]);
        treasury.openTransferModal();
        treasury.transferForm.source = 'cash:try';
        treasury.transferForm.target = 'cash:usd';
        treasury.transferForm.amount = 100;
        treasury.transferForm.exchangeRate = 0.03125;
        treasury.saveTransfer();
        expect(createTreasuryTransfer).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
            sourceChannel: TreasuryChannel.Cash, sourceAccountId: 'try',
            targetChannel: TreasuryChannel.Cash, targetAccountId: 'usd', amount: 100, exchangeRate: 0.03125
        }));
    });
});
describe('TCMB virman kurları', () => {
    it('Çapraz kurları hesaplar ve kullanıcının işlem kurunu korur', () => {
        const getOfficialExchangeRates = vi.fn(() => of([
            { currency: 'USD', buying: 32, selling: 33 },
            { currency: 'EUR', buying: 40, selling: 41 }
        ]));
        TestBed.configureTestingModule({
            providers: [
                { provide: AccountingService, useValue: { getOfficialExchangeRates } },
                { provide: ToastService, useValue: { error: vi.fn() } },
                { provide: ConfirmService, useValue: {} }
            ]
        });
        const treasury = TestBed.runInInjectionContext(() => new TreasuryComponent());
        treasury.cashAccounts.set([
            { id: 'usd', name: 'USD', code: 'USD', currency: 'USD', balance: 100, createdAtUtc: '' },
            { id: 'eur', name: 'EUR', code: 'EUR', currency: 'EUR', balance: 0, createdAtUtc: '' }
        ]);
        treasury.openTransferModal();
        treasury.transferForm.source = 'cash:usd';
        treasury.transferForm.target = 'cash:eur';
        treasury.transferForm.date = '2024-12-16';
        treasury.transferForm.exchangeRate = 0.8;
        treasury.loadOfficialRate();
        expect(getOfficialExchangeRates).toHaveBeenCalledWith('2024-12-16');
        expect(treasury.officialRates()).toEqual({ buying: 0.7804878, selling: 0.825 });
        expect(treasury.transferForm.exchangeRate).toBe(0.8);
        treasury.transferPairChanged();
        expect(treasury.officialRates()).toBeNull();
    });
});
