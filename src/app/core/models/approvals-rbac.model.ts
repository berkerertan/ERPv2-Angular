export type ApprovalStatus = 'Pending' | 'Approved' | 'Rejected';

export interface ApprovalRequest {
    id: string;
    requestNo: string;
    module: 'Satın Alma' | 'Masraf' | 'Satış İskonto' | 'Personel Avans' | 'Riskli Cari';
    title: string;
    requestedBy: string;
    amount: number;
    ruleReason: string;
    createdAt: string;
    status: ApprovalStatus;
}

export interface RolePermissionRow {
    role: string;
    module: string;
    canView: boolean;
    canCreate: boolean;
    canApprove: boolean;
    canDelete: boolean;
}
