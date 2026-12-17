import { Injectable, signal } from '@angular/core';

export type WarehouseElementType =
    | 'rack'
    | 'pallet'
    | 'cold'
    | 'secure'
    | 'receiving'
    | 'dispatch'
    | 'forklift'
    | 'wall';

export type StorageCondition =
    | 'ambient'
    | 'cold'
    | 'fragile'
    | 'locked'
    | 'heavy'
    | 'hazmat';

export interface WarehouseStoredItem {
    id: string;
    sku: string;
    productName: string;
    barcode?: string;
    qty: number;
    unit: string;
    level: string;
    packaging: string;
    lotNo?: string;
    note?: string;
}

export interface WarehouseElement {
    id: string;
    type: WarehouseElementType;
    code: string;
    label: string;
    floor?: number;
    x: number;
    y: number;
    w: number;
    h: number;
    levels: number;
    capacity: number;
    storageCondition: StorageCondition;
    storageNote?: string;
    items: WarehouseStoredItem[];
}

export interface WarehouseFloorPlan {
    warehouseId: string;
    warehouseName: string;
    branchName: string;
    floors?: string[];
    cols: number;
    rows: number;
    cellMeters: number;
    updatedAt: string;
    elements: WarehouseElement[];
}

export interface MaterialSearchHit {
    warehouseId: string;
    warehouseName: string;
    floorIndex: number;
    floorName: string;
    element: WarehouseElement;
    item: WarehouseStoredItem;
    distanceMeters: number;
}

export interface ElementPaletteItem {
    type: WarehouseElementType;
    label: string;
    shortLabel: string;
    icon: string;
    color: string;
    defaultW: number;
    defaultH: number;
    defaultLevels: number;
    defaultCapacity: number;
    defaultCondition: StorageCondition;
    codePrefix: string;
    storable: boolean;
}

export const WAREHOUSE_PALETTE: ElementPaletteItem[] = [
    {
        type: 'rack', label: 'Raf Ünitesi', shortLabel: 'Raf', icon: 'view_agenda',
        color: '#3D55B6', defaultW: 2, defaultH: 1, defaultLevels: 4, defaultCapacity: 120,
        defaultCondition: 'ambient', codePrefix: 'RAF', storable: true
    },
    {
        type: 'pallet', label: 'Palet Alanı', shortLabel: 'Palet', icon: 'view_module',
        color: '#DC6F31', defaultW: 2, defaultH: 2, defaultLevels: 2, defaultCapacity: 240,
        defaultCondition: 'heavy', codePrefix: 'PAL', storable: true
    },
    {
        type: 'cold', label: 'Soğuk / İklimli Oda', shortLabel: 'Soğuk', icon: 'ac_unit',
        color: '#459BBE', defaultW: 2, defaultH: 2, defaultLevels: 3, defaultCapacity: 150,
        defaultCondition: 'cold', codePrefix: 'SOG', storable: true
    },
    {
        type: 'secure', label: 'Kilitli / Değerli Kasa', shortLabel: 'Kilitli', icon: 'lock',
        color: '#BC5FCF', defaultW: 2, defaultH: 1, defaultLevels: 3, defaultCapacity: 80,
        defaultCondition: 'locked', codePrefix: 'KLT', storable: true
    },
    {
        type: 'receiving', label: 'Mal Kabul Rampası', shortLabel: 'Kabul', icon: 'local_shipping',
        color: '#4E956A', defaultW: 2, defaultH: 1, defaultLevels: 1, defaultCapacity: 60,
        defaultCondition: 'ambient', codePrefix: 'KBL', storable: true
    },
    {
        type: 'dispatch', label: 'Sevkiyat & Paketleme', shortLabel: 'Sevkiyat', icon: 'inventory_2',
        color: '#B9FF66', defaultW: 2, defaultH: 1, defaultLevels: 1, defaultCapacity: 60,
        defaultCondition: 'ambient', codePrefix: 'SVK', storable: true
    },
    {
        type: 'forklift', label: 'Forklift / Koridor', shortLabel: 'Koridor', icon: 'alt_route',
        color: '#64748b', defaultW: 1, defaultH: 2, defaultLevels: 0, defaultCapacity: 0,
        defaultCondition: 'ambient', codePrefix: 'KOR', storable: false
    },
    {
        type: 'wall', label: 'Duvar / Ofis Bölme', shortLabel: 'Bölme', icon: 'meeting_room',
        color: '#475569', defaultW: 2, defaultH: 1, defaultLevels: 0, defaultCapacity: 0,
        defaultCondition: 'ambient', codePrefix: 'OFIS', storable: false
    }
];

export const STORAGE_CONDITIONS: Record<StorageCondition, { label: string; icon: string; color: string; hint: string }> = {
    ambient: { label: 'Oda Sıcaklığı · Kuru', icon: 'wb_sunny', color: '#4E956A', hint: '15–25°C kuru raf muhafazası' },
    cold:    { label: 'Soğuk Zincir (2–8°C)', icon: 'ac_unit', color: '#459BBE', hint: 'Sıcaklık sensörlü iklimli muhafaza' },
    fragile: { label: 'Kırılabilir · Hassas', icon: 'wine_bar', color: '#f59e0b', hint: 'Üst üste max 2 koli, darbe korumalı' },
    locked:  { label: 'Kilitli · Yüksek Değer', icon: 'lock', color: '#BC5FCF', hint: 'Kamera + kartlı girişli güvenlik kafesi' },
    heavy:   { label: 'Ağır Yük · Paletli', icon: 'fitness_center', color: '#DC6F31', hint: 'Euro palet + forklift ile taşıma' },
    hazmat:  { label: 'Kimyasal · Havalandırmalı', icon: 'science', color: '#C55050', hint: 'MSDS etiketli, havalandırmalı zemin' }
};

/** 2D ızgarada yeni veya taşınan öğenin sınırlar içinde ve çakışmasız olup olmadığını doğrular */
export function canPlaceElement(
    plan: Pick<WarehouseFloorPlan, 'cols' | 'rows' | 'elements'>,
    x: number,
    y: number,
    w: number,
    h: number,
    ignoreId?: string,
    floor = 0
): boolean {
    if (x < 0 || y < 0 || w < 1 || h < 1) return false;
    if (x + w > plan.cols || y + h > plan.rows) return false;
    for (const el of plan.elements) {
        if (ignoreId && el.id === ignoreId) continue;
        if ((el.floor ?? 0) !== floor) continue;
        const overlapX = x < el.x + el.w && x + w > el.x;
        const overlapY = y < el.y + el.h && y + h > el.y;
        if (overlapX && overlapY) return false;
    }
    return true;
}

/** Öğenin toplam birim doluluk yüzdesini hesaplar */
export function calculateOccupancyPct(el: Pick<WarehouseElement, 'capacity' | 'items'>): number {
    if (!el.capacity || el.capacity <= 0) return 0;
    const total = el.items.reduce((sum, item) => sum + Math.max(0, item.qty), 0);
    return Math.min(100, Math.round((total / el.capacity) * 100));
}

/** Giriş/Sevkiyat noktasından hedef rafa Manhattan yürüme mesafesini (metre) hesaplar */
export function computeWalkingDistanceMeters(plan: WarehouseFloorPlan, target: WarehouseElement): number {
    const targetFloor = target.floor ?? 0;
    const anchor = plan.elements.find(e => (e.floor ?? 0) === targetFloor && (e.type === 'dispatch' || e.type === 'receiving'));
    const sx = anchor ? anchor.x + anchor.w / 2 : 0.5;
    const sy = anchor ? anchor.y + anchor.h / 2 : plan.rows - 0.5;
    const tx = target.x + target.w / 2;
    const ty = target.y + target.h / 2;
    const cells = Math.abs(tx - sx) + Math.abs(ty - sy);
    return Math.max(1, Math.round(cells * (plan.cellMeters || 1.5)));
}

/** Tüm depolarda veya tek depoda isim, SKU, barkod, lot, raf kodu ile malzeme arar */
export function findMaterialsAcrossLayouts(
    plans: WarehouseFloorPlan[],
    query: string,
    onlyWarehouseId?: string
): MaterialSearchHit[] {
    const q = query.trim().toLocaleLowerCase('tr-TR');
    if (!q) return [];
    const hits: MaterialSearchHit[] = [];
    for (const plan of plans) {
        if (onlyWarehouseId && plan.warehouseId !== onlyWarehouseId) continue;
        for (const el of plan.elements) {
            const elMatch =
                el.code.toLocaleLowerCase('tr-TR').includes(q) ||
                el.label.toLocaleLowerCase('tr-TR').includes(q);
            for (const item of el.items) {
                const matched =
                    elMatch ||
                    item.productName.toLocaleLowerCase('tr-TR').includes(q) ||
                    item.sku.toLocaleLowerCase('tr-TR').includes(q) ||
                    (item.barcode ?? '').toLocaleLowerCase('tr-TR').includes(q) ||
                    (item.lotNo ?? '').toLocaleLowerCase('tr-TR').includes(q) ||
                    item.level.toLocaleLowerCase('tr-TR').includes(q);
                if (matched) {
                    const fIdx = el.floor ?? 0;
                    const floorNames = plan.floors && plan.floors.length ? plan.floors : ['1. Kat (Zemin)'];
                    hits.push({
                        warehouseId: plan.warehouseId,
                        warehouseName: plan.warehouseName,
                        floorIndex: fIdx,
                        floorName: floorNames[fIdx] || `${fIdx + 1}. Kat`,
                        element: el,
                        item,
                        distanceMeters: computeWalkingDistanceMeters(plan, el)
                    });
                }
            }
        }
    }
    return hits.sort((a, b) => a.distanceMeters - b.distanceMeters);
}

const STORAGE_KEY = 'multifo_warehouse_layouts_v1';

@Injectable({ providedIn: 'root' })
export class WarehouseLayoutService {
    readonly layouts = signal<WarehouseFloorPlan[]>(this.loadInitial());

    private loadInitial(): WarehouseFloorPlan[] {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch { /* ignore */ }
        return this.createDefaultPlans();
    }

    private persist(plans: WarehouseFloorPlan[]): void {
        this.layouts.set(plans);
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(plans));
        } catch { /* ignore */ }
    }

    getPlan(warehouseId: string): WarehouseFloorPlan | undefined {
        return this.layouts().find(p => p.warehouseId === warehouseId);
    }

    ensurePlan(warehouseId: string, warehouseName: string, branchName = 'Merkez Şube'): WarehouseFloorPlan {
        const existing = this.getPlan(warehouseId);
        if (existing) return existing;
        const fresh: WarehouseFloorPlan = {
            warehouseId,
            warehouseName,
            branchName,
            cols: 14,
            rows: 9,
            cellMeters: 1.5,
            updatedAt: new Date().toISOString(),
            elements: [
                {
                    id: `${warehouseId}-kbl-1`, type: 'receiving', code: 'KBL-01', label: 'Mal Kabul Kapısı',
                    x: 0, y: 7, w: 3, h: 2, levels: 1, capacity: 80, storageCondition: 'ambient',
                    storageNote: 'Giriş barkod kontrol alanı', items: []
                },
                {
                    id: `${warehouseId}-svk-1`, type: 'dispatch', code: 'SVK-01', label: 'Sevkiyat & Paketleme',
                    x: 11, y: 7, w: 3, h: 2, levels: 1, capacity: 80, storageCondition: 'ambient',
                    storageNote: 'Kargo etiketleme masası', items: []
                },
                {
                    id: `${warehouseId}-raf-1`, type: 'rack', code: 'A-01', label: 'Ana Raf A1',
                    x: 1, y: 1, w: 3, h: 1, levels: 4, capacity: 120, storageCondition: 'ambient',
                    storageNote: 'Standart kutulu ürün rafı', items: []
                }
            ]
        };
        this.persist([...this.layouts(), fresh]);
        return fresh;
    }

    savePlan(updated: WarehouseFloorPlan): void {
        const stamped: WarehouseFloorPlan = { ...updated, updatedAt: new Date().toISOString() };
        const exists = this.layouts().some(p => p.warehouseId === stamped.warehouseId);
        const next = exists
            ? this.layouts().map(p => p.warehouseId === stamped.warehouseId ? stamped : p)
            : [...this.layouts(), stamped];
        this.persist(next);
    }

    applyPresetTemplate(warehouseId: string, preset: 'kobi' | 'ecommerce' | 'coldchain'): WarehouseFloorPlan {
        const current = this.getPlan(warehouseId) ?? this.layouts()[0];
        const templates = this.buildPresetElements(warehouseId, preset);
        const next: WarehouseFloorPlan = {
            ...current,
            cols: 14,
            rows: 9,
            updatedAt: new Date().toISOString(),
            elements: templates
        };
        this.savePlan(next);
        return next;
    }

    resetAllToDefaults(): void {
        this.persist(this.createDefaultPlans());
    }

    private buildPresetElements(prefix: string, preset: 'kobi' | 'ecommerce' | 'coldchain'): WarehouseElement[] {
        if (preset === 'ecommerce') {
            return [
                { id: `${prefix}-r1`, type: 'rack', code: 'HIZ-01', label: 'A Sınıfı Hızlı Toplama', x: 1, y: 1, w: 4, h: 1, levels: 4, capacity: 160, storageCondition: 'ambient', storageNote: 'En çok satan e-ticaret SKU', items: [] },
                { id: `${prefix}-r2`, type: 'rack', code: 'HIZ-02', label: 'A Sınıfı Hızlı Toplama 2', x: 6, y: 1, w: 4, h: 1, levels: 4, capacity: 160, storageCondition: 'ambient', items: [] },
                { id: `${prefix}-r3`, type: 'rack', code: 'RAF-B1', label: 'B Sınıfı Orta Hız', x: 1, y: 3, w: 4, h: 1, levels: 4, capacity: 140, storageCondition: 'fragile', storageNote: 'Kırılabilir ürünler — baloncuklu', items: [] },
                { id: `${prefix}-r4`, type: 'rack', code: 'RAF-B2', label: 'B Sınıfı Orta Hız 2', x: 6, y: 3, w: 4, h: 1, levels: 4, capacity: 140, storageCondition: 'ambient', items: [] },
                { id: `${prefix}-s1`, type: 'secure', code: 'KLT-01', label: 'Değerli Elektronik Kafesi', x: 11, y: 1, w: 2, h: 3, levels: 4, capacity: 90, storageCondition: 'locked', storageNote: 'Kartlı giriş + kamera', items: [] },
                { id: `${prefix}-p1`, type: 'pallet', code: 'PAL-01', label: 'Yedek Koli Paletleri', x: 1, y: 5, w: 3, h: 2, levels: 2, capacity: 300, storageCondition: 'heavy', items: [] },
                { id: `${prefix}-k1`, type: 'receiving', code: 'KBL-01', label: 'Mal Kabul & Barkod', x: 0, y: 7, w: 3, h: 2, levels: 1, capacity: 80, storageCondition: 'ambient', items: [] },
                { id: `${prefix}-d1`, type: 'dispatch', code: 'SVK-01', label: 'Kargo Paketleme Hattı', x: 6, y: 7, w: 7, h: 2, levels: 1, capacity: 150, storageCondition: 'ambient', storageNote: 'Yurtiçi / Aras / MNG ayrım bandı', items: [] }
            ];
        }
        if (preset === 'coldchain') {
            return [
                { id: `${prefix}-c1`, type: 'cold', code: 'SOG-01', label: 'Soğuk Oda +4°C (A)', x: 1, y: 1, w: 4, h: 3, levels: 3, capacity: 220, storageCondition: 'cold', storageNote: '+2°C / +6°C sürekli sensör', items: [] },
                { id: `${prefix}-c2`, type: 'cold', code: 'SOG-02', label: 'Derin Dondurucu -18°C', x: 6, y: 1, w: 4, h: 3, levels: 3, capacity: 200, storageCondition: 'cold', storageNote: '-18°C termal perde korumalı', items: [] },
                { id: `${prefix}-p1`, type: 'pallet', code: 'PAL-01', label: 'Kuru Gıda Palet Alanı', x: 1, y: 5, w: 4, h: 2, levels: 2, capacity: 320, storageCondition: 'heavy', items: [] },
                { id: `${prefix}-r1`, type: 'rack', code: 'KIM-01', label: 'Temizlik & Kimyasal Rafı', x: 11, y: 1, w: 2, h: 4, levels: 3, capacity: 120, storageCondition: 'hazmat', storageNote: 'Gıdadan ayrı havalandırmalı raf', items: [] },
                { id: `${prefix}-k1`, type: 'receiving', code: 'KBL-01', label: 'Frigorifik Mal Kabul', x: 0, y: 7, w: 4, h: 2, levels: 1, capacity: 100, storageCondition: 'cold', items: [] },
                { id: `${prefix}-d1`, type: 'dispatch', code: 'SVK-01', label: 'Soğuk Sevkiyat Rampası', x: 10, y: 7, w: 4, h: 2, levels: 1, capacity: 100, storageCondition: 'cold', items: [] }
            ];
        }
        return this.createDefaultPlans()[0].elements.map(e => ({ ...e, id: `${prefix}-${e.id}` }));
    }

    private createDefaultPlans(): WarehouseFloorPlan[] {
        const now = new Date().toISOString();
        return [
            {
                warehouseId: 'wh-1',
                warehouseName: 'Merkez Ana Depo',
                branchName: 'İstanbul Tuzla Lojistik',
                floors: ['1. Kat (Zemin)', '2. Kat (Asma Kat)'],
                cols: 14,
                rows: 9,
                cellMeters: 1.5,
                updatedAt: now,
                elements: [
                    {
                        id: 'el-f2-1', type: 'secure', code: 'M2-KLT1', label: '2. Kat Sunucu & Laptop Odası',
                        floor: 1, x: 1, y: 1, w: 4, h: 2, levels: 4, capacity: 80,
                        storageCondition: 'locked',
                        storageNote: 'Asma kat kartlı güvenlik bölümü · Antistatik raf',
                        items: [
                            { id: 'it-f2-1', sku: 'LPT-002', productName: 'Dell XPS 15 9530 i7-13700H 32GB 1TB', barcode: '8690006999002', qty: 19, unit: 'Adet', level: '2. Kat · Raf A · Göz 2', packaging: 'Orijinal Güvenlik Mühürlü', lotNo: 'LOT-2026-DX15' },
                            { id: 'it-f2-2', sku: 'LPT-004', productName: 'HP Spectre x360 14" i7-1355U 32GB', barcode: '8690004799004', qty: 15, unit: 'Adet', level: '2. Kat · Raf A · Göz 3', packaging: 'Orijinal Kutu', lotNo: 'LOT-2026-HP14' }
                        ]
                    },
                    {
                        id: 'el-f2-2', type: 'rack', code: 'M2-RAF1', label: '2. Kat Tablet & Aksesuar Rafı',
                        floor: 1, x: 6, y: 1, w: 4, h: 1, levels: 4, capacity: 160,
                        storageCondition: 'ambient',
                        storageNote: 'Hafif koli — barkod okuyucu ile seri toplama',
                        items: [
                            { id: 'it-f2-3', sku: 'TBL-001', productName: 'Apple iPad Pro 13" M2 WiFi 256GB', barcode: '8690003999001', qty: 32, unit: 'Adet', level: '2. Kat · Raf B · Göz 1', packaging: '5’li Master Kutu', lotNo: 'LOT-2026-IPD1' },
                            { id: 'it-f2-4', sku: 'AKS-001', productName: 'Logitech MX Keys S Advanced Klavye', barcode: '8690001999001', qty: 64, unit: 'Adet', level: '2. Kat · Raf B · Göz 4', packaging: '10’lu Koli', lotNo: 'LOT-2026-LOG1' }
                        ]
                    },
                    {
                        id: 'el-f2-3', type: 'dispatch', code: 'M2-ASN', label: 'Yük Asansörü & Merdiven',
                        floor: 1, x: 11, y: 6, w: 3, h: 3, levels: 1, capacity: 40,
                        storageCondition: 'ambient', storageNote: '1. Kat Sevkiyat bağlantılı yük asansörü', items: []
                    },
                    {
                        id: 'el-a1', type: 'rack', code: 'A-01', label: 'Ağır El Aletleri & Hırdavat',
                        x: 1, y: 1, w: 3, h: 1, levels: 4, capacity: 180,
                        storageCondition: 'ambient',
                        storageNote: 'Orijinal çantalı istif · Max 4 kat',
                        items: [
                            { id: 'it-1', sku: 'SKU-1042', productName: 'Endüstriyel Matkap Seti 18V', barcode: '8690001042001', qty: 92, unit: 'Set', level: 'Kat 1 · Göz A', packaging: 'Plastik Taşıma Çantası', lotNo: 'LOT-2026-S019' },
                            { id: 'it-2', sku: 'SKU-3304', productName: 'Pirinç Küresel Vana 1/2', barcode: '8690003304002', qty: 65, unit: 'Adet', level: 'Kat 2 · Göz B', packaging: 'Avrupa Kasa (10’lu)', lotNo: 'LOT-2026-V090' }
                        ]
                    },
                    {
                        id: 'el-a2', type: 'rack', code: 'A-02', label: 'Elektrik & Aydınlatma Rafı',
                        x: 5, y: 1, w: 3, h: 1, levels: 4, capacity: 260,
                        storageCondition: 'fragile',
                        storageNote: 'Kırılabilir LED paneller — dikey muhafaza',
                        items: [
                            { id: 'it-3', sku: 'SKU-9021', productName: 'LED Panel 60x60 40W', barcode: '8690009021003', qty: 180, unit: 'Adet', level: 'Kat 2 · Göz A', packaging: 'Köpük Korumalı Koli', lotNo: 'LOT-2026-M310' },
                            { id: 'it-4', sku: 'HM-DRV-40', productName: 'LED Sürücü 40W', barcode: '8690004040004', qty: 55, unit: 'Adet', level: 'Kat 3 · Göz C', packaging: 'Antistatik Kutu', lotNo: 'LOT-2026-H115' }
                        ]
                    },
                    {
                        id: 'el-sec1', type: 'secure', code: 'KLT-01', label: 'Kilitli Elektronik & Apple Kafesi',
                        x: 10, y: 1, w: 3, h: 2, levels: 4, capacity: 100,
                        storageCondition: 'locked',
                        storageNote: 'Kartlı giriş + 7/24 kamera · IMEI takipli',
                        items: [
                            { id: 'it-5', sku: 'PHN-001', productName: 'Apple iPhone 15 Pro 256GB Doğal Titanyum', barcode: '8690001500001', qty: 28, unit: 'Adet', level: 'Kat 1 · Kilitli Dolap 1', packaging: 'Orijinal Güvenlik Mühürlü', lotNo: 'LOT-2026-IP15' },
                            { id: 'it-6', sku: 'PHN-002', productName: 'Samsung Galaxy S24 Ultra 512GB', barcode: '8690002400002', qty: 24, unit: 'Adet', level: 'Kat 1 · Kilitli Dolap 2', packaging: 'Orijinal Güvenlik Mühürlü', lotNo: 'LOT-2026-S24U' },
                            { id: 'it-7', sku: 'LPT-001', productName: 'Apple MacBook Pro M3 14" 512GB', barcode: '8690003300003', qty: 14, unit: 'Adet', level: 'Kat 2 · Kilitli Dolap 1', packaging: 'Sert Karton Koli', lotNo: 'LOT-2026-MBP3' }
                        ]
                    },
                    {
                        id: 'el-b1', type: 'rack', code: 'B-01', label: 'TV & Görüntü Sistemleri',
                        x: 1, y: 3, w: 3, h: 1, levels: 3, capacity: 70,
                        storageCondition: 'fragile',
                        storageNote: 'Kesinlikle yatay koymayınız · Dikey istif',
                        items: [
                            { id: 'it-8', sku: 'TV-001', productName: 'Samsung 65" Neo QLED 4K QN90C', barcode: '8690006500001', qty: 18, unit: 'Adet', level: 'Zemin · Dikey Bölme 1', packaging: 'Orijinal Köpüklü Kutu', lotNo: 'LOT-2026-TV65' },
                            { id: 'it-9', sku: 'TV-002', productName: 'LG 55" OLED evo C3 4K Smart TV', barcode: '8690005500002', qty: 22, unit: 'Adet', level: 'Zemin · Dikey Bölme 2', packaging: 'Orijinal Köpüklü Kutu', lotNo: 'LOT-2026-TV55' }
                        ]
                    },
                    {
                        id: 'el-b2', type: 'rack', code: 'B-02', label: 'Ses Sistemleri & Aksesuar',
                        x: 5, y: 3, w: 3, h: 1, levels: 4, capacity: 160,
                        storageCondition: 'ambient',
                        storageNote: 'Barkod dışa bakacak şekilde yerleştirilir',
                        items: [
                            { id: 'it-10', sku: 'SES-001', productName: 'Sony WH-1000XM5 Kablosuz ANC Kulaklık', barcode: '8690008500001', qty: 46, unit: 'Adet', level: 'Kat 2 · Göz A', packaging: 'Perakende Kutulu (6’lı Koli)', lotNo: 'LOT-2026-XM50' },
                            { id: 'it-11', sku: 'SES-003', productName: 'JBL Charge 5 Taşınabilir Bluetooth Hoparlör', barcode: '8690002499003', qty: 58, unit: 'Adet', level: 'Kat 3 · Göz B', packaging: 'Master Koli (8’li)', lotNo: 'LOT-2026-JBL5' }
                        ]
                    },
                    {
                        id: 'el-pal1', type: 'pallet', code: 'PAL-01', label: 'Ağır Kablo & Beyaz Eşya Paletleri',
                        x: 1, y: 5, w: 3, h: 2, levels: 2, capacity: 240,
                        storageCondition: 'heavy',
                        storageNote: 'Euro Palet (120×80) · Transpalet/Forklift erişimli',
                        items: [
                            { id: 'it-12', sku: 'SKU-1189', productName: 'Bakır Kablo 3x2.5mm 100m', barcode: '8690001189001', qty: 76, unit: 'Top', level: 'Palet 1 · Zemin', packaging: 'Streçli Euro Palet', lotNo: 'LOT-2026-K201' },
                            { id: 'it-13', sku: 'BYZ-001', productName: 'Bosch WAX32EH0TR 10kg Çamaşır Makinesi', barcode: '8690001550001', qty: 16, unit: 'Adet', level: 'Palet 2 · Zemin', packaging: 'Fabrika Paleti', lotNo: 'LOT-2026-BSH1' }
                        ]
                    },
                    {
                        id: 'el-pal2', type: 'pallet', code: 'PAL-02', label: 'Boya, Yapıştırıcı & Kimyasal Paleti',
                        x: 5, y: 5, w: 3, h: 2, levels: 2, capacity: 200,
                        storageCondition: 'hazmat',
                        storageNote: 'Sızdırmaz tava üstünde · Havalandırma açık',
                        items: [
                            { id: 'it-14', sku: 'SKU-4012', productName: 'Akrilik Dış Cephe Boyası 15L', barcode: '8690004012001', qty: 68, unit: 'Kova', level: 'Palet 3 · Alt Kat', packaging: 'Sızdırmaz Plastik Kova', lotNo: 'LOT-2026-A104' },
                            { id: 'it-15', sku: 'SKU-5510', productName: 'Epoksi Yapıştırıcı 400ml', barcode: '8690005510002', qty: 55, unit: 'Adet', level: 'Palet 3 · Üst Kasa', packaging: 'MSDS Etiketli Koli', lotNo: 'LOT-2025-K882' }
                        ]
                    },
                    {
                        id: 'el-cold1', type: 'cold', code: 'SOG-01', label: 'İklimli Akü & Hassas Kimyasal Odası',
                        x: 10, y: 4, w: 3, h: 2, levels: 3, capacity: 150,
                        storageCondition: 'cold',
                        storageNote: '12–16°C sabit sıcaklık · Nem <%45',
                        items: [
                            { id: 'it-16', sku: 'HM-AKU-12V', productName: '12V 9Ah Kuru Tip UPS Aküsü', barcode: '8690001209001', qty: 96, unit: 'Adet', level: 'Kat 1 · Göz A', packaging: 'Ağır Karton Kutu (4’lü)', lotNo: 'LOT-2026-AK90' }
                        ]
                    },
                    {
                        id: 'el-fork1', type: 'forklift', code: 'KOR-1', label: 'Ana Forklift Koridoru',
                        x: 8, y: 1, w: 2, h: 6, levels: 0, capacity: 0,
                        storageCondition: 'ambient', storageNote: '3m çift yönlü forklift geçiş yolu — malzeme koymayınız', items: []
                    },
                    {
                        id: 'el-rec', type: 'receiving', code: 'KBL-01', label: 'Mal Kabul Rampası',
                        x: 0, y: 7, w: 4, h: 2, levels: 1, capacity: 120,
                        storageCondition: 'ambient', storageNote: 'İrsaliye ve barkod giriş kontrol bölgesi',
                        items: [
                            { id: 'it-17', sku: 'STK-0029', productName: 'Endüstriyel Streç Film 23 Mikron', barcode: '8690000029001', qty: 40, unit: 'Rulo', level: 'Kabul Bekleme', packaging: '6’lı Koli', lotNo: 'LOT-2026-STR2' }
                        ]
                    },
                    {
                        id: 'el-disp', type: 'dispatch', code: 'SVK-01', label: 'Sevkiyat & E-Ticaret Paketleme',
                        x: 9, y: 7, w: 5, h: 2, levels: 1, capacity: 140,
                        storageCondition: 'ambient', storageNote: 'Kargo çıkışı & Barkod etiketleme masası',
                        items: [
                            { id: 'it-18', sku: 'KHE-001', productName: 'Philips EP2224/40 Tam Otomatik Kahve Makinesi', barcode: '8690005999001', qty: 12, unit: 'Adet', level: 'Çıkışa Hazır', packaging: 'Kargo Etiketli', lotNo: 'LOT-2026-PH22' }
                        ]
                    }
                ]
            },
            {
                warehouseId: 'wh-2',
                warehouseName: 'Ankara Bölge Deposu',
                branchName: 'Ankara OSTİM Şube',
                cols: 14,
                rows: 9,
                cellMeters: 1.5,
                updatedAt: now,
                elements: [
                    {
                        id: 'ank-a1', type: 'rack', code: 'ANK-A1', label: 'İş Güvenliği & Tekstil Rafı',
                        x: 1, y: 1, w: 4, h: 1, levels: 4, capacity: 180,
                        storageCondition: 'ambient', storageNote: 'Beden sırasına göre etiketli (S-M-L-XL)',
                        items: [
                            { id: 'ank-i1', sku: 'SKU-7741', productName: 'İş Güvenliği Montu Reflektörlü', barcode: '8690007741001', qty: 69, unit: 'Adet', level: 'Kat 1 · Göz A', packaging: 'Askılı Koli', lotNo: 'LOT-2026-T410' },
                            { id: 'ank-i2', sku: 'SKU-7742', productName: 'Çelik Burunlu Ayakkabı S3', barcode: '8690007742002', qty: 68, unit: 'Çift', level: 'Kat 2 · Göz B', packaging: 'Tekli Ayakkabı Kutusu', lotNo: 'LOT-2026-T411' }
                        ]
                    },
                    {
                        id: 'ank-p1', type: 'pallet', code: 'ANK-P1', label: 'Alüminyum & Sac Hammadde',
                        x: 1, y: 3, w: 4, h: 2, levels: 2, capacity: 450,
                        storageCondition: 'heavy', storageNote: 'Forklift ile yüklenir — koruyucu eldiven zorunlu',
                        items: [
                            { id: 'ank-i3', sku: 'HM-ALU-60', productName: 'Alüminyum Kasa Çerçeve', barcode: '8690006060001', qty: 320, unit: 'Adet', level: 'Palet 1 · Zemin', packaging: 'Ahşap Sandık', lotNo: 'LOT-2026-H112' },
                            { id: 'ank-i4', sku: 'HM-SAC-65', productName: 'DKP Sac Pano Gövdesi', barcode: '8690006565002', qty: 32, unit: 'Adet', level: 'Palet 2 · Zemin', packaging: 'Çemberli Palet', lotNo: 'LOT-2026-H208' }
                        ]
                    },
                    {
                        id: 'ank-r2', type: 'rack', code: 'ANK-B1', label: 'Elektrik Pano Malzemeleri',
                        x: 7, y: 1, w: 4, h: 1, levels: 4, capacity: 200,
                        storageCondition: 'ambient', storageNote: 'Küçük parça avadanlık kutuları',
                        items: [
                            { id: 'ank-i5', sku: 'HM-SIG-32', productName: 'Otomat Sigorta 32A', barcode: '8690003232001', qty: 140, unit: 'Adet', level: 'Kat 1 · Avadanlık 4', packaging: '12’li İç Kutu', lotNo: 'LOT-2026-H210' }
                        ]
                    },
                    {
                        id: 'ank-rec', type: 'receiving', code: 'KBL-01', label: 'OSTİM Mal Kabul',
                        x: 0, y: 7, w: 4, h: 2, levels: 1, capacity: 100, storageCondition: 'ambient', items: []
                    },
                    {
                        id: 'ank-disp', type: 'dispatch', code: 'SVK-01', label: 'İç Anadolu Sevkiyat',
                        x: 10, y: 7, w: 4, h: 2, levels: 1, capacity: 100, storageCondition: 'ambient', items: []
                    }
                ]
            },
            {
                warehouseId: 'wh-3',
                warehouseName: 'İade & Kalite Kontrol Deposu',
                branchName: 'İstanbul Tuzla Ek Bina',
                cols: 12,
                rows: 8,
                cellMeters: 1.5,
                updatedAt: now,
                elements: [
                    {
                        id: 'iad-1', type: 'rack', code: 'KK-01', label: 'Kalite Kontrol Bekleme',
                        x: 1, y: 1, w: 4, h: 1, levels: 3, capacity: 100,
                        storageCondition: 'fragile', storageNote: 'Servis raporu onaylanmadan satışa alınmaz',
                        items: [
                            { id: 'iad-i1', sku: 'KHE-002', productName: 'Tefal EY801827 ActiFry Genius XL', barcode: '8690008018001', qty: 6, unit: 'Adet', level: 'Kat 1 · Göz A', packaging: 'Açık Kutu İade', lotNo: 'IADE-2026-014' }
                        ]
                    },
                    {
                        id: 'iad-2', type: 'secure', code: 'KRN-01', label: 'Karantina & Servis Bölgesi',
                        x: 7, y: 1, w: 3, h: 2, levels: 2, capacity: 60,
                        storageCondition: 'locked', storageNote: 'Sadece kalite yöneticisi erişimi',
                        items: [
                            { id: 'iad-i2', sku: 'LPT-003', productName: 'Lenovo ThinkPad X1 Carbon Gen 11', barcode: '8690005299003', qty: 2, unit: 'Adet', level: 'Kat 1 · Kilitli', packaging: 'Servis Köpüğü', lotNo: 'IADE-2026-019' }
                        ]
                    },
                    {
                        id: 'iad-disp', type: 'dispatch', code: 'SVK-01', label: 'İade / Tedarikçi Çıkış',
                        x: 8, y: 6, w: 4, h: 2, levels: 1, capacity: 60, storageCondition: 'ambient', items: []
                    }
                ]
            }
        ];
    }
}
