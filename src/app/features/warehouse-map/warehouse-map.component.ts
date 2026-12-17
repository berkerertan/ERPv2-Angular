import {
    AfterViewInit,
    Component,
    ElementRef,
    EventEmitter,
    Input,
    OnChanges,
    OnDestroy,
    OnInit,
    Output,
    SimpleChanges,
    ViewChild,
    computed,
    effect,
    inject,
    signal
} from '@angular/core';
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
    findMaterialsAcrossLayouts
} from '../../core/services/warehouse-layout.service';
import { ProductService } from '../../core/services/product.service';
import { ToastService } from '../../core/services/toast.service';
import { CameraPreset, Warehouse3DScene } from './warehouse-3d-scene';

@Component({
    selector: 'app-warehouse-map',
    standalone: true,
    imports: [CommonModule, FormsModule],
    templateUrl: './warehouse-map.component.html',
    styleUrl: './warehouse-map.component.css'
})
export class WarehouseMapComponent implements OnInit, OnChanges, AfterViewInit, OnDestroy {
    @Input() initialWarehouseId?: string;
    @Input() initialMode?: 'locator' | 'design';
    @Output() modeChange = new EventEmitter<'locator' | 'design'>();
    @ViewChild('viewport3d') viewport3d?: ElementRef<HTMLElement>;

    private readonly layoutService = inject(WarehouseLayoutService);
    private readonly productService = inject(ProductService, { optional: true });
    private readonly route = inject(ActivatedRoute, { optional: true });
    private readonly toast = inject(ToastService);

    private scene3d: Warehouse3DScene | null = null;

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
    searchAllWarehouses = signal<boolean>(true);
    cameraPreset = signal<CameraPreset>('iso');

    searchQuery = signal<string>('');
    selectedElementId = signal<string | null>(null);
    highlightedItemId = signal<string | null>(null);

    // ── 3D Design Tool & Relocation State ─────────────────────
    activeTool = signal<WarehouseElementType | null>(null);
    relocatingElementId = signal<string | null>(null);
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

    readonly kpiOverloadedRacks = computed(() =>
        this.currentPlan().elements.filter(e => this.isStorable(e.type) && calculateOccupancyPct(e) >= 85).length
    );

    readonly kpiLowStockItems = computed(() =>
        this.currentPlan().elements.reduce((acc, el) => acc + el.items.filter(i => i.qty <= 5).length, 0)
    );

    constructor() {
        // Reactively sync Three.js 3D scene whenever plan, floor, selection, search or tool changes
        effect(() => {
            const plan = this.currentPlan();
            const floorIndex = this.activeFloorIndex();
            const selectedId = this.selectedElementId();
            const matchedIds = this.matchedElementIds();
            const showHeatmap = this.showHeatmap();
            const designMode = this.mode() === 'design';
            const tool = this.activeTool();
            const relocId = this.relocatingElementId();

            let placementSpec: { w: number; h: number; type: WarehouseElementType; ignoreId?: string } | null = null;
            if (designMode) {
                if (relocId) {
                    const relocEl = plan.elements.find(e => e.id === relocId);
                    if (relocEl) {
                        placementSpec = { w: relocEl.w, h: relocEl.h, type: relocEl.type, ignoreId: relocEl.id };
                    }
                } else if (tool) {
                    const info = this.paletteInfo(tool);
                    placementSpec = { w: info.defaultW, h: info.defaultH, type: tool };
                }
            }

            this.scene3d?.update({
                plan,
                floorIndex,
                selectedId,
                matchedIds,
                showHeatmap,
                designMode,
                placementSpec
            });
        });
    }

    ngOnInit(): void {
        const qpWh = this.route?.snapshot.queryParamMap.get('warehouseId');
        const qpMode = this.route?.snapshot.queryParamMap.get('mode');
        const targetWh = this.initialWarehouseId || qpWh;
        if (targetWh && this.allPlans().some(p => p.warehouseId === targetWh)) {
            this.selectedWarehouseId.set(targetWh);
        } else if (this.allPlans().length > 0) {
            this.selectedWarehouseId.set(this.allPlans()[0].warehouseId);
        }
        if (this.initialMode) {
            this.mode.set(this.initialMode);
        } else if (qpMode === 'design') {
            this.mode.set('design');
        }
        this.selectFirstStorable();
        this.loadErpProducts();

        // Sektör Stüdyosu veya arama linkinden gelen ?find=... sorgusunu 3D depoda otomatik vurgula
        const qpFind = this.route?.snapshot.queryParamMap.get('find')?.trim();
        if (qpFind) {
            this.searchQuery.set(qpFind);
            const hits = this.searchHits();
            if (hits.length > 0) {
                const first = hits[0];
                this.selectedWarehouseId.set(first.warehouseId);
                this.activeFloorIndex.set(first.element.floor ?? 0);
                this.selectedElementId.set(first.element.id);
                this.highlightedItemId.set(first.item.id);
                this.toast.info('3D Raf Bulundu', `${first.item.productName} → ${first.element.code}`);
            }
        }
    }

    ngAfterViewInit(): void {
        if (!this.viewport3d?.nativeElement) return;
        this.scene3d = new Warehouse3DScene(this.viewport3d.nativeElement, {
            onSelectElement: (id) => {
                if (id) {
                    this.selectedElementId.set(id);
                    this.relocatingElementId.set(null);
                }
            },
            onFloorCellClick: (x, y) => {
                const relocId = this.relocatingElementId();
                if (relocId) {
                    if (this.moveElementTo(relocId, x, y)) {
                        this.relocatingElementId.set(null);
                    }
                    return;
                }
                const tool = this.activeTool();
                if (tool) {
                    this.placeNewElement(tool, x, y);
                }
            }
        });
        // Trigger initial 3D render
        this.scene3d.update({
            plan: this.currentPlan(),
            floorIndex: this.activeFloorIndex(),
            selectedId: this.selectedElementId(),
            matchedIds: this.matchedElementIds(),
            showHeatmap: this.showHeatmap(),
            designMode: this.mode() === 'design',
            placementSpec: null
        });
        this.scene3d.setCameraPreset('iso');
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
        if (changes['initialMode'] && this.initialMode) {
            this.setMode(this.initialMode);
        }
    }

    ngOnDestroy(): void {
        this.scene3d?.dispose();
        this.scene3d = null;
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
    paletteInfo(type: WarehouseElementType): ElementPaletteItem {
        return this.palette.find(p => p.type === type) ?? this.palette[0];
    }

    isStorable(type: WarehouseElementType): boolean {
        return this.paletteInfo(type).storable;
    }

    occupancyPct(el: WarehouseElement): number {
        return calculateOccupancyPct(el);
    }

    elementTotalQty(el: WarehouseElement): number {
        return el.items.reduce((s, i) => s + i.qty, 0);
    }

    // ── Camera & Navigation ───────────────────────────────────
    setCamera(preset: CameraPreset): void {
        this.cameraPreset.set(preset);
        this.scene3d?.setCameraPreset(preset);
    }

    setMode(next: 'locator' | 'design'): void {
        this.mode.set(next);
        this.activeTool.set(null);
        this.relocatingElementId.set(null);
        this.modeChange.emit(next);
    }

    selectWarehouse(whId: string): void {
        this.selectedWarehouseId.set(whId);
        this.activeFloorIndex.set(0);
        this.undoStack.set([]);
        this.highlightedItemId.set(null);
        this.selectFirstStorable();
        this.scene3d?.setCameraPreset(this.cameraPreset());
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
        this.scene3d?.focusElement(hit.element);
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
        this.scene3d?.setCameraPreset('iso');
    }

    // ── Design Mode: 3D Placement, Relocation, Nudge & Edit ───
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
        this.relocatingElementId.set(null);
        this.activeTool.set(this.activeTool() === type ? null : type);
    }

    startRelocateSelected(): void {
        const el = this.selectedElement();
        if (!el) return;
        this.activeTool.set(null);
        const next = this.relocatingElementId() === el.id ? null : el.id;
        this.relocatingElementId.set(next);
        if (next) {
            this.toast.info('Taşıma Modu', `${el.code} için 3D zeminde yeni bir konuma tıklayın.`);
        }
    }

    nudgeSelected(dx: number, dy: number): void {
        const el = this.selectedElement();
        if (!el) return;
        this.moveElementTo(el.id, el.x + dx, el.y + dy);
    }

    placeNewElement(type: WarehouseElementType, x: number, y: number): boolean {
        const plan = this.currentPlan();
        const floor = this.activeFloorIndex();
        const info = this.paletteInfo(type);
        let w = info.defaultW;
        let h = info.defaultH;
        let px = x;
        let py = y;

        // Try exact cell, then centered under cursor, then 1-cell neighbor snap before falling back to 1x1
        const candidates: Array<[number, number]> = [
            [x, y],
            [Math.max(0, x - Math.floor((w - 1) / 2)), Math.max(0, y - Math.floor((h - 1) / 2))],
            [x - 1, y], [x, y - 1], [x - 1, y - 1], [x + 1, y], [x, y + 1]
        ];
        const found = candidates.find(([cx, cy]) => canPlaceElement(plan, cx, cy, w, h, undefined, floor));
        if (found) {
            [px, py] = found;
        } else if (canPlaceElement(plan, x, y, 1, 1, undefined, floor)) {
            w = 1;
            h = 1;
        } else {
            this.toast.warning('Alan Dolu', 'Bu konumda başka bir depo öğesi bulunuyor. Boş beton zemine tıklayın.');
            return false;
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
            x: px,
            y: py,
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
        this.toast.success('3D Öğe Eklendi', `${el.code} (${el.label}) depoya yerleştirildi.`);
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
        this.toast.warning('Boş Alan Yok', 'Kopyalamak için depoda uygun boşluk bulunamadı.');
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
        this.relocatingElementId.set(null);
        this.toast.info('Kaldırıldı', `${el.code} 3D plandan silindi.`);
    }

    resizeGrid(cols: number, rows: number): void {
        const plan = this.currentPlan();
        this.pushUndo();
        const clampedElements = plan.elements.filter(e => e.x + e.w <= cols && e.y + e.h <= rows);
        this.layoutService.savePlan({ ...plan, cols, rows, elements: clampedElements });
        this.scene3d?.setCameraPreset(this.cameraPreset());
        this.toast.info('Depo Alanı Güncellendi', `Yeni boyut: ${Math.round(cols * plan.cellMeters)}m × ${Math.round(rows * plan.cellMeters)}m.`);
    }

    loadPreset(preset: 'kobi' | 'ecommerce' | 'coldchain'): void {
        this.pushUndo();
        this.layoutService.applyPresetTemplate(this.currentPlan().warehouseId, preset);
        this.activeFloorIndex.set(0);
        this.selectFirstStorable();
        this.scene3d?.setCameraPreset('iso');
        this.toast.success('Şablon Yüklendi', 'Hazır 3D depo düzeni uygulandı.');
    }

    saveDesignExplicitly(): void {
        this.layoutService.savePlan(this.currentPlan());
        this.toast.success('3D Depo Planı Kaydedildi', `${this.currentPlan().warehouseName} yerleşimi kaydedildi.`);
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
        this.toast.success('Malzeme Yerleştirildi', `${item.productName} → ${el.code} konumuna kaydedildi.`);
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
        this.scene3d?.focusElement(targetEl);
        this.toast.success('Raf Değiştirildi', `${item.productName} → ${targetEl.code} konumuna taşındı.`);
    }
}
