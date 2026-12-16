import { Component, Input, OnChanges, OnInit, SimpleChanges, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import {
    ElementPaletteItem,
    MaterialSearchHit,
    STORAGE_CONDITIONS,
    StorageCondition,
    WAREHOUSE_PALETTE,
    WarehouseElement,
    WarehouseElementType,
    WarehouseFloorPlan,
    WarehouseLayoutService,
    WarehouseStoredItem,
    calculateOccupancyPct,
    canPlaceElement,
    computeWalkingDistanceMeters,
    findMaterialsAcrossLayouts
} from '../../core/services/warehouse-layout.service';
import { ProductService } from '../../core/services/product.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
    selector: 'app-warehouse-map',
    standalone: true,
    imports: [CommonModule, FormsModule],
    templateUrl: './warehouse-map.component.html',
    styleUrl: './warehouse-map.component.css'
})
export class WarehouseMapComponent implements OnInit, OnChanges {
    @Input() initialWarehouseId?: string;

    private readonly layoutService = inject(WarehouseLayoutService);
    private readonly productService = inject(ProductService, { optional: true });
    private readonly route = inject(ActivatedRoute, { optional: true });
    private readonly toast = inject(ToastService);

    readonly palette = WAREHOUSE_PALETTE;
    readonly storageConditions = STORAGE_CONDITIONS;
    readonly storageConditionKeys = Object.keys(STORAGE_CONDITIONS) as StorageCondition[];
    readonly quickSearchSamples = ['Matkap', 'iPhone 15', 'Dell XPS', 'LED Panel', 'Bakır Kablo', 'UPS Akü'];
    readonly packagingPresets = [
        'Orijinal Koli', 'Streçli Euro Palet', 'Köpük Korumalı Kutu',
        'Orijinal Güvenlik Mühürlü', 'Avrupa Kasa', 'MSDS Etiketli Koli', 'Antistatik Paket'
    ];

    // ── Core State ────────────────────────────────────────────
    readonly allPlans = this.layoutService.layouts;
    selectedWarehouseId = signal<string>('wh-1');
    activeFloorIndex = signal<number>(0);
    mode = signal<'locator' | 'design'>('locator');
    showHeatmap = signal<boolean>(false);
    showRoute = signal<boolean>(true);
    searchAllWarehouses = signal<boolean>(true);
    conditionFilter = signal<'all' | StorageCondition>('all');

    searchQuery = signal<string>('');
    selectedElementId = signal<string | null>(null);
    highlightedItemId = signal<string | null>(null);

    // ── Design Mode Tool & Drag State ─────────────────────────
    activeTool = signal<WarehouseElementType | null>(null);
    dragPayload = signal<{ kind: 'palette'; type: WarehouseElementType } | { kind: 'move'; elementId: string } | null>(null);
    hoverCell = signal<{ x: number; y: number } | null>(null);
    private undoStack = signal<WarehouseFloorPlan[]>([]);

    // ── Add / Move Material State ─────────────────────────────
    showAddItemForm = signal<boolean>(false);
    erpCatalog = signal<Array<{ id: string; code: string; name: string; barcode: string; unit: string }>>([]);
    newItem = {
        sku: '',
        productName: '',
        barcode: '',
        qty: 10,
        unit: 'Adet',
        level: 'Kat 1 · Göz A',
        packaging: 'Orijinal Koli',
        lotNo: ''
    };
    movingItemId = signal<string | null>(null);
    moveTargetElementId = '';

    // ── Computed Active Plan & Floor Elements ─────────────────
    readonly currentPlan = computed<WarehouseFloorPlan>(() => {
        const list = this.allPlans();
        return list.find(p => p.warehouseId === this.selectedWarehouseId()) ?? list[0];
    });

    readonly floorNames = computed<string[]>(() => {
        const plan = this.currentPlan();
        return plan.floors && plan.floors.length > 0 ? plan.floors : ['1. Kat (Zemin)'];
    });

    readonly floorElements = computed<WarehouseElement[]>(() => {
        const plan = this.currentPlan();
        const floor = this.activeFloorIndex();
        return plan.elements.filter(e => (e.floor ?? 0) === floor);
    });

    readonly colIndices = computed(() => Array.from({ length: this.currentPlan().cols }, (_, i) => i));
    readonly rowIndices = computed(() => Array.from({ length: this.currentPlan().rows }, (_, i) => i));

    readonly gridCells = computed(() => {
        const cols = this.currentPlan().cols;
        const rows = this.currentPlan().rows;
        const cells: Array<{ x: number; y: number }> = [];
        for (let y = 0; y < rows; y++) {
            for (let x = 0; x < cols; x++) {
                cells.push({ x, y });
            }
        }
        return cells;
    });

    readonly searchHits = computed<MaterialSearchHit[]>(() => {
        const q = this.searchQuery().trim();
        if (!q) return [];
        const onlyWh = this.searchAllWarehouses() ? undefined : this.selectedWarehouseId();
        return findMaterialsAcrossLayouts(this.allPlans(), q, onlyWh);
    });

    readonly matchedElementIds = computed<Set<string>>(() => {
        const wh = this.currentPlan().warehouseId;
        const fl = this.activeFloorIndex();
        return new Set(
            this.searchHits()
                .filter(h => h.warehouseId === wh && h.floorIndex === fl)
                .map(h => h.element.id)
        );
    });

    readonly selectedElement = computed<WarehouseElement | null>(() => {
        const id = this.selectedElementId();
        if (!id) return null;
        return this.currentPlan().elements.find(e => e.id === id) ?? null;
    });

    readonly storableElementsOnFloor = computed(() =>
        this.floorElements().filter(e => this.isStorable(e.type))
    );

    // ── KPIs ──────────────────────────────────────────────────
    readonly kpiAvgOccupancy = computed(() => {
        const storables = this.currentPlan().elements.filter(e => this.isStorable(e.type) && e.capacity > 0);
        if (!storables.length) return 0;
        const sum = storables.reduce((s, e) => s + calculateOccupancyPct(e), 0);
        return Math.round(sum / storables.length);
    });

    readonly kpiTotalUnits = computed(() =>
        this.currentPlan().elements.reduce((s, e) => s + e.items.reduce((a, it) => a + it.qty, 0), 0)
    );

    readonly kpiTotalSkus = computed(() =>
        this.currentPlan().elements.reduce((s, e) => s + e.items.length, 0)
    );

    readonly kpiStorableCount = computed(() =>
        this.currentPlan().elements.filter(e => this.isStorable(e.type)).length
    );

    // ── SVG Bird's-Eye Route Path (Entrance/Elevator -> Target Rack) ──
    readonly routePath = computed<{
        viewBox: string;
        points: string;
        startX: number;
        startY: number;
        endX: number;
        endY: number;
        distanceMeters: number;
    } | null>(() => {
        if (!this.showRoute() || this.mode() === 'design') return null;
        const target = this.selectedElement();
        const plan = this.currentPlan();
        if (!target || (target.floor ?? 0) !== this.activeFloorIndex()) return null;
        if (!this.isStorable(target.type)) return null;

        const floorEls = this.floorElements();
        const anchor = floorEls.find(e => e.type === 'dispatch' || e.type === 'receiving');
        const cell = 100;
        const sx = anchor ? (anchor.x + anchor.w / 2) * cell : 50;
        const sy = anchor ? (anchor.y + anchor.h / 2) * cell : (plan.rows - 0.5) * cell;
        const ex = (target.x + target.w / 2) * cell;
        const ey = (target.y + target.h / 2) * cell;
        if (Math.abs(sx - ex) < 10 && Math.abs(sy - ey) < 10) return null;

        // Corridor-aware L-bend via nearest forklift corridor column if present
        const corridor = floorEls.find(e => e.type === 'forklift');
        let points: string;
        if (corridor) {
            const cx = (corridor.x + corridor.w / 2) * cell;
            points = `${sx},${sy} ${cx},${sy} ${cx},${ey} ${ex},${ey}`;
        } else {
            points = `${sx},${sy} ${sx},${ey} ${ex},${ey}`;
        }
        return {
            viewBox: `0 0 ${plan.cols * cell} ${plan.rows * cell}`,
            points,
            startX: sx,
            startY: sy,
            endX: ex,
            endY: ey,
            distanceMeters: computeWalkingDistanceMeters(plan, target)
        };
    });

    ngOnInit(): void {
        const qpWh = this.route?.snapshot.queryParamMap.get('warehouseId');
        const qpMode = this.route?.snapshot.queryParamMap.get('mode');
        const targetWh = this.initialWarehouseId || qpWh;
        if (targetWh && this.allPlans().some(p => p.warehouseId === targetWh)) {
            this.selectedWarehouseId.set(targetWh);
        } else if (this.allPlans().length > 0) {
            this.selectedWarehouseId.set(this.allPlans()[0].warehouseId);
        }
        if (qpMode === 'design') {
            this.mode.set('design');
        }
        this.selectFirstStorable();
        this.loadErpProducts();
    }

    ngOnChanges(changes: SimpleChanges): void {
        if (changes['initialWarehouseId'] && this.initialWarehouseId) {
            const exists = this.allPlans().some(p => p.warehouseId === this.initialWarehouseId);
            if (exists) {
                this.selectedWarehouseId.set(this.initialWarehouseId);
                this.activeFloorIndex.set(0);
                this.selectFirstStorable();
            }
        }
    }

    private loadErpProducts(): void {
        this.productService?.getAll().subscribe({
            next: rows => {
                this.erpCatalog.set(rows.map(p => ({
                    id: p.id,
                    code: p.code || `SKU-${p.id.slice(0, 5).toUpperCase()}`,
                    name: p.name,
                    barcode: p.barcodeEan13 || p.barcode || '',
                    unit: p.unit || 'Adet'
                })));
            },
            error: () => { /* optional */ }
        });
    }

    private selectFirstStorable(): void {
        const first = this.floorElements().find(e => this.isStorable(e.type));
        this.selectedElementId.set(first?.id ?? null);
    }

    // ── Helpers ───────────────────────────────────────────────
    colLetter(index: number): string {
        return String.fromCharCode(65 + index);
    }

    paletteInfo(type: WarehouseElementType): ElementPaletteItem {
        return this.palette.find(p => p.type === type) ?? this.palette[0];
    }

    isStorable(type: WarehouseElementType): boolean {
        return this.paletteInfo(type).storable;
    }

    occupancyPct(el: WarehouseElement): number {
        return calculateOccupancyPct(el);
    }

    occupancyLevel(el: WarehouseElement): 'low' | 'mid' | 'high' | 'none' {
        if (!this.isStorable(el.type)) return 'none';
        const pct = this.occupancyPct(el);
        return pct >= 85 ? 'high' : pct >= 60 ? 'mid' : 'low';
    }

    elementTotalQty(el: WarehouseElement): number {
        return el.items.reduce((s, i) => s + i.qty, 0);
    }

    elementMatchesFilter(el: WarehouseElement): boolean {
        const cf = this.conditionFilter();
        if (cf !== 'all' && el.storageCondition !== cf) return false;
        const hits = this.matchedElementIds();
        if (this.searchQuery().trim() && hits.size > 0) {
            return hits.has(el.id);
        }
        return true;
    }

    walkingDistance(el: WarehouseElement): number {
        return computeWalkingDistanceMeters(this.currentPlan(), el);
    }

    // ── Navigation & Search Selection ─────────────────────────
    selectWarehouse(whId: string): void {
        this.selectedWarehouseId.set(whId);
        this.activeFloorIndex.set(0);
        this.undoStack.set([]);
        this.highlightedItemId.set(null);
        this.selectFirstStorable();
    }

    selectFloor(index: number): void {
        this.activeFloorIndex.set(index);
        this.selectFirstStorable();
    }

    addFloor(): void {
        const plan = this.currentPlan();
        const floors = [...this.floorNames()];
        const nextNum = floors.length + 1;
        floors.push(`${nextNum}. Kat`);
        this.pushUndo();
        this.layoutService.savePlan({ ...plan, floors });
        this.activeFloorIndex.set(floors.length - 1);
        this.selectedElementId.set(null);
        this.toast.success('Yeni Kat Eklendi', `${plan.warehouseName} için ${nextNum}. Kat oluşturuldu.`);
    }

    focusSearchHit(hit: MaterialSearchHit): void {
        if (this.selectedWarehouseId() !== hit.warehouseId) {
            this.selectedWarehouseId.set(hit.warehouseId);
        }
        this.activeFloorIndex.set(hit.floorIndex);
        this.selectedElementId.set(hit.element.id);
        this.highlightedItemId.set(hit.item.id);
        this.mode.set('locator');
    }

    applyQuickSearch(term: string): void {
        this.searchQuery.set(term);
        const hits = this.searchHits();
        if (hits.length > 0) {
            this.focusSearchHit(hits[0]);
        }
    }

    clearSearch(): void {
        this.searchQuery.set('');
        this.highlightedItemId.set(null);
    }

    // ── Design Mode: Drag & Drop + Click-to-Place ─────────────
    private pushUndo(): void {
        const snap = JSON.parse(JSON.stringify(this.currentPlan())) as WarehouseFloorPlan;
        this.undoStack.update(stack => [...stack.slice(-14), snap]);
    }

    canUndo(): boolean {
        return this.undoStack().length > 0;
    }

    undo(): void {
        const stack = this.undoStack();
        if (!stack.length) return;
        const prev = stack[stack.length - 1];
        this.undoStack.set(stack.slice(0, -1));
        this.layoutService.savePlan(prev);
        this.toast.info('Geri Alındı', 'Son yerleşim değişikliği geri alındı.');
    }

    selectPaletteTool(type: WarehouseElementType): void {
        this.activeTool.set(this.activeTool() === type ? null : type);
    }

    onPaletteDragStart(event: DragEvent, type: WarehouseElementType): void {
        this.dragPayload.set({ kind: 'palette', type });
        event.dataTransfer?.setData('text/plain', `palette:${type}`);
        if (event.dataTransfer) event.dataTransfer.effectAllowed = 'copy';
    }

    onElementDragStart(event: DragEvent, el: WarehouseElement): void {
        if (this.mode() !== 'design') {
            event.preventDefault();
            return;
        }
        this.dragPayload.set({ kind: 'move', elementId: el.id });
        event.dataTransfer?.setData('text/plain', `move:${el.id}`);
        if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
    }

    onDragEnd(): void {
        this.dragPayload.set(null);
        this.hoverCell.set(null);
    }

    onCellDragOver(event: DragEvent, x: number, y: number): void {
        if (this.mode() !== 'design') return;
        event.preventDefault();
        this.hoverCell.set({ x, y });
    }

    onCellDrop(event: DragEvent, x: number, y: number): void {
        if (this.mode() !== 'design') return;
        event.preventDefault();
        const payload = this.dragPayload();
        this.hoverCell.set(null);
        this.dragPayload.set(null);
        if (!payload) return;

        if (payload.kind === 'palette') {
            this.placeNewElement(payload.type, x, y);
        } else {
            this.moveElementTo(payload.elementId, x, y);
        }
    }

    onCellClick(x: number, y: number): void {
        if (this.mode() !== 'design') return;
        const tool = this.activeTool();
        if (!tool) return;
        this.placeNewElement(tool, x, y);
    }

    canDropPreview(x: number, y: number): boolean {
        const hover = this.hoverCell();
        if (!hover || hover.x !== x || hover.y !== y) return false;
        const payload = this.dragPayload();
        const plan = this.currentPlan();
        const floor = this.activeFloorIndex();
        if (!payload) return false;
        if (payload.kind === 'palette') {
            const p = this.paletteInfo(payload.type);
            return canPlaceElement(plan, x, y, p.defaultW, p.defaultH, undefined, floor);
        }
        const existing = plan.elements.find(e => e.id === payload.elementId);
        if (!existing) return false;
        return canPlaceElement(plan, x, y, existing.w, existing.h, existing.id, floor);
    }

    placeNewElement(type: WarehouseElementType, x: number, y: number): boolean {
        const plan = this.currentPlan();
        const floor = this.activeFloorIndex();
        const info = this.paletteInfo(type);
        let w = info.defaultW;
        let h = info.defaultH;
        // Auto-fit to 1x1 if default footprint doesn't fit at edge
        if (!canPlaceElement(plan, x, y, w, h, undefined, floor)) {
            if (canPlaceElement(plan, x, y, 1, 1, undefined, floor)) {
                w = 1;
                h = 1;
            } else {
                this.toast.warning('Alan Dolu', 'Bu hücrede başka bir depo öğesi bulunuyor.');
                return false;
            }
        }

        const sameTypeCount = plan.elements.filter(e => e.type === type).length + 1;
        const floorPrefix = floor > 0 ? `K${floor + 1}-` : '';
        const code = `${floorPrefix}${info.codePrefix}-${String(sameTypeCount).padStart(2, '0')}`;
        const el: WarehouseElement = {
            id: `el-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            type,
            code,
            label: `${info.label} ${sameTypeCount}`,
            floor,
            x,
            y,
            w,
            h,
            levels: info.defaultLevels,
            capacity: info.defaultCapacity,
            storageCondition: info.defaultCondition,
            storageNote: STORAGE_CONDITIONS[info.defaultCondition].hint,
            items: []
        };
        this.pushUndo();
        this.layoutService.savePlan({ ...plan, elements: [...plan.elements, el] });
        this.selectedElementId.set(el.id);
        this.toast.success('Öğe Yerleştirildi', `${el.code} (${el.label}) 2D plana eklendi.`);
        return true;
    }

    moveElementTo(elementId: string, x: number, y: number): boolean {
        const plan = this.currentPlan();
        const el = plan.elements.find(e => e.id === elementId);
        if (!el) return false;
        const floor = el.floor ?? 0;
        if (!canPlaceElement(plan, x, y, el.w, el.h, el.id, floor)) {
            this.toast.warning('Çakışma', 'Öğe bu konuma sığmıyor veya başka bir raf ile çakışıyor.');
            return false;
        }
        this.pushUndo();
        this.layoutService.savePlan({
            ...plan,
            elements: plan.elements.map(e => e.id === elementId ? { ...e, x, y } : e)
        });
        this.selectedElementId.set(elementId);
        return true;
    }

    rotateSelectedElement(): void {
        const el = this.selectedElement();
        if (!el) return;
        const plan = this.currentPlan();
        const nextW = el.h;
        const nextH = el.w;
        if (!canPlaceElement(plan, el.x, el.y, nextW, nextH, el.id, el.floor ?? 0)) {
            this.toast.warning('Döndürülemedi', '90° döndürme için çevrede boş alan gerekiyor.');
            return;
        }
        this.pushUndo();
        this.layoutService.savePlan({
            ...plan,
            elements: plan.elements.map(e => e.id === el.id ? { ...e, w: nextW, h: nextH } : e)
        });
    }

    updateSelectedField(patch: Partial<WarehouseElement>): void {
        const el = this.selectedElement();
        if (!el) return;
        const plan = this.currentPlan();
        const nextW = patch.w ?? el.w;
        const nextH = patch.h ?? el.h;
        if ((patch.w !== undefined || patch.h !== undefined) && !canPlaceElement(plan, el.x, el.y, nextW, nextH, el.id, el.floor ?? 0)) {
            this.toast.warning('Boyut Sığmıyor', 'Yeni boyut sınırları aşıyor veya başka öğeyle çakışıyor.');
            return;
        }
        this.layoutService.savePlan({
            ...plan,
            elements: plan.elements.map(e => e.id === el.id ? { ...e, ...patch } : e)
        });
    }

    duplicateSelectedElement(): void {
        const el = this.selectedElement();
        if (!el) return;
        const plan = this.currentPlan();
        const floor = el.floor ?? 0;
        // Find first free cell near element
        for (let y = 0; y < plan.rows; y++) {
            for (let x = 0; x < plan.cols; x++) {
                if (canPlaceElement(plan, x, y, el.w, el.h, undefined, floor)) {
                    this.pushUndo();
                    const copy: WarehouseElement = {
                        ...el,
                        id: `el-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                        code: `${el.code}-K`,
                        label: `${el.label} (Kopya)`,
                        x,
                        y,
                        items: []
                    };
                    this.layoutService.savePlan({ ...plan, elements: [...plan.elements, copy] });
                    this.selectedElementId.set(copy.id);
                    this.toast.success('Kopyalandı', `${copy.code} boş alana eklendi.`);
                    return;
                }
            }
        }
        this.toast.warning('Boş Alan Yok', 'Kopyalamak için ızgarada uygun boşluk bulunamadı.');
    }

    deleteSelectedElement(): void {
        const el = this.selectedElement();
        if (!el) return;
        const plan = this.currentPlan();
        this.pushUndo();
        this.layoutService.savePlan({
            ...plan,
            elements: plan.elements.filter(e => e.id !== el.id)
        });
        this.selectedElementId.set(null);
        this.toast.info('Kaldırıldı', `${el.code} 2D plandan silindi.`);
    }

    resizeGrid(cols: number, rows: number): void {
        const plan = this.currentPlan();
        this.pushUndo();
        const clampedElements = plan.elements.filter(e => e.x + e.w <= cols && e.y + e.h <= rows);
        this.layoutService.savePlan({ ...plan, cols, rows, elements: clampedElements });
        this.toast.info('Izgara Güncellendi', `Depo boyutu ${cols}×${rows} (${Math.round(cols * plan.cellMeters)}m × ${Math.round(rows * plan.cellMeters)}m) ayarlandı.`);
    }

    loadPreset(preset: 'kobi' | 'ecommerce' | 'coldchain'): void {
        this.pushUndo();
        this.layoutService.applyPresetTemplate(this.currentPlan().warehouseId, preset);
        this.activeFloorIndex.set(0);
        this.selectFirstStorable();
        this.toast.success('Şablon Yüklendi', 'Hazır 2D depo düzeni uygulandı.');
    }

    saveDesignExplicitly(): void {
        this.layoutService.savePlan(this.currentPlan());
        this.toast.success('Depo Planı Kaydedildi', `${this.currentPlan().warehouseName} 2D düzeni tüm personel için güncellendi.`);
    }

    // ── Field Staff: Material Placement, Qty Adjust & Move ────
    selectCatalogProduct(productId: string): void {
        const prod = this.erpCatalog().find(p => p.id === productId);
        if (!prod) return;
        this.newItem.sku = prod.code;
        this.newItem.productName = prod.name;
        this.newItem.barcode = prod.barcode;
        this.newItem.unit = prod.unit;
    }

    addMaterialToSelected(): void {
        const el = this.selectedElement();
        if (!el) return;
        const name = this.newItem.productName.trim();
        if (!name || this.newItem.qty <= 0) {
            this.toast.warning('Eksik Bilgi', 'Malzeme adı ve 0’dan büyük miktar zorunludur.');
            return;
        }
        const item: WarehouseStoredItem = {
            id: `it-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            sku: this.newItem.sku.trim() || `SKU-${String(Date.now()).slice(-4)}`,
            productName: name,
            barcode: this.newItem.barcode.trim() || undefined,
            qty: Math.round(this.newItem.qty),
            unit: this.newItem.unit.trim() || 'Adet',
            level: this.newItem.level.trim() || 'Kat 1 · Göz A',
            packaging: this.newItem.packaging || 'Orijinal Koli',
            lotNo: this.newItem.lotNo.trim() || undefined
        };
        const plan = this.currentPlan();
        this.layoutService.savePlan({
            ...plan,
            elements: plan.elements.map(e => e.id === el.id ? { ...e, items: [...e.items, item] } : e)
        });
        this.newItem = { sku: '', productName: '', barcode: '', qty: 10, unit: 'Adet', level: 'Kat 1 · Göz A', packaging: 'Orijinal Koli', lotNo: '' };
        this.showAddItemForm.set(false);
        this.toast.success('Malzeme Yerleştirildi', `${item.productName} → ${el.code} (${item.level}) konumuna kaydedildi.`);
    }

    adjustItemQty(el: WarehouseElement, item: WarehouseStoredItem, delta: number): void {
        const plan = this.currentPlan();
        const nextQty = Math.max(0, item.qty + delta);
        this.layoutService.savePlan({
            ...plan,
            elements: plan.elements.map(e => {
                if (e.id !== el.id) return e;
                const nextItems = nextQty === 0
                    ? e.items.filter(i => i.id !== item.id)
                    : e.items.map(i => i.id === item.id ? { ...i, qty: nextQty } : i);
                return { ...e, items: nextItems };
            })
        });
        this.toast.info('Stok Güncellendi', `${el.code} · ${item.productName}: ${nextQty} ${item.unit}`);
    }

    startMoveItem(item: WarehouseStoredItem): void {
        this.movingItemId.set(this.movingItemId() === item.id ? null : item.id);
        this.moveTargetElementId = '';
    }

    confirmMoveItem(sourceEl: WarehouseElement, item: WarehouseStoredItem): void {
        if (!this.moveTargetElementId || this.moveTargetElementId === sourceEl.id) return;
        const plan = this.currentPlan();
        const targetEl = plan.elements.find(e => e.id === this.moveTargetElementId);
        if (!targetEl) return;

        this.layoutService.savePlan({
            ...plan,
            elements: plan.elements.map(e => {
                if (e.id === sourceEl.id) {
                    return { ...e, items: e.items.filter(i => i.id !== item.id) };
                }
                if (e.id === targetEl.id) {
                    return { ...e, items: [...e.items, item] };
                }
                return e;
            })
        });
        this.movingItemId.set(null);
        this.selectedElementId.set(targetEl.id);
        this.toast.success('Raf Değiştirildi', `${item.productName} → ${sourceEl.code} konumundan ${targetEl.code} konumuna taşındı.`);
    }
}
