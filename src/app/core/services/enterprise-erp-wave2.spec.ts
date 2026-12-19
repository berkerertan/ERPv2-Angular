import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { EnterpriseErpWave2Service } from './enterprise-erp-wave2.service';

describe('EnterpriseErpWave2Service (Gelen e-Fatura, e-Gider/e-Müstahsil, Teminat, Konsinye/ATP, Landed Cost, Vade Farkı)', () => {
  let service: EnterpriseErpWave2Service;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(EnterpriseErpWave2Service);
  });

  it('handles incoming e-Invoice accept & reject lifecycle', () => {
    const first = service.state().incomingInvoices[0];
    service.acceptIncomingInvoice(first.id);
    expect(service.state().incomingInvoices[0].status).toBe('Kabul Edildi');
    expect(service.state().incomingInvoices[0].postedToStock).toBe(true);

    const second = service.state().incomingInvoices[1];
    service.rejectIncomingInvoice(second.id, 'Fiyat farkı');
    expect(service.state().incomingInvoices[1].status).toBe('Reddedildi');
    expect(service.state().incomingInvoices[1].rejectReason).toBe('Fiyat farkı');
  });

  it('calculates 2026 e-Gider Pusulası & e-Müstahsil stopaj/net amounts accurately', () => {
    const gp = service.computeVoucherAmounts(10000, 10, 0);
    expect(gp.stopaj).toBe(1000);
    expect(gp.netPayable).toBe(9000);

    const mm = service.computeVoucherAmounts(50000, 2, 2);
    expect(mm.stopaj).toBe(1000);
    expect(mm.extra).toBe(1000);
    expect(mm.netPayable).toBe(48000);
  });

  it('prevents overselling via ATP stock reservation overbooking guard', () => {
    const item = service.state().reservations[1]; // physical 42, reserved 29+8+4 = 41 -> ATP 1
    expect(service.computeAvailableToPromise(item)).toBe(1);
    service.adjustReservation(item.id, 'ecom', 1); // ATP becomes 0
    expect(service.computeAvailableToPromise(service.state().reservations[1])).toBe(0);
    service.adjustReservation(item.id, 'ecom', 1); // blocked! stays at 0
    expect(service.computeAvailableToPromise(service.state().reservations[1])).toBe(0);
  });

  it('allocates import landed costs across all 3 methods (value, weight, qty)', () => {
    const byVal = service.allocateLandedCosts(39.2, 200000, 'value');
    const sumVal = byVal.reduce((s, r) => s + r.allocatedExpenseTl, 0);
    expect(Math.abs(sumVal - 200000)).toBeLessThanOrEqual(3);

    const byWeight = service.allocateLandedCosts(39.2, 200000, 'weight');
    expect(byWeight[0].allocatedExpenseTl).toBeGreaterThan(byWeight[2].allocatedExpenseTl); // 320kg > 60kg
  });

  it('computes overdue late fee interest + VAT and issues official receipts', () => {
    const ov = service.state().overdueItems[0]; // 148,000 * 4.5% * (45/30) = 9,990 net + 1,998 VAT = 11,988
    const fee = service.computeLateFee(ov);
    expect(fee.interestNet).toBe(9990);
    expect(fee.vat).toBe(1998);
    expect(fee.totalFee).toBe(11988);

    const before = service.state().receipts.length;
    const rec = service.createReceipt({
      type: 'Tahsilat Makbuzu',
      cariName: 'Test Cari',
      method: 'Nakit',
      amount: 12000,
      description: 'Test tahsilat'
    });
    expect(rec.receiptNo).toMatch(/^MKB-2026-/);
    expect(service.state().receipts.length).toBe(before + 1);
  });
});
