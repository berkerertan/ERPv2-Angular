import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../../../core/services/auth.service';
import { CariAccountService } from '../../../../core/services/cari-account.service';
import { SupplierDetailComponent } from './supplier-detail.component';

describe('Tedarikçi detayının API bağlantısı', () => {
    it('Doğrudan bağlantıdan gerçek tedarikçi verisini yükler', () => {
        const id = '46db6bcc-5b6a-4a83-9f71-193d00a641c4';
        const overview = { account: { id, name: 'Tedarikçi', currentBalance: -21.60 }, page: 1, hasMore: false, orders: [] };
        const getSupplierPurchases = vi.fn(() => of(overview));
        TestBed.configureTestingModule({
            providers: [
                { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id }) } } },
                { provide: Router, useValue: {} },
                { provide: AuthService, useValue: { currentUser: () => ({ userName: 'operator' }) } },
                { provide: CariAccountService, useValue: { getSupplierPurchases } }
            ]
        });
        const component = TestBed.runInInjectionContext(() =>
            new SupplierDetailComponent(TestBed.inject(ActivatedRoute), TestBed.inject(Router)));
        component.ngOnInit();
        expect(getSupplierPurchases).toHaveBeenCalledExactlyOnceWith(id, 1);
        expect(component.isDemoPreview()).toBe(false);
        expect(component.overview()).toEqual(overview);
    });
});
