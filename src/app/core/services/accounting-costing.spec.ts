import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { AccountingCostingService, CostingMovement } from './accounting-costing.service';

describe('AccountingCostingService (Paket A — FIFO/MWA/Periodic COST, 7-Step Invoice Tax, TDHP Ledger & TMS 29)', () => {
  let service: AccountingCostingService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(AccountingCostingService);
  });

  it('computes exact chronological FIFO, Moving Weighted Average, and Periodic Average COGS & Ending Inventory', () => {
    const movs: CostingMovement[] = [
      { id: '1', date: '2026-01-01', docNo: 'A1', type: 'IN', qty: 10, unitCost: 100, note: 'Batch 1' },
      { id: '2', date: '2026-01-05', docNo: 'A2', type: 'IN', qty: 10, unitCost: 200, note: 'Batch 2' },
      { id: '3', date: '2026-01-10', docNo: 'S1', type: 'OUT', qty: 15, unitSalePrice: 300, note: 'Sale 1' }
    ];
    const res = service.runCostingEngine(movs);
    // FIFO: 10*100 + 5*200 = 2000 COGS; ending 5*200 = 1000
    expect(res.fifoCogs).toBe(2000);
    expect(res.fifoEndingInventory).toBe(1000);
    // Moving Avg: avg cost before sale = (1000+2000)/20 = 150 -> COGS = 15*150 = 2250; ending = 5*150 = 750
    expect(res.mwaCogs).toBe(2250);
    expect(res.mwaEndingInventory).toBe(750);
    expect(res.endingQty).toBe(5);
    expect(res.hasNegativeStock).toBe(false);
  });

  it('computes cascading 3-tier discounts, ÖTV inside KDV base, İhraç Kayıtlı, and Özel Matrah accurately', () => {
    // 1000 * (1-0.1) * (1-0.1) = 810 -> ÖTV 10% = 81 -> KDV base = 891 -> KDV 20% = 178.20 -> Grand = 1069.20
    const std = service.calculateAdvancedInvoice(
      [{ id: '1', name: 'Test', qty: 1, unitPrice: 1000, d1: 10, d2: 10, d3: 0, otvPct: 10, vatPct: 20, isFreeGoods: false }],
      { generalDiscountPct: 0, freightExpenseTl: 0, scenario: 'STANDARD' }
    );
    expect(std.netMerchandiseTotal).toBe(810);
    expect(std.otvTotal).toBe(81);
    expect(std.vatBaseTotal).toBe(891);
    expect(std.calculatedVatTotal).toBe(178.2);
    expect(std.grandPayableTotal).toBe(1069.2);

    // İhraç Kayıtlı: KDV calculated (200) but deferred (not collected!) -> grand payable = 1000
    const expReg = service.calculateAdvancedInvoice(
      [{ id: '1', name: 'Export', qty: 1, unitPrice: 1000, d1: 0, d2: 0, d3: 0, otvPct: 0, vatPct: 20, isFreeGoods: false }],
      { generalDiscountPct: 0, freightExpenseTl: 0, scenario: 'IHRAC_KAYITLI' }
    );
    expect(expReg.calculatedVatTotal).toBe(200);
    expect(expReg.deferredVatTotal).toBe(200);
    expect(expReg.grandPayableTotal).toBe(1000);

    // Özel Matrah (2nd hand car): Sale 1000, Buy 800 -> KDV only on 200 * 20% = 40 -> Grand = 1040
    const special = service.calculateAdvancedInvoice(
      [{ id: '1', name: '2. El', qty: 1, unitPrice: 1000, buyCostForSpecialBase: 800, d1: 0, d2: 0, d3: 0, otvPct: 0, vatPct: 20, isFreeGoods: false }],
      { generalDiscountPct: 0, freightExpenseTl: 0, scenario: 'OZEL_MATRAH' }
    );
    expect(special.vatBaseTotal).toBe(200);
    expect(special.calculatedVatTotal).toBe(40);
    expect(special.grandPayableTotal).toBe(1040);
  });

  it('enforces Debit = Credit lock on Journal Vouchers and computes TMS 29 Inflation & TCMB FX Valuation', () => {
    const unbalanced = service.postJournalVoucher({
      date: '2026-12-19',
      voucherType: 'Mahsup',
      description: 'Dengesiz',
      lines: [
        { accountCode: '100', accountName: '100 Kasa', debit: 1000, credit: 0 },
        { accountCode: '120', accountName: '120 Alıcılar', debit: 0, credit: 900 }
      ]
    });
    expect(unbalanced.ok).toBe(false);

    const v7a = service.generate7AClosingVoucher(50000);
    expect(v7a.totalDebit).toBe(100000);
    expect(v7a.totalCredit).toBe(100000);

    const inf = service.computeInflationAdjustment();
    expect(inf.totalAssetIncrease).toBeGreaterThan(0);
    expect(inf.totalEquityIncrease).toBeGreaterThan(0);

    const fx = service.computePeriodEndFxValuation();
    expect(fx.totalGain646).toBeGreaterThan(0);
    expect(fx.totalLoss656).toBeGreaterThan(0);
  });
});
