export type ContractStatus = 'Active' | 'ExpiringSoon' | 'Expired' | 'Renewed';
export type BillingCycle = 'Monthly' | 'Quarterly' | 'Yearly';

export interface CustomerContract {
    id: string;
    contractNo: string;
    title: string;
    cariName: string;
    billingCycle: BillingCycle;
    amountPerPeriod: number;
    startDate: string;
    endDate: string;
    autoRenew: boolean;
    lastInvoicedDate?: string;
    status: ContractStatus;
}
