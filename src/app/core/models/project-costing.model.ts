export type ProjectStatus = 'Planned' | 'Active' | 'OnHold' | 'Completed';

export interface ErpProject {
    id: string;
    projectCode: string;
    name: string;
    customerName: string;
    managerName: string;
    startDate: string;
    dueDate: string;
    contractValue: number;
    materialCost: number;
    laborAndExpenseCost: number;
    progressPct: number;
    status: ProjectStatus;
}
