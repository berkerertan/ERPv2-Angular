import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { SectorProfileService } from './sector-profile.service';
import { SectorStudioService } from './sector-studio.service';
import { SectorPainkillersService } from './sector-painkillers.service';
import { ErpCopilotService, classifyCopilotIntent } from './erp-copilot.service';
import { SectorTeamRolesService } from './sector-team-roles.service';

describe('Multifo 12-Sector Modular ERP & Deep Operations', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient()]
    });
  });

  it('exposes 12 distinct KOBİ business types plus Full Demo (all) unlocked by default', () => {
    const service = TestBed.inject(SectorProfileService);
    expect(service.sectors.length).toBe(12);
    expect(service.activeSectorId()).toBe('all');
    expect(service.isFullDemo()).toBe(true);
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
    expect(service.isRouteEnabled('/warehouses')).toBe(false);
    expect(service.isRouteEnabled('/pos')).toBe(false);

    service.setSector('hirdavat-nalbur');
    expect(service.isRouteEnabled('/warehouses')).toBe(true);
    expect(service.isRouteEnabled('/pos')).toBe(true);
    expect(localStorage.getItem('multifo_sector_profile')).toBe('hirdavat-nalbur');

    service.setSector('all');
    expect(service.isFullDemo()).toBe(true);
    expect(service.isRouteEnabled('/hub/operations')).toBe(true);
  });

  it('supports Bakkal/Market EAN-13 scale barcode decoding, veresiye credit limit & SKT waste write-off', () => {
    const studio = TestBed.inject(SectorStudioService);

    const decoded = studio.decodeEan13ScaleBarcode('2800102006504');
    expect(decoded.valid).toBe(true);
    expect(decoded.pluCode).toBe('00102');
    expect(decoded.weightKg).toBe(0.65);
    expect(decoded.totalPrice).toBeCloseTo(250.25, 2);

    expect(studio.decodeEan13ScaleBarcode('12345').valid).toBe(false);

    studio.addVeresiyeCustomer('Test Müşteri', '0555 000 00 00', 'Un & Yağ', 500, 1000);
    const createdId = studio.state().veresiye[0].id;
    studio.adjustVeresiye(createdId, -200);
    expect(studio.state().veresiye[0].balance).toBe(300);
    studio.clearVeresiye(createdId);
    expect(studio.state().veresiye[0].balance).toBe(0);

    studio.writeOffSktWaste('s1');
    expect(studio.state().sktAlerts.find(a => a.id === 's1')?.writtenOff).toBe(true);
  });

  it('supports Hukuk e-SMM withholding/KDV calculation, Oto checklist & OEM part injection', () => {
    const studio = TestBed.inject(SectorStudioService);

    // Corporate client: 20% withholding + 20% VAT -> collectible == gross
    const corp = studio.calculateEsmm(10000, true);
    expect(corp.withholdingTax).toBe(2000);
    expect(corp.netBeforeVat).toBe(8000);
    expect(corp.vatAmount).toBe(2000);
    expect(corp.totalCollectible).toBe(10000);

    // Individual client: 0% withholding + 20% VAT -> collectible == 12000
    const indiv = studio.calculateEsmm(10000, false);
    expect(indiv.withholdingTax).toBe(0);
    expect(indiv.totalCollectible).toBe(12000);

    // Oto checklist toggle + OEM part cost addition
    const jobBefore = studio.state().autoJobs[0];
    const yagBefore = jobBefore.checklist.yag;
    studio.toggleAutoChecklist(jobBefore.id, 'yag');
    expect(studio.state().autoJobs[0].checklist.yag).toBe(!yagBefore);

    const partsBefore = studio.state().autoJobs[0].partsCost;
    studio.addPartToAutoJob(jobBefore.id, 'Bosch Balata', 1890);
    expect(studio.state().autoJobs[0].partsCost).toBe(partsBefore + 1890);
  });

  it('supports Kafe KDS & table transfer, Klinik renewal, Tekstil voucher, Toptan pallets, Üretim QC & E-Ticaret desi/returns', () => {
    const studio = TestBed.inject(SectorStudioService);

    // Kafe KDS & transfer
    studio.addItemToTable('t2', 'Flat White', 135);
    expect(studio.state().kitchenOrders[0].tableName).toBe('Masa 02');
    expect(studio.transferCafeTable('t2', 't5')).toBe(true);
    expect(studio.state().cafeTables.find(t => t.id === 't2')?.status).toBe('Boş');
    expect(studio.state().cafeTables.find(t => t.id === 't5')?.items.length).toBe(1);
    expect(studio.closeCafeTable('t5')).toBe(135);

    // Klinik package renewal
    const beforeSess = studio.state().appointments[0].remainingSessions;
    studio.renewPackageSessions(studio.state().appointments[0].id, 6);
    expect(studio.state().appointments[0].remainingSessions).toBe(beforeSess + 6);

    // Tekstil gift voucher
    const voucher = studio.createGiftVoucher('Deniz A.', 1250);
    expect(voucher?.code.startsWith('MLF-')).toBe(true);
    studio.toggleVoucherUsed(voucher!.id);
    expect(studio.state().giftVouchers.find(v => v.id === voucher!.id)?.used).toBe(true);

    // Toptan cash collection & pallet deposit return
    const route = studio.state().wholesaleRoutes[0];
    const cashBefore = route.collectedCash;
    const palletsBefore = route.palletDepositCount;
    studio.recordWholesaleCollection(route.id, 15000, 'cash');
    studio.returnWholesalePallets(route.id, 4);
    expect(studio.state().wholesaleRoutes[0].collectedCash).toBe(cashBefore + 15000);
    expect(studio.state().wholesaleRoutes[0].palletDepositCount).toBe(palletsBefore - 4);

    // Üretim QC status cycle
    const job = studio.state().workshopJobs[0];
    studio.cycleWorkshopQc(job.id);
    expect(studio.state().workshopJobs[0].qcStatus).toBe('Geçti');

    // E-Ticaret desi comparison & return shipping loss
    const desi = studio.compareShippingDesi(30, 30, 30); // 27000 / 3000 = 9 desi
    expect(desi.desi).toBe(9);
    expect(desi.quotes.some(q => q.cheapest)).toBe(true);

    const retLoss = studio.computeMarketplaceNet({
      id: 'r1', orderNo: 'TY-R', channel: 'Trendyol', product: 'Test', sku: 'T1', shelf: 'A1',
      salePrice: 500, costPrice: 250, commissionPct: 18, shippingCost: 80, status: 'İade'
    });
    expect(retLoss.netProfit).toBe(-160);
  });

  it('SectorPainkillersService handles Z-report diff, hardware loss radar, UYAP verify, double-booking guard, subcontracting & buffer stock', () => {
    const pk = TestBed.inject(SectorPainkillersService);
    const studio = TestBed.inject(SectorStudioService);

    // 1. Bakkal Z-report with meal cards
    const zr = pk.closeZReport(50000, 20000, 20000, 6000, 3500);
    expect(zr.diff).toBe(-500);

    // 2. Hırdavat supplier hike -> below-cost detection & 1-click auto-fix
    pk.applySupplierHike('Kablo', 20);
    const fixedCount = pk.autoFixHardwareLossPrices();
    expect(fixedCount).toBeGreaterThan(0);

    // 5. Hukuk UYAP manual verify + execution collection distribution
    pk.toggleUyapVerification('uy1');
    expect(pk.state().uyapChecks.find(u => u.id === 'uy1')?.manuallyVerifiedOnUyap).toBe(true);
    const dist = pk.distributeExecutionCollection(110000, 10000, 10);
    expect(dist.attorneyFee).toBe(10000);
    expect(dist.vat).toBe(2000);
    expect(dist.clientNet).toBe(88000);

    // 7. Klinik double-booking conflict guard
    expect(pk.hasSpecialistSlotConflict(studio.state().appointments, 'Uzm. Elif Korkmaz', '10:30')).toBe(true);
    expect(pk.hasSpecialistSlotConflict(studio.state().appointments, 'Uzm. Elif Korkmaz', '17:30')).toBe(false);

    // 11. Üretim subcontractor return & scrap
    const subBefore = pk.state().subcontractStocks[0].returnedGoodQty;
    pk.receiveSubcontractReturn('sc1', 2, 1);
    expect(pk.state().subcontractStocks[0].returnedGoodQty).toBe(subBefore + 2);

    // 12. E-Ticaret payout discrepancy & buffer stock
    const aud = pk.computePayoutDiscrepancy(pk.state().payoutAudits[0]);
    expect(aud.expectedPayout).toBe(106250);
    expect(aud.discrepancy).toBe(-850);
    pk.adjustBufferStock('bf1', 1);
    expect(pk.state().bufferRules.find(b => b.id === 'bf1')?.bufferQty).toBe(3);
  });

  it('connects POS Veresiye sales, e-Fatura bridge drafts, and Sector-Aware AI Copilot anomaly radar', () => {
    const studio = TestBed.inject(SectorStudioService);
    const pk = TestBed.inject(SectorPainkillersService);
    const sector = TestBed.inject(SectorProfileService);
    const copilot = TestBed.inject(ErpCopilotService);

    // POS Veresiye -> Bakkal Veresiye Defteri live sync
    const existingBalance = studio.state().veresiye.find(v => v.customer === 'Ayşe Karahan')!.balance;
    studio.recordPosVeresiyeSale('Ayşe Karahan', '2x Ekmek, 1x Süt', 145);
    expect(studio.state().veresiye.find(v => v.customer === 'Ayşe Karahan')!.balance).toBe(existingBalance + 145);

    // Core ERP e-Fatura bridge draft lifecycle
    pk.queueErpBridgeDraft({
      sourceSector: 'Hırdavat & Nalbur',
      target: 'efatura',
      customer: 'Kaya İnşaat A.Ş.',
      description: 'IRS-2026-4412 — Kartal Şantiye',
      amount: 34800
    });
    expect(pk.peekErpBridgeDraft('efatura')?.amount).toBe(34800);
    expect(pk.peekErpBridgeDraft('pos')).toBeNull();
    pk.clearErpBridgeDraft();
    expect(pk.peekErpBridgeDraft('efatura')).toBeNull();

    // Sector-aware AI Copilot intent & live anomaly alerts
    expect(classifyCopilotIntent('Sektörümdeki canlı anomali ve UYAP kesin süre riskleri')).toBe('sector_anomalies');
    sector.setSector('all');
    const allAlerts = copilot.getSectorAnomalyAlerts();
    expect(allAlerts.length).toBeGreaterThanOrEqual(5);

    sector.setSector('hukuk-danismanlik');
    const legalAlerts = copilot.getSectorAnomalyAlerts();
    expect(legalAlerts.some(a => a.id === 'sec-uyap')).toBe(true);
  });

  it('supports 4-step guided workspace setup with custom module toggles, onboarding checklist & Full Demo reset', () => {
    const sector = TestBed.inject(SectorProfileService);

    // Complete guided setup for a law office with ONLY cari, finance, einvoice enabled
    sector.completeWorkspaceSetup('hukuk-danismanlik', {
      companyName: 'Kaya & Ortakları Hukuk',
      city: 'Ankara',
      branchCount: 2,
      teamSize: '6-20',
      defaultVatRate: 20,
      currency: 'TRY',
      enabledModules: ['cari', 'finance', 'einvoice']
    });

    expect(sector.workspaceConfig().setupCompleted).toBe(true);
    expect(sector.workspaceConfig().companyName).toBe('Kaya & Ortakları Hukuk');
    expect(sector.isRouteEnabled('/treasury')).toBe(true);
    expect(sector.isRouteEnabled('/invoices/efatura')).toBe(true);
    expect(sector.isRouteEnabled('/sector-studio')).toBe(true);
    // Disabled modules are cleanly hidden
    expect(sector.isRouteEnabled('/pos')).toBe(false);
    expect(sector.isRouteEnabled('/warehouses')).toBe(false);

    // User dynamically enables 3D Warehouse later
    sector.toggleModule('warehouse3d');
    expect(sector.isRouteEnabled('/warehouses')).toBe(true);

    // Onboarding checklist tracking
    sector.toggleOnboardingStep('studio');
    expect(sector.workspaceConfig().completedOnboardingSteps).toContain('studio');

    // Resetting to Full Demo unlocks all modules & all 12 sectors
    sector.resetToFullDemo();
    expect(sector.isFullDemo()).toBe(true);
    expect(sector.isRouteEnabled('/pos')).toBe(true);
    expect(sector.isRouteEnabled('/hub/operations')).toBe(true);
  });

  it('supports e-Arşiv bridge draft and dynamic workspace defaultVatRate persistence', () => {
    const pk = TestBed.inject(SectorPainkillersService);
    const sector = TestBed.inject(SectorProfileService);

    sector.completeWorkspaceSetup('bakkal-market', {
      companyName: 'Güneş Market',
      defaultVatRate: 10,
      currency: 'TRY'
    });
    expect(sector.workspaceConfig().defaultVatRate).toBe(10);

    pk.queueErpBridgeDraft({
      sourceSector: 'Hukuk & Danışmanlık Bürosu',
      target: 'earsiv',
      customer: 'Atlas Lojistik A.Ş.',
      description: 'Serbest Meslek Vekalet Makbuzu (e-SMM)',
      amount: 39200
    });
    expect(pk.peekErpBridgeDraft('earsiv')?.amount).toBe(39200);
    expect(pk.peekErpBridgeDraft('efatura')).toBeNull();
    pk.clearErpBridgeDraft();
    expect(pk.peekErpBridgeDraft('earsiv')).toBeNull();
  });

  it('SectorTeamRolesService returns sector-tailored role presets and manages team invites', () => {
    const team = TestBed.inject(SectorTeamRolesService);
    const cafePresets = team.getPresetsForSector('kafe-restoran');
    expect(cafePresets.length).toBe(3);
    expect(cafePresets.some(p => p.name.includes('Garson') && !p.canViewProfitability)).toBe(true);

    const legalPresets = team.getPresetsForSector('hukuk-danismanlik');
    expect(legalPresets.some(p => p.name.includes('Avukat'))).toBe(true);

    const initialCount = team.members().length;
    const invited = team.inviteMember('Ali Veli', 'ali@kafe.com.tr', cafePresets[0]);
    expect(invited).not.toBeNull();
    expect(team.members().length).toBe(initialCount + 1);
    team.removeMember(invited!.id);
    expect(team.members().length).toBe(initialCount);
  });
});
