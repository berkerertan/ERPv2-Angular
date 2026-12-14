export interface PriceList {
    id: string;
    code: string;
    name: string;
    segment: 'Toptan Bayi' | 'Perakende' | 'VIP Kurumsal' | 'İhracat';
    currency: 'TRY' | 'USD' | 'EUR';
    discountPercent: number;
    productCount: number;
    validUntil: string;
    isActive: boolean;
}

export interface CampaignRule {
    id: string;
    name: string;
    ruleType: 'MinBasketDiscount' | 'BuyXGetY' | 'CategoryDiscount';
    conditionText: string;
    discountLabel: string;
    validRange: string;
    usageCount: number;
    isActive: boolean;
}
