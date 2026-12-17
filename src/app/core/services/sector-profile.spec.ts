import { TestBed } from '@angular/core/testing';
import { SectorProfileService } from './sector-profile.service';
import { SectorStudioService } from './sector-studio.service';

describe('Multifo 12-Sector Modular ERP', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
  });

  it('exposes 12 distinct KOBİ business types plus Full Demo (all) unlocked by default', () => {
    const service = TestBed.inject(SectorProfileService);
    expect(service.sectors.length).toBe(12);
    expect(service.activeSectorId()).toBe('all');
    expect(service.isFullDemo()).toBe(true);
    // In Full Demo mode, every route is enabled
    expect(service.isRouteEnabled('/pos')).toBe(true);
    expect(service.isRouteEnabled('/warehouses')).toBe(true);
    expect(service.isRouteEnabled('/sector-studio')).toBe(true);
    expect(service.isRouteEnabled('/hub/operations')).toBe(true);
  });

  it('filters irrelevant routes when a specific business profile is selected and persists choice', () => {
    const service = TestBed.inject(SectorProfileService);

    service.setSector('hukuk-danismanlik');
    expect(service.isFullDemo()).toBe(false);
    expect(service.activeProfile().customerTerm).toBe('Müvekkil');
    expect(service.isRouteEnabled('/sector-studio')).toBe(true);
    expect(service.isRouteEnabled('/treasury')).toBe(true);
    expect(service.isRouteEnabled('/invoices/efatura')).toBe(true);
    // Law office hides warehouse & POS clutter
    expect(service.isRouteEnabled('/warehouses')).toBe(false);
    expect(service.isRouteEnabled('/pos')).toBe(false);

    // Hardware store enables 3D warehouse, POS, and invoices
    service.setSector('hirdavat-nalbur');
    expect(service.isRouteEnabled('/warehouses')).toBe(true);
    expect(service.isRouteEnabled('/pos')).toBe(true);
    expect(localStorage.getItem('multifo_sector_profile')).toBe('hirdavat-nalbur');

    // Switching back to Full Demo unlocks everything again
    service.setSector('all');
    expect(service.isFullDemo()).toBe(true);
    expect(service.isRouteEnabled('/hub/operations')).toBe(true);
  });

  it('SectorStudioService supports interactive vertical operations across sectors', () => {
    const studio = TestBed.inject(SectorStudioService);

    // Bakkal Veresiye
    const initialCount = studio.state().veresiye.length;
    studio.addVeresiyeCustomer('Test Müşteri', '0555 000 00 00', 'Un & Yağ', 500);
    expect(studio.state().veresiye.length).toBe(initialCount + 1);
    const createdId = studio.state().veresiye[0].id;
    studio.adjustVeresiye(createdId, -200);
    expect(studio.state().veresiye[0].balance).toBe(300);

    // Kafe Masa Adisyonu
    studio.addItemToTable('t2', 'Flat White', 135);
    studio.addItemToTable('t2', 'Flat White', 135);
    const closedTotal = studio.closeCafeTable('t2');
    expect(closedTotal).toBe(270);
    expect(studio.state().cafeTables.find(t => t.id === 't2')?.status).toBe('Boş');

    // Hukuk Bürosu Efor & Avans
    const firstCase = studio.state().legalCases[0];
    const beforeHours = firstCase.hoursLogged;
    studio.logLegalHour(firstCase.id, 2);
    expect(studio.state().legalCases[0].hoursLogged).toBe(beforeHours + 2);

    // E-Ticaret Net Kâr Hesabı
    const net = studio.computeMarketplaceNet({
      id: 'mo-test',
      orderNo: 'TY-1',
      channel: 'Trendyol',
      product: 'Barkod Okuyucu',
      salePrice: 1000,
      costPrice: 500,
      commissionPct: 18,
      shippingCost: 70,
      status: 'Yeni'
    });
    expect(net.commissionAmount).toBe(180);
    expect(net.netProfit).toBe(250);
    expect(net.marginPct).toBe(25);
  });
});
