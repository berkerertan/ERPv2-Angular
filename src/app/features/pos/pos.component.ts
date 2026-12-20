import { Component, ElementRef, ViewChild, signal, OnDestroy, OnInit, AfterViewInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ProductService } from '../../core/services/product.service';
import { WarehouseService } from '../../core/services/warehouse.service';
import { CariAccountService } from '../../core/services/cari-account.service';
import { SalesOrderService } from '../../core/services/sales-order.service';
import { PosCartService } from '../../core/services/pos-cart.service';
import { ToastService } from '../../core/services/toast.service';
import { SectorStudioService } from '../../core/services/sector-studio.service';
import { SectorPainkillersService } from '../../core/services/sector-painkillers.service';
import { SectorProfileService } from '../../core/services/sector-profile.service';
import { Product } from '../../core/models/product.model';
import { Warehouse } from '../../core/models/warehouse.model';
import { CariAccount } from '../../core/models/cari-account.model';
import { PosCartSummary } from '../../core/models/pos-cart.model';

interface CartItem {
    productId: string;
    name: string;
    barcode: string;
    quantity: number;
    unitPrice: number;
    total: number;
}

export interface ParkedCart {
    id: string;
    label: string;
    items: CartItem[];
    discountPct: number;
    createdAt: string;
}

/** Toplam tutara göre Türk Lirası banknotlarına uygun hızlı nakit ödeme seçenekleri üretir */
export function computeQuickCashOptions(grandTotal: number): number[] {
    if (!Number.isFinite(grandTotal) || grandTotal <= 0) return [];
    const exact = Math.round(grandTotal * 100) / 100;
    const candidates = new Set<number>([exact]);
    const steps = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000];
    for (const step of steps) {
        if (step > exact) {
            candidates.add(step);
        } else {
            const nextMultiple = Math.ceil(exact / step) * step;
            if (nextMultiple > exact && nextMultiple - exact <= step) {
                candidates.add(nextMultiple);
            }
        }
    }
    const sorted = Array.from(candidates)
        .filter(v => v >= exact)
        .sort((a, b) => a - b);
    return sorted.slice(0, 5);
}

interface QuickProduct {
    id: string;
    name: string;
    barcode: string;
    unitPrice: number;
    purchaseCost: number;
    category: string;
    unit: string;
}

@Component({
    selector: 'app-pos',
    standalone: true,
    imports: [CommonModule, FormsModule],
    templateUrl: './pos.component.html',
    styleUrls: ['./pos.component.css', './pos-touch.component.css']
})
export class PosComponent implements OnInit, OnDestroy, AfterViewInit {
    private productService = inject(ProductService);
    private warehouseService = inject(WarehouseService);
    private cariAccountService = inject(CariAccountService);
    private salesOrderService = inject(SalesOrderService);
    private posCartService = inject(PosCartService);
    private toastService = inject(ToastService);
    private sectorStudioService = inject(SectorStudioService);
    private bridgeService = inject(SectorPainkillersService);
    private sectorProfileService = inject(SectorProfileService);

    get activeVatRate(): number {
        return this.sectorProfileService.workspaceConfig().defaultVatRate || 20;
    }
    private route = inject(ActivatedRoute);

    // ─── Saved Carts ──────────────────────────────────────
    savedCarts = signal<PosCartSummary[]>([]);
    savedCartsPanelOpen = signal(false);
    activeCartId = signal<string | null>(null);
    isSavingCart = signal(false);
    showShareModal = signal(false);
    shareUrl = signal('');
    shareCartLabel = signal('');
    cartLabel = '';

    // Search
    searchTerm = '';
    private _searchTimer: any = null;
    debouncedTerm = signal('');
    isSearching = signal(false);

    // POS state
    selectedWarehouseId = '1';
    selectedBuyerId = '';
    paymentMethod = signal<string>('cash');
    cart = signal<CartItem[]>([]);
    isScanning = signal(false);
    hideProfit = signal(false);

    // ─── Buyer search (Veresiye) ───────────────────────
    buyerSearchTerm = '';
    private _buyerSearchTimer: any = null;
    debouncedBuyerTerm = signal('');
    selectedBuyer = signal<{ id: string; name: string; phone: string; balance: number } | null>(null);
    showBuyerDropdown = signal(false);

    // Barcode scanner modal
    showBarcodeScanner = signal(false);
    barcodeManualInput = '';

    // Receipt modal
    showReceipt = signal(false);
    lastSaleData = signal<{ items: CartItem[], total: number, tax: number, grandTotal: number, date: string, receiptNo: string, paymentMethod: string, customer: string } | null>(null);

    // Notification
    notification = signal<{ message: string, type: string } | null>(null);
    private _notifTimer: any = null;

    // Adisyon otomatik kaydırma & son değişen satır vurgusu
    @ViewChild('touchCartItems') touchCartItemsRef?: ElementRef<HTMLDivElement>;
    @ViewChild('desktopCartContainer') desktopCartContainerRef?: ElementRef<HTMLDivElement>;
    highlightedCartProductId = signal<string | null>(null);
    private _highlightTimer: ReturnType<typeof setTimeout> | null = null;

    // Data from API
    warehouses: { id: string; name: string }[] = [];
    buyers: { id: string; name: string; phone: string; balance: number }[] = [];
    productCatalog: QuickProduct[] = [];
    isSaving = signal(false);

    ngOnInit(): void {
        this.loadWarehouses();
        this.loadBuyers();
        this.loadProducts();
        this.loadSavedCarts();
        this.loadFavorites();
        this.startLiveClock();

        // Auto-load cart from share link: /pos?cart=TOKEN
        const token = this.route.snapshot.queryParamMap.get('cart');
        if (token) this.loadCartByToken(token);

        // Auto-import pending Sector Studio item queued for POS
        const posDraft = this.bridgeService.peekErpBridgeDraft('pos');
        if (posDraft) {
            this.cart.update(items => [
                ...items,
                {
                    productId: 'bridge-' + Date.now(),
                    barcode: 'STÜDYO',
                    name: `${posDraft.description} (${posDraft.customer})`,
                    unitPrice: posDraft.amount,
                    quantity: 1,
                    total: posDraft.amount
                }
            ]);
            this.bridgeService.clearErpBridgeDraft();
            this.toastService.success('Sektör Stüdyosu Aktarımı', `${posDraft.description} sepete eklendi.`);
        }
    }

    private loadWarehouses(): void {
        this.warehouseService.getAll().subscribe({
            next: (data) => {
                this.warehouses = data.map(w => ({ id: w.id, name: w.name }));
                if (this.warehouses.length > 0) this.selectedWarehouseId = this.warehouses[0].id;
            },
            error: () => this.toastService.error('Hata', 'Depolar yüklenemedi.')
        });
    }

    private loadBuyers(): void {
        this.cariAccountService.getBuyers({ isActive: true }).subscribe({
            next: (data) => {
                this.buyers = data.map(b => ({
                    id: b.id,
                    name: b.name,
                    phone: b.phone || '',
                    balance: b.currentBalance || 0
                }));
            },
            error: () => this.toastService.error('Hata', 'Alıcılar yüklenemedi.')
        });
    }

    private loadProducts(): void {
        this.productService.getAll().subscribe({
            next: (data) => {
                this.productCatalog = data.map(p => ({
                    id: p.id,
                    name: p.name,
                    barcode: p.barcodeEan13 || '',
                    unitPrice: p.defaultSalePrice,
                    purchaseCost: p.lastPurchasePrice && p.lastPurchasePrice > 0 ? p.lastPurchasePrice : Math.round(p.defaultSalePrice * 0.78),
                    category: p.category || '',
                    unit: p.unit || 'Adet'
                }));
            },
            error: () => this.toastService.error('Hata', 'Ürünler yüklenemedi.')
        });
    }

    get searchResults(): QuickProduct[] {
        const term = this.debouncedTerm().toLowerCase();
        if (!term) return [];
        return this.productCatalog.filter(p =>
            p.name.toLowerCase().includes(term) ||
            p.barcode.includes(term) ||
            p.category.toLowerCase().includes(term)
        ).slice(0, 8);
    }

    get cartSubTotal(): number {
        return this.cart().reduce((sum, item) => sum + item.total, 0);
    }

    get cartDiscountAmount(): number {
        const pct = Math.max(0, Math.min(50, this.cartDiscountPct()));
        return Math.round(this.cartSubTotal * (pct / 100) * 100) / 100;
    }

    get cartTotal(): number {
        return Math.max(0, Math.round((this.cartSubTotal - this.cartDiscountAmount) * 100) / 100);
    }

    get cartTax(): number {
        return Math.round(this.cartTotal * (this.activeVatRate / 100) * 100) / 100;
    }

    get cartGrandTotal(): number {
        return Math.round((this.cartTotal + this.cartTax) * 100) / 100;
    }

    get cartItemCount(): number {
        return this.cart().reduce((sum, item) => sum + item.quantity, 0);
    }

    get cartEstimatedProfit(): number {
        return this.cart().reduce((sum, item) => {
            const prod = this.productCatalog.find(p => p.id === item.productId);
            const cost = prod?.purchaseCost ?? Math.round(item.unitPrice * 0.78);
            return sum + (item.unitPrice - cost) * item.quantity;
        }, 0);
    }

    get cartMarginPct(): number {
        if (this.cartTotal <= 0) return 0;
        return Number(((this.cartEstimatedProfit / this.cartTotal) * 100).toFixed(1));
    }

    /** Sepetteki ürün kategorisine göre akıllı çapraz satış (Cross-Sell) önerileri */
    get crossSellSuggestions(): QuickProduct[] {
        const items = this.cart();
        if (items.length === 0 || this.productCatalog.length === 0) return [];
        const inCartIds = new Set(items.map(i => i.productId));
        const cartCats = items
            .map(i => this.productCatalog.find(p => p.id === i.productId)?.category || '')
            .join(' ')
            .toLowerCase();

        const preferredKeywords: string[] = [];
        if (cartCats.includes('telefon')) preferredKeywords.push('saat', 'ses', 'aksesuar');
        if (cartCats.includes('bilgisayar') || cartCats.includes('tablet')) preferredKeywords.push('aksesuar', 'depolama', 'ses');
        if (cartCats.includes('tv')) preferredKeywords.push('ses', 'aksesuar');
        if (cartCats.includes('beyaz')) preferredKeywords.push('küçük ev', 'aksesuar');

        const candidates = this.productCatalog.filter(p => !inCartIds.has(p.id));
        const ranked = [...candidates].sort((a, b) => {
            const aMatch = preferredKeywords.some(k => a.category.toLowerCase().includes(k)) ? 1 : 0;
            const bMatch = preferredKeywords.some(k => b.category.toLowerCase().includes(k)) ? 1 : 0;
            if (aMatch !== bMatch) return bMatch - aMatch;
            const aMargin = a.unitPrice > 0 ? (a.unitPrice - a.purchaseCost) / a.unitPrice : 0;
            const bMargin = b.unitPrice > 0 ? (b.unitPrice - b.purchaseCost) / b.unitPrice : 0;
            return bMargin - aMargin;
        });
        return ranked.slice(0, 3);
    }

    get selectedCustomerName(): string {
        if (this.paymentMethod() === 'credit' && this.selectedBuyer()) {
            return this.selectedBuyer()!.name;
        }
        if (!this.selectedBuyerId) return 'Peşin Satış';
        const b = this.buyers.find(b => b.id === this.selectedBuyerId);
        return b ? b.name : 'Peşin Satış';
    }

    // ─── Buyer Search (Veresiye) ───────────────────────
    get filteredBuyers() {
        const term = this.debouncedBuyerTerm().toLowerCase();
        if (!term) return this.buyers.slice(0, 6);
        return this.buyers.filter(b =>
            b.name.toLowerCase().includes(term) ||
            b.phone.includes(term)
        ).slice(0, 6);
    }

    onBuyerSearchInput(): void {
        if (this._buyerSearchTimer) clearTimeout(this._buyerSearchTimer);
        this._buyerSearchTimer = setTimeout(() => {
            this.debouncedBuyerTerm.set(this.buyerSearchTerm);
            this.showBuyerDropdown.set(true);
        }, 200);
    }

    selectBuyer(buyer: { id: string; name: string; phone: string; balance: number }): void {
        this.selectedBuyer.set(buyer);
        this.selectedBuyerId = buyer.id;
        this.buyerSearchTerm = '';
        this.debouncedBuyerTerm.set('');
        this.showBuyerDropdown.set(false);
        this.showNotification(`Veresiye: ${buyer.name} seçildi`, 'info');
    }

    clearBuyerSelection(): void {
        this.selectedBuyer.set(null);
        this.selectedBuyerId = '';
        this.buyerSearchTerm = '';
        this.debouncedBuyerTerm.set('');
    }

    onBuyerSearchFocus(): void {
        this.showBuyerDropdown.set(true);
        if (!this.debouncedBuyerTerm()) {
            this.debouncedBuyerTerm.set('');
        }
    }

    onBuyerSearchBlur(): void {
        // Delay to allow click on dropdown items
        setTimeout(() => this.showBuyerDropdown.set(false), 200);
    }

    highlightBuyerMatch(text: string): string {
        const term = this.debouncedBuyerTerm();
        if (!term) return this.escapeHtml(text);
        const safe = this.escapeHtml(text);
        const regex = new RegExp(`(${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
        return safe.replace(regex, '<mark class="search-highlight">$1</mark>');
    }

    ngAfterViewInit(): void {
        // Auto-focus search on load
        setTimeout(() => {
            const el = document.getElementById('pos-search-input');
            if (el) el.focus();
        }, 200);
    }

    // ─── Search ────────────────────────────────────────
    onSearchInput(): void {
        this.isSearching.set(true);
        if (this._searchTimer) clearTimeout(this._searchTimer);
        this._searchTimer = setTimeout(() => {
            this.debouncedTerm.set(this.searchTerm);
            this.isSearching.set(false);
        }, 250);
    }

    clearSearch(): void {
        this.searchTerm = '';
        this.debouncedTerm.set('');
        this.isSearching.set(false);
    }

    addProductFromSearch(product: QuickProduct): void {
        this.addToCart(product.id, product.name, product.barcode, product.unitPrice);
        this.clearSearch();
        this.showNotification(`${product.name} sepete eklendi`, 'success');
        // Re-focus search
        setTimeout(() => {
            const el = document.getElementById('pos-search-input');
            if (el) el.focus();
        }, 100);
    }

    // ─── Barcode Scanner ───────────────────────────────
    openBarcodeScanner(): void {
        this.barcodeManualInput = '';
        this.showBarcodeScanner.set(true);
    }

    closeBarcodeScanner(): void {
        this.showBarcodeScanner.set(false);
    }

    applyBarcodeScan(): void {
        if (this.barcodeManualInput.trim()) {
            const barcode = this.barcodeManualInput.trim();
            const product = this.productCatalog.find(p => p.barcode === barcode);
            if (product) {
                this.addToCart(product.id, product.name, product.barcode, product.unitPrice);
                this.showNotification(`${product.name} sepete eklendi`, 'success');
            } else {
                this.searchTerm = barcode;
                this.debouncedTerm.set(barcode);
                this.showNotification(`Barkod "${barcode}" katalogda bulunamadı`, 'warning');
            }
        }
        this.closeBarcodeScanner();
    }

    onBarcodeScanKeydown(e: KeyboardEvent): void {
        if (e.key === 'Enter') {
            e.preventDefault();
            this.applyBarcodeScan();
        }
    }

    // ─── Cart Operations ───────────────────────────────
    addToCart(productId: string, name: string, barcode: string, unitPrice: number, qty = 1): void {
        const addQty = Math.max(1, Math.round(qty));
        const existing = this.cart().find(i => i.productId === productId);
        if (existing) {
            this.cart.update(items =>
                items.map(i => i.productId === productId
                    ? { ...i, quantity: i.quantity + addQty, total: Math.round((i.quantity + addQty) * i.unitPrice * 100) / 100 }
                    : i
                )
            );
        } else {
            this.cart.update(items => [...items, {
                productId,
                name,
                barcode,
                quantity: addQty,
                unitPrice,
                total: Math.round(addQty * unitPrice * 100) / 100
            }]);
        }
        this.selectedCartProductId.set(productId);
        this.lastAddedProductId.set(productId);
        this.focusCartItem(productId);
        if (this.touchMode()) this.playBeep('tap');
    }

    /** Adisyon / sepet listesini son eklenen veya değiştirilen ürüne kaydırır ve kısa süre vurgular */
    focusCartItem(productId: string): void {
        this.selectedCartProductId.set(productId);
        this.highlightedCartProductId.set(null);
        if (this._highlightTimer) clearTimeout(this._highlightTimer);

        const trigger = () => {
            this.highlightedCartProductId.set(productId);
            this._highlightTimer = setTimeout(() => {
                if (this.highlightedCartProductId() === productId) {
                    this.highlightedCartProductId.set(null);
                }
            }, 1400);

            const container = this.touchMode()
                ? this.touchCartItemsRef?.nativeElement
                : this.desktopCartContainerRef?.nativeElement;
            if (!container) return;

            const rows = container.querySelectorAll<HTMLElement>('[data-cart-pid]');
            let targetRow: HTMLElement | null = null;
            for (let i = 0; i < rows.length; i++) {
                if (rows[i].getAttribute('data-cart-pid') === productId) {
                    targetRow = rows[i];
                    break;
                }
            }
            if (!targetRow) return;

            const cRect = container.getBoundingClientRect();
            const rRect = targetRow.getBoundingClientRect();
            const targetTop = container.scrollTop + (rRect.top - cRect.top) - (container.clientHeight / 2) + (rRect.height / 2);
            container.scrollTo({
                top: Math.max(0, targetTop),
                behavior: 'smooth'
            });
        };

        if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(() => requestAnimationFrame(trigger));
        } else {
            setTimeout(trigger, 0);
        }
    }

    onSearchKeydown(e: KeyboardEvent): void {
        if (e.key === 'Enter' && this.searchTerm.trim()) {
            // Check if barcode match
            const product = this.productCatalog.find(p => p.barcode === this.searchTerm.trim());
            if (product) {
                this.addProductFromSearch(product);
            } else if (this.searchResults.length === 1) {
                this.addProductFromSearch(this.searchResults[0]);
            }
        }
        if (e.key === 'Escape') {
            this.clearSearch();
        }
    }

    updateQuantity(item: CartItem, delta: number): void {
        const newQty = item.quantity + delta;
        if (newQty <= 0) {
            this.removeItem(item);
            return;
        }
        this.cart.update(items =>
            items.map(i => i.productId === item.productId
                ? { ...i, quantity: newQty, total: Math.round(newQty * i.unitPrice * 100) / 100 }
                : i
            )
        );
        this.focusCartItem(item.productId);
        if (this.touchMode()) this.playBeep('tap');
    }

    setQuantity(item: CartItem, event: Event): void {
        const val = parseInt((event.target as HTMLInputElement).value, 10);
        if (!val || val < 1) return;
        this.cart.update(items =>
            items.map(i => i.productId === item.productId
                ? { ...i, quantity: val, total: Math.round(val * i.unitPrice * 100) / 100 }
                : i
            )
        );
        this.focusCartItem(item.productId);
    }

    removeItem(item: CartItem): void {
        this.cart.update(items => items.filter(i => i.productId !== item.productId));
        if (this.selectedCartProductId() === item.productId) {
            const next = this.cart()[this.cart().length - 1];
            this.selectedCartProductId.set(next ? next.productId : null);
        }
        this.showNotification(`${item.name} sepetten kaldırıldı`, 'info');
        if (this.touchMode()) this.playBeep('undo');
    }

    clearCart(): void {
        this.cart.set([]);
        this.selectedCartProductId.set(null);
        this.lastAddedProductId.set(null);
        this.cartDiscountPct.set(0);
        this.cashTendered.set(null);
        this.splitCashAmount.set(0);
        this.numpadBuffer.set('');
    }

    // ─── Sale & Receipt ────────────────────────────────
    selectPayment(method: string): void {
        this.paymentMethod.set(method);
        // Clear buyer when switching away from credit
        if (method !== 'credit') {
            this.clearBuyerSelection();
        }
    }

    completeSale(): void {
        if (this.cart().length === 0) return;

        // Veresiye requires a buyer
        if (this.paymentMethod() === 'credit' && !this.selectedBuyer()) {
            this.showNotification('Veresiye satış için lütfen bir alıcı seçin!', 'warning');
            return;
        }

        // Need a buyer for API — use selected or first available
        const buyerId = this.selectedBuyerId || (this.buyers.length > 0 ? this.buyers[0].id : '');
        if (!buyerId) {
            this.showNotification('Satış için en az bir alıcı hesabı gerekli!', 'warning');
            return;
        }

        if (!this.selectedWarehouseId) {
            this.showNotification('Lütfen bir depo seçin!', 'warning');
            return;
        }

        this.isSaving.set(true);

        const now = new Date();
        const receiptNo = 'FIS-' + now.getFullYear() +
            String(now.getMonth() + 1).padStart(2, '0') +
            String(now.getDate()).padStart(2, '0') + '-' +
            String(now.getHours()).padStart(2, '0') +
            String(now.getMinutes()).padStart(2, '0') +
            String(now.getSeconds()).padStart(2, '0');

        const splitCard = this.splitCardRemaining;
        const paymentLabels: Record<string, string> = {
            cash: 'Nakit',
            card: 'Kredi Kartı',
            credit: 'Veresiye',
            split: `Parçalı (₺${this.splitCashAmount().toFixed(2)} Nakit + ₺${splitCard.toFixed(2)} Kart)`
        };

        const saleGrand = this.cartGrandTotal;
        const saleTotal = this.cartTotal;
        const saleTax = this.cartTax;
        const changeDue = this.paymentMethod() === 'cash' ? this.cashChangeDue : 0;
        const payLabel = paymentLabels[this.paymentMethod()] || 'Nakit';
        const discountFactor = 1 - Math.max(0, Math.min(50, this.cartDiscountPct())) / 100;

        this.salesOrderService.create({
            orderNo: receiptNo,
            customerCariAccountId: buyerId,
            warehouseId: this.selectedWarehouseId,
            items: this.cart().map(item => ({
                productId: item.productId,
                quantity: item.quantity,
                unitPrice: Math.round(item.unitPrice * discountFactor * 100) / 100
            }))
        }).subscribe({
            next: () => {
                this.lastSaleData.set({
                    items: [...this.cart()],
                    total: saleTotal,
                    tax: saleTax,
                    grandTotal: saleGrand,
                    date: now.toLocaleString('tr-TR'),
                    receiptNo,
                    paymentMethod: payLabel,
                    customer: this.selectedCustomerName
                });

                this.sessionSalesCount.update(c => c + 1);
                this.sessionRevenue.update(r => Math.round((r + saleGrand) * 100) / 100);

                // Veresiye satışlarını doğrudan Bakkal/Market Veresiye Defterine senkronize et
                if (this.paymentMethod() === 'credit') {
                    const summary = this.cart().map(i => `${i.quantity}x ${i.name}`).join(', ').slice(0, 80);
                    this.sectorStudioService.recordPosVeresiyeSale(this.selectedCustomerName, summary, saleGrand);
                    this.toastService.info('Veresiye Defteri Güncellendi', `${this.selectedCustomerName} hesabına ₺${saleGrand.toLocaleString('tr-TR')} işlendi.`);
                }

                if (this.touchMode()) {
                    this.playBeep('cash');
                    this.lastTouchBanner.set({
                        receiptNo,
                        grandTotal: saleGrand,
                        changeDue,
                        paymentMethod: payLabel
                    });
                    if (this._bannerTimer) clearTimeout(this._bannerTimer);
                    this._bannerTimer = setTimeout(() => this.lastTouchBanner.set(null), 9000);
                } else {
                    this.showReceipt.set(true);
                }

                this.clearCart();
                this.isSaving.set(false);
                this.showNotification('Satış başarıyla tamamlandı!', 'success');
            },
            error: (err) => {
                this.isSaving.set(false);
                this.showNotification(err.error?.detail || 'Satış kaydedilemedi!', 'error');
            }
        });
    }

    closeReceipt(): void {
        this.showReceipt.set(false);
    }

    printReceipt(): void {
        // Open a print window with receipt content
        const data = this.lastSaleData();
        if (!data) return;

        const printWindow = window.open('', '_blank', 'width=320,height=600');
        if (!printWindow) return;
        printWindow.opener = null;

        let itemsHtml = '';
        data.items.forEach(item => {
            itemsHtml += `
                <tr>
                    <td style="text-align:left;padding:2px 0;">${this.escapeHtml(item.name)}</td>
                    <td style="text-align:center;padding:2px 4px;">${item.quantity}</td>
                    <td style="text-align:right;padding:2px 0;">₺${item.total.toFixed(2)}</td>
                </tr>`;
        });

        printWindow.document.write(`
<!DOCTYPE html>
<html>
<head>
    <title>Fiş - ${this.escapeHtml(data.receiptNo)}</title>
    <style>
        @page { margin: 0; size: 80mm auto; }
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
            font-family: 'Courier New', monospace;
            font-size: 12px;
            width: 80mm;
            padding: 4mm;
            color: #000;
        }
        .header { text-align: center; margin-bottom: 8px; }
        .header h2 { font-size: 16px; margin-bottom: 2px; }
        .header p { font-size: 10px; color: #555; }
        .divider { border-top: 1px dashed #000; margin: 6px 0; }
        .info { font-size: 11px; margin-bottom: 4px; }
        .info span { float: right; }
        table { width: 100%; border-collapse: collapse; font-size: 11px; }
        th { text-align: left; padding: 2px 0; border-bottom: 1px solid #000; font-size: 10px; }
        th:nth-child(2) { text-align: center; }
        th:last-child { text-align: right; }
        .total-section { margin-top: 6px; }
        .total-row { display: flex; justify-content: space-between; padding: 2px 0; font-size: 11px; }
        .total-row.grand { font-weight: bold; font-size: 14px; border-top: 2px solid #000; padding-top: 4px; margin-top: 4px; }
        .footer { text-align: center; margin-top: 12px; font-size: 10px; color: #555; }
        .barcode-line { text-align: center; margin-top: 8px; font-size: 18px; letter-spacing: 3px; }
    </style>
</head>
<body>
    <div class="header">
        <h2>Multifo</h2>
        <p>Çok Fonksiyonlu Kurumsal ERP</p>
        <p>Tel: 0212 555 00 00</p>
    </div>
    <div class="divider"></div>
    <div class="info">Fiş No: <span>${this.escapeHtml(data.receiptNo)}</span></div>
    <div class="info">Tarih: <span>${this.escapeHtml(data.date)}</span></div>
    <div class="info">Müşteri: <span>${this.escapeHtml(data.customer)}</span></div>
    <div class="info">Ödeme: <span>${this.escapeHtml(data.paymentMethod)}</span></div>
    <div class="divider"></div>
    <table>
        <thead>
            <tr><th>Ürün</th><th>Ad.</th><th>Tutar</th></tr>
        </thead>
        <tbody>${itemsHtml}</tbody>
    </table>
    <div class="divider"></div>
    <div class="total-section">
        <div class="total-row"><span>Ara Toplam:</span><span>₺${data.total.toFixed(2)}</span></div>
        <div class="total-row"><span>KDV (%${this.activeVatRate}):</span><span>₺${data.tax.toFixed(2)}</span></div>
        <div class="total-row grand"><span>TOPLAM:</span><span>₺${data.grandTotal.toFixed(2)}</span></div>
    </div>
    <div class="divider"></div>
    <div class="barcode-line">||||| |||| ||||| ||||</div>
    <div class="footer">
        <p>Bizi tercih ettiğiniz için teşekkürler!</p>
        <p>Bu fiş bilgi amaçlıdır.</p>
    </div>
    <script>window.onload = function() { window.print(); }</script>
</body>
</html>`);
        printWindow.document.close();
    }

    printCurrentCart(): void {
        if (this.cart().length === 0) return;

        const now = new Date();
        const receiptNo = 'TEK-' + now.getFullYear() +
            String(now.getMonth() + 1).padStart(2, '0') +
            String(now.getDate()).padStart(2, '0') + '-' +
            String(now.getHours()).padStart(2, '0') +
            String(now.getMinutes()).padStart(2, '0') +
            String(now.getSeconds()).padStart(2, '0');

        this.lastSaleData.set({
            items: [...this.cart()],
            total: this.cartTotal,
            tax: this.cartTax,
            grandTotal: this.cartGrandTotal,
            date: now.toLocaleString('tr-TR'),
            receiptNo,
            paymentMethod: 'Teklif / Ön İzleme',
            customer: this.selectedCustomerName
        });

        this.printReceipt();
    }

    // ─── Dokunmatik Kasa Modu (Touchscreen Cash Register) ─────
    touchMode = signal(false);
    activeCategory = signal<string>('');
    isFullscreen = signal(false);
    leftHanded = signal(false);
    soundEnabled = signal(true);
    quickMultiplier = signal(1);
    cartDiscountPct = signal(0);
    selectedCartProductId = signal<string | null>(null);
    lastAddedProductId = signal<string | null>(null);
    touchPadView = signal<'pay' | 'numpad'>('pay');
    numpadMode = signal<'qty' | 'price' | 'cash' | 'free' | 'discount'>('qty');
    numpadBuffer = signal('');
    cashTendered = signal<number | null>(null);
    splitCashAmount = signal(0);
    parkedCarts = signal<ParkedCart[]>([]);
    favoriteProductIds = signal<string[]>([]);
    sessionSalesCount = signal(0);
    sessionRevenue = signal(0);
    liveClock = signal('');
    lastTouchBanner = signal<{ receiptNo: string; grandTotal: number; changeDue: number; paymentMethod: string } | null>(null);

    readonly multiplierOptions = [1, 2, 3, 5, 10];
    readonly discountPresets = [0, 5, 10, 15];

    // Serbest Ürün (Manuel İsim + Fiyat + Adet)
    showFreeItemModal = signal(false);
    freeItemName = '';
    freeItemPrice: number | null = null;
    freeItemQty = 1;
    readonly freeItemPresets = ['Özel Ürün', 'İşçilik / Montaj', 'Kargo / Nakliye', 'Hediye Paketi', 'Tamir Hizmeti'];
    private readonly FAV_STORAGE_KEY = 'multifo_pos_favorites_v1';
    private _clockTimer: any = null;
    private _bannerTimer: any = null;
    private _audioCtx: AudioContext | null = null;

    private readonly CAT_COLORS = [
        '#3D55B6', '#DC6F31', '#BC5FCF', '#4E956A',
        '#C55050', '#459BBE', '#d97706', '#059669'
    ];

    private startLiveClock(): void {
        const update = () => {
            this.liveClock.set(new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
        };
        update();
        this._clockTimer = setInterval(update, 1000);
    }

    private loadFavorites(): void {
        try {
            const raw = localStorage.getItem(this.FAV_STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) this.favoriteProductIds.set(parsed.filter(v => typeof v === 'string'));
            }
        } catch { /* ignore */ }
    }

    private saveFavorites(ids: string[]): void {
        try {
            localStorage.setItem(this.FAV_STORAGE_KEY, JSON.stringify(ids));
        } catch { /* ignore */ }
    }

    enterTouchMode(): void {
        this.touchMode.set(true);
        document.body?.classList.add('pos-touch-kiosk-active');
        this.playBeep('tap');
    }

    exitTouchMode(): void {
        document.body?.classList.remove('pos-touch-kiosk-active');
        if (document.fullscreenElement) {
            document.exitFullscreen?.().catch(() => { /* ignore */ });
            this.isFullscreen.set(false);
        }
        this.touchMode.set(false);
    }

    toggleFullscreen(): void {
        try {
            if (!document.fullscreenElement) {
                document.documentElement.requestFullscreen?.().then(() => this.isFullscreen.set(true)).catch(() => { /* ignore */ });
            } else {
                document.exitFullscreen?.().then(() => this.isFullscreen.set(false)).catch(() => { /* ignore */ });
            }
        } catch { /* ignore */ }
    }

    playBeep(kind: 'tap' | 'cash' | 'undo' | 'error'): void {
        if (!this.soundEnabled()) return;
        try {
            const Ctx = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext
                || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
            if (!Ctx) return;
            if (!this._audioCtx) this._audioCtx = new Ctx();
            const ctx = this._audioCtx;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.connect(gain);
            gain.connect(ctx.destination);
            const now = ctx.currentTime;
            if (kind === 'tap') {
                osc.frequency.setValueAtTime(880, now);
                gain.gain.setValueAtTime(0.05, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
                osc.start(now);
                osc.stop(now + 0.06);
            } else if (kind === 'cash') {
                osc.frequency.setValueAtTime(1046, now);
                osc.frequency.setValueAtTime(1318, now + 0.07);
                gain.gain.setValueAtTime(0.08, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
                osc.start(now);
                osc.stop(now + 0.2);
            } else if (kind === 'undo') {
                osc.frequency.setValueAtTime(420, now);
                gain.gain.setValueAtTime(0.06, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
                osc.start(now);
                osc.stop(now + 0.085);
            } else {
                osc.frequency.setValueAtTime(220, now);
                gain.gain.setValueAtTime(0.07, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
                osc.start(now);
                osc.stop(now + 0.15);
            }
        } catch { /* ignore in headless/test */ }
    }

    get categories(): string[] {
        return [...new Set(this.productCatalog.map(p => p.category).filter(Boolean))];
    }

    isFavorite(productId: string): boolean {
        return this.favoriteProductIds().includes(productId);
    }

    toggleFavorite(productId: string, event: Event): void {
        event.stopPropagation();
        const current = this.favoriteProductIds();
        const next = current.includes(productId)
            ? current.filter(id => id !== productId)
            : [...current, productId];
        this.favoriteProductIds.set(next);
        this.saveFavorites(next);
        this.playBeep('tap');
    }

    get favoriteProductsCount(): number {
        const favs = this.favoriteProductIds();
        if (favs.length > 0) return this.productCatalog.filter(p => favs.includes(p.id)).length;
        return Math.min(8, this.productCatalog.length);
    }

    get filteredProducts(): QuickProduct[] {
        const cat = this.activeCategory();
        let list: QuickProduct[];
        if (cat === '__favorites__') {
            const favs = this.favoriteProductIds();
            list = favs.length > 0
                ? this.productCatalog.filter(p => favs.includes(p.id))
                : this.productCatalog.slice(0, 8);
        } else {
            list = cat ? this.productCatalog.filter(p => p.category === cat) : this.productCatalog;
        }
        const term = this.debouncedTerm().toLowerCase();
        if (term) list = list.filter(p => p.name.toLowerCase().includes(term) || p.barcode.includes(term));
        return list;
    }

    getCategoryColor(cat: string): string {
        const idx = this.categories.indexOf(cat);
        return this.CAT_COLORS[Math.max(0, idx) % this.CAT_COLORS.length];
    }

    getCategoryCount(cat: string): number {
        return this.productCatalog.filter(p => p.category === cat).length;
    }

    getCartQty(productId: string): number {
        return this.cart().find(i => i.productId === productId)?.quantity ?? 0;
    }

    addToCartFromGrid(product: QuickProduct): void {
        const mult = this.quickMultiplier();
        this.addToCart(product.id, product.name, product.barcode, product.unitPrice, mult);
        if (mult !== 1) this.quickMultiplier.set(1);
        this.showNotification(
            mult > 1 ? `${mult}× ${product.name} eklendi` : `${product.name} eklendi`,
            'success'
        );
    }

    selectCartRow(item: CartItem): void {
        this.selectedCartProductId.set(item.productId);
        this.numpadBuffer.set('');
    }

    undoLastAdd(): void {
        const lastId = this.lastAddedProductId();
        const items = this.cart();
        const target = (lastId ? items.find(i => i.productId === lastId) : null) ?? items[items.length - 1];
        if (!target) return;
        this.updateQuantity(target, -1);
        this.showNotification(`Son işlem geri alındı: ${target.name}`, 'info');
    }

    /** Mevcut sepeti 1 tıkla askıya alır (kuyrukta bekleyen müşteriye geçmek için) */
    parkCurrentCart(): void {
        if (this.cart().length === 0) return;
        const idx = this.parkedCarts().length + 1;
        const parked: ParkedCart = {
            id: `park-${Date.now()}`,
            label: `Müşteri #${idx}`,
            items: this.cart().map(i => ({ ...i })),
            discountPct: this.cartDiscountPct(),
            createdAt: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
        };
        this.parkedCarts.update(list => [...list, parked]);
        this.clearCart();
        this.playBeep('tap');
        this.showNotification(`${parked.label} askıya alındı. Yeni müşteri için hazır!`, 'info');
    }

    resumeParkedCart(parkId: string): void {
        const target = this.parkedCarts().find(p => p.id === parkId);
        if (!target) return;
        if (this.cart().length > 0) {
            this.parkCurrentCart();
        }
        this.cart.set(target.items.map(i => ({ ...i })));
        this.cartDiscountPct.set(target.discountPct);
        this.parkedCarts.update(list => list.filter(p => p.id !== parkId));
        this.selectedCartProductId.set(target.items[target.items.length - 1]?.productId ?? null);
        this.playBeep('tap');
        this.showNotification(`${target.label} sepeti geri çağrıldı`, 'success');
    }

    removeParkedCart(parkId: string, event: Event): void {
        event.stopPropagation();
        this.parkedCarts.update(list => list.filter(p => p.id !== parkId));
        this.playBeep('undo');
    }

    // ─── Hızlı Nakit & Parçalı Ödeme ────────────────────
    get quickCashOptions(): number[] {
        return computeQuickCashOptions(this.cartGrandTotal);
    }

    get cashChangeDue(): number {
        const tendered = this.cashTendered();
        if (tendered === null || tendered <= this.cartGrandTotal) return 0;
        return Math.round((tendered - this.cartGrandTotal) * 100) / 100;
    }

    get splitCardRemaining(): number {
        return Math.max(0, Math.round((this.cartGrandTotal - this.splitCashAmount()) * 100) / 100);
    }

    selectQuickCash(amount: number): void {
        this.paymentMethod.set('cash');
        this.cashTendered.set(amount);
        this.playBeep('tap');
    }

    completeExactCash(): void {
        if (this.cart().length === 0) return;
        this.paymentMethod.set('cash');
        this.cashTendered.set(this.cartGrandTotal);
        this.completeSale();
    }

    setSplitPreset(mode: 'half' | 'cash100' | 'cash500'): void {
        const grand = this.cartGrandTotal;
        if (grand <= 0) return;
        if (mode === 'half') this.splitCashAmount.set(Math.round((grand / 2) * 100) / 100);
        else if (mode === 'cash100') this.splitCashAmount.set(Math.min(grand, 100));
        else this.splitCashAmount.set(Math.min(grand, 500));
        this.playBeep('tap');
    }

    // ─── Serbest Ürün (Manuel İsim + Fiyat) ─────────────
    openFreeItemModal(): void {
        this.freeItemName = '';
        this.freeItemPrice = null;
        this.freeItemQty = 1;
        this.showFreeItemModal.set(true);
        this.playBeep('tap');
    }

    closeFreeItemModal(): void {
        this.showFreeItemModal.set(false);
    }

    adjustFreeItemQty(delta: number): void {
        this.freeItemQty = Math.max(1, Math.min(999, (this.freeItemQty || 1) + delta));
        this.playBeep('tap');
    }

    selectFreeItemPreset(preset: string): void {
        this.freeItemName = preset;
        this.playBeep('tap');
    }

    addCustomFreeItem(): void {
        const price = Number(this.freeItemPrice);
        if (!Number.isFinite(price) || price <= 0) {
            this.playBeep('error');
            this.showNotification('Lütfen 0’dan büyük bir birim fiyat girin!', 'warning');
            return;
        }
        const qty = Math.max(1, Math.round(Number(this.freeItemQty) || 1));
        const cleanName = this.freeItemName.trim() || `Serbest Ürün (₺${price.toFixed(2)})`;
        const id = `free-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        const code = `SERBEST-${String(Date.now()).slice(-4)}`;
        this.addToCart(id, cleanName, code, Math.round(price * 100) / 100, qty);
        this.showFreeItemModal.set(false);
        this.freeItemName = '';
        this.freeItemPrice = null;
        this.freeItemQty = 1;
        this.showNotification(qty > 1 ? `${qty}× ${cleanName} eklendi` : `${cleanName} sepete eklendi`, 'success');
    }

    // ─── Bağlamsal Dokunmatik Numpad ────────────────────
    openFreeItemPad(): void {
        this.touchPadView.set('numpad');
        this.numpadMode.set('free');
        this.numpadBuffer.set('');
        this.playBeep('tap');
    }

    setNumpadMode(mode: 'qty' | 'price' | 'cash' | 'free' | 'discount'): void {
        this.numpadMode.set(mode);
        this.numpadBuffer.set('');
        this.playBeep('tap');
    }

    pressNumpad(key: string): void {
        this.playBeep('tap');
        if (key === 'C') {
            this.numpadBuffer.set('');
            return;
        }
        if (key === 'BACK') {
            this.numpadBuffer.update(v => v.slice(0, -1));
            return;
        }
        if (key === '.' && this.numpadBuffer().includes('.')) return;
        if (this.numpadBuffer().length >= 9) return;
        this.numpadBuffer.update(v => v + key);
    }

    applyNumpad(): void {
        const raw = this.numpadBuffer().trim();
        const val = parseFloat(raw);
        if (!Number.isFinite(val) || val < 0) {
            this.playBeep('error');
            return;
        }
        const mode = this.numpadMode();
        if (mode === 'qty') {
            const targetId = this.selectedCartProductId() || this.cart()[this.cart().length - 1]?.productId;
            if (!targetId) {
                this.quickMultiplier.set(Math.max(1, Math.min(99, Math.round(val))));
                this.showNotification(`Hızlı çarpan ×${this.quickMultiplier()} ayarlandı`, 'info');
            } else if (val <= 0) {
                const item = this.cart().find(i => i.productId === targetId);
                if (item) this.removeItem(item);
            } else {
                const nextQty = Math.round(val);
                this.cart.update(items => items.map(i =>
                    i.productId === targetId ? { ...i, quantity: nextQty, total: Math.round(nextQty * i.unitPrice * 100) / 100 } : i
                ));
                this.focusCartItem(targetId);
                this.showNotification(`Adet ${nextQty} olarak güncellendi`, 'success');
            }
        } else if (mode === 'price') {
            const targetId = this.selectedCartProductId() || this.cart()[this.cart().length - 1]?.productId;
            if (targetId && val > 0) {
                this.cart.update(items => items.map(i =>
                    i.productId === targetId ? { ...i, unitPrice: val, total: Math.round(i.quantity * val * 100) / 100 } : i
                ));
                this.focusCartItem(targetId);
                this.showNotification(`Birim fiyat ₺${val.toFixed(2)} olarak güncellendi`, 'success');
            }
        } else if (mode === 'cash') {
            this.paymentMethod.set('cash');
            this.cashTendered.set(val);
            this.touchPadView.set('pay');
            this.showNotification(`Alınan nakit: ₺${val.toFixed(2)}`, 'info');
        } else if (mode === 'discount') {
            const pct = Math.max(0, Math.min(50, Math.round(val)));
            this.cartDiscountPct.set(pct);
            this.showNotification(pct > 0 ? `%${pct} kasa iskontosu uygulandı` : 'İskonto kaldırıldı', 'info');
        } else if (mode === 'free' && val > 0) {
            const id = `free-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
            const cleanName = this.freeItemName.trim() || `Serbest Ürün (₺${val.toFixed(2)})`;
            this.addToCart(id, cleanName, `SERBEST-${String(Date.now()).slice(-4)}`, Math.round(val * 100) / 100, 1);
            this.freeItemName = '';
            this.showNotification(`${cleanName} (₺${val.toFixed(2)}) eklendi`, 'success');
        }
        this.numpadBuffer.set('');
    }

    dismissTouchBanner(): void {
        this.lastTouchBanner.set(null);
    }

    // ─── Notifications ─────────────────────────────────
    showNotification(message: string, type: string): void {
        this.notification.set({ message, type });
        if (this._notifTimer) clearTimeout(this._notifTimer);
        this._notifTimer = setTimeout(() => {
            this.notification.set(null);
        }, 2500);
    }

    // ─── Highlight ─────────────────────────────────────
    highlightMatch(text: string): string {
        const term = this.debouncedTerm();
        if (!term) return this.escapeHtml(text);
        const safe = this.escapeHtml(text);
        const regex = new RegExp(`(${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
        return safe.replace(regex, '<mark class="search-highlight">$1</mark>');
    }

    private escapeHtml(str: string): string {
        return str
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    // ─── Saved Carts ──────────────────────────────────────
    loadSavedCarts(): void {
        this.posCartService.list().subscribe({
            next: data => this.savedCarts.set(data),
            error: () => {}
        });
    }

    openSavedCartsPanel(): void {
        this.loadSavedCarts();
        this.savedCartsPanelOpen.set(true);
    }

    closeSavedCartsPanel(): void {
        this.savedCartsPanelOpen.set(false);
    }

    saveCurrentCart(): void {
        if (this.cart().length === 0) {
            this.toastService.warning('Uyarı', 'Sepet boş, kaydedilecek ürün yok.');
            return;
        }

        const label = this.cartLabel.trim() ||
            `Sepet ${new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}`;

        this.isSavingCart.set(true);
        this.posCartService.save({
            id: this.activeCartId() ?? undefined,
            label,
            buyerId: this.selectedBuyerId || null,
            buyerName: this.selectedBuyer()?.name || null,
            paymentMethod: this.paymentMethod(),
            warehouseId: this.selectedWarehouseId,
            items: this.cart().map(i => ({
                productId: i.productId,
                name: i.name,
                barcode: i.barcode,
                quantity: i.quantity,
                unitPrice: i.unitPrice,
                total: i.total
            }))
        }).subscribe({
            next: res => {
                this.isSavingCart.set(false);
                this.activeCartId.set(res.id);
                this.cartLabel = res.label;
                this.loadSavedCarts();
                this.toastService.success('Kaydedildi', `"${res.label}" sepeti kaydedildi.`);
            },
            error: err => {
                this.isSavingCart.set(false);
                const msg = err.error?.errorMessages?.[0] || 'Sepet kaydedilemedi.';
                this.toastService.error('Hata', msg);
            }
        });
    }

    loadSavedCart(cart: PosCartSummary): void {
        this.posCartService.byToken(cart.shareToken).subscribe({
            next: detail => {
                this.cart.set(detail.items.map(i => ({
                    productId: i.productId,
                    name: i.name,
                    barcode: i.barcode,
                    quantity: i.quantity,
                    unitPrice: i.unitPrice,
                    total: i.total
                })));
                this.activeCartId.set(detail.id);
                this.cartLabel = detail.label;
                this.selectedWarehouseId = detail.warehouseId || this.selectedWarehouseId;
                if (detail.buyerId) {
                    this.selectedBuyerId = detail.buyerId;
                    const buyer = this.buyers.find(b => b.id === detail.buyerId);
                    if (buyer) this.selectedBuyer.set(buyer);
                    this.paymentMethod.set('credit');
                } else {
                    this.paymentMethod.set(detail.paymentMethod as any);
                }
                this.closeSavedCartsPanel();
                this.toastService.info('Yüklendi', `"${detail.label}" sepeti aktif edildi.`);
            },
            error: () => this.toastService.error('Hata', 'Sepet yüklenemedi.')
        });
    }

    deleteSavedCart(cart: PosCartSummary): void {
        this.posCartService.delete(cart.id).subscribe({
            next: () => {
                if (this.activeCartId() === cart.id) {
                    this.activeCartId.set(null);
                    this.cartLabel = '';
                }
                this.savedCarts.update(list => list.filter(c => c.id !== cart.id));
                this.toastService.info('Silindi', `"${cart.label}" sepeti silindi.`);
            },
            error: () => this.toastService.error('Hata', 'Sepet silinemedi.')
        });
    }

    openShareModal(cart: PosCartSummary): void {
        const base = window.location.origin;
        this.shareUrl.set(`${base}/pos?cart=${cart.shareToken}`);
        this.shareCartLabel.set(cart.label);
        this.showShareModal.set(true);
    }

    closeShareModal(): void {
        this.showShareModal.set(false);
    }

    copyShareLink(): void {
        navigator.clipboard.writeText(this.shareUrl()).then(() => {
            this.toastService.success('Kopyalandı', 'Bağlantı panoya kopyalandı.');
            this.closeShareModal();
        });
    }

    private loadCartByToken(token: string): void {
        this.posCartService.byToken(token).subscribe({
            next: detail => {
                this.cart.set(detail.items.map(i => ({
                    productId: i.productId,
                    name: i.name,
                    barcode: i.barcode,
                    quantity: i.quantity,
                    unitPrice: i.unitPrice,
                    total: i.total
                })));
                this.activeCartId.set(detail.id);
                this.cartLabel = detail.label;
                this.toastService.success('Sepet Yüklendi', `"${detail.label}" bağlantıdan yüklendi.`);
            },
            error: () => this.toastService.warning('Uyarı', 'Paylaşılan sepet bulunamadı.')
        });
    }

    cartTimeAgo(dateStr: string): string {
        const diff = (Date.now() - new Date(dateStr).getTime()) / 1000;
        if (diff < 60) return 'az önce';
        if (diff < 3600) return `${Math.floor(diff / 60)} dk önce`;
        if (diff < 86400) return `${Math.floor(diff / 3600)} sa önce`;
        return `${Math.floor(diff / 86400)} gün önce`;
    }

    paymentLabel(method: string): string {
        const labels: Record<string, string> = { cash: 'Nakit', card: 'Kart', credit: 'Veresiye' };
        return labels[method] ?? method;
    }

    newCart(): void {
        this.cart.set([]);
        this.activeCartId.set(null);
        this.cartLabel = '';
        this.clearBuyerSelection();
        this.paymentMethod.set('cash');
        this.closeSavedCartsPanel();
        this.toastService.info('Yeni Sepet', 'Boş sepet açıldı.');
    }

    ngOnDestroy(): void {
        document.body?.classList.remove('pos-touch-kiosk-active');
        if (this._searchTimer) clearTimeout(this._searchTimer);
        if (this._notifTimer) clearTimeout(this._notifTimer);
        if (this._buyerSearchTimer) clearTimeout(this._buyerSearchTimer);
        if (this._clockTimer) clearInterval(this._clockTimer);
        if (this._bannerTimer) clearTimeout(this._bannerTimer);
        if (this._highlightTimer) clearTimeout(this._highlightTimer);
    }
}
