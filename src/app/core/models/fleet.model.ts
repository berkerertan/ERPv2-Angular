export type VehicleStatus = 'Active' | 'InService' | 'InspectionDue';

export interface FleetVehicle {
    id: string;
    plate: string;
    model: string;
    driverName: string;
    km: number;
    monthlyFuelCost: number;
    inspectionExpiry: string;
    insuranceExpiry: string;
    lastServiceDate: string;
    status: VehicleStatus;
}
