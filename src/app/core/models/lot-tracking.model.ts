export type LotStatus = 'Active' | 'ExpiringSoon' | 'Expired' | 'Quarantine' | 'Depleted';

export interface LotBatch {
    id: string;
    lotNo: string;
    serialRange: string;
    sku: string;
    productName: string;
    warehouseName: string;
    shelfCode: string;
    quantity: number;
    unit: string;
    productionDate: string;
    expiryDate: string;
    status: LotStatus;
}

export interface ProductVariantRow {
    id: string;
    parentProduct: string;
    variantSku: string;
    color: string;
    size: string;
    stockQty: number;
    price: number;
    barcode: string;
}
