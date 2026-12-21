import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { CariAccountService } from '../../../core/services/cari-account.service';
import { CariBalanceReconciliationComponent } from './cari-balance-reconciliation.component';

describe('Cari bakiye mutabakatı', () => {
    it('kayıtlı ve hesaplanan farkı sunucu yanıtından gösterir', () => {
        const response = {
            cariAccountId: 'buyer', checkedAtUtc: '2026-12-21T12:00:00Z',
            recordedBalance: 110, legacyBalance: 100, sales: 50, purchases: 0, purchaseInvoiceAdjustments: 0,
            collections: 50, payments: 0, salesReturns: 5, purchaseReturns: 0, calculatedBalance: 95,
            difference: 15, unpostedApprovedReturns: 1
        };
        const getBalanceReconciliation = vi.fn(() => of(response));
        const history = {
            cariAccountId: 'buyer', fromDate: '2026-01-01', toDate: '2026-01-31',
            historyAvailableFromUtc: '2026-01-10T00:00:00Z', openingBalance: null, closingBalance: 110,
            page: 1, hasMore: false, entries: [{ id: 1, recordedAtUtc: '2026-01-10T00:00:00Z', previousBalance: null, balance: 110, change: null }]
        };
        const getBalanceHistory = vi.fn(() => of(history));
        TestBed.configureTestingModule({ imports: [CariBalanceReconciliationComponent], providers: [
            { provide: CariAccountService, useValue: { getBalanceReconciliation, getBalanceHistory } }
        ] });
        const fixture = TestBed.createComponent(CariBalanceReconciliationComponent);
        fixture.componentRef.setInput('cariAccountId', 'buyer');
        fixture.componentInstance.check();
        fixture.detectChanges();
        expect(getBalanceReconciliation).toHaveBeenCalledExactlyOnceWith('buyer');
        expect(fixture.componentInstance.result()).toEqual(response);
        expect(fixture.nativeElement.textContent).toContain('kaynak hareketler arasında fark var');
        expect(fixture.nativeElement.textContent).toContain('eski onaylı iade');
        fixture.componentInstance.fromDate = '2026-01-01';
        fixture.componentInstance.toDate = '2026-01-31';
        fixture.componentInstance.loadHistory();
        fixture.detectChanges();
        expect(getBalanceHistory).toHaveBeenCalledExactlyOnceWith('buyer', '2026-01-01', '2026-01-31', 1);
        expect(fixture.nativeElement.textContent).toContain('Kayıt yok');
        expect(fixture.nativeElement.textContent).toContain('İlk kayıt');
    });
});
