export type MarketplaceChannel = 'Trendyol' | 'Hepsiburada' | 'N11' | 'Amazon' | 'Web';
export type MarketplaceOrderStatus = 'New' | 'Preparing' | 'Shipped' | 'Delivered' | 'ReturnRequested';
export type ReturnStatus = 'Pending' | 'Approved' | 'Refunded' | 'Rejected';

export interface MarketplaceOrder {
    id: string;
    orderNo: string;
    channel: MarketplaceChannel;
    customerName: string;
    orderDate: string;
    itemCount: number;
    grossAmount: number;
    commissionRate: number;
    netPayout: number;
    cargoCompany: string;
    trackingCode: string;
    status: MarketplaceOrderStatus;
    invoiceCreated: boolean;
}

export interface ReturnRequest {
    id: string;
    returnNo: string;
    orderNo: string;
    channel: MarketplaceChannel;
    customerName: string;
    productName: string;
    reason: string;
    refundAmount: number;
    requestDate: string;
    status: ReturnStatus;
    stockRestored: boolean;
    expenseVoucherNo?: string; // e-Gider Pusulası No
}
