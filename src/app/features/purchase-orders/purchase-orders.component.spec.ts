import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { CreatePurchaseOrderRequest, PurchaseRecommendationItem, PurchaseRecommendationResponse } from '../../core/models/purchase-order.model';
import { CariAccountService } from '../../core/services/cari-account.service';
import { ProductService } from '../../core/services/product.service';
import { PurchaseOrderService } from '../../core/services/purchase-order.service';
import { InvoiceService } from '../../core/services/invoice.service';
import { ToastService } from '../../core/services/toast.service';
import { WarehouseService } from '../../core/services/warehouse.service';
import { ConfirmService } from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { PurchaseOrdersComponent } from './purchase-orders.component';

describe('Satın alma önerisini taslağa aktarma', () => {
    it('Mal kabulü bekleyen siparişleri arama ve sıralamayla birlikte filtreler', () => {
        TestBed.configureTestingModule({
            providers: [CariAccountService, ProductService, WarehouseService, ConfirmService, ToastService, PurchaseOrderService, InvoiceService]
                .map(service => ({ provide: service, useValue: {} }))
        });
        const component = TestBed.runInInjectionContext(() => new PurchaseOrdersComponent());
        component.orders.set([
            { id: '1', orderNumber: 'SA-1', cariAccountName: 'İzmir', status: 'Approved', hasPendingReceipt: true, totalAmount: 20, createdAt: '' },
            { id: '2', orderNumber: 'SA-2', cariAccountName: 'İzmir', status: 'Approved', hasPendingReceipt: false, totalAmount: 30, createdAt: '' },
            { id: '3', orderNumber: 'SA-3', cariAccountName: 'Ankara', status: 'Approved', hasPendingReceipt: true, totalAmount: 10, createdAt: '' }
        ]);
        component.activeTab.set('receiving');
        expect(component.filteredOrders().map(order => order.id)).toEqual(['1', '3']);
        component.sort('totalAmount');
        expect(component.filteredOrders().map(order => order.id)).toEqual(['3', '1']);
        component.searchTerm.set('izmir');
        expect(component.filteredOrders().map(order => order.id)).toEqual(['1']);
    });
    it.each([true, false])('Yanıtı kaybolan siparişi numarasından arar (kayıt bulundu: %s)', async found => {
        const create = vi.fn((request: CreatePurchaseOrderRequest) =>
            request.supplierCariAccountId === 'a' ? of('id-a') : throwError(() => new Error('connection lost')));
        const getAll = vi.fn(() => of([]));
        const findByNumber = vi.fn((orderNo: string) => found
            ? of({ id: 'id-b', warehouseId: 'warehouse', supplierCariAccountId: 'b' })
            : throwError(() => new Error(`Order ${orderNo} not found`)));
        TestBed.configureTestingModule({
            providers: [
                ...[CariAccountService, ProductService, WarehouseService, ConfirmService, InvoiceService].map(service => ({
                    provide: service, useValue: {}
                })),
                { provide: ToastService, useValue: { success: vi.fn() } },
                { provide: PurchaseOrderService, useValue: { create, getAll, findByNumber } }
            ]
        });
        const component = TestBed.runInInjectionContext(() => new PurchaseOrdersComponent());
        component.recommendationWarehouseId.set('warehouse');
        component.recommendations.set(['a', 'b'].map(id => ({
            productId: id, productCode: id, productName: id, barcode: '', unit: 'EA', suggestedSupplierCariAccountId: id,
            onHandQuantity: 0, incomingDraftQuantity: 0, availableQuantity: 0, averageDailySales: 0, daysOfCover: 0,
            supplierLeadTimeDays: 0, planningDays: 7, criticalStockLevel: 2, minimumStockLevel: 2,
            targetStockLevel: 2, recommendedOrderQuantity: 2, suggestedUnitPrice: 10, estimatedCost: 20,
            isCritical: true, recommendationReason: ''
        })));

        await component.createSupplierSplitDrafts();
        const pending = create.mock.calls[1][0];
        expect(findByNumber).toHaveBeenCalledExactlyOnceWith(pending.orderNo);
        if (found) {
            expect(create).toHaveBeenCalledTimes(2);
            expect(component.recommendationError()).toBe('');
            return;
        }
        expect(component.recommendationError()).toContain('1 taslak doğrulanamadı');
        create.mockReturnValueOnce(of('id-b'));
        await component.createSupplierSplitDrafts();

        expect(create).toHaveBeenCalledTimes(3);
        expect(create).toHaveBeenLastCalledWith(pending);
        expect(component.recommendationError()).toBe('');
    });

    it.each([
        { secondSupplier: 'supplier-a', expected: 'supplier-a' },
        { secondSupplier: 'supplier-b', expected: '' },
        { secondSupplier: null, expected: '' }
    ])('Depoyu sonuçtan alır ve tedarikçiyi yalnız tüm kalemler eşleştiğinde doldurur', ({ secondSupplier, expected }) => {
        const item: PurchaseRecommendationItem = {
            productId: 'product-a', productCode: 'A', productName: 'Ürün A', barcode: '', unit: 'EA',
            suggestedSupplierCariAccountId: 'supplier-a', onHandQuantity: 0, incomingDraftQuantity: 0,
            availableQuantity: 0, averageDailySales: 1, daysOfCover: 0, supplierLeadTimeDays: 5, planningDays: 12,
            criticalStockLevel: 2, minimumStockLevel: 2, targetStockLevel: 12, recommendedOrderQuantity: 12,
            suggestedUnitPrice: 10, estimatedCost: 120, isCritical: true, recommendationReason: ''
        };
        const response: PurchaseRecommendationResponse = {
            warehouseId: 'warehouse-a', analysisDays: 7, coverageDays: 7, supplierGroups: [],
            summary: { totalItems: 2, criticalItems: 2, totalRecommendedQuantity: 24, totalEstimatedCost: 240 },
            items: [item, { ...item, productId: 'product-b', suggestedSupplierCariAccountId: secondSupplier }]
        };
        TestBed.configureTestingModule({
            providers: [
                ...[CariAccountService, ProductService, WarehouseService, ConfirmService, InvoiceService].map(service => ({
                    provide: service, useValue: {}
                })),
                { provide: ToastService, useValue: { success: vi.fn() } },
                { provide: PurchaseOrderService, useValue: {
                    getRecommendations: () => of(response), getRecommendationHistory: () => of([])
                } }
            ]
        });
        const component = TestBed.runInInjectionContext(() => new PurchaseOrdersComponent());
        component.recommendationFilters.warehouseId = 'warehouse-a';
        component.loadRecommendations();
        component.recommendationFilters.warehouseId = 'warehouse-b';
        component.recommendationFilters.supplierCariAccountId = 'supplier-c';
        component.applyRecommendationsToDraft();

        expect(component.formData.warehouseId).toBe('warehouse-a');
        expect(component.formData.supplierCariAccountId).toBe(expected);
        expect(component.formData.items.map(line => line.quantity)).toEqual([12, 12]);
    });
});
