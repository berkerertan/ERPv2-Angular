import { describe, it, expect } from 'vitest';
import {
    classifyRowsAbc,
    computeCountSummary,
    DEFAULT_TOLERANCE_POLICY,
    evaluateRowVariance,
    InventoryCountRow,
    parseBarcodeInput,
    parseTerminalImportText,
    sanitizeCountQty
} from './inventory-count.util';

function makeRow(overrides: Partial<InventoryCountRow> = {}): InventoryCountRow {
    return {
        productId: 'p-1',
        productName: 'Test Ürün',
        barcode: '8690000000001',
        unit: 'Adet',
        warehouseName: 'Merkez Ana Depo',
        systemQty: 10,
        liveSystemQty: 10,
        unitCost: 1000,
        countedQty: null,
        recountQty: null,
        recountRequested: false,
        recountCompleted: false,
        reasonCode: 'none',
        rowNote: '',
        binLocation: 'A-01',
        abcClass: 'A',
        ...overrides
    };
}

describe('inventory-count.util — Stok Sayım Motoru', () => {
    it('sanitizeCountQty negatif, NaN ve boş değerleri güvenle işler', () => {
        expect(sanitizeCountQty('')).toBeNull();
        expect(sanitizeCountQty('   ')).toBeNull();
        expect(sanitizeCountQty(null)).toBeNull();
        expect(sanitizeCountQty('abc')).toBeNull();
        expect(sanitizeCountQty(Number.NaN)).toBeNull();
        expect(sanitizeCountQty(-5)).toBe(0);
        expect(sanitizeCountQty('-12.5')).toBe(0);
        expect(sanitizeCountQty('12,3456')).toBe(12.346);
        expect(sanitizeCountQty(0.1 + 0.2)).toBe(0.3);
    });

    it('parseBarcodeInput koli çarpanı (12*BARKOD / BARKOD*6 / 24xBARKOD) formatlarını çözer', () => {
        expect(parseBarcodeInput('8690000123456')).toEqual({ barcode: '8690000123456', multiplier: null });
        expect(parseBarcodeInput('12*8690000123456')).toEqual({ barcode: '8690000123456', multiplier: 12 });
        expect(parseBarcodeInput('24x8690000123456')).toEqual({ barcode: '8690000123456', multiplier: 24 });
        expect(parseBarcodeInput('8690000123456*6')).toEqual({ barcode: '8690000123456', multiplier: 6 });
        expect(parseBarcodeInput('   ')).toEqual({ barcode: '', multiplier: null });
    });

    it('classifyRowsAbc stok değerine göre Pareto A/B/C sınıflandırması yapar', () => {
        const map = classifyRowsAbc([
            { productId: 'high', systemQty: 10, unitCost: 10000 }, // 100,000
            { productId: 'mid', systemQty: 10, unitCost: 2000 },   // 20,000
            { productId: 'low', systemQty: 10, unitCost: 200 }     // 2,000
        ]);
        expect(map.get('high')).toBe('A');
        expect(map.get('mid')).toBe('B');
        expect(map.get('low')).toBe('C');
    });

    it('evaluateRowVariance tolerans üstü farkı 2. Sayım Gerekli olarak işaretler ve 2. sayım sonrası temizler', () => {
        // -6 adet (60% ve ₺6.000 fark) => tolerans üstü!
        const row = makeRow({ systemQty: 10, unitCost: 1000, countedQty: 4 });
        const ev1 = evaluateRowVariance(row, DEFAULT_TOLERANCE_POLICY);
        expect(ev1.exceedsTolerance).toBe(true);
        expect(ev1.needsRecount).toBe(true);
        expect(ev1.needsReason).toBe(true);
        expect(ev1.status).toBe('recount-required');
        expect(ev1.diffValueTry).toBe(-6000);

        // 2. sayım tamamlanıp fark nedeni girilince durum 'short' olur
        const verified = makeRow({
            ...row,
            recountQty: 5,
            recountCompleted: true,
            reasonCode: 'damage-scrap'
        });
        const ev2 = evaluateRowVariance(verified, DEFAULT_TOLERANCE_POLICY);
        expect(ev2.effectiveCountedQty).toBe(5);
        expect(ev2.diffQty).toBe(-5);
        expect(ev2.needsRecount).toBe(false);
        expect(ev2.needsReason).toBe(false);
        expect(ev2.status).toBe('short');
    });

    it('computeCountSummary dengeli TDHP 153 / 197 / 397 yevmiye önizlemesi ve cut-off farkı üretir', () => {
        const rows: InventoryCountRow[] = [
            makeRow({ productId: '1', systemQty: 10, liveSystemQty: 12, unitCost: 500, countedQty: 12, recountCompleted: true, recountQty: 12, reasonCode: 'receiving-error' }), // +2 (+₺1.000), cutOff +2
            makeRow({ productId: '2', systemQty: 8, liveSystemQty: 8, unitCost: 2000, countedQty: 6, recountCompleted: true, recountQty: 6, reasonCode: 'damage-scrap' }), // -2 (-₺4.000)
            makeRow({ productId: '3', systemQty: 5, liveSystemQty: 5, unitCost: 100, countedQty: 5 }) // eşleşen
        ];
        const summary = computeCountSummary(rows, DEFAULT_TOLERANCE_POLICY);
        expect(summary.countedRows).toBe(3);
        expect(summary.matchedRows).toBe(1);
        expect(summary.overRows).toBe(1);
        expect(summary.shortRows).toBe(1);
        expect(summary.totalOverValueTry).toBe(1000);
        expect(summary.totalShortValueTry).toBe(4000);
        expect(summary.netValueVarianceTry).toBe(-3000);
        expect(summary.cutOffDriftRows).toBe(1);
        expect(summary.journalTotalDebit).toBe(5000);
        expect(summary.journalTotalCredit).toBe(5000);
        expect(summary.journalLines.some(l => l.accountCode === '397.01' && l.credit === 1000)).toBe(true);
        expect(summary.journalLines.some(l => l.accountCode === '197.01' && l.debit === 4000)).toBe(true);
    });

    it('parseTerminalImportText CSV/noktalı virgül/koli çarpanlı el terminali verilerini birleştirir', () => {
        const raw = [
            'Barkod;Miktar',
            '8690001112223;5',
            '8690001112223,3',
            '12*8690009998887',
            '8690005554443',
            'HATALI;-4'
        ].join('\n');

        const parsed = parseTerminalImportText(raw);
        expect(parsed.skippedLines).toBe(2); // header + negative/0 row
        expect(parsed.entries).toEqual([
            { barcode: '8690001112223', quantity: 8 },
            { barcode: '8690009998887', quantity: 12 },
            { barcode: '8690005554443', quantity: 1 }
        ]);
        expect(parsed.totalQuantity).toBe(21);
    });
});
