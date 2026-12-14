export type DealStage = 'Lead' | 'Contacted' | 'Proposal' | 'Negotiation' | 'Won' | 'Lost';

export interface CrmDeal {
    id: string;
    dealCode: string;
    title: string;
    companyName: string;
    contactPerson: string;
    phone: string;
    stage: DealStage;
    value: number;
    probability: number; // 0-100
    ownerName: string;
    expectedCloseDate: string;
    source: 'Referans' | 'Web Sitesi' | 'Saha Satış' | 'Pazaryeri' | 'Fuar';
    nextAction?: string;
}
