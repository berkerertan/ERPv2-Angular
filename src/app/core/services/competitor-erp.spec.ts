import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { CompetitorErpService, GIB_TEVKIFAT_CODES } from './competitor-erp.service';

describe('CompetitorErpService (Open Banking, Payment Links, Recurring, FX/Tevkifat, SMMM, Bulk Pricing)', () => {
  let service: CompetitorErpService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(CompetitorErpService);
  });

  it('auto-matches high-confidence Open Banking transactions and syncs new feeds', () => {
    const matched = service.autoMatchHighConfidence(94);
    expect(matched).toBeGreaterThanOrEqual(3);

    const beforeCount = service.state().bankTransactions.length;
    const synced = service.syncNewBankFeed();
    expect(synced.status).toBe('Unmatched');
    expect(service.state().bankTransactions.length).toBe(beforeCount + 1);
  });

  it('creates online payment links and settles them via public checkout (/pay/:code)', () => {
    const link = service.createPaymentLink({
      customer: 'Test Müşteri A.Ş.',
      invoiceNo: 'FTR-2026-9999',
      description: 'Test Tahsilat',
      amount: 15000,
      provider: 'iyzico',
      maxInstallments: 6
    });
    expect(link.code).toMatch(/^PAY-\d{4}$/);
    expect(service.resolvePaymentLink(link.code)?.status).toBe('Created');

    const ok = service.markPaymentLinkPaid(link.code, 3, '4812');
    expect(ok).toBe(true);
    const updated = service.resolvePaymentLink(link.code)!;
    expect(updated.status).toBe('Paid');
    expect(updated.paidInstallments).toBe(3);
    expect(updated.cardLast4).toBe('4812');
  });

  it('runs due recurring invoices and advances template counters', () => {
    const res = service.runDueRecurringInvoices();
    expect(res.count).toBeGreaterThanOrEqual(2);
    expect(res.totalAmount).toBeGreaterThan(0);

    const remainingDue = service.state().recurringTemplates.filter(t => t.active && t.dueToday).length;
    expect(remainingDue).toBe(0);
  });

  it('calculates FX rate differences and GİB KDV Tevkifat accurately', () => {
    const fx = service.state().fxDifferences[0];
    const diff = service.computeFxDifference(fx);
    expect(diff.direction).toBe('Lehine (Gelir)');
    expect(diff.diffTl).toBeCloseTo((fx.paymentRate - fx.invoiceRate) * fx.fxAmount, 1);

    // GİB 601: 4/10 withholding on 100,000 TRY @ 20% VAT -> total VAT 20,000, withheld 8,000, seller VAT 12,000, payable 112,000
    expect(GIB_TEVKIFAT_CODES.length).toBeGreaterThanOrEqual(10);
    const tev = service.calculateTevkifat(100000, 20, 4, 10);
    expect(tev.totalVat).toBe(20000);
    expect(tev.buyerWithheldVat).toBe(8000);
    expect(tev.sellerCollectedVat).toBe(12000);
    expect(tev.payableToSeller).toBe(112000);
  });

  it('applies bulk price updates with psychological rounding and supports 1-click Undo', () => {
    const origPrice = service.state().bulkProducts[0].salePrice;
    const updated = service.applyBulkPriceChange('Tümü', 'percent', 10, '90');
    expect(updated).toBe(service.state().bulkProducts.length);

    const newPrice = service.state().bulkProducts[0].salePrice;
    expect(newPrice).toBeGreaterThan(origPrice);
    expect(Math.round((newPrice % 1) * 100)).toBe(90);

    expect(service.undoLastBulkChange()).toBe(true);
    expect(service.state().bulkProducts[0].salePrice).toBe(origPrice);
  });
});
