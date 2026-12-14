export type DepreciationMethod = 'StraightLine' | 'DecliningBalance';

export interface FixedAsset {
    id: string;
    assetNo: string;
    name: string;
    category: 'Makine & Teçhizat' | 'Taşıtlar' | 'Demirbaş & IT' | 'Depo Altyapı';
    purchaseDate: string;
    purchaseCost: number;
    usefulLifeYears: number;
    method: DepreciationMethod;
    accumulatedDepreciation: number;
    location: string;
    status: 'Active' | 'Disposed';
}
