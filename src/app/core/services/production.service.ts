import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { ProductionBom, WorkOrder, WorkOrderStatus } from '../models/production.model';
import { AuthService } from './auth.service';

export interface ProductionBatch {
    id: string;
    quantity: number;
    createdAtUtc: string;
    actualWaste: Record<string, number>;
}

const BOM_KEY = 'stoknet_boms_v2';
const WO_KEY = 'stoknet_work_orders_v2';

const SEED_BOMS: ProductionBom[] = [
    {
        id: 'bom-1',
        code: 'RCT-LED-60',
        productName: 'LED Panel Armatür 60x60 40W (Montajlı)',
        outputUnit: 'Adet',
        estimatedMinutes: 18,
        isActive: true,
        ingredients: [
            { sku: 'HM-ALU-60', materialName: 'Alüminyum Kasa Çerçeve 60x60', quantityPerUnit: 1, unit: 'Adet', unitCost: 85, wastePercent: 2 },
            { sku: 'HM-LED-STR', materialName: 'SMD LED Şerit Modül 4000K', quantityPerUnit: 2, unit: 'Adet', unitCost: 62, wastePercent: 3 },
            { sku: 'HM-DRV-40', materialName: 'Sabit Akım LED Sürücü 40W', quantityPerUnit: 1, unit: 'Adet', unitCost: 74, wastePercent: 1 },
            { sku: 'HM-DIF-60', materialName: 'Opal Difüzör Levha', quantityPerUnit: 1, unit: 'Adet', unitCost: 48, wastePercent: 4 }
        ],
        unitProductionCost: 337.9
    },
    {
        id: 'bom-2',
        code: 'RCT-PNL-01',
        productName: 'Endüstriyel Otomasyon Panosu IP65',
        outputUnit: 'Adet',
        estimatedMinutes: 75,
        isActive: true,
        ingredients: [
            { sku: 'HM-SAC-65', materialName: 'DKP Sac Pano Gövdesi 60x80', quantityPerUnit: 1, unit: 'Adet', unitCost: 1450, wastePercent: 1 },
            { sku: 'HM-SIG-32', materialName: 'Otomat Sigorta 32A', quantityPerUnit: 6, unit: 'Adet', unitCost: 145, wastePercent: 0 },
            { sku: 'HM-KBL-25', materialName: 'Pano İçi Kablo 2.5mm', quantityPerUnit: 12, unit: 'Metre', unitCost: 18, wastePercent: 5 }
        ],
        unitProductionCost: 2561.3
    },
    {
        id: 'bom-3',
        code: 'RCT-PRJ-100',
        productName: 'LED Projektör 100W IP66 Dış Mekan',
        outputUnit: 'Adet',
        estimatedMinutes: 25,
        isActive: true,
        ingredients: [
            { sku: 'HM-DKM-100', materialName: 'Alüminyum Enjeksiyon Gövde', quantityPerUnit: 1, unit: 'Adet', unitCost: 210, wastePercent: 2 },
            { sku: 'HM-COB-100', materialName: 'COB LED Çip Modülü 100W', quantityPerUnit: 1, unit: 'Adet', unitCost: 165, wastePercent: 1 },
            { sku: 'HM-TMP-CAM', materialName: 'Temperli Koruma Camı + Conta', quantityPerUnit: 1, unit: 'Adet', unitCost: 58, wastePercent: 3 }
        ],
        unitProductionCost: 440.6
    },
    {
        id: 'bom-4',
        code: 'RCT-UPS-3K',
        productName: 'Online Kesintisiz Güç Kaynağı 3kVA',
        outputUnit: 'Adet',
        estimatedMinutes: 90,
        isActive: true,
        ingredients: [
            { sku: 'HM-AKU-12V', materialName: '12V 9Ah Kuru Tip Akü', quantityPerUnit: 6, unit: 'Adet', unitCost: 480, wastePercent: 0 },
            { sku: 'HM-INV-PCB', materialName: 'Ana İnverter Kontrol Kartı', quantityPerUnit: 1, unit: 'Adet', unitCost: 1950, wastePercent: 1 },
            { sku: 'HM-KSA-3K', materialName: 'Statik Boyalı Metal UPS Kasası', quantityPerUnit: 1, unit: 'Adet', unitCost: 620, wastePercent: 2 }
        ],
        unitProductionCost: 5481.9
    },
    {
        id: 'bom-5',
        code: 'RCT-EV-22KW',
        productName: 'AC Elektrikli Araç Şarj İstasyonu 22kW',
        outputUnit: 'Adet',
        estimatedMinutes: 110,
        isActive: true,
        ingredients: [
            { sku: 'HM-EV-CTRL', materialName: 'OCPP 1.6J Akıllı Şarj Kontrol Modülü', quantityPerUnit: 1, unit: 'Adet', unitCost: 4200, wastePercent: 0 },
            { sku: 'HM-TYP2-5M', materialName: 'Tip-2 32A Şarj Kablosu 5m', quantityPerUnit: 1, unit: 'Adet', unitCost: 2850, wastePercent: 0 },
            { sku: 'HM-RCD-B', materialName: 'Tip-B Kaçak Akım Rölesi', quantityPerUnit: 1, unit: 'Adet', unitCost: 1650, wastePercent: 0 }
        ],
        unitProductionCost: 8700
    },
    {
        id: 'bom-6',
        code: 'RCT-KBL-GRP',
        productName: 'Endüstriyel Kablo Demeti Grubu (5m)',
        outputUnit: 'Set',
        estimatedMinutes: 14,
        isActive: true,
        ingredients: [
            { sku: 'HM-NYM-325', materialName: '3x2.5mm Bakır Kablo', quantityPerUnit: 5, unit: 'Metre', unitCost: 42, wastePercent: 4 },
            { sku: 'HM-SKT-16A', materialName: 'Endüstriyel Monofaze Konnektör', quantityPerUnit: 2, unit: 'Adet', unitCost: 68, wastePercent: 1 }
        ],
        unitProductionCost: 355.8
    }
];

const SEED_WORK_ORDERS: WorkOrder[] = [
    {
        id: 'wo-1',
        orderNo: 'IE-2026-0041',
        bomId: 'bom-1',
        bomCode: 'RCT-LED-60',
        productName: 'LED Panel Armatür 60x60 40W (Montajlı)',
        plannedQty: 120,
        completedQty: 85,
        unit: 'Adet',
        warehouseName: 'Üretim Hattı A',
        assignedTo: 'Emre Yılmaz (Usta)',
        plannedDate: '2026-12-15',
        status: 'InProgress',
        estimatedTotalCost: 40548,
        notes: 'Anadolu Teknik siparişi için öncelikli parti.'
    },
    {
        id: 'wo-2',
        orderNo: 'IE-2026-0042',
        bomId: 'bom-2',
        bomCode: 'RCT-PNL-01',
        productName: 'Endüstriyel Otomasyon Panosu IP65',
        plannedQty: 15,
        completedQty: 0,
        unit: 'Adet',
        warehouseName: 'Montaj Atölyesi',
        assignedTo: 'Selim Arslan',
        plannedDate: '2026-12-18',
        status: 'Planned',
        estimatedTotalCost: 38420
    },
    {
        id: 'wo-3',
        orderNo: 'IE-2026-0039',
        bomId: 'bom-1',
        bomCode: 'RCT-LED-60',
        productName: 'LED Panel Armatür 60x60 40W (Montajlı)',
        plannedQty: 60,
        completedQty: 60,
        unit: 'Adet',
        warehouseName: 'Üretim Hattı A',
        assignedTo: 'Emre Yılmaz (Usta)',
        plannedDate: '2026-12-10',
        status: 'Completed',
        estimatedTotalCost: 20274
    },
    {
        id: 'wo-4',
        orderNo: 'IE-2026-0043',
        bomId: 'bom-3',
        bomCode: 'RCT-PRJ-100',
        productName: 'LED Projektör 100W IP66 Dış Mekan',
        plannedQty: 200,
        completedQty: 140,
        unit: 'Adet',
        warehouseName: 'Üretim Hattı B',
        assignedTo: 'Murat Şen',
        plannedDate: '2026-12-16',
        status: 'InProgress',
        estimatedTotalCost: 88120,
        notes: 'Kuzey Tekstil fabrika saha aydınlatması.'
    },
    {
        id: 'wo-5',
        orderNo: 'IE-2026-0044',
        bomId: 'bom-5',
        bomCode: 'RCT-EV-22KW',
        productName: 'AC Elektrikli Araç Şarj İstasyonu 22kW',
        plannedQty: 12,
        completedQty: 4,
        unit: 'Adet',
        warehouseName: 'Elektronik Test Odası',
        assignedTo: 'Burak Karaca',
        plannedDate: '2026-12-19',
        status: 'InProgress',
        estimatedTotalCost: 104400,
        notes: 'CE ve yük testi seri numarası kaydı zorunlu.'
    },
    {
        id: 'wo-6',
        orderNo: 'IE-2026-0045',
        bomId: 'bom-4',
        bomCode: 'RCT-UPS-3K',
        productName: 'Online Kesintisiz Güç Kaynağı 3kVA',
        plannedQty: 10,
        completedQty: 0,
        unit: 'Adet',
        warehouseName: 'Montaj Atölyesi',
        assignedTo: 'Selim Arslan',
        plannedDate: '2026-12-22',
        status: 'Planned',
        estimatedTotalCost: 54819
    },
    {
        id: 'wo-7',
        orderNo: 'IE-2026-0037',
        bomId: 'bom-6',
        bomCode: 'RCT-KBL-GRP',
        productName: 'Endüstriyel Kablo Demeti Grubu (5m)',
        plannedQty: 300,
        completedQty: 300,
        unit: 'Set',
        warehouseName: 'Kablo Kesim Hattı',
        assignedTo: 'Ayşe Kılıç',
        plannedDate: '2026-12-06',
        status: 'Completed',
        estimatedTotalCost: 106740
    },
    {
        id: 'wo-8',
        orderNo: 'IE-2026-0036',
        bomId: 'bom-2',
        bomCode: 'RCT-PNL-01',
        productName: 'Endüstriyel Otomasyon Panosu IP65',
        plannedQty: 8,
        completedQty: 8,
        unit: 'Adet',
        warehouseName: 'Montaj Atölyesi',
        assignedTo: 'Selim Arslan',
        plannedDate: '2026-12-02',
        status: 'Completed',
        estimatedTotalCost: 20490
    }
];

@Injectable({ providedIn: 'root' })
export class ProductionService {
    private http = inject(HttpClient);
    private auth = inject(AuthService);
    readonly isDemo = () => this.auth.currentUser()?.userName === 'demo';
    private apiUrl = `${environment.apiUrl}/production`;
    private recipeUrl = `${environment.apiUrl}/api/production/boms`;

    private readBoms(): ProductionBom[] {
        try {
            const raw = localStorage.getItem(BOM_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch { /* ignore */ }
        localStorage.setItem(BOM_KEY, JSON.stringify(SEED_BOMS));
        return [...SEED_BOMS];
    }

    private readWorkOrders(): WorkOrder[] {
        try {
            const raw = localStorage.getItem(WO_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch { /* ignore */ }
        localStorage.setItem(WO_KEY, JSON.stringify(SEED_WORK_ORDERS));
        return [...SEED_WORK_ORDERS];
    }

    getBoms(): Observable<ProductionBom[]> {
        if (!this.isDemo()) return this.http.get<ProductionBom[]>(this.recipeUrl);
        return this.http.get<ProductionBom[]>(`${this.apiUrl}/boms`).pipe(
            tap(items => localStorage.setItem(BOM_KEY, JSON.stringify(items))),
            catchError(() => of(this.readBoms()))
        );
    }

    createBom(payload: Omit<ProductionBom, 'id' | 'unitProductionCost'> & { outputProductCode?: string }): Observable<ProductionBom> {
        if (!this.isDemo()) return this.http.post<ProductionBom>(this.recipeUrl, payload);
        const unitProductionCost = Math.round(
            payload.ingredients.reduce((sum, i) => sum + (i.quantityPerUnit * i.unitCost * (1 + i.wastePercent / 100)), 0) * 100
        ) / 100;
        const created: ProductionBom = { ...payload, id: `bom-${Date.now()}`, unitProductionCost };

        return this.http.post<ProductionBom>(`${this.apiUrl}/boms`, created).pipe(
            catchError(() => {
                const next = [created, ...this.readBoms()];
                localStorage.setItem(BOM_KEY, JSON.stringify(next));
                return of(created);
            })
        );
    }

    getWorkOrders(): Observable<WorkOrder[]> {
        if (!this.isDemo()) return this.http.get<WorkOrder[]>(`${environment.apiUrl}/api/production/work-orders`);
        return this.http.get<WorkOrder[]>(`${this.apiUrl}/work-orders`).pipe(
            tap(items => localStorage.setItem(WO_KEY, JSON.stringify(items))),
            catchError(() => of(this.readWorkOrders()))
        );
    }

    getBatches(workOrderId: string): Observable<ProductionBatch[]> {
        return this.http.get<ProductionBatch[]>(`${environment.apiUrl}/api/production/work-orders/${workOrderId}/batches`);
    }

    createWorkOrder(bom: ProductionBom, plannedQty: number, warehouseName: string, assignedTo: string, plannedDate: string, notes?: string): Observable<WorkOrder> {
        if (!this.isDemo()) return this.http.post<WorkOrder>(`${environment.apiUrl}/api/production/work-orders`, {
            bomId: bom.id, plannedQty, warehouseId: warehouseName, assignedTo, plannedDate, notes
        });
        const current = this.readWorkOrders();
        const created: WorkOrder = {
            id: `wo-${Date.now()}`,
            orderNo: `IE-${new Date().getFullYear()}-${String(43 + current.length).padStart(4, '0')}`,
            bomId: bom.id,
            bomCode: bom.code,
            productName: bom.productName,
            plannedQty,
            completedQty: 0,
            unit: bom.outputUnit,
            warehouseName,
            assignedTo,
            plannedDate,
            status: 'Planned',
            estimatedTotalCost: Math.round(bom.unitProductionCost * plannedQty),
            notes
        };

        return this.http.post<WorkOrder>(`${this.apiUrl}/work-orders`, created).pipe(
            catchError(() => {
                const next = [created, ...current];
                localStorage.setItem(WO_KEY, JSON.stringify(next));
                return of(created);
            })
        );
    }

    updateWorkOrderStatus(id: string, status: WorkOrderStatus, batch?: { quantity: number; requestId: string; actualWaste?: Record<string, number> }): Observable<WorkOrder | null> {
        if (!this.isDemo()) return this.http.patch<WorkOrder>(`${environment.apiUrl}/api/production/work-orders/${id}/status`, { status, ...batch });
        return this.http.patch<WorkOrder>(`${this.apiUrl}/work-orders/${id}/status`, { status }).pipe(
            catchError(() => {
                const list = this.readWorkOrders();
                const updated = list.map(wo => wo.id === id ? {
                    ...wo,
                    status,
                    completedQty: status === 'Completed' ? wo.plannedQty : wo.completedQty
                } : wo);
                localStorage.setItem(WO_KEY, JSON.stringify(updated));
                return of(updated.find(wo => wo.id === id) ?? null);
            })
        );
    }
}
