export type WorkOrderStatus = 'Planned' | 'InProgress' | 'QualityCheck' | 'Completed' | 'Cancelled';

export interface BomIngredient {
    productId?: string;
    sku: string;
    materialName: string;
    quantityPerUnit: number;
    unit: string;
    unitCost: number;
    wastePercent: number;
}

export interface ProductionBom {
    id: string;
    code: string;
    productName: string;
    outputUnit: string;
    estimatedMinutes: number;
    ingredients: BomIngredient[];
    unitProductionCost: number;
    isActive: boolean;
}

export interface WorkOrder {
    id: string;
    orderNo: string;
    bomId: string;
    bomCode: string;
    productName: string;
    plannedQty: number;
    completedQty: number;
    unit: string;
    warehouseName: string;
    assignedTo: string;
    plannedDate: string;
    status: WorkOrderStatus;
    estimatedTotalCost: number;
    notes?: string;
}
