export type BudgetKind = 'RevenueTarget' | 'ExpenseBudget';

export interface BudgetTarget {
    id: string;
    period: string; // 2026-12 or 2026-Q4
    title: string;
    department: string;
    kind: BudgetKind;
    plannedAmount: number;
    actualAmount: number;
    ownerName: string;
}
