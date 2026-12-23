/** CariAccount — Backend CariAccountDto + DebtItem + Suggest + Details Response */

/** CariType enum: 1=Buyer, 2=Supplier, 3=Both (backend confirmed) */
export enum CariType {
    Buyer = 1,
    Supplier = 2,
    Both = 3
}

export interface CariAccountContact {
    email?: string | null;
    address?: string | null;
    taxNumber?: string | null;
    taxOffice?: string | null;
    city?: string | null;
    contactPerson?: string | null;
    notes?: string | null;
    phone?: string | null;
}

export interface CariAccount extends CariAccountContact {
    isActive?: boolean;
    id: string;
    code?: string;
    name: string;
    type: CariType;
    riskLimit: number;
    maturityDays: number;
    supplierLeadTimeDays: number;
    currentBalance: number;
}

export interface SupplierPurchaseOverview {
    account: CariAccount;
    page: number;
    hasMore: boolean;
    orders: {
        id: string; orderNo: string; orderDateUtc: string; status: number;
        orderedAmount: number; receivedCost: number; invoiceAdjustment: number; accruedPayable: number;
        hasPendingReceipt: boolean;
    }[];
}

export interface CreateCariAccountRequest extends CariAccountContact {
    code?: string;
    name: string;
    type: CariType;
    riskLimit?: number;
    maturityDays?: number;
    supplierLeadTimeDays?: number;
}

export interface UpdateCariAccountRequest extends CariAccountContact {
    code?: string;
    name?: string;
    type?: CariType;
    riskLimit?: number;
    maturityDays?: number;
    supplierLeadTimeDays?: number;
}

export interface CariAccountSuggestionDto {
    id: string;
    code?: string;
    name?: string;
    type: CariType;
    label?: string;
    subtitle?: string;
}

export interface CariDebtItem {
    id: string;
    cariAccountId: string;
    transactionDate: string;
    materialDescription?: string;
    quantity: number;
    listPrice: number;
    salePrice: number;
    totalAmount: number;
    payment: number;
    remainingBalance: number;
}

export interface CreateCariDebtItemRequest {
    transactionDate: string;
    materialDescription?: string;
    quantity: number;
    listPrice: number;
    salePrice: number;
    totalAmount: number;
    payment: number;
    remainingBalance: number;
}

export interface UpdateCariDebtItemRequest {
    transactionDate: string;
    materialDescription?: string;
    quantity?: number;
    listPrice?: number;
    salePrice?: number;
    totalAmount?: number;
    payment?: number;
    remainingBalance?: number;
}

export interface CariAccountDetailsResponse {
    account: CariAccount;
    items: CariDebtItem[];
}

export interface CariDebtItemImportResult {
    totalRows: number;
    createdCount: number;
    failedCount: number;
    errors?: string[];
}

export interface BuyerDebtItemsBatchImportFileResult {
    fileName?: string;
    cariAccountId?: string;
    cariAccountName?: string;
    cariCreated: boolean;
    totalRows: number;
    createdCount: number;
    failedCount: number;
    errors?: string[];
}

export interface BuyerDebtItemsBatchImportResult {
    totalFiles: number;
    processedFiles: number;
    createdCariCount: number;
    totalRows: number;
    totalCreatedCount: number;
    totalFailedCount: number;
    files?: BuyerDebtItemsBatchImportFileResult[];
}

export interface BuyerBatchImportOptions {
    replaceExisting?: boolean;
    transactionDateColumn?: string;
    materialDescriptionColumn?: string;
    quantityColumn?: string;
    listPriceColumn?: string;
    salePriceColumn?: string;
    totalAmountColumn?: string;
    paymentColumn?: string;
    remainingBalanceColumn?: string;
}

export interface BuyerRiskSummaryItem extends CariAccountContact {
    isActive?: boolean;
    cariAccountId: string;
    cariAccountCode: string;
    cariAccountName: string;
    currentBalance: number;
    riskLimit: number;
    maturityDays: number;
    overdueAmount: number;
    maxOverdueDays: number;
    riskUsageRate: number;
    severity: 'stable' | 'warning' | 'critical';
    phone?: string | null;
    type?: number;
    supplierLeadTimeDays?: number;
}

export interface BuyerRiskSummaryResponse {
    totalBuyerCount: number;
    riskyBuyerCount: number;
    criticalBuyerCount: number;
    totalCurrentBalance: number;
    totalOverdueAmount: number;
    items: BuyerRiskSummaryItem[];
    filteredBuyerCount: number;
    page: number;
    hasMore: boolean;
}

export interface CariCardImportResult {
    totalRows: number;
    createdCount: number;
    updatedCount: number;
    skippedCount: number;
    failedCount: number;
    errors: string[];
}
export interface BuyerActivityOverview {
    account: CariAccount;
    ordersPage: number;
    hasMoreOrders: boolean;
    orders: { id: string; orderNo: string; orderDateUtc: string; status: number; amount: number }[];
    financePage: number;
    hasMoreFinance: boolean;
    finance: { id: string; movementDateUtc: string; type: number; amount: number; description?: string | null; referenceNo?: string | null }[];
    returnsPage: number;
    hasMoreReturns: boolean;
    returns: { id: string; returnNo: string; returnDateUtc: string; status: number; amount: number; balancePosted: boolean }[];
}
export interface CariBalanceReconciliation {
    openItemBalance?: number;
    exchangeDifference?: number;
    cariAccountId: string;
    checkedAtUtc: string;
    recordedBalance: number;
    legacyBalance: number;
    sales: number;
    purchases: number;
    purchaseInvoiceAdjustments: number;
    collections: number;
    payments: number;
    salesReturns: number;
    purchaseReturns: number;
    calculatedBalance: number;
    difference: number;
    unpostedApprovedReturns: number;
}
export interface CariBalanceHistoryOverview {
    cariAccountId: string;
    fromDate: string;
    toDate: string;
    historyAvailableFromUtc: string | null;
    openingBalance: number | null;
    closingBalance: number | null;
    page: number;
    hasMore: boolean;
    entries: {
        id: number;
        recordedAtUtc: string;
        previousBalance: number | null;
        balance: number;
        change: number | null;
    }[];
}