export type WaybillDirection = 'Sales' | 'Purchase' | 'Transfer';
export type WaybillStatus = 'Draft' | 'Dispatched' | 'Delivered' | 'Invoiced' | 'Cancelled';

export interface WaybillItem {
    productName: string;
    sku: string;
    quantity: number;
    unit: string;
    unitPrice: number;
}

export interface Waybill {
    id: string;
    waybillNo: string;
    direction: WaybillDirection;
    status: WaybillStatus;
    cariName: string;
    warehouseName: string;
    dispatchDate: string;
    carrierName: string;
    vehiclePlate: string;
    driverName: string;
    isEWaybill: boolean;
    linkedOrderNo?: string;
    linkedInvoiceNo?: string;
    notes?: string;
    items: WaybillItem[];
    totalAmount: number;
}
