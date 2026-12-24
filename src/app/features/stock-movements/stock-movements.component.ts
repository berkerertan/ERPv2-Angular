import { WarehouseLotsComponent } from './warehouse-lots.component';
import { Component, signal, computed, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject, debounceTime, distinctUntilChanged, switchMap, of, finalize } from 'rxjs';
import { StockMovementService } from '../../core/services/stock-movement.service';
import { StockMovementType, StockMovementReason, CriticalStockAlertDto, StockBalance } from '../../core/models/stock-movement.model';
import { WarehouseService } from '../../core/services/warehouse.service';
import { ProductService } from '../../core/services/product.service';
import { ConfirmService } from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { ToastService } from '../../core/services/toast.service';
import { Warehouse } from '../../core/models/warehouse.model';
import { ProductSuggestionDto } from '../../core/models/product.model';
import { sanitizeUrl } from '../../core/security/security.util';

type TabType = 'movements' | 'balances' | 'alerts' | 'transfer';

interface MovementRow {
    transferRequestId?: string | null;
    reversesTransferId?: string | null;
    id: string;
    productId: string;
    productName: string;
    warehouseId: string;
    warehouseName: string;
    movementType: 'In' | 'Out';
    reason: StockMovementReason;
    reasonNote: string;
    proofImageUrl: string;
    quantity: number;
    unitPrice: number;
    description: string;
    createdAt: string;
}

interface MovementFormData {
    movementType: 'In' | 'Out';
    reason: StockMovementReason;
    warehouseId: string;
    productId: string;
    productName: string;
    quantity: number;
    unitPrice: number;
    referenceNo: string;
    reasonNote: string;
    proofImageUrl: string;
    proofImagePublicId: string;
}

export interface StockRebalanceSuggestion {
    productId: string;
    productName: string;
    targetWarehouseId: string;
    targetWarehouseName: string;
    sourceWarehouseId: string;
    sourceWarehouseName: string;
    currentQty: number;
    missingQty: number;
    sourceAvailableQty: number;
    suggestedTransferQty: number;
}

interface TransferFormData {
    sourceWarehouseId: string;
    destinationWarehouseId: string;
    productId: string;
    productName: string;
    quantity: number;
    unitPrice: number;
    referenceNo: string;
}

@Component({
    selector: 'app-stock-movements',
    standalone: true,
    imports: [CommonModule, FormsModule, WarehouseLotsComponent],
    templateUrl: './stock-movements.component.html',
    styleUrls: ['./stock-movements.component.css', '../../shared/styles/crud-page.css']
})
export class StockMovementsComponent implements OnInit, OnDestroy {
    private stockService  = inject(StockMovementService);
    private warehouseService = inject(WarehouseService);
    private productService   = inject(ProductService);
    private confirmService   = inject(ConfirmService);
    private toastService     = inject(ToastService);

    // ── Tabs ──────────────────────────────────────────────────────────────────
    activeTab = signal<TabType>('movements');

    // ── Data ──────────────────────────────────────────────────────────────────
    movements  = signal<MovementRow[]>([]);
    balances   = signal<StockBalance[]>([]);
    alerts     = signal<CriticalStockAlertDto[]>([]);
    warehouses = signal<Warehouse[]>([]);

    // ── Loading flags ─────────────────────────────────────────────────────────
    isLoadingMovements = signal(false);
    isLoadingBalances  = signal(false);
    isLoadingAlerts    = signal(false);
    isSaving           = signal(false);
    isTransferring     = signal(false);
    isProofUploading   = signal(false);
    proofUploadError   = signal('');
    selectedProofFileName = signal('');

    // ── Filters ───────────────────────────────────────────────────────────────
    searchTerm  = '';
    typeFilter  = signal<'all' | 'In' | 'Out'>('all');
    reasonFilter = signal<'all' | 'waste'>('all');
    sortColumn  = '';
    sortDir: 'asc' | 'desc' = 'asc';

    // ── Movement Modal ────────────────────────────────────────────────────────
    showModal = signal(false);
    formData: MovementFormData = this.emptyForm();

    // Product typeahead — movement modal
    productSuggestions      = signal<ProductSuggestionDto[]>([]);
    showProductSuggestions  = signal(false);
    private productSearch$  = new Subject<string>();

    // ── Transfer Modal ────────────────────────────────────────────────────────
    showTransferModal   = signal(false);
    transferData: TransferFormData = this.emptyTransfer();

    // Product typeahead — transfer modal
    transferSuggestions      = signal<ProductSuggestionDto[]>([]);
    showTransferSuggestions  = signal(false);
    private transferSearch$  = new Subject<string>();

    // ── Lookup map ────────────────────────────────────────────────────────────
    private warehouseMap: Record<string, string> = {};
    private productNameMap: Record<string, string> = {};

    // ── Computed stats ────────────────────────────────────────────────────────
    readonly alertCount = computed(() => this.alerts().length);
    readonly inCount    = computed(() => this.movements().filter(m => m.movementType === 'In').length);
    readonly outCount   = computed(() => this.movements().filter(m => m.movementType === 'Out').length);
    readonly wasteCount = computed(() => this.movements().filter(m => m.reason === StockMovementReason.WasteScrap).length);

    /** Akıllı Depolar Arası Stok Dengeleme Önerileri: kritik stoklu ürünü başka depoda fazlası olan depodan eşler */
    readonly rebalanceSuggestions = computed<StockRebalanceSuggestion[]>(() => {
        const allAlerts = this.alerts();
        const allBalances = this.balances();
        const allWarehouses = this.warehouses();
        if (!allAlerts.length || !allBalances.length) return [];

        const resolveBalanceWarehouseId = (b: StockBalance & { warehouseId?: string }): string => {
            if (b.warehouseId) return b.warehouseId;
            if (b.warehouseName) {
                const match = allWarehouses.find(w => w.name.toLowerCase() === b.warehouseName!.toLowerCase());
                if (match) return match.id;
            }
            return '';
        };

        const results: StockRebalanceSuggestion[] = [];
        for (const alert of allAlerts) {
            const safetyFloor = Math.max(alert.criticalStockLevel || 0, 5);
            const candidates = allBalances
                .map(b => {
                    const whId = resolveBalanceWarehouseId(b as StockBalance & { warehouseId?: string });
                    const fallbackWh = !whId ? allWarehouses.find(w => w.id !== alert.warehouseId) : undefined;
                    const resolvedId = whId || fallbackWh?.id || '';
                    const resolvedName = b.warehouseName || this.warehouseMap[resolvedId] || fallbackWh?.name || 'Merkez Depo';
                    return {
                        balance: b,
                        warehouseId: resolvedId,
                        warehouseName: resolvedName,
                        surplus: Math.floor((b.balance ?? 0) - safetyFloor)
                    };
                })
                .filter(c => c.balance.productId === alert.productId && c.warehouseId && c.warehouseId !== alert.warehouseId && c.surplus > 0)
                .sort((a, b) => b.surplus - a.surplus);

            if (!candidates.length) continue;
            const best = candidates[0];
            const needed = Math.max(Math.ceil(alert.missingQuantity || 1), 1);
            results.push({
                productId: alert.productId,
                productName: alert.productName || best.balance.productName || alert.productId,
                targetWarehouseId: alert.warehouseId,
                targetWarehouseName: alert.warehouseCode || this.warehouseName(alert.warehouseId),
                sourceWarehouseId: best.warehouseId,
                sourceWarehouseName: best.warehouseName,
                currentQty: alert.currentQuantity,
                missingQty: needed,
                sourceAvailableQty: best.balance.balance,
                suggestedTransferQty: Math.min(best.surplus, needed)
            });
        }
        return results;
    });

    // ── Lifecycle ─────────────────────────────────────────────────────────────
    ngOnInit(): void {
        this.loadWarehouses();
        this.loadMovements();
        this.loadBalances();
        this.loadAlerts();
        this.initProductSearch();
        this.initTransferSearch();
    }

    safeProofUrl(url?: string | null): string {
        return sanitizeUrl(url);
    }

    ngOnDestroy(): void {
        this.productSearch$.complete();
        this.transferSearch$.complete();
    }

    // ── Data loading ──────────────────────────────────────────────────────────
    loadWarehouses(): void {
        this.warehouseService.getAll().subscribe({
            next: (whs) => {
                this.warehouses.set(whs);
                whs.forEach(w => this.warehouseMap[w.id] = w.name);
                // refresh names in movements
                this.movements.update(list =>
                    list.map(m => ({ ...m, warehouseName: this.warehouseMap[m.warehouseId] || m.warehouseName }))
                );
            }
        });
    }

    loadMovements(): void {
        this.isLoadingMovements.set(true);
        this.stockService.getAll().subscribe({
            next: (data) => {
                this.movements.set(data.map(m => ({
                    id:           m.id,
                    productId:    m.productId,
                    productName:  this.productNameMap[m.productId] || m.productId.substring(0, 8) + '…',
                    warehouseId:  m.warehouseId,
                    warehouseName: this.warehouseMap[m.warehouseId] || m.warehouseId.substring(0, 8) + '…',
                    movementType: m.type === StockMovementType.In ? 'In' : 'Out',
                    reason: m.reason ?? StockMovementReason.ManualAdjustment,
                    reasonNote: m.reasonNote || '',
                    proofImageUrl: m.proofImageUrl || '',
                    quantity:     m.quantity,
                    unitPrice:    m.unitPrice || 0,
                    description:  m.referenceNo || '',
                    createdAt:    m.movementDateUtc,
                    transferRequestId: m.transferRequestId,
                    reversesTransferId: m.reversesTransferId
                        ? new Date(m.movementDateUtc).toLocaleDateString('tr-TR')
                        : '—'
                })));
                this.isLoadingMovements.set(false);
                this.enrichProductNames();
            },
            error: () => {
                this.toastService.error('Hata', 'Stok hareketleri yüklenemedi.');
                this.isLoadingMovements.set(false);
            }
        });
    }

    loadBalances(): void {
        this.isLoadingBalances.set(true);
        this.stockService.getBalances().subscribe({
            next: (data) => {
                this.balances.set(data);
                // Build product name map from balances
                data.forEach(b => { if (b.productId && b.productName) this.productNameMap[b.productId] = b.productName; });
                this.enrichProductNames();
                this.isLoadingBalances.set(false);
            },
            error: () => {
                this.toastService.error('Hata', 'Bakiyeler yüklenemedi.');
                this.isLoadingBalances.set(false);
            }
        });
    }

    loadAlerts(): void {
        this.isLoadingAlerts.set(true);
        this.stockService.getCriticalAlerts().subscribe({
            next:  (data) => { this.alerts.set(data);  this.isLoadingAlerts.set(false); },
            error: ()     => this.isLoadingAlerts.set(false)
        });
    }

    private enrichProductNames(): void {
        if (!Object.keys(this.productNameMap).length) return;
        this.movements.update(list =>
            list.map(m => ({
                ...m,
                productName: this.productNameMap[m.productId] || m.productName
            }))
        );
    }

    // ── Product typeahead ─────────────────────────────────────────────────────
    private initProductSearch(): void {
        this.productSearch$.pipe(
            debounceTime(280),
            distinctUntilChanged(),
            switchMap(q => q.length >= 2 ? this.productService.suggest(q) : of([]))
        ).subscribe(sugs => {
            this.productSuggestions.set(sugs);
            this.showProductSuggestions.set(sugs.length > 0);
        });
    }

    private initTransferSearch(): void {
        this.transferSearch$.pipe(
            debounceTime(280),
            distinctUntilChanged(),
            switchMap(q => q.length >= 2 ? this.productService.suggest(q) : of([]))
        ).subscribe(sugs => {
            this.transferSuggestions.set(sugs);
            this.showTransferSuggestions.set(sugs.length > 0);
        });
    }

    onProductInput(value: string): void {
        this.formData.productName = value;
        this.formData.productId   = '';
        this.productSearch$.next(value);
    }

    selectProduct(s: ProductSuggestionDto): void {
        this.formData.productId   = s.id;
        this.formData.productName = s.label ?? s.name ?? '';
        this.showProductSuggestions.set(false);
    }

    onTransferProductInput(value: string): void {
        this.transferData.productName = value;
        this.transferData.productId   = '';
        this.transferSearch$.next(value);
    }

    selectTransferProduct(s: ProductSuggestionDto): void {
        this.transferData.productId   = s.id;
        this.transferData.productName = s.label ?? s.name ?? '';
        this.showTransferSuggestions.set(false);
    }

    // ── Filtered list ─────────────────────────────────────────────────────────
    get filteredMovements(): MovementRow[] {
        let list = this.movements();
        const term = this.searchTerm.toLowerCase();
        if (term) list = list.filter(m =>
            m.productName.toLowerCase().includes(term) ||
            m.warehouseName.toLowerCase().includes(term) ||
            m.description.toLowerCase().includes(term)
        );
        if (this.typeFilter() !== 'all') list = list.filter(m => m.movementType === this.typeFilter());
        if (this.reasonFilter() === 'waste') list = list.filter(m => m.reason === StockMovementReason.WasteScrap);
        if (this.sortColumn) {
            const dir = this.sortDir === 'asc' ? 1 : -1;
            const col = this.sortColumn as keyof MovementRow;
            list = [...list].sort((a, b) =>
                typeof a[col] === 'number'
                    ? dir * ((a[col] as number) - (b[col] as number))
                    : dir * String(a[col]).localeCompare(String(b[col]), 'tr')
            );
        }
        return list;
    }

    sort(col: string): void {
        if (this.sortColumn === col) this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc';
        else { this.sortColumn = col; this.sortDir = 'asc'; }
    }

    // ── Movement CRUD ─────────────────────────────────────────────────────────
    openAddModal(): void {
        this.formData = this.emptyForm();
        this.resetProofState();
        if (this.warehouses().length) this.formData.warehouseId = this.warehouses()[0].id;
        this.showProductSuggestions.set(false);
        this.showModal.set(true);
    }

    openWasteModal(): void {
        this.formData = {
            ...this.emptyForm(),
            movementType: 'Out',
            reason: StockMovementReason.WasteScrap,
            referenceNo: this.buildWasteReferenceNo()
        };
        this.resetProofState();
        if (this.warehouses().length) this.formData.warehouseId = this.warehouses()[0].id;
        this.showProductSuggestions.set(false);
        this.showModal.set(true);
    }

    closeModal(): void {
        this.showModal.set(false);
        this.resetProofState();
    }

    setMovementType(type: 'In' | 'Out'): void {
        const wasWaste = this.formData.reason === StockMovementReason.WasteScrap;
        this.formData.movementType = type;
        if (type === 'In' && this.isOutOnlyReason(this.formData.reason)) {
            this.formData.reason = StockMovementReason.ManualAdjustment;
        }
        if (wasWaste && this.formData.reason !== StockMovementReason.WasteScrap) {
            this.clearWasteOnlyFields();
        }
    }

    onReasonChanged(reason: StockMovementReason): void {
        this.formData.reason = reason;
        if (reason !== StockMovementReason.WasteScrap) {
            this.clearWasteOnlyFields();
        }
    }

    onProofFileSelected(event: Event): void {
        const input = event.target as HTMLInputElement;
        const file = input.files?.[0] ?? null;
        input.value = '';
        this.proofUploadError.set('');

        if (!file) {
            return;
        }

        const maxBytes = 15 * 1024 * 1024;
        if (file.size > maxBytes) {
            this.proofUploadError.set('Dosya boyutu 15 MB uzerinde olamaz.');
            return;
        }

        const type = (file.type || '').toLowerCase();
        const isImage = type.startsWith('image/');
        const isPdf = type === 'application/pdf';
        if (!isImage && !isPdf) {
            this.proofUploadError.set('Sadece gorsel veya PDF yukleyebilirsiniz.');
            return;
        }

        this.isProofUploading.set(true);
        this.selectedProofFileName.set(file.name);

        this.stockService.uploadProof(file)
            .pipe(finalize(() => this.isProofUploading.set(false)))
            .subscribe({
                next: (res) => {
                    this.formData.proofImageUrl = res.url;
                    this.formData.proofImagePublicId = res.publicId;
                    this.toastService.success('Kanit yuklendi', 'Fire/Zayi kaydi icin dosya hazir.');
                },
                error: (err) => {
                    this.formData.proofImageUrl = '';
                    this.formData.proofImagePublicId = '';
                    this.proofUploadError.set(err?.error?.detail || err?.error || 'Dosya yukleme basarisiz.');
                }
            });
    }

    removeProof(): void {
        this.formData.proofImageUrl = '';
        this.formData.proofImagePublicId = '';
        this.selectedProofFileName.set('');
        this.proofUploadError.set('');
    }

    isWasteSelected(): boolean {
        return this.formData.reason === StockMovementReason.WasteScrap;
    }

    saveMovement(): void {
        if (!this.formData.productId || !this.formData.warehouseId || this.formData.quantity <= 0) {
            this.toastService.error('Eksik Alan', 'Ürün, depo ve miktar zorunludur.');
            return;
        }

        if (this.formData.reason === StockMovementReason.WasteScrap && !this.formData.referenceNo.trim()) {
            this.formData.referenceNo = this.buildWasteReferenceNo();
        }
        if (this.formData.reason === StockMovementReason.WasteScrap && !this.formData.reasonNote.trim()) {
            this.toastService.error('Eksik Alan', 'Fire/Zayi kaydinda aciklama zorunludur.');
            return;
        }
        if (this.formData.reason === StockMovementReason.WasteScrap && !this.formData.proofImageUrl) {
            this.toastService.error('Eksik Alan', 'Fire/Zayi kaydinda kanit dosyasi zorunludur.');
            return;
        }

        this.isSaving.set(true);
        this.stockService.create({
            productId:   this.formData.productId,
            warehouseId: this.formData.warehouseId,
            type:        this.formData.movementType === 'In' ? StockMovementType.In : StockMovementType.Out,
            reason:      this.formData.reason,
            quantity:    this.formData.quantity,
            unitPrice:   this.formData.unitPrice || 0,
            referenceNo: this.formData.referenceNo || undefined,
            reasonNote: this.formData.reasonNote.trim() || undefined,
            proofImageUrl: this.formData.proofImageUrl || undefined,
            proofImagePublicId: this.formData.proofImagePublicId || undefined
        }).subscribe({
            next: () => {
                this.reload();
                this.closeModal();
                this.toastService.success('Kaydedildi', 'Stok hareketi oluşturuldu.');
                this.isSaving.set(false);
            },
            error: (err) => {
                this.toastService.error('Hata', err.error?.detail || 'Kayıt başarısız.');
                this.isSaving.set(false);
            }
        });
    }

    async deleteMovement(id: string): Promise<void> {
        const ok = await this.confirmService.confirm({
            title: 'Hareketi Sil',
            message: 'Bu stok hareketi kalıcı olarak silinecek. Devam edilsin mi?',
            confirmText: 'Sil',
            type: 'danger'
        });
        if (!ok) return;
        this.stockService.delete(id).subscribe({
            next: () => { this.reload(); this.toastService.success('Silindi', 'Stok hareketi silindi.'); },
            error: (err) => this.toastService.error('Hata', err.error?.detail || 'Silme başarısız.')
        });
    }

    // ── Transfer ──────────────────────────────────────────────────────────────
    private transferRetry?: { signature: string; requestId: string };
    reversingTransfer = signal(false);

    async reverseTransfer(id: string): Promise<void> {
        if (this.reversingTransfer()) return;
        const confirmed = await this.confirmService.confirm({
            title: 'Transferi ters kaydet',
            message: 'Ürün, hedef depodan ilk çıkış deposuna geri aktarılacak.',
            confirmText: 'Ters kaydet',
            type: 'warning'
        });
        if (!confirmed || this.reversingTransfer()) return;
        this.reversingTransfer.set(true);
        this.stockService.reverseTransfer(id).subscribe({
            next: () => {
                this.reversingTransfer.set(false);
                this.reload();
                this.toastService.success('Transfer düzeltildi', 'Ters transfer kaydedildi.');
            },
            error: err => {
                this.reversingTransfer.set(false);
                this.toastService.error('Transfer düzeltilemedi', err.error?.detail || (typeof err.error === 'string' ? err.error : 'Hedef depo stoğunu kontrol edin.'));
            }
        });
    }

    openTransferModal(): void {
        this.transferData = this.emptyTransfer();
        this.showTransferSuggestions.set(false);
        this.showTransferModal.set(true);
    }

    closeTransferModal(): void { this.showTransferModal.set(false); }

    saveTransfer(): void {
        if (this.isTransferring()) return;
        const d = this.transferData;
        if (!d.productId || !d.sourceWarehouseId || !d.destinationWarehouseId || d.quantity <= 0) {
            this.toastService.error('Eksik Alan', 'Tüm alanlar zorunludur.'); return;
        }
        if (d.sourceWarehouseId === d.destinationWarehouseId) {
            this.toastService.error('Hata', 'Kaynak ve hedef depo aynı olamaz.'); return;
        }
        const request = {
            sourceWarehouseId:      d.sourceWarehouseId,
            destinationWarehouseId: d.destinationWarehouseId,
            productId:  d.productId,
            quantity:   d.quantity,
            unitPrice:  d.unitPrice || 0,
            referenceNo: d.referenceNo || undefined
        };
        const signature = JSON.stringify(request);
        if (this.transferRetry?.signature !== signature) {
            this.transferRetry = { signature, requestId: crypto.randomUUID() };
        }
        this.isTransferring.set(true);
        this.stockService.transfer({ ...request, requestId: this.transferRetry.requestId }).subscribe({
            next: () => {
                this.transferRetry = undefined;
                this.reload();
                this.closeTransferModal();
                this.toastService.success('Transfer Tamamlandı', 'Stok depolar arasında transfer edildi.');
                this.isTransferring.set(false);
            },
            error: (err) => {
                this.toastService.error('Hata', err.error?.detail || 'Transfer başarısız.');
                this.isTransferring.set(false);
            }
        });
    }

    // ── Helpers ───────────────────────────────────────────────────────────────
    private reload(): void {
        this.loadMovements();
        this.loadBalances();
        this.loadAlerts();
    }

    private emptyForm(): MovementFormData {
        return {
            movementType: 'In',
            reason: StockMovementReason.ManualAdjustment,
            warehouseId: '',
            productId: '',
            productName: '',
            quantity: 1,
            unitPrice: 0,
            referenceNo: '',
            reasonNote: '',
            proofImageUrl: '',
            proofImagePublicId: ''
        };
    }

    private emptyTransfer(): TransferFormData {
        return { sourceWarehouseId: '', destinationWarehouseId: '', productId: '', productName: '', quantity: 1, unitPrice: 0, referenceNo: '' };
    }

    warehouseName(id: string): string {
        return this.warehouseMap[id] || '—';
    }

    alertSeverity(a: CriticalStockAlertDto): 'critical' | 'low' {
        return a.currentQuantity <= 0 ? 'critical' : 'low';
    }

    rebalanceForAlert(a: CriticalStockAlertDto): StockRebalanceSuggestion | undefined {
        return this.rebalanceSuggestions().find(s => s.productId === a.productId && s.targetWarehouseId === a.warehouseId);
    }

    openRebalanceTransfer(s: StockRebalanceSuggestion): void {
        const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
        this.transferData = {
            sourceWarehouseId: s.sourceWarehouseId,
            destinationWarehouseId: s.targetWarehouseId,
            productId: s.productId,
            productName: s.productName,
            quantity: s.suggestedTransferQty,
            unitPrice: 0,
            referenceNo: `AI-DENGE-${stamp}`
        };
        this.showTransferSuggestions.set(false);
        this.showTransferModal.set(true);
    }

    openAlertRestockModal(a: CriticalStockAlertDto): void {
        this.formData = {
            ...this.emptyForm(),
            movementType: 'In',
            reason: StockMovementReason.InventoryAdjustment,
            warehouseId: a.warehouseId,
            productId: a.productId,
            productName: a.productName || '',
            quantity: a.missingQuantity > 0 ? a.missingQuantity : 1
        };
        this.resetProofState();
        this.showModal.set(true);
    }

    reasonLabel(reason: StockMovementReason): string {
        switch (reason) {
            case StockMovementReason.PurchaseApproval: return 'Satın Alma';
            case StockMovementReason.SalesApproval: return 'Satış';
            case StockMovementReason.TransferOut: return 'Transfer Çıkış';
            case StockMovementReason.TransferIn: return 'Transfer Giriş';
            case StockMovementReason.PosSale: return 'Hızlı Satış';
            case StockMovementReason.InventoryAdjustment: return 'Sayım Düzeltme';
            case StockMovementReason.WasteScrap: return 'Fire/Zayi';
            case StockMovementReason.ReturnIn: return 'İade Giriş';
            case StockMovementReason.ReturnOut: return 'İade Çıkış';
            case StockMovementReason.ProductionConsumption: return 'Üretim sarfı';
            case StockMovementReason.ProductionReceipt: return 'Mamul girişi';
            case StockMovementReason.ProductionWaste: return 'Üretim firesi';
            case StockMovementReason.PurchaseReceiptReversal: return 'Mal kabulü geri alma';
            default: return 'Manuel';
        }
    }

    get movementReasonOptions(): Array<{ value: StockMovementReason; label: string }> {
        if (this.formData.movementType === 'In') {
            return [
                { value: StockMovementReason.ManualAdjustment, label: 'Manuel Düzeltme' },
                { value: StockMovementReason.InventoryAdjustment, label: 'Sayım Düzeltme' }
            ];
        }

        return [
            { value: StockMovementReason.ManualAdjustment, label: 'Manuel Düşüm' },
            { value: StockMovementReason.InventoryAdjustment, label: 'Sayım Düzeltme' },
            { value: StockMovementReason.WasteScrap, label: 'Fire / Zayi' }
        ];
    }

    isWasteReason(reason: StockMovementReason): boolean {
        return reason === StockMovementReason.WasteScrap;
    }

    private isOutOnlyReason(reason: StockMovementReason): boolean {
        return reason === StockMovementReason.WasteScrap
            || reason === StockMovementReason.SalesApproval
            || reason === StockMovementReason.TransferOut
            || reason === StockMovementReason.PosSale
            || reason === StockMovementReason.ReturnOut;
    }

    private buildWasteReferenceNo(): string {
        const now = new Date();
        const y = now.getFullYear();
        const m = String(now.getMonth() + 1).padStart(2, '0');
        const d = String(now.getDate()).padStart(2, '0');
        const hh = String(now.getHours()).padStart(2, '0');
        const mm = String(now.getMinutes()).padStart(2, '0');
        return `FIRE-ZAYI-${y}${m}${d}-${hh}${mm}`;
    }

    private clearWasteOnlyFields(): void {
        this.formData.reasonNote = '';
        this.removeProof();
    }

    private resetProofState(): void {
        this.selectedProofFileName.set('');
        this.proofUploadError.set('');
        this.isProofUploading.set(false);
    }
}
