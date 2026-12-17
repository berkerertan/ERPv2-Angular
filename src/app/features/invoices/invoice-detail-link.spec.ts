import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { CariAccountService } from '../../core/services/cari-account.service';
import { InvoiceService } from '../../core/services/invoice.service';
import { ProductService } from '../../core/services/product.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmService } from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { InvoicesEArsivComponent } from './earsiv/invoices-earsiv.component';
import { InvoicesEFaturaComponent } from './efatura/invoices-efatura.component';

describe('Fatura detay bağlantısı', () => {
    it.each([
        ['e-Fatura', InvoicesEFaturaComponent],
        ['e-Arşiv', InvoicesEArsivComponent]
    ] as const)('%s listesinde bağlantıdaki faturayı açar', (_, Component) => {
        const invoiceId = '965e82ba-61f5-4416-8df7-daa8e14ddd72';
        const params = convertToParamMap({ invoiceId });
        const queryParamMap = new BehaviorSubject(params);
        const navigate = vi.fn().mockResolvedValue(true);
        const detail = { invoice: { id: invoiceId }, items: [] };
        const getDetail = vi.fn(() => of(detail));
        TestBed.configureTestingModule({
            providers: [
                { provide: ActivatedRoute, useValue: { queryParamMap, snapshot: { queryParamMap: params } } },
                { provide: Router, useValue: { navigate } },
                { provide: InvoiceService, useValue: { getDetail, getEFaturaList: () => of([]), getEArsivList: () => of([]) } },
                { provide: CariAccountService, useValue: { getAll: () => of([]) } },
                { provide: ProductService, useValue: { getAll: () => of([]) } },
                { provide: ToastService, useValue: {} },
                { provide: ConfirmService, useValue: {} }
            ]
        });
        const component = TestBed.runInInjectionContext(() => new Component());
        component.ngOnInit();
        expect(getDetail).toHaveBeenCalledExactlyOnceWith(invoiceId);
        expect(component.selectedInvoice()).toEqual(detail);
        expect(component.showDetailModal()).toBe(true);

        component.closeDetailModal();
        expect(component.showDetailModal()).toBe(false);
        expect(navigate).toHaveBeenCalledWith([], expect.objectContaining({ queryParams: { invoiceId: null } }));
    });
});
