import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { SalesOrderService } from '../../core/services/sales-order.service';
import { ConfirmService } from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { SalesShipmentsComponent } from './sales-shipments.component';

describe('Sipariş sevkiyatı', () => {
    it('Seçili lotu gönderir ve yanıt kaybında aynı işlem kimliğiyle tekrar dener', () => {
        const ship = vi.fn(() => throwError(() => ({ status: 0 })));
        const receiveReturn = vi.fn(() => of('return'));
        const line = { id: 'shipment-line', productId: 'p', quantity: 2, returned: 1, sourceMovementId: 'm2' };
        TestBed.configureTestingModule({ providers: [
            { provide: ConfirmService, useValue: {} },
            { provide: SalesOrderService, useValue: {
                ship, receiveReturn,
                shipmentLines: () => of([{
                    orderLineId: 'order-line', productId: 'p', unitPrice: 5, remaining: 4,
                    sources: [{ movementId: 'm1', quantity: 2 }, { movementId: 'm2', quantity: 2, lotNo: 'L2', locationCode: 'A' }]
                }]),
                shipmentDocuments: () => of([{ id: 'shipment', delivered: true, lines: [line] }])
            } }
        ] });
        const fixture = TestBed.createComponent(SalesShipmentsComponent);
        fixture.componentRef.setInput('orderId', 'order');
        fixture.componentRef.setInput('products', [{ id: 'p', name: 'Ürün' }]);
        fixture.detectChanges();
        const component = fixture.componentInstance;
        expect(fixture.nativeElement.textContent).toContain('L2 · Raf A');
        component.rows()[1].quantity = 3;
        component.ship();
        expect(ship).not.toHaveBeenCalled();
        component.rows()[1].quantity = 2;
        component.ship();
        component.ship();
        expect(ship).toHaveBeenCalledTimes(2);
        expect(ship.mock.calls[0]).toEqual(ship.mock.calls[1]);
        expect(ship).toHaveBeenCalledWith('order', expect.any(String), [
            { orderLineId: 'order-line', sourceMovementId: 'm2', quantity: 2 }
        ]);
        component.returns[line.id] = 2;
        component.receive(line);
        expect(receiveReturn).not.toHaveBeenCalled();
        component.returns[line.id] = 1;
        component.receive(line);
        expect(receiveReturn).toHaveBeenCalledWith(line.id, expect.any(String), 1);
    });
});
