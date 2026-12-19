import { TestBed } from '@angular/core/testing';
import {
  DEFAULT_COST_CENTERS,
  DEFAULT_OVERHEAD_POOLS,
  EnterpriseKatmanService,
  HOLDING_ENTITIES
} from './enterprise-katman.service';

describe('EnterpriseKatmanService (Katman F / G / H)', () => {
  let service: EnterpriseKatmanService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(EnterpriseKatmanService);
  });

  it('H1: Holding konsolidasyonunda grup içi satış/alacak eliminasyonunu ve paralel döviz çevrimini doğru uygular', () => {
    const withElim = service.consolidateHolding(HOLDING_ENTITIES, 1, true);
    const noElim = service.consolidateHolding(HOLDING_ENTITIES, 1, false);
    expect(withElim.eliminatedSales).toBeGreaterThan(0);
    expect(withElim.consolidatedRevenue).toBe(noElim.grossRevenue - withElim.eliminatedSales);
    expect(withElim.consolidatedReceivables).toBeLessThan(noElim.consolidatedReceivables);

    const usd = service.consolidateHolding(HOLDING_ENTITIES, 35.4, true);
    expect(usd.consolidatedRevenue).toBeCloseTo(withElim.consolidatedRevenue / 35.4, 0);
  });

  it('H1: Ortak gider havuzlarını masraf merkezlerine kuruş kaybı olmadan %100 dağıtır', () => {
    const res = service.allocateOverheads(DEFAULT_OVERHEAD_POOLS, DEFAULT_COST_CENTERS);
    expect(res.allocations.length).toBe(DEFAULT_OVERHEAD_POOLS.length);
    const sumCenters = Object.values(res.centerTotals).reduce((s, v) => s + v, 0);
    expect(Math.round(sumCenters)).toBe(res.grandTotal);
  });

  it('F1: GİB UBL-TR 1.2 XML üretimini güvenli kaçışla yapar ve 5 Şematron kuralını doğrular', () => {
    const validDraft = {
      invoiceNo: 'MLT2026000001842',
      ettn: '8c4f1d2e-91b0-4f7a-b2d1-6a5e9c01842a',
      issueDate: '2026-12-19',
      profileId: 'TICARIFATURA' as const,
      invoiceTypeCode: 'SATIS' as const,
      currency: 'TRY' as const,
      supplierVkn: '6140829104',
      supplierName: 'Multifo A.Ş.',
      customerVkn: '3210987654',
      customerName: 'Anadolu <Test> & Dağıtım',
      lineName: 'CNC Pano',
      quantity: 2,
      unitPrice: 10000,
      vatRate: 20
    };
    const checks = service.validateUblDraft(validDraft);
    expect(checks.every(c => c.passed)).toBe(true);

    const xml = service.generateUblTrXml(validDraft);
    expect(xml).toContain('<cbc:CustomizationID>TR1.2</cbc:CustomizationID>');
    expect(xml).toContain('<cbc:PayableAmount currencyID="TRY">24000.00</cbc:PayableAmount>');
    expect(xml).toContain('Anadolu &lt;Test&gt; &amp; Dağıtım');

    const badChecks = service.validateUblDraft({ ...validDraft, invoiceNo: 'BAD', supplierVkn: '123' });
    expect(badChecks.filter(c => !c.passed).length).toBeGreaterThanOrEqual(2);
  });

  it('G1: ZPL-II barkod etiketi, ESC/POS fişi üretir ve offline kuyruğu idempotency ile senkronize eder', () => {
    const zpl = service.generateZplLabel('ELK-325', 'Bakır Kablo', 3290, 'RAF-04');
    expect(zpl.startsWith('^XA')).toBe(true);
    expect(zpl.endsWith('^XZ')).toBe(true);
    expect(zpl).toContain('ELK-325');

    const esc = service.generateEscPosReceipt('Multifo', 'Bakır Kablo', 2, 1000, 20);
    expect(esc).toContain('2400.00 TL');

    const queued = service.enqueueOfflineAction('POS Kasa', 'Test Offline Satış', 500);
    expect(queued.status).toBe('Bekliyor');
    const synced = service.flushOfflineQueue();
    expect(synced).toBeGreaterThanOrEqual(1);
    expect(service.state().offlineQueue.every(i => i.status === 'Senkronize')).toBe(true);
  });

  it('H2: Koşullu fiyatlandırma kural motoru segment/bölge/hacim kurallarını zincirler ve özel alan ekler/siler', () => {
    // VIP Bayi + Marmara + 20 adet × 3200 = 64.000 TL -> 3 kural birden tetiklenmeli:
    // 1) %8 VIP indirim (5120 TL) -> 58880 TL
    // 2) Marmara 10 al 1 bedava -> +2 bedelsiz adet
    // 3) 50.000 TL üzeri 2500 TL sabit indirim -> 56380 TL
    const res = service.evaluatePricingRules({
      segment: 'VIP Bayi',
      region: 'Marmara',
      qty: 20,
      unitPrice: 3200
    });
    expect(res.grossTotal).toBe(64000);
    expect(res.appliedRules.length).toBe(3);
    expect(res.freeUnits).toBe(2);
    expect(res.totalDiscountTry).toBe(5120 + 2500);
    expect(res.netTotal).toBe(56380);

    const added = service.addCustomField({
      entity: 'Ürün Kartı',
      label: 'Garanti Süresi (Ay)',
      type: 'number',
      required: false
    });
    expect(added.key).toBe('garanti_suresi_ay');
    expect(service.state().customFields.some(f => f.id === added.id)).toBe(true);
    service.removeCustomField(added.id);
    expect(service.state().customFields.some(f => f.id === added.id)).toBe(false);
  });
});
