import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { of } from 'rxjs';
import { SalesOrderService } from '../../core/services/sales-order.service';
import { CariAccountService } from '../../core/services/cari-account.service';
import { ProductService } from '../../core/services/product.service';
import { WarehouseService } from '../../core/services/warehouse.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmService } from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { OrderStatus, SalesOrder } from '../../core/models/sales-order.model';
import { SalesOrdersComponent } from './sales-orders.component';

describe('Siparişe bağlı raf toplama', () => {
    it('Aynı ürünün satırlarını toplar ve yalnız seçili lotları gönderir', () => {
        const reserveLots = vi.fn(() => of(undefined));
        const approveWithPicks = vi.fn(() => of(undefined));
        const getPicking = vi.fn(() => of([2, 4, 5].map((quantity, index) => ({
            balanceId: String(index), productId: 'p', productName: 'Ürün', locationCode: 'A', lotNo: String(index), quantity
        }))));
        const order: SalesOrder = {
            id: 'order', customerCariAccountId: 'c', warehouseId: 'w', status: OrderStatus.Draft,
            orderDateUtc: '', createdAtUtc: '', totalAmount: 50,
            items: [2, 3].map(quantity => ({ productId: 'p', quantity, unitPrice: 10 }))
        };
        TestBed.configureTestingModule({ providers: [
            { provide: SalesOrderService, useValue: { getPicking, reserveLots, approveWithPicks, getAll: () => of([]),
                getById: () => of({ ...order, status: OrderStatus.Approved }) } },
            { provide: ToastService, useValue: { success: vi.fn() } },
            ...[CariAccountService, ProductService, WarehouseService, ConfirmService].map(provide => ({ provide, useValue: {} }))
        ] });
        const component = TestBed.runInInjectionContext(() => new SalesOrdersComponent());
        component.selectedOrderDetail.set(order);
        component.loadPicks(order);
        expect(component.pickSources()?.map(row => row.picked)).toEqual([2, 3, 0]);
        component.approvePicks(true);
        expect(reserveLots).toHaveBeenCalledExactlyOnceWith('order', [
            { balanceId: '0', quantity: 2 }, { balanceId: '1', quantity: 3 }
        ]);
        expect(approveWithPicks).not.toHaveBeenCalled();
        component.selectedOrderDetail.set(order);
        component.loadPicks(order);
        component.approvePicks();
        expect(approveWithPicks).toHaveBeenCalledExactlyOnceWith('order', [
            { balanceId: '0', quantity: 2 }, { balanceId: '1', quantity: 3 }
        ]);
        expect(component.selectedOrderDetail()?.status).toBe(OrderStatus.Approved);
    });
});
