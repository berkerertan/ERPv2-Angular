export interface MarginInput {
    purchaseCostNet: number;
    vatRatePct: number;
    salePriceGross: number;
    marketplaceCommissionPct: number;
    posFeePct: number;
    shippingCost: number;
    packagingCost: number;
    returnAllowancePct: number;
}

export interface MarginResult {
    salePriceNet: number;
    vatCollected: number;
    vatPaid: number;
    netVatPayable: number;
    commissionFee: number;
    posFee: number;
    returnProvision: number;
    totalVariableCosts: number;
    netProfit: number;
    netMarginPct: number;
    roiPct: number;
    breakEvenSaleGross: number;
}

export function calculateUnitMargin(input: MarginInput): MarginResult {
    const gross = Math.max(0, Number(input.salePriceGross) || 0);
    const vatFactor = 1 + Math.max(0, Number(input.vatRatePct) || 0) / 100;
    const salePriceNet = Number((gross / vatFactor).toFixed(2));
    const vatCollected = Number((gross - salePriceNet).toFixed(2));
    const purchaseNet = Math.max(0, Number(input.purchaseCostNet) || 0);
    const vatPaid = Number((purchaseNet * (vatFactor - 1)).toFixed(2));
    const netVatPayable = Math.max(0, Number((vatCollected - vatPaid).toFixed(2)));

    const commissionFee = Number(((gross * Math.max(0, input.marketplaceCommissionPct)) / 100).toFixed(2));
    const posFee = Number(((gross * Math.max(0, input.posFeePct)) / 100).toFixed(2));
    const returnProvision = Number(((gross * Math.max(0, input.returnAllowancePct)) / 100).toFixed(2));
    const fixedCosts = Math.max(0, input.shippingCost) + Math.max(0, input.packagingCost);

    const totalVariableCosts = Number((purchaseNet + commissionFee + posFee + returnProvision + fixedCosts).toFixed(2));
    const netProfit = Number((salePriceNet - totalVariableCosts).toFixed(2));
    const netMarginPct = salePriceNet > 0 ? Number(((netProfit / salePriceNet) * 100).toFixed(2)) : 0;
    const roiPct = purchaseNet > 0 ? Number(((netProfit / purchaseNet) * 100).toFixed(2)) : 0;

    // Solve gross for netProfit === 0: gross/vatFactor - gross*(comm+pos+ret)/100 = purchaseNet + fixedCosts
    const pctDrain = (Math.max(0, input.marketplaceCommissionPct) + Math.max(0, input.posFeePct) + Math.max(0, input.returnAllowancePct)) / 100;
    const netCoeff = (1 / vatFactor) - pctDrain;
    const breakEvenSaleGross = netCoeff > 0.01 ? Number(((purchaseNet + fixedCosts) / netCoeff).toFixed(2)) : 0;

    return {
        salePriceNet,
        vatCollected,
        vatPaid,
        netVatPayable,
        commissionFee,
        posFee,
        returnProvision,
        totalVariableCosts,
        netProfit,
        netMarginPct,
        roiPct,
        breakEvenSaleGross
    };
}

export function suggestPriceForTargetMargin(input: Omit<MarginInput, 'salePriceGross'>, targetNetMarginPct: number): number {
    const vatFactor = 1 + Math.max(0, Number(input.vatRatePct) || 0) / 100;
    const pctDrain = (Math.max(0, input.marketplaceCommissionPct) + Math.max(0, input.posFeePct) + Math.max(0, input.returnAllowancePct)) / 100;
    const targetM = Math.max(0, Math.min(80, Number(targetNetMarginPct) || 0)) / 100;
    const denom = ((1 - targetM) / vatFactor) - pctDrain;
    if (denom <= 0.02) return 0;
    const baseCost = Math.max(0, input.purchaseCostNet) + Math.max(0, input.shippingCost) + Math.max(0, input.packagingCost);
    return Number((baseCost / denom).toFixed(2));
}
