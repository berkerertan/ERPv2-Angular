export type ServiceStage = 'Received' | 'Diagnosing' | 'WaitingPart' | 'Repaired' | 'Delivered';

export interface ServiceTicket {
    id: string;
    ticketNo: string;
    customerName: string;
    phone: string;
    productName: string;
    serialNo: string;
    underWarranty: boolean;
    warrantyExpiry: string;
    issueDescription: string;
    technicianName: string;
    receivedDate: string;
    partsCost: number;
    laborCost: number;
    stage: ServiceStage;
}
