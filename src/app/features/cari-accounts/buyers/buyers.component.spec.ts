import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { BuyerRiskSummaryResponse } from '../../../core/models/cari-account.model';
import { CariAccountService } from '../../../core/services/cari-account.service';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmService } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { BuyersComponent } from './buyers.component';

describe('Alıcı risk listesi', () => {
    it('filtreli sayfayı API üzerinden yükler ve önceki yanıtı yok sayar', () => {
        const first = new Subject<BuyerRiskSummaryResponse>();
        const second = new Subject<BuyerRiskSummaryResponse>();
        const getBuyerRiskSummary = vi.fn().mockReturnValueOnce(first).mockReturnValueOnce(second);
        TestBed.configureTestingModule({ providers: [
            { provide: ConfirmService, useValue: {} },
            { provide: ToastService, useValue: {} }
        ] });
        const component = TestBed.runInInjectionContext(() => new BuyersComponent(
            {} as Router, { getBuyerRiskSummary } as unknown as CariAccountService));
        component.ngOnInit();
        component.searchTerm = 'RISK';
        component.riskFilter.set('critical');
        component.changePage(2);
        expect(getBuyerRiskSummary).toHaveBeenLastCalledWith(50, 2, 'RISK', 'critical');
        const summary: BuyerRiskSummaryResponse = {
            totalBuyerCount: 100, riskyBuyerCount: 70, criticalBuyerCount: 60,
            totalCurrentBalance: 5000, totalOverdueAmount: 3000, filteredBuyerCount: 60,
            page: 2, hasMore: false, items: [{
                cariAccountId: 'buyer-51', cariAccountCode: 'RISK-51', cariAccountName: 'Test',
                currentBalance: 100, riskLimit: 50, maturityDays: 10, overdueAmount: 100,
                maxOverdueDays: 40, riskUsageRate: 2, severity: 'critical', phone: '123', type: 3
            }]
        };
        second.next(summary);
        first.next({ ...summary, page: 1, items: [] });
        expect(component.accounts()[0].id).toBe('buyer-51');
        expect(component.accounts()[0].phone).toBe('123');
        expect(component.criticalCount).toBe(60);
        expect(component.riskSummary()?.page).toBe(2);
    });
});
