import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { SectorInnovationsService } from './sector-innovations.service';
import { SectorProfileService } from './sector-profile.service';
import { BusinessSectorId } from './sector-innovations.models';

describe('SectorInnovationsService (12 Sectors x 10 Innovative Tools = 120 Tools)', () => {
  let service: SectorInnovationsService;
  let profileService: SectorProfileService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(SectorInnovationsService);
    profileService = TestBed.inject(SectorProfileService);
  });

  it('provides exactly 10 unique innovative tools for each of the 12 business types (120 total)', () => {
    expect(service.allTools.length).toBe(120);
    const uniqueIds = new Set(service.allTools.map(t => t.id));
    expect(uniqueIds.size).toBe(120);

    for (const sector of profileService.sectors) {
      const tools = service.getToolsForSector(sector.id as BusinessSectorId);
      expect(tools.length, `Sector ${sector.id} must have 10 tools`).toBe(10);
      expect(tools.map(t => t.order)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    }
  });

  it('evaluates all 120 tools cleanly with valid KPIs and zero NaN/Infinity outputs', () => {
    for (const tool of service.allTools) {
      const defaults = service.getDefaultValues(tool);
      const res = tool.evaluate(defaults);
      expect(res.kpis.length, `Tool ${tool.id} KPI count`).toBeGreaterThanOrEqual(3);
      expect(res.insight.length, `Tool ${tool.id} insight`).toBeGreaterThan(15);
      for (const kpi of res.kpis) {
        expect(kpi.value, `Tool ${tool.id} KPI ${kpi.label}`).not.toContain('NaN');
        expect(kpi.value, `Tool ${tool.id} KPI ${kpi.label}`).not.toContain('Infinity');
      }
      expect(res.insight, `Tool ${tool.id} insight`).not.toContain('NaN');
    }
  });

  it('supports toggling favorites, recording runs, and registering live QR tracking codes', () => {
    const tool = service.getToolById('srv-01-qr-portal')!;
    expect(tool).toBeTruthy();

    const wasFav = service.isFavorite(tool.id);
    service.toggleFavorite(tool.id);
    expect(service.isFavorite(tool.id)).toBe(!wasFav);

    const res = tool.evaluate({ trackCode: 'SRV-9942', device: 'MacBook Air M3', customer: 'Test Kullanıcı' });
    service.recordRun(tool, res);

    expect(service.recentRuns().length).toBe(1);
    expect(service.recentRuns()[0].toolId).toBe(tool.id);

    const tracked = service.resolveTrackingRecord('SRV-9942');
    expect(tracked).toBeTruthy();
    expect(tracked!.code).toBe('SRV-9942');
  });

  it('resolves built-in and patterned public tracking codes cleanly', () => {
    expect(service.resolveTrackingRecord('SRV-8821')?.sectorLabel).toContain('Teknik Servis');
    expect(service.resolveTrackingRecord('OTO-34ABC192')?.sectorLabel).toContain('Oto Tamir');
    expect(service.resolveTrackingRecord('TRZ-5512')?.sectorLabel).toContain('Tekstil');
    expect(service.resolveTrackingRecord('INVALID_CODE')).toBeNull();
  });
});
