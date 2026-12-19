import { Component, ElementRef, HostListener, OnDestroy, OnInit, ViewChild, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { catchError, finalize, map, of, switchMap } from 'rxjs';
import {
    Product,
    CreateProductRequest,
    UpdateProductRequest,
    ProductScanResponse
} from '../../core/models/product.model';
import { ProductService } from '../../core/services/product.service';
import { ToastService } from '../../core/services/toast.service';
import { buildSafeCsv } from '../../core/security/security.util';
import { highlightTrMatch, matchesAllTokens, normalizeTr, tokenizeQuery } from '../../core/utils/high-scale-query.util';

interface ExcelUploadResult {
    totalRows: number;
    createdCount: number;
    failedCount: number;
    errors?: string[];
}

interface ProductRow {
    id: string;
    code: string;
    name: string;
    barcode: string;
    unitPrice: number;
    unit: string;
    categoryName: string;
    description: string;
    isActive: boolean;
    imageUrl?: string | null;
    raw: Product;
}

interface ProductFormData {
    code: string;
    name: string;
    barcode: string;
    unitPrice: number;
    unit: string;
    categoryName: string;
    description: string;
    minimumStockLevel: number | null;
    criticalStockLevel: number | null;
}

interface UnknownBarcodePrompt {
    barcode: string;
    draftCode: string;
    draftName: string;
}

@Component({
    selector: 'app-products',
    standalone: true,
    imports: [CommonModule, FormsModule, RouterModule],
    templateUrl: './products.component.html',
    styleUrls: ['./products.component.css', '../../shared/styles/crud-page.css']
})
export class ProductsComponent implements OnInit, OnDestroy {
    @ViewChild('barcodeVideo') barcodeVideo?: ElementRef<HTMLVideoElement>;
    @ViewChild('productSearchInput') productSearchInput?: ElementRef<HTMLInputElement>;

    private readonly productService = inject(ProductService);
    private readonly toastService = inject(ToastService);

    searchTerm = '';
    readonly sortColumnSig = signal<string>('');
    readonly sortDirSig = signal<'asc' | 'desc'>('asc');
    get sortColumn(): string { return this.sortColumnSig(); }
    get sortDir(): 'asc' | 'desc' { return this.sortDirSig(); }
    categoryFilter = signal<string>('all');
    statusFilter = signal<'all' | 'active' | 'passive'>('all');
    priceBandFilter = signal<'all' | 'low' | 'mid' | 'high'>('all');
    pageIndex = signal<number>(0);
    pageSize = signal<number>(25);
    readonly pageSizeOptions = [25, 50, 100, 250];
    showModal = signal(false);
    showBarcodeScanner = signal(false);
    showUnknownBarcodePrompt = signal(false);
    editingProduct = signal<ProductRow | null>(null);
    unknownBarcodePrompt = signal<UnknownBarcodePrompt | null>(null);
    formData: ProductFormData = this.createEmptyForm();

    isLoading = signal(false);
    isSaving = signal(false);
    isBarcodeChecking = signal(false);
    isModalImageUploading = signal(false);

    cameraSupported = signal(false);
    cameraActive = signal(false);
    cameraError = signal('');
    private cameraStream: MediaStream | null = null;
    private cameraDetectTimer: ReturnType<typeof setInterval> | null = null;
    private barcodeDetector: any = null;

    // Debounce
    private searchDebounceTimer: ReturnType<typeof setTimeout> | null = null;
    debouncedTerm = signal('');
    isSearching = signal(false);

    // Cloud image upload state
    private imageUploadingMap = signal<Record<string, boolean>>({});
    private imageRemovingMap = signal<Record<string, boolean>>({});
    pendingModalImageFile = signal<File | null>(null);
    pendingModalImagePreview = signal<string | null>(null);

    // Excel upload state
    showExcelUploadModal = signal(false);
    excelFile = signal<File | null>(null);
    excelUploading = signal(false);
    excelResult = signal<ExcelUploadResult | null>(null);
    isDragOver = signal(false);

    products = signal<ProductRow[]>([]);

    // Akıllı Enflasyon / Kur Toplu Fiyat Simülatörü
    showPriceSimModal = signal(false);
    simPercent = signal(12);
    simCategory = signal<string>('all');
    simRoundStep = signal<number>(5);
    readonly simPresets = [-5, 5, 10, 15, 20, 25];

    ngOnInit(): void {
        this.loadProducts();
    }

    // Memoized signals for O(1) change detection at scale
    readonly categoriesSig = computed<string[]>(() => {
        const cats = [...new Set(this.products().map(p => p.categoryName).filter(Boolean))];
        return cats.sort((a, b) => a.localeCompare(b, 'tr'));
    });
    get categories(): string[] { return this.categoriesSig(); }

    sort(col: keyof ProductRow): void {
        if (this.sortColumnSig() === col) {
            this.sortDirSig.set(this.sortDirSig() === 'asc' ? 'desc' : 'asc');
        } else {
            this.sortColumnSig.set(col);
            this.sortDirSig.set('asc');
        }
        this.pageIndex.set(0);
    }

    readonly filteredProductsSig = computed<ProductRow[]>(() => {
        const cat = this.categoryFilter();
        const st = this.statusFilter();
        const band = this.priceBandFilter();
        const tokens = tokenizeQuery(this.debouncedTerm());
        const col = this.sortColumnSig() as keyof ProductRow | '';
        const dir = this.sortDirSig() === 'asc' ? 1 : -1;

        let items = this.products();

        if (cat !== 'all' || st !== 'all' || band !== 'all' || tokens.length > 0) {
            items = items.filter(p => {
                if (cat !== 'all' && p.categoryName !== cat) return false;
                if (st === 'active' && !p.isActive) return false;
                if (st === 'passive' && p.isActive) return false;
                if (band === 'low' && p.unitPrice >= 1000) return false;
                if (band === 'mid' && (p.unitPrice < 1000 || p.unitPrice >= 10000)) return false;
                if (band === 'high' && p.unitPrice < 10000) return false;
                if (tokens.length > 0) {
                    const hay = normalizeTr(`${p.name} ${p.code} ${p.barcode} ${p.categoryName} ${p.unit}`);
                    if (!matchesAllTokens(hay, tokens)) return false;
                }
                return true;
            });
        }

        if (col) {
            items = [...items].sort((a, b) => {
                const left = a[col] as string | number | boolean | null | undefined;
                const right = b[col] as string | number | boolean | null | undefined;
                if (typeof left === 'number' && typeof right === 'number') {
                    return dir * (left - right);
                }
                return dir * String(left ?? '').localeCompare(String(right ?? ''), 'tr');
            });
        }

        return items;
    });

    get filteredProducts(): ProductRow[] { return this.filteredProductsSig(); }

    readonly totalPages = computed(() => Math.max(1, Math.ceil(this.filteredProductsSig().length / this.pageSize())));

    readonly safePageIndex = computed(() => Math.min(this.pageIndex(), this.totalPages() - 1));

    readonly pagedProducts = computed<ProductRow[]>(() => {
        const all = this.filteredProductsSig();
        const start = this.safePageIndex() * this.pageSize();
        return all.slice(start, start + this.pageSize());
    });

    readonly pageRangeText = computed(() => {
        const total = this.filteredProductsSig().length;
        if (total === 0) return '0 / 0';
        const start = this.safePageIndex() * this.pageSize() + 1;
        const end = Math.min(total, start + this.pageSize() - 1);
        return `${start.toLocaleString('tr-TR')}–${end.toLocaleString('tr-TR')} / ${total.toLocaleString('tr-TR')}`;
    });

    setPageSize(size: number): void {
        this.pageSize.set(Number(size) || 25);
        this.pageIndex.set(0);
    }

    goToPage(idx: number): void {
        const max = this.totalPages() - 1;
        this.pageIndex.set(Math.max(0, Math.min(max, idx)));
    }

    resetAllFilters(): void {
        this.clearSearch();
        this.categoryFilter.set('all');
        this.statusFilter.set('all');
        this.priceBandFilter.set('all');
        this.pageIndex.set(0);
    }

    @HostListener('window:keydown', ['$event'])
    onGlobalSearchShortcut(e: KeyboardEvent): void {
        if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
            e.preventDefault();
            this.productSearchInput?.nativeElement.focus();
        }
    }

    readonly activeCountSig = computed(() => this.products().filter(p => p.isActive).length);
    get activeCount(): number { return this.activeCountSig(); }

    readonly totalValueSig = computed(() => this.products().reduce((sum, p) => sum + p.unitPrice, 0));
    get totalValue(): number { return this.totalValueSig(); }

    /** Ürün maliyet tahmini: kayıtlı son alış fiyatı yoksa sektör ortalaması (%72) referans alınır */
    productCost(row: ProductRow): number {
        const lastBuy = row.raw?.lastPurchasePrice;
        if (typeof lastBuy === 'number' && lastBuy > 0) return lastBuy;
        return Math.round(row.unitPrice * 0.72 * 100) / 100;
    }

    /** Brüt kâr marjı yüzdesi */
    productMarginPct(row: ProductRow): number {
        if (!row.unitPrice || row.unitPrice <= 0) return 0;
        const cost = this.productCost(row);
        return Math.round(((row.unitPrice - cost) / row.unitPrice) * 100);
    }

    readonly avgCatalogMarginSig = computed(() => {
        const list = this.products().filter(p => p.unitPrice > 0);
        if (!list.length) return 0;
        const sum = list.reduce((acc, p) => acc + this.productMarginPct(p), 0);
        return Math.round(sum / list.length);
    });
    get avgCatalogMarginPct(): number { return this.avgCatalogMarginSig(); }

    readonly lowMarginCountSig = computed(() =>
        this.products().filter(p => p.unitPrice > 0 && this.productMarginPct(p) < 18).length
    );
    get lowMarginCount(): number { return this.lowMarginCountSig(); }

    openPriceSimModal(): void {
        this.simCategory.set(this.categoryFilter());
        this.showPriceSimModal.set(true);
    }

    closePriceSimModal(): void {
        this.showPriceSimModal.set(false);
    }

    simulatePriceValue(price: number, pct: number, roundStep: number): number {
        const raw = Math.max(0, price * (1 + pct / 100));
        if (roundStep <= 1) return Math.round(raw * 100) / 100;
        return Math.max(roundStep, Math.round(raw / roundStep) * roundStep);
    }

    get simulatedRows(): Array<{
        product: ProductRow;
        oldPrice: number;
        newPrice: number;
        diff: number;
        oldMargin: number;
        newMargin: number;
    }> {
        const cat = this.simCategory();
        const pct = this.simPercent();
        const step = this.simRoundStep();
        const target = cat === 'all' ? this.products() : this.products().filter(p => p.categoryName === cat);
        return target.map(product => {
            const oldPrice = product.unitPrice;
            const newPrice = this.simulatePriceValue(oldPrice, pct, step);
            const cost = this.productCost(product);
            const oldMargin = this.productMarginPct(product);
            const newMargin = newPrice > 0 ? Math.round(((newPrice - cost) / newPrice) * 100) : 0;
            return { product, oldPrice, newPrice, diff: Math.round((newPrice - oldPrice) * 100) / 100, oldMargin, newMargin };
        });
    }

    get simTotalDelta(): number {
        return Math.round(this.simulatedRows.reduce((s, r) => s + r.diff, 0) * 100) / 100;
    }

    get simAvgNewMargin(): number {
        const rows = this.simulatedRows;
        if (!rows.length) return 0;
        return Math.round(rows.reduce((s, r) => s + r.newMargin, 0) / rows.length);
    }

    applySimulatedPrices(): void {
        const rows = this.simulatedRows;
        if (!rows.length) return;
        const map = new Map(rows.map(r => [r.product.id, r.newPrice]));
        this.products.update(list => list.map(p => {
            const nextPrice = map.get(p.id);
            if (nextPrice === undefined) return p;
            return { ...p, unitPrice: nextPrice, raw: { ...p.raw, defaultSalePrice: nextPrice, unitPrice: nextPrice } };
        }));
        this.showPriceSimModal.set(false);
        this.toastService.success(
            'Fiyat Listesi Güncellendi',
            `${rows.length} ürün için %${this.simPercent()} fiyat simülasyonu uygulandı.`
        );
    }

    exportSimulatedPricesCsv(): void {
        const rows = this.simulatedRows;
        if (!rows.length) return;
        const csv = buildSafeCsv(
            ['Kod', 'Ürün Adı', 'Kategori', 'Eski Fiyat', 'Yeni Fiyat', 'Fark', 'Eski Marj %', 'Yeni Marj %'],
            rows.map(r => [r.product.code, r.product.name, r.product.categoryName, r.oldPrice, r.newPrice, r.diff, r.oldMargin, r.newMargin])
        );
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `fiyat-simulasyonu-${this.simPercent()}pct.csv`;
        a.click();
        URL.revokeObjectURL(url);
        this.toastService.success('CSV İndirildi', 'Simüle edilen yeni fiyat listesi dışa aktarıldı.');
    }

    onSearchInput(): void {
        this.isSearching.set(true);
        if (this.searchDebounceTimer) {
            clearTimeout(this.searchDebounceTimer);
        }

        this.searchDebounceTimer = setTimeout(() => {
            this.debouncedTerm.set(this.searchTerm);
            this.pageIndex.set(0);
            this.isSearching.set(false);
        }, 200);
    }

    clearSearch(): void {
        this.searchTerm = '';
        this.debouncedTerm.set('');
        this.pageIndex.set(0);
        this.isSearching.set(false);
        if (this.searchDebounceTimer) {
            clearTimeout(this.searchDebounceTimer);
        }
    }

    // Türkçe karakter & çoklu kelime destekli XSS güvenli vurgulama
    highlightMatch(text: string): string {
        return highlightTrMatch(text, this.debouncedTerm());
    }

    private escapeHtml(str: string): string {
        return str
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    // Barcode scanner modal
    barcodeManualInput = '';

    openBarcodeScanner(): void {
        this.barcodeManualInput = '';
        this.cameraError.set('');
        this.showBarcodeScanner.set(true);
        setTimeout(() => this.startCameraScanner(), 0);
    }

    closeBarcodeScanner(): void {
        this.stopCameraScanner();
        this.showBarcodeScanner.set(false);
    }

    applyBarcodeSearch(): void {
        const barcode = this.barcodeManualInput.trim();
        if (barcode) {
            this.lookupScannedBarcode(barcode);
        }
    }

    onBarcodeScanKeydown(e: KeyboardEvent): void {
        if (e.key === 'Enter') {
            e.preventDefault();
            this.applyBarcodeSearch();
        }
    }

    cancelUnknownBarcodePrompt(): void {
        this.showUnknownBarcodePrompt.set(false);
        this.unknownBarcodePrompt.set(null);
    }

    confirmUnknownBarcodeAsNewProduct(): void {
        const prompt = this.unknownBarcodePrompt();
        if (!prompt) {
            return;
        }

        this.cancelUnknownBarcodePrompt();
        this.editingProduct.set(null);
        this.clearPendingModalImage();
        this.formData = {
            ...this.createEmptyForm(),
            code: prompt.draftCode,
            name: prompt.draftName,
            barcode: prompt.barcode
        };
        this.showModal.set(true);
        this.toastService.info('Barkod eklendi', 'Yeni urun bilgilerini tamamlayip kaydedin.');
    }

    onModalImageSelected(event: Event): void {
        const input = event.target as HTMLInputElement;
        const file = input.files?.[0] ?? null;
        input.value = '';

        if (!file) {
            return;
        }

        if (!file.type.startsWith('image/')) {
            this.toastService.warning('Gecersiz dosya', 'Lutfen bir gorsel dosyasi secin.');
            return;
        }

        if (file.size > 10 * 1024 * 1024) {
            this.toastService.warning('Gecersiz dosya', 'Gorsel boyutu 10 MB u asmamalidir.');
            return;
        }

        this.setPendingModalImage(file);
    }

    clearModalImageSelection(): void {
        this.clearPendingModalImage();
    }

    // CRUD
    openAddModal(): void {
        this.editingProduct.set(null);
        this.clearPendingModalImage();
        this.formData = {
            ...this.createEmptyForm(),
            code: this.generateProductCode()
        };
        this.showModal.set(true);
    }

    openEditModal(product: ProductRow): void {
        this.editingProduct.set(product);
        this.clearPendingModalImage();
        this.formData = {
            code:               product.code,
            name:               product.name,
            barcode:            product.barcode,
            unitPrice:          product.unitPrice,
            unit:               product.unit,
            categoryName:       product.categoryName,
            description:        product.description,
            minimumStockLevel:  product.raw.minimumStockLevel ?? null,
            criticalStockLevel: product.raw.criticalStockLevel ?? null
        };
        this.showModal.set(true);
    }

    closeModal(): void {
        this.showModal.set(false);
        this.isSaving.set(false);
        this.isModalImageUploading.set(false);
        this.clearPendingModalImage();
    }

    saveProduct(): void {
        if (!this.formData.name.trim()) {
            this.toastService.warning('Eksik bilgi', 'Urun adi zorunludur.');
            return;
        }

        if (!this.formData.code.trim()) {
            this.toastService.warning('Eksik bilgi', 'Urun kodu zorunludur.');
            return;
        }

        this.isSaving.set(true);
        const editing = this.editingProduct();
        const barcodeFields = this.parseBarcodeInput(this.formData.barcode);

        if (editing) {
            const updatePayload = this.buildUpdateRequest(editing.raw, {
                code: this.formData.code.trim(),
                name: this.formData.name.trim(),
                barcodeEan13: barcodeFields.barcodeEan13,
                qrCode: barcodeFields.qrCode,
                defaultSalePrice: Number(this.formData.unitPrice || 0),
                unit: this.normalizeUnit(this.formData.unit),
                category: this.normalizeCategory(this.formData.categoryName),
                shortDescription: this.nullIfEmpty(this.formData.description),
                minimumStockLevel: this.formData.minimumStockLevel ?? undefined,
                criticalStockLevel: this.formData.criticalStockLevel ?? undefined
            });

            this.productService.update(editing.id, updatePayload)
                .pipe(
                    switchMap(() => this.uploadPendingModalImageIfAny(editing.id)),
                    finalize(() => this.isSaving.set(false))
                )
                .subscribe({
                    next: result => {
                        if (result.imageError) {
                            this.toastService.warning('Urun guncellendi', `Gorsel yuklenemedi: ${result.imageError}`);
                        } else if (result.imageUploaded) {
                            this.toastService.success('Urun ve gorsel guncellendi');
                        } else {
                            this.toastService.success('Urun guncellendi');
                        }
                        this.closeModal();
                        this.loadProducts();
                    },
                    error: err => this.toastService.error('Guncelleme hatasi', this.extractErrorMessage(err))
                });
            return;
        }

        const createPayload: CreateProductRequest = {
            code: this.formData.code.trim(),
            name: this.formData.name.trim(),
            unit: this.normalizeUnit(this.formData.unit),
            category: this.normalizeCategory(this.formData.categoryName),
            shortDescription: this.nullIfEmpty(this.formData.description),
            barcodeEan13: barcodeFields.barcodeEan13,
            qrCode: barcodeFields.qrCode,
            isActive: true,
            defaultSalePrice: Number(this.formData.unitPrice || 0),
            minimumStockLevel: this.formData.minimumStockLevel ?? undefined,
            criticalStockLevel: this.formData.criticalStockLevel ?? 1
        };

        this.productService.create(createPayload)
            .pipe(
                switchMap(productId => this.uploadPendingModalImageIfAny(productId)),
                finalize(() => this.isSaving.set(false))
            )
            .subscribe({
                next: result => {
                    if (result.imageError) {
                        this.toastService.warning('Urun olusturuldu', `Gorsel yuklenemedi: ${result.imageError}`);
                    } else if (result.imageUploaded) {
                        this.toastService.success('Urun ve gorsel olusturuldu');
                    } else {
                        this.toastService.success('Urun olusturuldu');
                    }
                    this.closeModal();
                    this.loadProducts();
                },
                error: err => this.toastService.error('Olusturma hatasi', this.extractErrorMessage(err))
            });
    }

    toggleStatus(product: ProductRow): void {
        const updatePayload = this.buildUpdateRequest(product.raw, {
            isActive: !product.isActive
        });

        this.productService.update(product.id, updatePayload).subscribe({
            next: () => {
                this.products.update(items => items.map(p =>
                    p.id === product.id
                        ? {
                            ...p,
                            isActive: !product.isActive,
                            raw: { ...p.raw, isActive: !product.isActive }
                        }
                        : p
                ));
            },
            error: err => this.toastService.error('Durum guncelleme hatasi', this.extractErrorMessage(err))
        });
    }

    deleteProduct(id: string): void {
        this.productService.delete(id).subscribe({
            next: () => {
                this.products.update(items => items.filter(p => p.id !== id));
                this.toastService.success('Urun silindi');
            },
            error: err => this.toastService.error('Silme hatasi', this.extractErrorMessage(err))
        });
    }

    onProductImageSelected(product: ProductRow, event: Event): void {
        const input = event.target as HTMLInputElement;
        const file = input.files?.[0] ?? null;
        input.value = '';

        if (!file) {
            return;
        }

        this.setImageUploading(product.id, true);

        this.productService.uploadImage(product.id, file, true)
            .pipe(finalize(() => this.setImageUploading(product.id, false)))
            .subscribe({
                next: response => {
                    this.products.update(items => items.map(p =>
                        p.id === product.id
                            ? {
                                ...p,
                                imageUrl: response.imageUrl,
                                raw: { ...p.raw, imageUrl: response.imageUrl }
                            }
                            : p
                    ));

                    if (this.editingProduct()?.id === product.id) {
                        this.editingProduct.update(current =>
                            current ? { ...current, imageUrl: response.imageUrl, raw: { ...current.raw, imageUrl: response.imageUrl } } : null
                        );
                    }

                    this.toastService.success('Gorsel yuklendi');
                },
                error: err => this.toastService.error('Gorsel yukleme hatasi', this.extractErrorMessage(err))
            });
    }

    removeProductImage(product: ProductRow): void {
        if (!product.imageUrl) {
            return;
        }

        this.setImageRemoving(product.id, true);

        this.productService.removeImage(product.id)
            .pipe(finalize(() => this.setImageRemoving(product.id, false)))
            .subscribe({
                next: () => {
                    this.products.update(items => items.map(p =>
                        p.id === product.id
                            ? {
                                ...p,
                                imageUrl: null,
                                raw: { ...p.raw, imageUrl: null }
                            }
                            : p
                    ));

                    if (this.editingProduct()?.id === product.id) {
                        this.editingProduct.update(current =>
                            current ? { ...current, imageUrl: null, raw: { ...current.raw, imageUrl: null } } : null
                        );
                    }

                    this.toastService.success('Gorsel kaldirildi');
                },
                error: err => this.toastService.error('Gorsel silme hatasi', this.extractErrorMessage(err))
            });
    }

    isImageUploading(productId: string): boolean {
        return !!this.imageUploadingMap()[productId];
    }

    isImageRemoving(productId: string): boolean {
        return !!this.imageRemovingMap()[productId];
    }

    // Excel upload mock flow
    openExcelModal(): void {
        this.excelFile.set(null);
        this.excelResult.set(null);
        this.excelUploading.set(false);
        this.isDragOver.set(false);
        this.showExcelUploadModal.set(true);
    }

    closeExcelModal(): void {
        this.showExcelUploadModal.set(false);
    }

    onFileSelected(event: Event): void {
        const input = event.target as HTMLInputElement;
        if (input.files && input.files.length > 0) {
            this.setFile(input.files[0]);
        }
    }

    onDragOver(event: DragEvent): void {
        event.preventDefault();
        event.stopPropagation();
        this.isDragOver.set(true);
    }

    onDragLeave(event: DragEvent): void {
        event.preventDefault();
        event.stopPropagation();
        this.isDragOver.set(false);
    }

    onDrop(event: DragEvent): void {
        event.preventDefault();
        event.stopPropagation();
        this.isDragOver.set(false);

        if (event.dataTransfer?.files && event.dataTransfer.files.length > 0) {
            this.setFile(event.dataTransfer.files[0]);
        }
    }

    private setFile(file: File): void {
        const ext = file.name.split('.').pop()?.toLowerCase();
        if (!['xlsx', 'xls', 'csv'].includes(ext || '') || file.size > 5 * 1024 * 1024) {
            this.toastService.warning('Gecersiz dosya', 'Yalnizca xlsx/xls/csv ve max 5 MB dosya yukleyin.');
            return;
        }

        this.excelFile.set(file);
        this.excelResult.set(null);
    }

    removeExcelFile(): void {
        this.excelFile.set(null);
        this.excelResult.set(null);
    }

    uploadExcel(): void {
        if (!this.excelFile()) {
            return;
        }

        this.excelUploading.set(true);
        setTimeout(() => {
            this.excelResult.set({
                totalRows: 20,
                createdCount: 17,
                failedCount: 3,
                errors: [
                    'Satir 4: Urun adi alani bos.',
                    'Satir 12: Barkod zaten mevcut.',
                    'Satir 18: Birim fiyat sayisal olmali.'
                ]
            });
            this.excelUploading.set(false);
        }, 1500);
    }

    formatFileSize(bytes: number): string {
        if (bytes < 1024) return `${bytes} B`;
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    }

    ngOnDestroy(): void {
        if (this.searchDebounceTimer) {
            clearTimeout(this.searchDebounceTimer);
        }
        this.stopCameraScanner();
        this.clearPendingModalImage();
    }

    private lookupScannedBarcode(barcode: string): void {
        const normalized = barcode.trim();
        if (!normalized || this.isBarcodeChecking()) {
            return;
        }

        this.isBarcodeChecking.set(true);
        this.productService.scanBarcode(normalized)
            .pipe(finalize(() => this.isBarcodeChecking.set(false)))
            .subscribe({
                next: response => this.handleBarcodeLookupResult(response),
                error: err => this.toastService.error('Barkod sorgu hatasi', this.extractErrorMessage(err))
            });
    }

    private handleBarcodeLookupResult(response: ProductScanResponse): void {
        if (response.found && response.product) {
            const barcodeValue = response.product.barcodeEan13 ?? response.product.qrCode ?? response.barcode;
            this.searchTerm = barcodeValue;
            this.debouncedTerm.set(this.searchTerm);
            this.closeBarcodeScanner();
            this.toastService.success('Urun bulundu', `${response.product.name} listede filtrelendi.`);
            return;
        }

        const draftCode = response.draft?.code || this.generateProductCodeFromBarcode(response.barcode);
        const draftName = response.draft?.name || `Yeni Urun ${response.barcode}`;
        this.unknownBarcodePrompt.set({
            barcode: response.barcode,
            draftCode,
            draftName
        });
        this.closeBarcodeScanner();
        this.showUnknownBarcodePrompt.set(true);
    }

    private async startCameraScanner(): Promise<void> {
        const BarcodeDetectorCtor = (globalThis as any)?.BarcodeDetector;
        if (!BarcodeDetectorCtor) {
            this.cameraSupported.set(false);
            this.cameraError.set('Tarayiciniz kamera barkod algilama ozelligini desteklemiyor. Manuel giris kullanin.');
            return;
        }

        this.cameraSupported.set(true);
        this.cameraError.set('');

        try {
            this.barcodeDetector = new BarcodeDetectorCtor({
                formats: ['ean_13', 'ean_8', 'code_128', 'code_39', 'upc_a', 'upc_e', 'qr_code']
            });
        } catch {
            this.barcodeDetector = new BarcodeDetectorCtor();
        }

        if (!navigator.mediaDevices?.getUserMedia) {
            this.cameraError.set('Kamera erisimi bu cihazda desteklenmiyor.');
            return;
        }

        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: {
                    facingMode: { ideal: 'environment' },
                    width: { ideal: 1280 },
                    height: { ideal: 720 }
                },
                audio: false
            });

            this.cameraStream = stream;
            if (!this.showBarcodeScanner()) {
                stream.getTracks().forEach(track => track.stop());
                return;
            }

            const video = this.barcodeVideo?.nativeElement;
            if (!video) {
                return;
            }

            video.srcObject = stream;
            await video.play();
            this.cameraActive.set(true);

            this.cameraDetectTimer = setInterval(() => {
                this.detectBarcodeFromCamera().catch(() => {
                    // silent
                });
            }, 350);
        } catch {
            this.cameraError.set('Kamera acilamadi. Izin verip tekrar deneyin veya manuel barkod girin.');
        }
    }

    private async detectBarcodeFromCamera(): Promise<void> {
        if (!this.cameraActive() || !this.barcodeDetector || this.isBarcodeChecking()) {
            return;
        }

        const video = this.barcodeVideo?.nativeElement;
        if (!video || video.readyState < 2) {
            return;
        }

        const result = await this.barcodeDetector.detect(video);
        const value = result?.[0]?.rawValue?.toString()?.trim();
        if (!value) {
            return;
        }

        this.barcodeManualInput = value;
        this.lookupScannedBarcode(value);
    }

    private stopCameraScanner(): void {
        this.cameraActive.set(false);
        if (this.cameraDetectTimer) {
            clearInterval(this.cameraDetectTimer);
            this.cameraDetectTimer = null;
        }

        const video = this.barcodeVideo?.nativeElement;
        if (video) {
            video.pause();
            video.srcObject = null;
        }

        if (this.cameraStream) {
            this.cameraStream.getTracks().forEach(track => track.stop());
            this.cameraStream = null;
        }
    }

    private loadProducts(): void {
        this.isLoading.set(true);

        this.productService.getAll({ page: 1, pageSize: 500 })
            .pipe(finalize(() => this.isLoading.set(false)))
            .subscribe({
                next: rows => {
                    this.products.set(rows.map(product => this.mapProduct(product)));
                },
                error: err => {
                    this.products.set([]);
                    this.toastService.error('Urunler yuklenemedi', this.extractErrorMessage(err));
                }
            });
    }

    private mapProduct(product: Product): ProductRow {
        return {
            id: product.id,
            code: product.code ?? '',
            name: product.name ?? '',
            barcode: product.barcodeEan13 ?? product.qrCode ?? '',
            unitPrice: Number(product.defaultSalePrice ?? 0),
            unit: (product.unit ?? 'EA').trim(),
            categoryName: (product.category ?? 'Genel').trim(),
            description: product.shortDescription ?? '',
            isActive: product.isActive,
            imageUrl: product.imageUrl ?? null,
            raw: product
        };
    }

    private buildUpdateRequest(base: Product, overrides: Partial<UpdateProductRequest>): UpdateProductRequest {
        return {
            code: overrides.code ?? base.code ?? this.generateProductCode(),
            name: overrides.name ?? base.name ?? '',
            unit: this.normalizeUnit(overrides.unit ?? base.unit ?? 'EA'),
            category: this.normalizeCategory(overrides.category ?? base.category ?? 'Genel'),
            shortDescription: overrides.shortDescription ?? base.shortDescription ?? null,
            subCategory: overrides.subCategory ?? base.subCategory ?? null,
            brand: overrides.brand ?? base.brand ?? null,
            alternativeUnits: overrides.alternativeUnits ?? base.alternativeUnits ?? null,
            barcodeEan13: overrides.barcodeEan13 ?? base.barcodeEan13 ?? null,
            alternativeBarcodes: overrides.alternativeBarcodes ?? base.alternativeBarcodes ?? null,
            qrCode: overrides.qrCode ?? base.qrCode ?? null,
            productType: overrides.productType ?? base.productType ?? null,
            purchaseVatRate: overrides.purchaseVatRate ?? base.purchaseVatRate ?? null,
            salesVatRate: overrides.salesVatRate ?? base.salesVatRate ?? null,
            isActive: overrides.isActive ?? base.isActive,
            minimumStockLevel: overrides.minimumStockLevel ?? base.minimumStockLevel ?? null,
            criticalStockLevel: overrides.criticalStockLevel ?? base.criticalStockLevel ?? 1,
            maximumStockLevel: overrides.maximumStockLevel ?? base.maximumStockLevel ?? null,
            defaultWarehouseId: overrides.defaultWarehouseId ?? base.defaultWarehouseId ?? null,
            defaultShelfCode: overrides.defaultShelfCode ?? base.defaultShelfCode ?? null,
            imageUrl: overrides.imageUrl ?? base.imageUrl ?? null,
            technicalDocumentUrl: overrides.technicalDocumentUrl ?? base.technicalDocumentUrl ?? null,
            defaultSalePrice: Number(overrides.defaultSalePrice ?? base.defaultSalePrice ?? 0),
            lastPurchasePrice: overrides.lastPurchasePrice ?? base.lastPurchasePrice ?? null,
            lastSalePrice: overrides.lastSalePrice ?? base.lastSalePrice ?? null
        };
    }

    private setImageUploading(productId: string, value: boolean): void {
        this.imageUploadingMap.update(map => ({ ...map, [productId]: value }));
    }

    private setImageRemoving(productId: string, value: boolean): void {
        this.imageRemovingMap.update(map => ({ ...map, [productId]: value }));
    }

    private uploadPendingModalImageIfAny(productId: string) {
        const file = this.pendingModalImageFile();
        if (!file) {
            return of({ imageUploaded: false, imageError: null as string | null });
        }

        this.isModalImageUploading.set(true);
        return this.productService.uploadImage(productId, file, true).pipe(
            map(() => ({ imageUploaded: true, imageError: null as string | null })),
            catchError(err => of({ imageUploaded: false, imageError: this.extractErrorMessage(err) })),
            finalize(() => this.isModalImageUploading.set(false))
        );
    }

    private setPendingModalImage(file: File): void {
        this.clearPendingModalImage();
        this.pendingModalImageFile.set(file);
        this.pendingModalImagePreview.set(URL.createObjectURL(file));
    }

    private clearPendingModalImage(): void {
        const preview = this.pendingModalImagePreview();
        if (preview) {
            URL.revokeObjectURL(preview);
        }

        this.pendingModalImageFile.set(null);
        this.pendingModalImagePreview.set(null);
    }

    private normalizeUnit(unit: string | null | undefined): string {
        const value = (unit ?? '').trim();
        return value ? value : 'EA';
    }

    private normalizeCategory(category: string | null | undefined): string {
        const value = (category ?? '').trim();
        return value ? value : 'Genel';
    }

    private nullIfEmpty(value: string | null | undefined): string | null {
        const normalized = (value ?? '').trim();
        return normalized ? normalized : null;
    }

    private parseBarcodeInput(rawValue: string | null | undefined): { barcodeEan13: string | null; qrCode: string | null } {
        const value = (rawValue ?? '').trim();
        if (!value) {
            return { barcodeEan13: null, qrCode: null };
        }

        if (/^\d{13}$/.test(value)) {
            return { barcodeEan13: value, qrCode: null };
        }

        return { barcodeEan13: null, qrCode: value };
    }

    private extractErrorMessage(error: unknown): string {
        if (error instanceof HttpErrorResponse) {
            if (typeof error.error === 'string' && error.error.trim()) {
                return error.error;
            }

            if (error.error && typeof error.error === 'object') {
                const errObj = error.error as Record<string, unknown>;
                const title = typeof errObj['title'] === 'string' ? errObj['title'] : null;
                const detail = typeof errObj['detail'] === 'string' ? errObj['detail'] : null;
                const message = typeof errObj['message'] === 'string' ? errObj['message'] : null;
                const first = title || detail || message;
                if (first) {
                    return first;
                }
            }

            return `HTTP ${error.status}`;
        }

        return 'Beklenmeyen bir hata olustu.';
    }

    private generateProductCode(): string {
        const suffix = Date.now().toString().slice(-6);
        return `PRD-${suffix}`;
    }

    private generateProductCodeFromBarcode(barcode: string): string {
        const normalized = (barcode ?? '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
        if (!normalized) {
            return this.generateProductCode();
        }

        const suffix = normalized.length > 8 ? normalized.slice(-8) : normalized;
        return `PRD-${suffix}`;
    }

    private createEmptyForm(): ProductFormData {
        return {
            code: '',
            name: '',
            barcode: '',
            unitPrice: 0,
            unit: 'EA',
            categoryName: 'Genel',
            description: '',
            minimumStockLevel: null,
            criticalStockLevel: null
        };
    }
}
