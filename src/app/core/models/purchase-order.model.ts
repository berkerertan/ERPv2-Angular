/** PurchaseOrder — Backend PurchaseOrderDto + Items + Create/Update Requests */

import { OrderStatus } from './sales-order.model';
import { InvoiceType } from './invoice.model';

export interface PurchaseOrder {
    id: string;
    orderNo?: string;
    supplierCariAccountId: string;
    warehouseId: string;
    status: OrderStatus;
    receiveSeparately?: boolean;
    hasPendingReceipt?: boolean;
    orderDateUtc: string;
    createdAtUtc: string;
    approvedAtUtc?: string | null;
    approvedByUserName?: string | null;
    cancelledAtUtc?: string | null;
    cancelledByUserName?: string | null;
    cancellationReason?: string | null;
    totalAmount: number;
    items?: PurchaseOrderItemDto[];
}

export interface PurchaseOrderItemDto {
    productId: string;
    quantity: number;
    unitPrice: number;
}

export interface PurchaseReceiptProgress {
    receiveSeparately: boolean;
    lots?: { id: string; productId: string; lotNo: string; expiryDate?: string }[];
    locations?: { id: string; code: string; name: string }[];
    orderInvoiceNumber?: string | null;
    orderInvoice?: PurchaseReceiptInvoice | null;
    lines: { orderLineId: string; productId: string; ordered: number; received: number }[];
    history?: {
        id: string;
        receivedAtUtc: string;
        reversedAtUtc?: string | null;
        receivedByUserName?: string | null;
        reversedByUserName?: string | null;
        invoiceNumber?: string | null;
        invoice?: PurchaseReceiptInvoice | null;
        lines: { orderLineId: string; productId: string; quantity: number; unitPrice: number; lotNo?: string; locationCode?: string }[];
    }[];
}

export interface PurchaseReceiptInvoice {
    id: string;
    invoiceNumber: string;
    invoiceType: InvoiceType;
}

export interface UninvoicedReceiptOrder {
    orderId: string;
    pendingReceiptCount: number;
    oldestReceiptAtUtc: string;
    pendingNetAmount: number;
}

export interface PurchaseReceiptRequest {
    requestId: string;
    lines: { orderLineId: string; quantity: number; lotId?: string; locationId?: string }[];
}

export interface CreatePurchaseOrderRequest {
    orderNo: string;
    supplierCariAccountId: string;
    warehouseId: string;
    items: CreatePurchaseOrderItemRequest[];
}

export interface CreatePurchaseOrderItemRequest {
    productId: string;
    quantity: number;
    unitPrice: number;
}

export interface UpdatePurchaseOrderRequest {
    orderNo?: string;
    supplierCariAccountId?: string;
    warehouseId?: string;
    items?: UpdatePurchaseOrderItemRequest[];
}

export interface UpdatePurchaseOrderItemRequest {
    productId: string;
    quantity: number;
    unitPrice: number;
}

export interface PurchaseRecommendationSummary {
    totalItems: number;
    criticalItems: number;
    totalRecommendedQuantity: number;
    totalEstimatedCost: number;
}

export interface PurchaseRecommendationSupplierGroup {
    supplierCariAccountId?: string | null;
    supplierName: string;
    supplierLeadTimeDays: number;
    itemCount: number;
    totalRecommendedQuantity: number;
    totalEstimatedCost: number;
}

export interface PurchaseRecommendationItem {
    productId: string;
    productCode: string;
    productName: string;
    barcode: string;
    unit: string;
    suggestedSupplierCariAccountId?: string | null;
    suggestedSupplierName?: string | null;
    onHandQuantity: number;
    incomingDraftQuantity: number;
    availableQuantity: number;
    averageDailySales: number;
    daysOfCover: number;
    supplierLeadTimeDays: number;
    planningDays: number;
    criticalStockLevel: number;
    minimumStockLevel: number;
    maximumStockLevel?: number | null;
    targetStockLevel: number;
    recommendedOrderQuantity: number;
    suggestedUnitPrice: number;
    estimatedCost: number;
    isCritical: boolean;
    recommendationReason: string;
}

export interface PurchaseRecommendationResponse {
    warehouseId: string;
    supplierCariAccountId?: string | null;
    analysisDays: number;
    coverageDays: number;
    summary: PurchaseRecommendationSummary;
    supplierGroups: PurchaseRecommendationSupplierGroup[];
    items: PurchaseRecommendationItem[];
}

export interface PurchaseRecommendationHistoryListItem {
    id: string;
    warehouseId: string;
    warehouseName: string;
    supplierCariAccountId?: string | null;
    supplierName?: string | null;
    analysisDays: number;
    coverageDays: number;
    maxItems: number;
    criticalOnly: boolean;
    totalItems: number;
    criticalItems: number;
    totalRecommendedQuantity: number;
    totalEstimatedCost: number;
    createdByUserName?: string | null;
    createdAtUtc: string;
}

export interface PurchaseRecommendationHistoryDetail {
    id: string;
    warehouseId: string;
    warehouseName: string;
    supplierCariAccountId?: string | null;
    supplierName?: string | null;
    analysisDays: number;
    coverageDays: number;
    maxItems: number;
    criticalOnly: boolean;
    createdByUserName?: string | null;
    createdAtUtc: string;
    summary: PurchaseRecommendationSummary;
    supplierGroups: PurchaseRecommendationSupplierGroup[];
    items: PurchaseRecommendationItem[];
}
