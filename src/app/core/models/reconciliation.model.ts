export type ReconciliationType = 'Balance' | 'BA' | 'BS';
export type ReconciliationStatus = 'Draft' | 'Sent' | 'Confirmed' | 'Disputed';

export interface CariReconciliation {
    id: string;
    period: string; // YYYY-MM
    type: ReconciliationType;
    cariName: string;
    taxNumber: string;
    contactEmail: string;
    contactPhone: string;
    documentCount: number;
    amount: number;
    currency: 'TRY' | 'USD' | 'EUR';
    status: ReconciliationStatus;
    sentAt?: string;
    respondedAt?: string;
    disputeNote?: string;
}
