import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { SalesOrderService, ShipmentBalance, ShipmentDocument } from '../../core/services/sales-order.service';
import { InvoiceService } from '../../core/services/invoice.service';
import { InvoiceType } from '../../core/models/invoice.model';
import { CreateSalesOrderRequest, OrderStatus, SalesOrder } from '../../core/models/sales-order.model';
import { CariAccountService } from '../../core/services/cari-account.service';
import { CariAccount } from '../../core/models/cari-account.model';
import { ProductService } from '../../core/services/product.service';
import { WarehouseService } from '../../core/services/warehouse.service';
import { ConfirmService } from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { ToastService } from '../../core/services/toast.service';

type OrderRow = {
    id: string;
    orderNumber: string;
    cariAccountName: string;
    status: string;
    totalAmount: number;
    createdAt: string;
};

type OrderTimelineItem = {
    label: string;
    at: string;
    by?: string | null;
    tone: 'info' | 'success' | 'danger';
    note?: string | null;
    icon?: string;
};

@Component({
    selector: 'app-sales-orders',
    standalone: true,
    imports: [CommonModule, FormsModule],
    templateUrl: './sales-orders.component.html',
    styleUrls: ['./sales-orders.component.css', '../../shared/styles/crud-page.css']
})
export class SalesOrdersComponent implements OnInit {
    private salesOrderService = inject(SalesOrderService);
    private cariAccountService = inject(CariAccountService);
    private productService = inject(ProductService);
    private warehouseService = inject(WarehouseService);
    private confirmService = inject(ConfirmService);
    private toastService = inject(ToastService);

    searchTerm = '';
    sortColumn = '';
    sortDir: 'asc' | 'desc' = 'asc';
    activeTab = signal<'all' | 'Draft' | 'Approved' | 'Cancelled'>('all');
    showCreateModal = signal(false);
    showDetailModal = signal(false);
    showRejectModal = signal(false);
    isSaving = signal(false);
    isLoadingDetail = signal(false);
    isRejecting = signal(false);
    formError = signal('');
    rejectError = signal('');

    orders = signal<OrderRow[]>([]);
    buyers = signal<CariAccount[]>([]);
    products = signal<{ id: string; name: string; barcode: string; defaultSalePrice: number }[]>([]);
    warehouses = signal<{ id: string; name: string }[]>([]);
    selectedOrderDetail = signal<SalesOrder | null>(null);
    shipmentBalances = signal<ShipmentBalance[]>([]);
    shipmentDocuments = signal<ShipmentDocument[]>([]);
    returnQuantities: Record<string, number | null> = {};
    updatingShipment = signal(false);
    private returnRequests = new Map<string, string>();

    receiveReturn(orderId: string, lineId: string): void {
        const quantity = this.returnQuantities[lineId];
        if (!quantity || quantity <= 0 || this.updatingShipment()) return;
        const key = JSON.stringify([lineId, quantity]);
        const requestId = this.returnRequests.get(key) ?? crypto.randomUUID();
        this.returnRequests.set(key, requestId);
        this.updatingShipment.set(true);
        this.salesOrderService.receiveReturn(lineId, quantity, requestId)
            .pipe(finalize(() => this.updatingShipment.set(false))).subscribe({
                next: () => {
                    this.returnRequests.delete(key);
                    delete this.returnQuantities[lineId];
                    if (this.selectedOrderDetail()?.id === orderId) this.refreshDocuments(orderId);
                    this.toastService.success('İade alındı', 'Stok ve cari bakiye güncellendi.');
                },
                error: err => this.toastService.error('İade kaydedilemedi', typeof err.error === 'string' ? err.error : 'İrsaliye ve miktarı kontrol edin.')
            });
    }

    deliverShipment(orderId: string, shipmentId: string): void {
        if (this.updatingShipment()) return;
        this.updatingShipment.set(true);
        this.salesOrderService.deliverShipment(shipmentId).pipe(finalize(() => this.updatingShipment.set(false))).subscribe({
            next: () => { if (this.selectedOrderDetail()?.id === orderId) this.refreshDocuments(orderId); },
            error: () => this.toastService.error('Teslim kaydedilemedi', 'İrsaliye durumunu kontrol edin.')
        });
    }
    private invoices = inject(InvoiceService);
    invoiceType = InvoiceType.EFatura;
    invoicing = signal(false);

    refreshDocuments(orderId: string): void {
        this.shipmentDocuments.set([]);
        this.salesOrderService.shipmentDocuments(orderId).subscribe({
            next: rows => {
                if (this.selectedOrderDetail()?.id === orderId) this.shipmentDocuments.set(rows);
            },
            error: () => this.toastService.error('Sevkiyat', 'İrsaliye listesi yüklenemedi.')
        });
    }

    invoiceShipment(orderId: string, documentId: string, isReturn = false): void {
        if (this.invoicing()) return;
        this.invoicing.set(true);
        const request = { invoiceType: this.invoiceType };
        const invoice = isReturn
            ? this.invoices.createFromReturn(documentId, request)
            : this.invoices.createFromSalesOrder(orderId, request, documentId);
        invoice.subscribe({
            next: () => {
                this.invoicing.set(false);
                this.toastService.success('Fatura taslağı oluşturuldu', 'Taslağı faturalar ekranından inceleyebilirsiniz.');
                if (this.selectedOrderDetail()?.id === orderId) this.refreshDocuments(orderId);
            },
            error: () => {
                this.invoicing.set(false);
                this.toastService.error('Fatura oluşturulamadı', 'Kaynak belgenin fatura durumunu kontrol edin.');
                if (this.selectedOrderDetail()?.id === orderId) this.refreshDocuments(orderId);
            }
        });
    }
    dispatching = signal(false);
    quantities: Record<string, number | null> = {};
    private lastDispatch?: { signature: string; key: string };

    refreshShipments(orderId: string): void {
        this.refreshDocuments(orderId);
        this.shipmentBalances.set([]);
        this.quantities = {};
        this.salesOrderService.shipmentBalances(orderId).subscribe({
            next: rows => {
                if (this.selectedOrderDetail()?.id === orderId) this.shipmentBalances.set(rows);
            },
            error: () => this.toastService.error('Sevkiyat', 'Kalan miktarlar yüklenemedi.')
        });
    }

    dispatch(orderId: string): void {
        const lines = this.shipmentBalances().map(row => ({
            orderLineId: row.orderLineId, quantity: this.quantities[row.orderLineId] ?? 0
        })).filter(line => line.quantity !== 0);
        if (!lines.length || this.dispatching()) return;
        const signature = JSON.stringify([orderId, lines]);
        if (this.lastDispatch?.signature !== signature) this.lastDispatch = {signature, key: crypto.randomUUID()};
        this.dispatching.set(true);
        this.salesOrderService.dispatch(orderId, this.lastDispatch.key, lines).subscribe({
            next: () => {
                this.dispatching.set(false);
                this.lastDispatch = undefined;
                this.toastService.success('Sevkiyat kaydedildi', 'Çıkış irsaliyesi oluşturuldu.');
                if (this.selectedOrderDetail()?.id === orderId) this.refreshShipments(orderId);
            },
            error: err => {
                this.dispatching.set(false);
                this.toastService.error('Sevkiyat kaydedilemedi', typeof err.error === 'string' ? err.error : 'Kalan miktarı kontrol edin.');
            }
        });
    }
    private cariMap = new Map<string, string>();

    formData = {
        customerCariAccountId: '',
        warehouseId: '',
        items: [{ productId: '', productName: '', quantity: 1, unitPrice: 0 }]
    };

    rejectTargetId = signal<string | null>(null);
    rejectReason = '';

    ngOnInit(): void {
        this.loadBuyers();
        this.loadProducts();
        this.loadWarehouses();
    }

    loadOrders(): void {
        this.salesOrderService.getAll().subscribe({
            next: data => this.orders.set(data.map(o => ({
                id: o.id,
                orderNumber: o.orderNo || o.id.substring(0, 8),
                cariAccountName: this.cariMap.get(o.customerCariAccountId) || `${o.customerCariAccountId.substring(0, 8)}...`,
                status: this.mapStatus(o.status),
                totalAmount: o.totalAmount,
                createdAt: (o.createdAtUtc || o.orderDateUtc).split('T')[0]
            }))),
            error: () => this.toastService.error('Hata', 'Siparisler yuklenemedi.')
        });
    }

    private loadBuyers(): void {
        this.cariAccountService.getBuyers().subscribe({
            next: data => {
                this.buyers.set(data);
                data.forEach(b => this.cariMap.set(b.id, b.name));
                this.loadOrders();
            },
            error: () => this.loadOrders()
        });
    }

    private loadProducts(): void {
        this.productService.getAll().subscribe({
            next: data => this.products.set(data.map(p => ({
                id: p.id,
                name: p.name,
                barcode: p.barcodeEan13 || '',
                defaultSalePrice: p.defaultSalePrice || 0
            })))
        });
    }

    private loadWarehouses(): void {
        this.warehouseService.getAll().subscribe({
            next: data => {
                this.warehouses.set(data.map(w => ({ id: w.id, name: w.name })));
                if (data.length > 0) this.formData.warehouseId = data[0].id;
            }
        });
    }

    mapStatus(status: OrderStatus): string {
        switch (status) {
            case OrderStatus.Approved: return 'Approved';
            case OrderStatus.Draft: return 'Draft';
            case OrderStatus.Cancelled: return 'Cancelled';
            default: return 'Draft';
        }
    }

    sort(col: string): void {
        if (this.sortColumn === col) { this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc'; }
        else { this.sortColumn = col; this.sortDir = 'asc'; }
    }

    get filteredOrders() {
        let items = this.orders();
        const tab = this.activeTab();
        if (tab !== 'all') items = items.filter(o => o.status === tab);
        const term = this.searchTerm.toLowerCase();
        if (term) items = items.filter(o => o.orderNumber.toLowerCase().includes(term) || o.cariAccountName.toLowerCase().includes(term));
        if (this.sortColumn) {
            const dir = this.sortDir === 'asc' ? 1 : -1;
            const col = this.sortColumn as keyof OrderRow;
            items = [...items].sort((a, b) => typeof a[col] === 'number' ? dir * ((a[col] as number) - (b[col] as number)) : dir * String(a[col]).localeCompare(String(b[col]), 'tr'));
        }
        return items;
    }

    getStatusBadge(s: string) { return s === 'Approved' ? 'badge-success' : s === 'Draft' ? 'badge-warning' : 'badge-danger'; }
    getStatusLabel(s: string) { return s === 'Approved' ? 'Onayli' : s === 'Draft' ? 'Taslak' : 'Reddedildi'; }

    openCreateModal(): void {
        this.formData = {
            customerCariAccountId: '',
            warehouseId: this.warehouses().length > 0 ? this.warehouses()[0].id : '',
            items: [{ productId: '', productName: '', quantity: 1, unitPrice: 0 }]
        };
        this.formError.set('');
        this.showCreateModal.set(true);
    }

    closeCreateModal(): void { this.showCreateModal.set(false); }

    openOrderDetail(id: string): void {
        this.isLoadingDetail.set(true);
        this.showDetailModal.set(true);
        this.salesOrderService.getById(id).subscribe({
            next: order => {
                this.selectedOrderDetail.set(order);
                if (this.mapStatus(order.status) === 'Approved') this.refreshShipments(order.id);
                this.isLoadingDetail.set(false);
            },
            error: err => {
                this.showDetailModal.set(false);
                this.isLoadingDetail.set(false);
                this.toastService.error('Hata', err.error?.detail || 'Siparis detayi yuklenemedi.');
            }
        });
    }

    closeDetailModal(): void {
        this.showDetailModal.set(false);
        this.selectedOrderDetail.set(null);
    }

    openRejectModal(orderId: string): void {
        this.rejectTargetId.set(orderId);
        this.rejectReason = '';
        this.rejectError.set('');
        this.showRejectModal.set(true);
    }

    closeRejectModal(): void {
        this.showRejectModal.set(false);
        this.rejectReason = '';
        this.rejectError.set('');
        this.rejectTargetId.set(null);
    }

    addItem(): void {
        this.formData.items.push({ productId: '', productName: '', quantity: 1, unitPrice: 0 });
    }

    removeItem(index: number): void {
        if (this.formData.items.length > 1) this.formData.items.splice(index, 1);
    }

    onProductSelect(item: any, productId: string): void {
        item.productId = productId;
        const product = this.products().find(p => p.id === productId);
        if (product) {
            item.productName = product.name;
            item.unitPrice = product.defaultSalePrice;
        }
    }

    getFormTotal(): number {
        return this.formData.items.reduce((s, it) => s + it.quantity * it.unitPrice, 0);
    }

    saveOrder(): void {
        if (!this.formData.customerCariAccountId) {
            this.formError.set('Lutfen bir musteri secin.');
            return;
        }
        if (!this.formData.warehouseId) {
            this.formError.set('Lutfen bir depo secin.');
            return;
        }
        if (this.formData.items.some(it => !it.productId)) {
            this.formError.set('Tum kalemlerde urun secilmelidir.');
            return;
        }

        this.isSaving.set(true);
        this.formError.set('');

        const now = new Date();
        const orderNo = 'SS-' + now.getFullYear() +
            String(now.getMonth() + 1).padStart(2, '0') +
            String(now.getDate()).padStart(2, '0') + '-' +
            String(now.getHours()).padStart(2, '0') +
            String(now.getMinutes()).padStart(2, '0') +
            String(now.getSeconds()).padStart(2, '0');

        const request: CreateSalesOrderRequest = {
            orderNo,
            customerCariAccountId: this.formData.customerCariAccountId,
            warehouseId: this.formData.warehouseId,
            items: this.formData.items.map(it => ({
                productId: it.productId,
                quantity: it.quantity,
                unitPrice: it.unitPrice
            }))
        };

        this.salesOrderService.create(request).subscribe({
            next: () => {
                this.isSaving.set(false);
                this.closeCreateModal();
                this.loadOrders();
                this.toastService.success('Basarili', 'Satis siparisi olusturuldu.');
            },
            error: (err) => {
                this.isSaving.set(false);
                this.formError.set(err.error?.detail || 'Siparis olusturulamadi.');
            }
        });
    }

    approveOrder(id: string): void {
        this.salesOrderService.approve(id).subscribe({
            next: () => {
                this.loadOrders();
                if (this.selectedOrderDetail()?.id === id) {
                    this.openOrderDetail(id);
                }
                this.toastService.success('Basarili', 'Siparis onaylandi.');
            },
            error: (err) => this.toastService.error('Hata', err.error?.detail || 'Onaylama basarisiz.')
        });
    }

    confirmRejectOrder(): void {
        const orderId = this.rejectTargetId();
        if (!orderId) {
            this.rejectError.set('Siparis secilemedi.');
            return;
        }
        if (!this.rejectReason.trim()) {
            this.rejectError.set('Red nedeni zorunludur.');
            return;
        }

        this.isRejecting.set(true);
        this.rejectError.set('');
        this.salesOrderService.reject(orderId, this.rejectReason.trim()).subscribe({
            next: () => {
                this.isRejecting.set(false);
                this.closeRejectModal();
                this.loadOrders();
                this.toastService.success('Basarili', 'Siparis reddedildi.');
            },
            error: err => {
                this.isRejecting.set(false);
                this.rejectError.set(err.error?.detail || 'Red islemi basarisiz.');
            }
        });
    }

    async deleteOrder(id: string): Promise<void> {
        const confirmed = await this.confirmService.confirm({
            title: 'Silme Onayi',
            message: 'Bu siparisi silmek istediginize emin misiniz?',
            confirmText: 'Sil',
            type: 'danger'
        });
        if (!confirmed) return;
        this.salesOrderService.delete(id).subscribe({
            next: () => { this.loadOrders(); this.toastService.success('Silindi', 'Siparis silindi'); },
            error: (err) => this.toastService.error('Hata', err.error?.detail || 'Silme basarisiz.')
        });
    }

    getTimeline(order: SalesOrder | null): OrderTimelineItem[] {
        if (!order) return [];

        const items: OrderTimelineItem[] = [
            {
                label: 'Olusturuldu',
                at: order.createdAtUtc || order.orderDateUtc,
                tone: 'info',
                icon: 'edit_note'
            }
        ];

        if (order.approvedAtUtc) {
            items.push({
                label: 'Onaylandi',
                at: order.approvedAtUtc,
                by: order.approvedByUserName,
                tone: 'success',
                icon: 'task_alt'
            });
        }

        if (order.cancelledAtUtc) {
            items.push({
                label: 'Reddedildi',
                at: order.cancelledAtUtc,
                by: order.cancelledByUserName,
                tone: 'danger',
                note: order.cancellationReason,
                icon: 'cancel'
            });
        }

        return items;
    }

    getTimelineDuration(order: SalesOrder | null): string {
        if (!order) return '-';
        const start = new Date(order.createdAtUtc || order.orderDateUtc).getTime();
        const end = order.approvedAtUtc
            ? new Date(order.approvedAtUtc).getTime()
            : order.cancelledAtUtc
                ? new Date(order.cancelledAtUtc).getTime()
                : Date.now();
        return this.formatDuration(Math.max(0, end - start));
    }

    getTimelineOwner(order: SalesOrder | null): string {
        if (!order) return '-';
        return order.approvedByUserName || order.cancelledByUserName || 'Sistem';
    }

    getTimelineStatusHint(order: SalesOrder | null): string {
        if (!order) return '-';
        if (order.approvedAtUtc) return 'Siparis tamamlandi';
        if (order.cancelledAtUtc) return 'Siparis reddedildi';
        return 'Onay bekliyor';
    }

    private formatDuration(durationMs: number): string {
        const totalMinutes = Math.max(1, Math.round(durationMs / 60000));
        if (totalMinutes < 60) return `${totalMinutes} dk`;
        const hours = Math.floor(totalMinutes / 60);
        const minutes = totalMinutes % 60;
        if (hours < 24) return minutes ? `${hours} sa ${minutes} dk` : `${hours} sa`;
        const days = Math.floor(hours / 24);
        const remainingHours = hours % 24;
        return remainingHours ? `${days} gun ${remainingHours} sa` : `${days} gun`;
    }
}
