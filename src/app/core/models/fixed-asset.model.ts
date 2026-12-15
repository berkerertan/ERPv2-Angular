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
    nextDepreciationPeriod?: number | null;
    depreciationHistory?: { period: number; amount: number; createdAtUtc: string; journalEntryId?: string | null }[];
    location: string;
    status: 'Active' | 'Disposed';
}
