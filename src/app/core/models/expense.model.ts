export type ExpenseStatus = 'Pending' | 'Approved' | 'Paid' | 'Rejected';
export type ExpenseRecurrence = 'OneTime' | 'Monthly' | 'Quarterly' | 'Yearly';

export interface ExpenseRecord {
    id: string;
    expenseNo: string;
    title: string;
    category: string;
    costCenter: string;
    vendorName: string;
    expenseDate: string;
    amountNet: number;
    vatRate: number;
    amountGross: number;
    status: ExpenseStatus;
    recurrence: ExpenseRecurrence;
    paymentMethod: 'Banka' | 'Kasa' | 'Kredi Kartı';
    receiptNo?: string;
    notes?: string;
}
