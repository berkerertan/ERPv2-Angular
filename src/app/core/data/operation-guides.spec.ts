import { describe, it, expect } from 'vitest';
import { getMobilePolicyLabel, OPERATION_GUIDES, resolveOperationGuide } from './operation-guides.data';

describe('operation-guides.data — Operasyon Rehberleri ve Mobil Politika', () => {
    it('stok sayımı, POS ve ana modüller için ayrıntılı rehber döner', () => {
        const ic = resolveOperationGuide('/inventory-count?tab=1');
        expect(ic.routePrefix).toBe('/inventory-count');
        expect(ic.mobilePolicy).toBe('mobile-first');
        expect(ic.steps.length).toBeGreaterThanOrEqual(3);
        expect(ic.controls.length).toBeGreaterThanOrEqual(4);
        expect(ic.example).toContain('Örnek:');

        const pos = resolveOperationGuide('/pos');
        expect(pos.mobilePolicy).toBe('mobile-first');
    });

    it('karmaşık muhasebe/tasarım/pivot ekranlarını desktop-only olarak sınıflandırır', () => {
        const desktopRoutes = [
            '/warehouse-map',
            '/document-designer',
            '/bi-pivot',
            '/mrp-crp-studio',
            '/holding-consolidation',
            '/general-ledger',
            '/chart-of-accounts',
            '/big-data-explorer',
            '/gib-hardware-bridge',
            '/pricing-rules-custom',
            '/payroll-engine'
        ];
        for (const r of desktopRoutes) {
            const g = resolveOperationGuide(r);
            expect(g.mobilePolicy).toBe('desktop-only');
            expect(g.desktopOnlyReason).toBeTruthy();
        }
    });

    it('tanımsız rotalarda güvenli genel rehbere düşer ve tüm rehberler eksiksizdir', () => {
        const fallback = resolveOperationGuide('/bilinmeyen-rota');
        expect(fallback.steps.length).toBeGreaterThan(0);
        expect(fallback.mobilePolicy).toBe('mobile-friendly');
        expect(getMobilePolicyLabel('mobile-first')).toBe('Mobil Saha Öncelikli');
        expect(getMobilePolicyLabel('desktop-only')).toBe('Masaüstü Önerilir');

        for (const g of OPERATION_GUIDES) {
            expect(g.title.trim().length).toBeGreaterThan(2);
            expect(g.summary.trim().length).toBeGreaterThan(10);
            expect(g.steps.length).toBeGreaterThan(0);
            expect(g.example.trim().length).toBeGreaterThan(10);
        }
    });
});
