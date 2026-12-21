import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../../../core/services/auth.service';
import { CariAccountService } from '../../../../core/services/cari-account.service';
import { BuyerDetailComponent } from './buyer-detail.component';

describe('Alıcı cari hareketleri', () => {
    const id = '00000002-0000-0000-0000-000000000001';
    it('gerçek kullanıcı için demo kimliğiyle bile API hareketlerini gösterir', () => {
        const overview = {
            account: { id, name: 'Gerçek alıcı', currentBalance: 25 },
            ordersPage: 1, hasMoreOrders: true, orders: [{ id: 'order', amount: 40 }],
            financePage: 1, hasMoreFinance: false, finance: [{ id: 'payment', amount: 10 }],
            returnsPage: 1, hasMoreReturns: false, returns: [{ id: 'return', amount: 5 }]
        };
        const getBuyerActivity = vi.fn().mockReturnValue(of(overview));
        TestBed.configureTestingModule({ providers: [
            { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id }) } } },
            { provide: Router, useValue: { navigate: vi.fn() } },
            { provide: AuthService, useValue: { currentUser: () => ({ userName: 'operator' }) } },
            { provide: CariAccountService, useValue: { getBuyerActivity } }
        ] });
        const component = TestBed.runInInjectionContext(() => new BuyerDetailComponent(TestBed.inject(ActivatedRoute), TestBed.inject(Router)));
        component.ngOnInit();
        expect(getBuyerActivity).toHaveBeenCalledExactlyOnceWith(id, 1, 1, 1);
        expect(component.isDemoPreview()).toBe(false);
        expect(component.overview()).toEqual(overview);
        component.loadOverview(2);
        expect(getBuyerActivity).toHaveBeenLastCalledWith(id, 2, 1, 1);
        getBuyerActivity.mockReturnValue(throwError(() => new Error('connection failed')));
        component.loadOverview();
        expect(component.overviewError()).toBe('Alıcı hareketleri yüklenemedi.');
        expect(component.isDemoPreview()).toBe(false);
    });
});
