import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { PayrollBordroAssetService } from './payroll-bordro-asset.service';

describe('PayrollBordroAssetService (Paket B — 12-Month SGK Payroll, Official Check Bordro & Kıst Amortisman)', () => {
  let service: PayrollBordroAssetService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(PayrollBordroAssetService);
  });

  it('simulates 12-month Turkish progressive income tax brackets & 7349 min-wage exemption (Gross->Net & Net->Gross)', () => {
    const opts = { minWageGross: 33000, apply5510Incentive: true, includeBes3Pct: false, overtimeHours: 0 };
    const rows = service.simulate12MonthGrossToNet(90000, opts);
    expect(rows.length).toBe(12);
    // Cumulative tax bracket must climb from 15% in January to 27% by December
    expect(rows[0].effectiveBracketPct).toBe(15);
    expect(rows[11].effectiveBracketPct).toBeGreaterThanOrEqual(27);
    expect(rows[11].netSalary).toBeLessThan(rows[0].netSalary);
    expect(rows[0].minWageTaxExempt).toBeGreaterThan(0);

    // Reverse solver: Net -> Gross must deliver target net within +-1 TRY every month!
    const solved = service.solve12MonthNetToGross(55000, opts);
    for (const m of solved) {
      expect(Math.abs(m.netSalary - 55000)).toBeLessThan(1.5);
    }
    expect(solved[11].totalGross).toBeGreaterThan(solved[0].totalGross);
  });

  it('issues official multi-check bordros and computes factoring with 5% BSMV accurately', () => {
    const bordro = service.issueCheckBordro(['chk-1', 'chk-2'], '03 Bankaya Tahsile Çıkış', 'Garanti Tahsil');
    expect(bordro).toBeTruthy();
    expect(bordro!.checkCount).toBe(2);
    expect(bordro!.totalAmount).toBe(305000);
    expect(service.state().checks[0].status).toBe('Bankada Tahsilde');

    const fact = service.calculateFactoringDiscount(100000, 73, 50, 1);
    // Interest = 100000 * 0.50 * (73/365) = 10000; Comm = 1000; BSMV 5% = 550; Total = 11550; Net = 88450
    expect(fact.interestCost).toBe(10000);
    expect(fact.commissionCost).toBe(1000);
    expect(fact.bsmv5Pct).toBe(550);
    expect(fact.netCashReceived).toBe(88450);
  });

  it('computes VUK m.320 Kıst Amortisman carrying unallocated Year-1 amount into the final year + 549 Renewal Fund', () => {
    // 1,200,000 TRY over 5 years Normal = 240,000/yr. Bought in October (month 10 -> 3 months active: 3/12 * 240,000 = 60,000).
    // Deferred 180,000 added to Year 5 -> Year 5 = 240,000 + 180,000 = 420,000! Total accumulated = 1,200,000!
    const sched = service.calculateKistDepreciationSchedule(1200000, 5, 10, 'Normal', true);
    expect(sched.length).toBe(5);
    expect(sched[0].annualDepreciation).toBe(60000);
    expect(sched[4].annualDepreciation).toBe(420000);
    expect(sched[4].accumulatedDep).toBe(1200000);
    expect(sched[4].endingNet).toBe(0);

    const sale = service.calculateAssetSaleAnd549Fund(1000000, 600000, 700000);
    expect(sale.netBookValue).toBe(400000);
    expect(sale.gainOrLoss).toBe(300000);
    expect(sale.deferredTaxVia549).toBe(75000);
  });
});
