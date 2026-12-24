import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { PurchaseOrderService } from '../../core/services/purchase-order.service';
import { InvoiceService } from '../../core/services/invoice.service';
import { InvoiceType, SupplierInvoiceTotals } from '../../core/models/invoice.model';
import { OrderStatus } from '../../core/models/sales-order.model';
import {
    CreatePurchaseOrderRequest,
    PurchaseOrder,
    PurchaseReceiptProgress,
    PurchaseReceiptRequest,
    PurchaseRecommendationHistoryDetail,
    PurchaseRecommendationHistoryListItem,
    PurchaseRecommendationItem,
    PurchaseRecommendationResponse,
    PurchaseRecommendationSupplierGroup,
    UninvoicedReceiptOrder
} from '../../core/models/purchase-order.model';
import { CariAccountService } from '../../core/services/cari-account.service';
import { CariAccount } from '../../core/models/cari-account.model';
import { ProductService } from '../../core/services/product.service';
import { WarehouseService } from '../../core/services/warehouse.service';
import { ConfirmService } from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { ToastService } from '../../core/services/toast.service';
import { firstValueFrom, Subscription } from 'rxjs';

type OrderRow = {
    id: string;
    orderNumber: string;
    cariAccountName: string;
    status: string;
    hasPendingReceipt?: boolean;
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
    selector: 'app-purchase-orders',
    standalone: true,
    imports: [CommonModule, FormsModule, RouterLink],
    templateUrl: './purchase-orders.component.html',
    styleUrls: ['./purchase-orders.component.css', '../../shared/styles/crud-page.css']
})
export class PurchaseOrdersComponent implements OnInit {
    private route = inject(ActivatedRoute, { optional: true });
    private router = inject(Router, { optional: true });
    private purchaseOrderService = inject(PurchaseOrderService);
    private invoiceService = inject(InvoiceService);
    private cariAccountService = inject(CariAccountService);
    private productService = inject(ProductService);
    private warehouseService = inject(WarehouseService);
    private confirmService = inject(ConfirmService);
    private toastService = inject(ToastService);

    searchTerm = signal('');
    sortColumn = signal<keyof OrderRow | ''>('');
    sortDir = signal<'asc' | 'desc'>('asc');
    activeTab = signal<'all' | 'Draft' | 'Approved' | 'Cancelled' | 'receiving' | 'invoicing'>('all');
    uninvoicedReceipts = signal<ReadonlyMap<string, UninvoicedReceiptOrder>>(new Map());
    invoiceQueueWarehouseId = signal('');
    invoiceQueueSupplierId = signal('');
    private invoiceQueueRequest?: Subscription;
    invoiceQueueLoading = signal(false);
    invoiceQueueError = signal(false);
    showCreateModal = signal(false);
    showRecommendationModal = signal(false);
    showDetailModal = signal(false);
    showRejectModal = signal(false);
    isSaving = signal(false);
    isLoadingRecommendations = signal(false);
    isCreatingSplitDrafts = signal(false);
    private pendingSplitDrafts: CreatePurchaseOrderRequest[] = [];
    isLoadingRecommendationHistory = signal(false);
    isLoadingDetail = signal(false);
    isRejecting = signal(false);
    formError = signal('');
    recommendationError = signal('');
    rejectError = signal('');
    recommendationSource = signal<'live' | 'history'>('live');

    orders = signal<OrderRow[]>([]);
    suppliers = signal<CariAccount[]>([]);
    products = signal<{ id: string; name: string; barcode: string; defaultSalePrice: number }[]>([]);
    warehouses = signal<{ id: string; name: string }[]>([]);
    recommendations = signal<PurchaseRecommendationItem[]>([]);
    recommendationWarehouseId = signal('');
    recommendationWarehouseName = computed(() =>
        this.warehouses().find(warehouse => warehouse.id === this.recommendationWarehouseId())?.name);
    recommendationSummary = signal<PurchaseRecommendationResponse['summary'] | null>(null);
    recommendationGroups = signal<PurchaseRecommendationSupplierGroup[]>([]);
    recommendationHistory = signal<PurchaseRecommendationHistoryListItem[]>([]);
    selectedRecommendationHistoryId = signal<string | null>(null);
    selectedRecommendationHistoryDetail = signal<PurchaseRecommendationHistoryDetail | null>(null);
    selectedOrderDetail = signal<PurchaseOrder | null>(null);
    receiptProgress = signal<PurchaseReceiptProgress | null>(null);
    hasRemainingReceipts = computed(() => this.receiptProgress()?.lines.some(line => line.received < line.ordered) ?? false);
    receiptError = signal('');
    linkedReceiptId = signal<string | null>(null);
    isReceiving = signal(false);
    invoiceReceiptId = signal<string | null>(null);
    receiptInvoiceNumber = '';
    receiptInvoiceLines: { orderLineId: string; quantity: number | null; unitPrice: number | null; discountRate: number | null }[] = [];
    receiptInvoiceTotals: Record<keyof SupplierInvoiceTotals, number | null> = { subtotal: null, discountTotal: 0, taxTotal: null, grandTotal: null };
    expectedReceiptInvoiceTotals = signal<SupplierInvoiceTotals | null>(null);
    readonly receiptTotalFields = [
        { key: 'subtotal', label: 'Ara toplam' },
        { key: 'discountTotal', label: 'İskonto toplamı' },
        { key: 'taxTotal', label: 'KDV toplamı' },
        { key: 'grandTotal', label: 'Genel toplam' }
    ] as const;
    receiptInvoiceType = InvoiceType.EFatura;
    readonly invoiceTypes = InvoiceType;
    pendingReceipts = new Map<string, PurchaseReceiptRequest>();
    receiptQuantities: Record<string, number | null> = {};
    receiptLots: Record<string, string> = {};
    receiptShelves: Record<string, string> = {};
    newLotNumbers: Record<string, string> = {};
    newLotExpiry: Record<string, string> = {};
    private cariMap = new Map<string, string>();

    recommendationHistorySearch = '';
    recommendationHistoryTake = 12;
    recommendationHistoryOnlySameWarehouse = false;

    recommendationFilters = {
        warehouseId: '',
        supplierCariAccountId: '',
        analysisDays: 30,
        coverageDays: 21,
        maxItems: 20,
        criticalOnly: true
    };

    formData = {
        supplierCariAccountId: '',
        warehouseId: '',
        items: [{ productId: '', productName: '', quantity: 1, unitPrice: 0 }]
    };

    rejectTargetId = signal<string | null>(null);

    // Akıllı Satın Alma: Erken Ödeme / Peşin İskonto Tasarruf Simülatörü
    earlyPayDiscountPct = signal(3.5);
    readonly draftTotalAmount = computed(() =>
        this.orders()
            .filter(o => o.status === 'Draft')
            .reduce((sum, o) => sum + (o.totalAmount || 0), 0)
    );
    readonly estimatedEarlyPaySavings = computed(() =>
        Math.round(this.draftTotalAmount() * (this.earlyPayDiscountPct() / 100) * 100) / 100
    );
    rejectReason = '';

    readonly filteredOrders = computed(() => {
        let items = this.orders();
        const tab = this.activeTab();
        if (tab === 'receiving') items = items.filter(o => o.hasPendingReceipt);
        else if (tab === 'invoicing') items = items.filter(o => this.uninvoicedReceipts().has(o.id));
        else if (tab !== 'all') items = items.filter(o => o.status === tab);

        const term = this.searchTerm().trim().toLocaleLowerCase('tr-TR');
        if (term) {
            items = items.filter(o =>
                o.orderNumber.toLocaleLowerCase('tr-TR').includes(term) ||
                o.cariAccountName.toLocaleLowerCase('tr-TR').includes(term)
            );
        }

        const col = this.sortColumn();
        if (col) {
            const dir = this.sortDir() === 'asc' ? 1 : -1;
            items = [...items].sort((a, b) =>
                typeof a[col] === 'number'
                    ? dir * ((a[col] as number) - (b[col] as number))
                    : dir * String(a[col]).localeCompare(String(b[col]), 'tr')
            );
        } else if (tab === 'invoicing') {
            const queue = this.uninvoicedReceipts();
            items.sort((a, b) => Date.parse(queue.get(a.id)!.oldestReceiptAtUtc) - Date.parse(queue.get(b.id)!.oldestReceiptAtUtc));
        }

        return items;
    });

    readonly visibleInvoiceQueueSummary = computed(() => {
        const queue = this.uninvoicedReceipts();
        let count = 0;
        let cents = 0;
        for (const order of this.filteredOrders()) {
            const receipt = queue.get(order.id);
            if (!receipt) continue;
            count += receipt.pendingReceiptCount;
            cents += Math.round(receipt.pendingNetAmount * 100);
        }
        return { count, netAmount: cents / 100 };
    });

    readonly filteredRecommendationHistory = computed(() => {
        const term = this.recommendationHistorySearch.trim().toLocaleLowerCase('tr-TR');
        const warehouseId = this.recommendationFilters.warehouseId;

        return this.recommendationHistory().filter(entry => {
            if (this.recommendationHistoryOnlySameWarehouse && warehouseId && entry.warehouseId !== warehouseId) {
                return false;
            }

            if (!term) {
                return true;
            }

            return [
                entry.warehouseName,
                entry.supplierName,
                entry.createdByUserName,
                `${entry.analysisDays}`,
                `${entry.coverageDays}`
            ].some(value => (value ?? '').toLocaleLowerCase('tr-TR').includes(term));
        });
    });

    readonly selectedRecommendationHistoryEntry = computed(() => {
        const id = this.selectedRecommendationHistoryId();
        if (!id) {
            return null;
        }

        return this.recommendationHistory().find(entry => entry.id === id) ?? null;
    });

    readonly recommendationPreviewItems = computed(() =>
        this.recommendations()
            .slice()
            .sort((a, b) => b.recommendedOrderQuantity - a.recommendedOrderQuantity)
            .slice(0, 3)
    );

    ngOnInit(): void {
        this.loadSuppliers();
        this.loadProducts();
        this.loadWarehouses();
        const params = this.route?.snapshot.queryParamMap;
        const orderId = params?.get('orderId');
        if (orderId && /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(orderId)) {
            this.openOrderDetail(orderId, params?.get('receiptId') ?? null);
        }
    }

    loadOrders(): void {
        if (this.activeTab() === 'invoicing') this.loadUninvoicedReceipts();
        this.purchaseOrderService.getAll().subscribe({
            next: data => this.orders.set(data.map(o => ({
                id: o.id,
                orderNumber: o.orderNo || o.id.substring(0, 8),
                cariAccountName: this.cariMap.get(o.supplierCariAccountId) || `${o.supplierCariAccountId.substring(0, 8)}...`,
                status: this.mapStatus(o.status),
                hasPendingReceipt: o.hasPendingReceipt === true,
                totalAmount: o.totalAmount,
                createdAt: (o.createdAtUtc || o.orderDateUtc).split('T')[0]
            }))),
            error: () => this.toastService.error('Hata', 'Satin alma siparisleri yuklenemedi.')
        });
    }

    openInvoiceQueue(): void {
        this.activeTab.set('invoicing');
        this.loadUninvoicedReceipts();
    }

    selectInvoiceQueueWarehouse(warehouseId: string): void {
        this.invoiceQueueWarehouseId.set(warehouseId);
        this.loadUninvoicedReceipts();
    }

    selectInvoiceQueueSupplier(supplierId: string): void {
        this.invoiceQueueSupplierId.set(supplierId);
        this.loadUninvoicedReceipts();
    }

    private loadUninvoicedReceipts(): void {
        this.invoiceQueueRequest?.unsubscribe();
        this.invoiceQueueLoading.set(true);
        this.invoiceQueueError.set(false);
        this.invoiceQueueRequest = this.purchaseOrderService.getUninvoicedReceipts(
            this.invoiceQueueWarehouseId() || undefined, this.invoiceQueueSupplierId() || undefined).subscribe({
            next: rows => {
                this.uninvoicedReceipts.set(new Map(rows.map(row => [row.orderId, row])));
                this.invoiceQueueLoading.set(false);
            },
            error: () => {
                this.uninvoicedReceipts.set(new Map());
                this.invoiceQueueLoading.set(false);
                this.invoiceQueueError.set(true);
            }
        });
    }

    private loadSuppliers(): void {
        this.cariAccountService.getSuppliers().subscribe({
            next: data => {
                this.suppliers.set(data);
                data.forEach(s => this.cariMap.set(s.id, s.name));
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
                const mapped = data.map(w => ({ id: w.id, name: w.name }));
                this.warehouses.set(mapped);
                if (mapped.length > 0) {
                    this.formData.warehouseId = mapped[0].id;
                    this.recommendationFilters.warehouseId = mapped[0].id;
                }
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

    sort(col: keyof OrderRow): void {
        if (this.sortColumn() === col) {
            this.sortDir.update(direction => direction === 'asc' ? 'desc' : 'asc');
        } else {
            this.sortColumn.set(col);
            this.sortDir.set('asc');
        }
    }

    getStatusBadge(s: string) { return s === 'Approved' ? 'badge-success' : s === 'Draft' ? 'badge-warning' : 'badge-danger'; }
    getStatusLabel(s: string) { return s === 'Approved' ? 'Onayli' : s === 'Draft' ? 'Taslak' : 'Reddedildi'; }
    getApprovedTotal(): number { return this.orders().filter(o => o.status === 'Approved').reduce((sum, o) => sum + o.totalAmount, 0); }
    getPendingCount(): number { return this.orders().filter(o => o.status === 'Draft').length; }
    getRejectedCount(): number { return this.orders().filter(o => o.status === 'Cancelled').length; }

    openCreateModal(): void {
        this.formData = {
            supplierCariAccountId: '',
            warehouseId: this.warehouses().length > 0 ? this.warehouses()[0].id : '',
            items: [{ productId: '', productName: '', quantity: 1, unitPrice: 0 }]
        };
        this.formError.set('');
        this.showCreateModal.set(true);
    }

    closeCreateModal(): void {
        this.showCreateModal.set(false);
    }

    openRecommendationModal(): void {
        if (!this.recommendationFilters.warehouseId && this.warehouses().length > 0) {
            this.recommendationFilters.warehouseId = this.warehouses()[0].id;
        }
        this.showRecommendationModal.set(true);
        this.loadRecommendations();
        this.loadRecommendationHistory();
    }

    closeRecommendationModal(): void {
        if (this.isCreatingSplitDrafts()) return;
        this.showRecommendationModal.set(false);
        this.selectedRecommendationHistoryId.set(null);
        this.selectedRecommendationHistoryDetail.set(null);
        this.recommendationSource.set('live');
    }

    openOrderDetail(id: string, receiptId: string | null = null): void {
        this.linkedReceiptId.set(receiptId);
        this.invoiceReceiptId.set(null);
        this.receiptProgress.set(null);
        this.receiptError.set('');
        this.receiptQuantities = {};
        this.receiptLots = {};
        this.receiptShelves = {};
        this.newLotNumbers = {};
        this.newLotExpiry = {};
        this.isLoadingDetail.set(true);
        this.showDetailModal.set(true);
        this.purchaseOrderService.getById(id).subscribe({
            next: order => {
                this.selectedOrderDetail.set(order);
                this.isLoadingDetail.set(false);
                if (order.receiveSeparately) this.loadReceiptProgress(id);
            },
            error: err => {
                this.showDetailModal.set(false);
                this.isLoadingDetail.set(false);
                this.toastService.error('Hata', err.error?.detail || 'Siparis detayi yuklenemedi.');
            }
        });
    }

    openReceiptInvoice(receiptId: string): void {
        const receipt = this.receiptProgress()?.history?.find(entry => entry.id === receiptId);
        if (!receipt) return;
        this.receiptError.set('');
        this.receiptInvoiceNumber = '';
        this.receiptInvoiceTotals = { subtotal: null, discountTotal: 0, taxTotal: null, grandTotal: null };
        this.expectedReceiptInvoiceTotals.set(null);
        this.receiptInvoiceLines = receipt.lines.map(line => ({
            orderLineId: line.orderLineId,
            quantity: null,
            unitPrice: null,
            discountRate: 0
        }));
        this.receiptInvoiceType = InvoiceType.EFatura;
        this.invoiceReceiptId.set(receiptId);
    }

    createReceiptInvoice(id: string, receiptId: string): void {
        if (this.isReceiving()) return;
        const invoiceNumber = this.receiptInvoiceNumber.trim();
        if (!invoiceNumber) {
            this.receiptError.set('Tedarikçi fatura numarasını girin.');
            return;
        }
        const supplierLines = this.receiptInvoiceLines.map(line => ({
            orderLineId: line.orderLineId,
            quantity: line.quantity ?? NaN,
            unitPrice: line.unitPrice ?? NaN,
            discountRate: line.discountRate ?? 0
        }));
        if (!supplierLines.length || supplierLines.some(line =>
            !Number.isFinite(line.quantity) || line.quantity <= 0 || Number(line.quantity.toFixed(3)) !== line.quantity ||
            !Number.isFinite(line.unitPrice) || line.unitPrice < 0 || Number(line.unitPrice.toFixed(2)) !== line.unitPrice ||
            !Number.isFinite(line.discountRate) || line.discountRate < 0 || line.discountRate > 100 ||
            Number(line.discountRate.toFixed(2)) !== line.discountRate)) {
            this.receiptError.set('Her kalem için miktarı, TL birim fiyatını ve varsa %0–100 arası iskontoyu girin.');
            return;
        }
        const supplierTotals = {
            subtotal: this.receiptInvoiceTotals.subtotal ?? NaN,
            discountTotal: this.receiptInvoiceTotals.discountTotal ?? 0,
            taxTotal: this.receiptInvoiceTotals.taxTotal ?? NaN,
            grandTotal: this.receiptInvoiceTotals.grandTotal ?? NaN
        };
        if (Object.values(supplierTotals).some(amount => !Number.isFinite(amount) || amount < 0 ||
            Number(amount.toFixed(2)) !== amount)) {
            this.receiptError.set('Tedarikçi belgesindeki toplamları TL olarak girin.');
            return;
        }

        this.isReceiving.set(true);
        this.receiptError.set('');
        this.expectedReceiptInvoiceTotals.set(null);
        this.invoiceService.createFromPurchaseOrder(id,
            { invoiceNumber, invoiceType: this.receiptInvoiceType, supplierLines, supplierTotals }, receiptId)
            .subscribe({
                next: () => {
                    this.isReceiving.set(false);
                    this.invoiceReceiptId.set(null);
                    this.receiptProgress.set(null);
                    this.loadReceiptProgress(id);
                    this.toastService.success('Başarılı', 'Alış faturası taslağı oluşturuldu.');
                    if (this.activeTab() === 'invoicing') this.loadUninvoicedReceipts();
                },
                error: err => {
                    this.isReceiving.set(false);
                    this.receiptError.set(err.error?.detail || (typeof err.error === 'string' ? err.error :
                        'Fatura oluşturulamadı. Tekrar denemeden önce fatura listesini kontrol edin.'));
                    this.expectedReceiptInvoiceTotals.set(err.error?.expectedTotals ?? null);
                    if (!err.error?.differences && !err.error?.expectedTotals) this.loadReceiptProgress(id);
                }
            });
    }

    closeDetailModal(): void {
        if (this.isReceiving()) return;
        this.showDetailModal.set(false);
        this.selectedOrderDetail.set(null);
        this.linkedReceiptId.set(null);
        if (this.route?.snapshot.queryParamMap.has('orderId')) {
            void this.router?.navigate([], {
                relativeTo: this.route,
                queryParams: { orderId: null, receiptId: null },
                queryParamsHandling: 'merge',
                replaceUrl: true
            });
        }
    }

    loadReceiptProgress(id: string): void {
        this.purchaseOrderService.getReceiptProgress(id).subscribe({
            next: progress => {
                if (this.selectedOrderDetail()?.id === id) this.receiptProgress.set(progress);
            },
            error: () => {
                if (this.selectedOrderDetail()?.id === id) this.receiptError.set('Mal kabul bilgileri yüklenemedi.');
            }
        });
    }

    createLot(orderLineId: string, productId: string): void {
        const order = this.selectedOrderDetail();
        const lotNo = this.newLotNumbers[orderLineId]?.trim();
        if (!order || !lotNo || this.isReceiving()) return;
        this.isReceiving.set(true);
        this.receiptError.set('');
        this.purchaseOrderService.createReceiptLot(order.warehouseId, productId, lotNo, this.newLotExpiry[orderLineId] || null)
            .subscribe({
                next: id => {
                    this.isReceiving.set(false);
                    if (this.selectedOrderDetail()?.id !== order.id) return;
                    this.receiptLots[orderLineId] = id;
                    this.newLotNumbers[orderLineId] = this.newLotExpiry[orderLineId] = '';
                    this.loadReceiptProgress(order.id);
                },
                error: err => {
                    this.isReceiving.set(false);
                    this.receiptError.set(typeof err.error === 'string' ? err.error : err.error?.detail || 'Lot oluşturulamadı.');
                }
            });
    }

    receiveOrder(id: string): void {
        if (this.isReceiving()) return;
        let request = this.pendingReceipts.get(id);
        if (!request) {
            const lines = (this.receiptProgress()?.lines ?? []).map(line => ({
                orderLineId: line.orderLineId,
                quantity: this.receiptQuantities[line.orderLineId] ?? 0,
                remaining: Number((line.ordered - line.received).toFixed(3))
            })).filter(line => line.quantity !== 0);
            if (!lines.length || lines.some(line => !Number.isFinite(line.quantity) || line.quantity < 0
                || line.quantity > line.remaining || Number(line.quantity.toFixed(3)) !== line.quantity)) {
                this.receiptError.set('Kalan miktarı aşmayan, en fazla üç ondalıklı bir teslim miktarı girin.');
                return;
            }
            if (lines.some(line => !!this.receiptLots[line.orderLineId] !== !!this.receiptShelves[line.orderLineId])) {
                this.receiptError.set('Lot ve rafı birlikte seçin veya ikisini de boş bırakın.');
                return;
            }
            request = {
                requestId: crypto.randomUUID(),
                lines: lines.map(({ orderLineId, quantity }) => ({
                    orderLineId, quantity,
                    lotId: this.receiptLots[orderLineId] || undefined,
                    locationId: this.receiptShelves[orderLineId] || undefined
                }))
            };
            this.pendingReceipts.set(id, request);
        }

        this.receiptError.set('');
        this.isReceiving.set(true);
        this.purchaseOrderService.receive(id, request).subscribe({
            next: () => {
                this.pendingReceipts.delete(id);
                this.isReceiving.set(false);
                this.receiptQuantities = {};
                this.receiptLots = {};
                this.receiptShelves = {};
                this.receiptProgress.set(null);
                this.loadReceiptProgress(id);
                this.toastService.success('Başarılı', 'Mal kabulü kaydedildi.');
                this.loadOrders();
            },
            error: err => {
                this.isReceiving.set(false);
                if (err.status >= 400 && err.status < 500) this.pendingReceipts.delete(id);
                this.receiptError.set(err.error?.detail || (typeof err.error === 'string' ? err.error :
                    'Mal kabulü doğrulanamadı. Aynı kaydı yeniden deneyin.'));
            }
        });
    }

    async reverseReceipt(id: string, receiptId: string): Promise<void> {
        if (this.isReceiving()) return;
        const confirmed = await this.confirmService.confirm({
            title: 'Mal kabulünü geri al',
            message: 'Bu teslimatın miktarı stoktan ve tutarı tedarikçi borcundan düşülecek.',
            confirmText: 'Geri al',
            type: 'danger'
        });
        if (!confirmed || this.isReceiving() || this.selectedOrderDetail()?.id !== id) return;
        this.isReceiving.set(true);
        this.receiptError.set('');
        this.purchaseOrderService.reverseReceipt(id, receiptId).subscribe({
            next: () => {
                this.isReceiving.set(false);
                this.receiptQuantities = {};
                this.receiptProgress.set(null);
                this.loadReceiptProgress(id);
                this.toastService.success('Başarılı', 'Mal kabulü geri alındı.');
                this.loadOrders();
            },
            error: err => {
                this.isReceiving.set(false);
                this.receiptError.set(err.error?.detail || (typeof err.error === 'string' ? err.error :
                    'Mal kabulü geri alınamadı. İşlemi yeniden deneyin.'));
            }
        });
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

    loadRecommendations(): void {
        if (this.isCreatingSplitDrafts()) return;
        if (!this.recommendationFilters.warehouseId) {
            this.recommendationError.set('Oneri uretmek icin once depo secin.');
            this.recommendations.set([]);
            return;
        }

        this.isLoadingRecommendations.set(true);
        this.recommendationError.set('');
        this.purchaseOrderService.getRecommendations({
            warehouseId: this.recommendationFilters.warehouseId,
            supplierCariAccountId: this.recommendationFilters.supplierCariAccountId || undefined,
            analysisDays: this.recommendationFilters.analysisDays,
            coverageDays: this.recommendationFilters.coverageDays,
            maxItems: this.recommendationFilters.maxItems,
            criticalOnly: this.recommendationFilters.criticalOnly
        }).subscribe({
            next: response => {
                this.pendingSplitDrafts = [];
                this.recommendationWarehouseId.set(response.warehouseId);
                this.recommendationSummary.set(response.summary);
                this.recommendationGroups.set(response.supplierGroups);
                this.recommendations.set(response.items);
                this.selectedRecommendationHistoryId.set(null);
                this.selectedRecommendationHistoryDetail.set(null);
                this.recommendationSource.set('live');
                this.isLoadingRecommendations.set(false);
                this.loadRecommendationHistory();
            },
            error: err => {
                this.recommendationError.set(err?.error?.detail || 'Oneriler yuklenemedi.');
                this.recommendations.set([]);
                this.recommendationSummary.set(null);
                this.recommendationGroups.set([]);
                this.isLoadingRecommendations.set(false);
            }
        });
    }

    loadRecommendationHistory(): void {
        this.isLoadingRecommendationHistory.set(true);
        this.purchaseOrderService.getRecommendationHistory(this.recommendationHistoryTake).subscribe({
            next: data => {
                this.recommendationHistory.set(data);
                this.isLoadingRecommendationHistory.set(false);
            },
            error: () => {
                this.recommendationHistory.set([]);
                this.isLoadingRecommendationHistory.set(false);
            }
        });
    }

    applyRecommendationHistory(snapshotId: string): void {
        if (this.isCreatingSplitDrafts() || this.isLoadingRecommendations()) return;
        this.isLoadingRecommendations.set(true);
        this.recommendationError.set('');
        this.purchaseOrderService.getRecommendationHistoryById(snapshotId).subscribe({
            next: detail => {
                this.applyRecommendationHistoryDetail(detail);
                this.isLoadingRecommendations.set(false);
            },
            error: err => {
                this.recommendationError.set(err?.error?.detail || 'Gecmis oneri yuklenemedi.');
                this.isLoadingRecommendations.set(false);
            }
        });
    }

    private applyRecommendationHistoryDetail(detail: PurchaseRecommendationHistoryDetail): void {
        this.pendingSplitDrafts = [];
        this.recommendationWarehouseId.set(detail.warehouseId);
        this.selectedRecommendationHistoryId.set(detail.id);
        this.selectedRecommendationHistoryDetail.set(detail);
        this.recommendationSource.set('history');
        this.recommendationFilters = {
            warehouseId: detail.warehouseId,
            supplierCariAccountId: detail.supplierCariAccountId || '',
            analysisDays: detail.analysisDays,
            coverageDays: detail.coverageDays,
            maxItems: detail.maxItems,
            criticalOnly: detail.criticalOnly
        };
        this.recommendationSummary.set(detail.summary);
        this.recommendationGroups.set(detail.supplierGroups);
        this.recommendations.set(detail.items);
    }

    historyMatchesCurrentFilters(entry: PurchaseRecommendationHistoryListItem): boolean {
        return entry.warehouseId === this.recommendationFilters.warehouseId
            && (entry.supplierCariAccountId || '') === (this.recommendationFilters.supplierCariAccountId || '')
            && entry.analysisDays === this.recommendationFilters.analysisDays
            && entry.coverageDays === this.recommendationFilters.coverageDays
            && entry.criticalOnly === this.recommendationFilters.criticalOnly;
    }

    getRecommendationSourceLabel(): string {
        return this.recommendationSource() === 'history' ? 'Geçmiş öneri açık' : 'Canlı öneri açık';
    }

    applyRecommendationsToDraft(): void {
        const items = this.recommendations();
        const warehouseId = this.recommendationWarehouseId();
        if (!warehouseId || !items.length || this.isLoadingRecommendations() || this.isCreatingSplitDrafts()) {
            this.toastService.error('Hata', 'Aktarilacak oneri bulunamadi.');
            return;
        }

        const supplierId = items[0].suggestedSupplierCariAccountId;
        const sameSupplier = items.every(item => item.suggestedSupplierCariAccountId === supplierId);

        this.formData = {
            supplierCariAccountId: sameSupplier ? supplierId ?? '' : '',
            warehouseId,
            items: items.map(item => ({
                productId: item.productId,
                productName: item.productName,
                quantity: item.recommendedOrderQuantity,
                unitPrice: item.suggestedUnitPrice
            }))
        };

        this.formError.set('');
        this.showRecommendationModal.set(false);
        this.showCreateModal.set(true);
        this.toastService.success('Hazir', 'Oneriler taslak satin alma siparisine aktarildi.');
    }

    async createSupplierSplitDrafts(): Promise<void> {
        if (this.isCreatingSplitDrafts()) return;
        const items = this.recommendations();
        const warehouseId = this.recommendationWarehouseId();
        if (!warehouseId || !items.length || this.isLoadingRecommendations()) {
            this.toastService.error('Hata', 'Bolunecek oneri bulunamadi.');
            return;
        }

        const groups = items
            .filter(x => !!x.suggestedSupplierCariAccountId)
            .reduce((map, item) => {
                const key = item.suggestedSupplierCariAccountId as string;
                const list = map.get(key) ?? [];
                list.push(item);
                map.set(key, list);
                return map;
            }, new Map<string, PurchaseRecommendationItem[]>());

        if (!groups.size) {
            this.toastService.error('Hata', 'Tedarikci atanmamis oneriler taslaga bolunemedi.');
            return;
        }

        const skippedCount = items.filter(x => !x.suggestedSupplierCariAccountId).length;
        if (!this.pendingSplitDrafts.length) {
            this.pendingSplitDrafts = Array.from(groups.entries()).map(([supplierId, supplierItems]) => ({
                orderNo: `SA-${crypto.randomUUID().replaceAll('-', '').slice(0, 24)}`,
                supplierCariAccountId: supplierId,
                warehouseId,
                items: supplierItems.map(item => ({
                    productId: item.productId,
                    quantity: item.recommendedOrderQuantity,
                    unitPrice: item.suggestedUnitPrice
                }))
            }));
        }

        this.isCreatingSplitDrafts.set(true);
        this.recommendationError.set('');
        const attempts = this.pendingSplitDrafts;
        try {
            const results = await Promise.allSettled(attempts.map(async request =>
                firstValueFrom(this.purchaseOrderService.create(request))));
            this.pendingSplitDrafts = attempts.filter((_, index) => results[index].status === 'rejected');
            const matches = await Promise.all(this.pendingSplitDrafts.map(async request => {
                const order = await firstValueFrom(this.purchaseOrderService.findByNumber(request.orderNo)).catch(() => null);
                return order?.warehouseId === request.warehouseId && order.supplierCariAccountId === request.supplierCariAccountId;
            }));
            this.pendingSplitDrafts = this.pendingSplitDrafts.filter((_, index) => !matches[index]);
        } finally {
            this.isCreatingSplitDrafts.set(false);
        }

        this.loadOrders();
        if (this.pendingSplitDrafts.length) {
            this.recommendationError.set(
                `${groups.size - this.pendingSplitDrafts.length} taslak kaydedildi. ${this.pendingSplitDrafts.length} taslak doğrulanamadı. Yeniden denediğinizde yalnız bu taslaklar gönderilir.`);
            return;
        }

        this.closeRecommendationModal();
        this.toastService.success('Hazır',
            `${groups.size} taslak sipariş oluşturuldu${skippedCount ? `, ${skippedCount} tedarikçisiz kalem atlandı` : ''}.`);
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
        if (!this.formData.supplierCariAccountId) {
            this.formError.set('Lutfen bir tedarikci secin.');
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
        const orderNo = 'SA-' + now.getFullYear() +
            String(now.getMonth() + 1).padStart(2, '0') +
            String(now.getDate()).padStart(2, '0') + '-' +
            String(now.getHours()).padStart(2, '0') +
            String(now.getMinutes()).padStart(2, '0') +
            String(now.getSeconds()).padStart(2, '0');

        const request: CreatePurchaseOrderRequest = {
            orderNo,
            supplierCariAccountId: this.formData.supplierCariAccountId,
            warehouseId: this.formData.warehouseId,
            items: this.formData.items.map(it => ({
                productId: it.productId,
                quantity: it.quantity,
                unitPrice: it.unitPrice
            }))
        };

        this.purchaseOrderService.create(request).subscribe({
            next: () => {
                this.isSaving.set(false);
                this.closeCreateModal();
                this.loadOrders();
                this.toastService.success('Basarili', 'Satin alma siparisi olusturuldu.');
            },
            error: err => {
                this.isSaving.set(false);
                this.formError.set(err.error?.detail || 'Siparis olusturulamadi.');
            }
        });
    }

    approveOrder(id: string, receiveSeparately = false): void {
        this.purchaseOrderService.approve(id, receiveSeparately).subscribe({
            next: () => {
                this.loadOrders();
                if (this.selectedOrderDetail()?.id === id) {
                    this.openOrderDetail(id);
                }
                this.toastService.success('Basarili', 'Siparis onaylandi.');
            },
            error: err => this.toastService.error('Hata', err.error?.detail || 'Onaylama basarisiz.')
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
        this.purchaseOrderService.reject(orderId, this.rejectReason.trim()).subscribe({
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

        this.purchaseOrderService.delete(id).subscribe({
            next: () => {
                this.loadOrders();
                this.toastService.success('Silindi', 'Siparis silindi');
            },
            error: err => this.toastService.error('Hata', err.error?.detail || 'Silme basarisiz.')
        });
    }

    getTimeline(order: PurchaseOrder | null): OrderTimelineItem[] {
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

    getTimelineDuration(order: PurchaseOrder | null): string {
        if (!order) return '-';
        const start = new Date(order.createdAtUtc || order.orderDateUtc).getTime();
        const end = order.approvedAtUtc
            ? new Date(order.approvedAtUtc).getTime()
            : order.cancelledAtUtc
                ? new Date(order.cancelledAtUtc).getTime()
                : Date.now();
        return this.formatDuration(Math.max(0, end - start));
    }

    getTimelineOwner(order: PurchaseOrder | null): string {
        if (!order) return '-';
        return order.approvedByUserName || order.cancelledByUserName || 'Sistem';
    }

    getTimelineStatusHint(order: PurchaseOrder | null): string {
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
