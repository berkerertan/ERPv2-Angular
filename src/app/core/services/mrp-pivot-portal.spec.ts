import { TestBed } from '@angular/core/testing';
import { MrpPivotPortalService } from './mrp-pivot-portal.service';
import { SectorTeamRolesService } from './sector-team-roles.service';

describe('MrpPivotPortalService & Role Preview (Paket C + D)', () => {
  let service: MrpPivotPortalService;
  let teamRoles: SectorTeamRolesService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(MrpPivotPortalService);
    teamRoles = TestBed.inject(SectorTeamRolesService);
  });

  it('C1: 3-seviyeli BOM patlatmasında hammadde birim maliyeti ve net tedarik açığını doğru hesaplar', () => {
    const res = service.explodeMultiLevelBom(20);
    expect(res.exploded.length).toBe(6);
    // 1 ana mamul için doğrudan hammadde maliyeti:
    // 2.5*420 + 2*1350 + 1*4850 + 24*22 + 18*48 + 2*290 = 1050 + 2700 + 4850 + 528 + 864 + 580 = 10572 TL
    expect(res.unitDirectMaterialCost).toBe(10572);
    expect(res.totalMaterialCost).toBe(10572 * 20);
    // 20 adet üretimde 2.5*20=50m bakır bara gerekir, elde 40m var -> 10m açık
    const bara = res.exploded.find(e => e.node.sku === 'HM-BARA');
    expect(bara?.grossRequired).toBe(50);
    expect(bara?.netToBuy).toBe(10);
    expect(res.shortageCount).toBeGreaterThan(0);
  });

  it('C1: CRP kapasite motoru aşırı üretim emrinde darboğazı (>%100) ve GÜG/sapma maliyetini tespit eder', () => {
    const low = service.evaluateCrpAndOverhead(5, 0, 0);
    expect(low.bottleneckCount).toBe(0);
    expect(low.varianceTl).toBe(0);

    const high = service.evaluateCrpAndOverhead(30, 5, 10);
    expect(high.bottleneckCount).toBeGreaterThan(0);
    expect(high.centers.some(c => c.isBottleneck && c.loadPct > 100)).toBe(true);
    expect(high.totalOverheadTl).toBeGreaterThan(0);
    expect(high.actualTotalCost).toBeGreaterThan(high.stdTotalCost);
    expect(high.varianceTl).toBe(high.actualTotalCost - high.stdTotalCost);
  });

  it('C2: Dinamik BI Pivot tablosu tüm boyutlarda ciro, net kâr, marj % ve adet toplamlarını doğru çaprazlar', () => {
    const revPivot = service.buildPivot('branch', 'month', 'revenue');
    expect(revPivot.rows.length).toBe(3);
    expect(revPivot.colKeys).toEqual(['Ekim', 'Kasım', 'Aralık']);
    const sumRowTotals = revPivot.rows.reduce((s, r) => s + r.rowTotal, 0);
    expect(sumRowTotals).toBe(revPivot.grandTotal);

    const marginPivot = service.buildPivot('category', 'vatRate', 'marginPct');
    expect(marginPivot.grandTotal).toBeGreaterThan(20);
    expect(marginPivot.grandTotal).toBeLessThan(60);

    const beforeCount = service.state().savedPivotPresets.length;
    service.savePivotPreset('Özel Şube Marjı', 'branch', 'channel', 'marginPct');
    expect(service.state().savedPivotPresets.length).toBe(beforeCount + 1);
  });

  it('D2: Halka açık B2B Bayi portalı geçerli bayiyi çözer ve siparişi kaydeder', () => {
    const dealer = service.resolveDealer('bayi-anadolu');
    expect(dealer).not.toBeNull();
    expect(dealer?.code).toBe('BAYI-ANADOLU');
    expect(service.resolveDealer('OLMAYAN-KOD')).toBeNull();

    const before = service.state().b2bOrders.length;
    const order = service.submitB2BOrder(dealer!, [
      { name: 'Bakır Kablo', qty: 4, netUnit: 2800 },
      { name: 'Boya 15L', qty: 2, netUnit: 2450 }
    ]);
    expect(order.orderNo).toContain('B2B-2026-');
    expect(order.totalNet).toBe(4 * 2800 + 2 * 2450);
    expect(service.state().b2bOrders.length).toBe(before + 1);
  });

  it('D1: Rol Bazlı Canlı Görünüm Önizleyici yetkili modülleri filtreler ve patron görünümüne döner', () => {
    expect(teamRoles.activePreviewRole()).toBeNull();
    expect(teamRoles.isModuleAllowedInPreview('finance')).toBe(true);

    const cashier = teamRoles.getPresetsForSector('all')[0];
    expect(cashier.canViewProfitability).toBe(false);

    teamRoles.startRolePreview(cashier);
    expect(teamRoles.activePreviewRole()?.id).toBe(cashier.id);
    expect(teamRoles.isModuleAllowedInPreview('pos')).toBe(true);
    expect(teamRoles.isModuleAllowedInPreview('finance')).toBe(false);

    teamRoles.exitRolePreview();
    expect(teamRoles.activePreviewRole()).toBeNull();
    expect(teamRoles.isModuleAllowedInPreview('finance')).toBe(true);
  });
});
