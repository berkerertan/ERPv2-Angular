export type EmployeeStatus = 'Active' | 'OnLeave' | 'Inactive';
export type AssetStatus = 'Assigned' | 'Returned' | 'Maintenance';

export interface EmployeeRecord {
    id: string;
    employeeCode: string;
    fullName: string;
    department: string;
    title: string;
    phone: string;
    monthlySalary: number;
    remainingLeaveDays: number;
    pendingAdvance: number;
    status: EmployeeStatus;
    branchId?: string;
    branchName?: string;
}

export interface AssetAssignment {
    id: string;
    fixedAssetId?: string;
    employeeId?: string;
    returnedAtUtc?: string | null;
    assetCode: string;
    assetName: string;
    category: 'Bilgisayar' | 'El Terminali' | 'Araç' | 'Telefon' | 'Ekipman';
    serialNo: string;
    assignedTo: string;
    assignedDate: string;
    status: AssetStatus;
}
