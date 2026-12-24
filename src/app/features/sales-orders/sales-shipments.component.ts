import { Component, DestroyRef, inject, input, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin, Observable } from 'rxjs';
import { Product } from '../../core/models/product.model';
import { SalesOrderService, ShipmentDocument, ShipmentLine, ShipmentSource } from '../../core/services/sales-order.service';
import { ConfirmService } from '../../shared/components/confirm-dialog/confirm-dialog.component';

interface DispatchRow {
    orderLineId: string;
    sourceMovementId?: string;
    available: number;
    quantity: number;
    label: string;
}

@Component({
    selector: 'app-sales-shipments',
    standalone: true,
    imports: [CommonModule, FormsModule],
    templateUrl: './sales-shipments.component.html',
    styles: [`
        :host { display: grid; gap: 1rem; margin-block: 1rem; }
        section { display: grid; gap: .75rem; padding: 1rem; border: 1px solid var(--border-color); border-radius: var(--radius-lg); }
        h3, p { margin: 0; }
        .row { display: flex; align-items: center; justify-content: space-between; gap: .75rem; flex-wrap: wrap; }
        .amount { width: 7rem; }
        small { display: block; color: var(--text-secondary); }
        .error { color: var(--danger-400, #c23d3d); }
    `]
})
export class SalesShipmentsComponent implements OnInit {
    readonly orderId = input.required<string>();
    readonly products = input.required<Pick<Product, 'id' | 'name'>[]>();
    private readonly sales = inject(SalesOrderService);
    private readonly confirm = inject(ConfirmService);
    private readonly destroy = inject(DestroyRef);
    private readonly requestIds = new Map<string, string>();
    readonly rows = signal<DispatchRow[]>([]);
    readonly documents = signal<ShipmentDocument[]>([]);
    readonly busy = signal(false);
    readonly error = signal('');
    readonly returns: Record<string, number> = {};
    private sources = new Map<string, ShipmentSource>();

    ngOnInit(): void {
        this.load();
    }

    load(): void {
        this.busy.set(true);
        this.error.set('');
        forkJoin({
            lines: this.sales.shipmentLines(this.orderId()),
            documents: this.sales.shipmentDocuments(this.orderId())
        }).pipe(takeUntilDestroyed(this.destroy)).subscribe({
            next: ({ lines, documents }) => {
                this.sources = new Map(lines.flatMap(line => line.sources.map(source => [source.movementId, source])));
                this.rows.set(lines.flatMap(line => this.dispatchRows(line)));
                this.documents.set(documents);
                this.busy.set(false);
            },
            error: err => this.showError(err)
        });
    }

    private dispatchRows(line: ShipmentLine): DispatchRow[] {
        if (line.remaining <= 0) return [];
        const label = this.productName(line.productId) + ' · ' + line.unitPrice.toLocaleString('tr-TR') + ' ₺';
        if (!line.sources.length) {
            return [{ orderLineId: line.orderLineId, label, available: line.remaining, quantity: 0 }];
        }
        return line.sources.filter(source => source.quantity > 0).map(source => ({
            orderLineId: line.orderLineId,
            sourceMovementId: source.movementId,
            label: label + ' · ' + this.sourceLabel(source.movementId),
            available: source.quantity,
            quantity: 0
        }));
    }

    productName(id: string): string {
        return this.products().find(p => p.id === id)?.name || id;
    }

    sourceLabel(id?: string): string {
        const source = id && this.sources.get(id);
        if (!source) return 'Kaynak bilgisi yok';
        return source.lotNo ? `${source.lotNo} · Raf ${source.locationCode}` : 'Rafsız stok';
    }

    private requestId(key: string): string {
        const id = this.requestIds.get(key) ?? crypto.randomUUID();
        this.requestIds.set(key, id);
        return id;
    }

    ship(): void {
        const rows = this.rows();
        if (rows.some(row => row.quantity != null && (row.quantity < 0 || row.quantity > row.available ||
            Number(row.quantity.toFixed(4)) !== row.quantity))) {
            this.error.set('Sevk miktarını kalan stokla sınırlayın ve en fazla dört ondalık basamak girin.');
            return;
        }
        const lines = rows.filter(row => row.quantity > 0)
            .map(({ orderLineId, sourceMovementId, quantity }) => ({ orderLineId, sourceMovementId, quantity }));
        if (!lines.length) {
            this.error.set('En az bir satır için sevk miktarı girin.');
            return;
        }
        const key = JSON.stringify(lines);
        this.send(this.sales.ship(this.orderId(), this.requestId(key), lines), key);
    }

    async deliver(document: ShipmentDocument): Promise<void> {
        if (this.busy()) return;
        const confirmed = await this.confirm.confirm({
            title: 'Teslimatı onayla',
            message: `${document.waybillNo} numaralı irsaliye müşteriye teslim edildi mi?`,
            confirmText: 'Teslim edildi'
        });
        if (confirmed) this.send(this.sales.deliver(document.id));
    }

    receive(line: ShipmentDocument['lines'][number]): void {
        const quantity = this.returns[line.id];
        if (!(quantity > 0) || quantity > Number((line.quantity - line.returned).toFixed(4)) || Number(quantity.toFixed(3)) !== quantity) {
            this.error.set('İade miktarı teslim edilen bakiyeyi aşamaz. En fazla üç ondalık basamak girin.');
            return;
        }
        const key = JSON.stringify([line.id, quantity]);
        this.send(this.sales.receiveReturn(line.id, this.requestId(key), quantity), key);
    }

    private send(action: Observable<unknown>, key?: string): void {
        if (this.busy()) return;
        this.busy.set(true);
        this.error.set('');
        action.pipe(takeUntilDestroyed(this.destroy)).subscribe({
            next: () => {
                if (key) this.requestIds.delete(key);
                this.load();
            },
            error: err => this.showError(err)
        });
    }

    private showError(err: any): void {
        this.busy.set(false);
        this.error.set(err.error?.detail || (typeof err.error === 'string' ? err.error : 'İşlem tamamlanamadı. Tekrar deneyin.'));
    }
}
