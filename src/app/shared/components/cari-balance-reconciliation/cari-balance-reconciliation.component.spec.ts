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
        TestBed.configureTestingModule({ imports: [CariBalanceReconciliationComponent], providers: [
            { provide: CariAccountService, useValue: { getBalanceReconciliation } }
        ] });
        const fixture = TestBed.createComponent(CariBalanceReconciliationComponent);
        fixture.componentRef.setInput('cariAccountId', 'buyer');
        fixture.componentInstance.check();
        fixture.detectChanges();
        expect(getBalanceReconciliation).toHaveBeenCalledExactlyOnceWith('buyer');
        expect(fixture.componentInstance.result()).toEqual(response);
        expect(fixture.nativeElement.textContent).toContain('kaynak hareketler arasında fark var');
        expect(fixture.nativeElement.textContent).toContain('eski onaylı iade');
    });
});
