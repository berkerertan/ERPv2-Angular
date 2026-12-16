import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PurchaseRecommendationItem, PurchaseRecommendationResponse } from '../../core/models/purchase-order.model';
import { CariAccountService } from '../../core/services/cari-account.service';
import { ProductService } from '../../core/services/product.service';
import { PurchaseOrderService } from '../../core/services/purchase-order.service';
import { ToastService } from '../../core/services/toast.service';
import { WarehouseService } from '../../core/services/warehouse.service';
import { ConfirmService } from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { PurchaseOrdersComponent } from './purchase-orders.component';

describe('Satın alma önerisini taslağa aktarma', () => {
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
                ...[CariAccountService, ProductService, WarehouseService, ConfirmService].map(service => ({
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
