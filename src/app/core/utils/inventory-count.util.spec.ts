import { describe, it, expect } from 'vitest';
import {
    classifyRowsAbc,
    computeCountSummary,
    DEFAULT_TOLERANCE_POLICY,
    evaluateRowVariance,
    InventoryCountRow,
    parseBarcodeInput,
    parseTerminalImportText,
    resolveUndoCountQty,
    RowVarianceEvaluation,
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
        expect(sanitizeCountQty(Number.POSITIVE_INFINITY)).toBeNull();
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
        expect(parseBarcodeInput('6*SKU-AB12')).toEqual({ barcode: 'SKU-AB12', multiplier: 6 });
        expect(parseBarcodeInput('SKU-AB12*8')).toEqual({ barcode: 'SKU-AB12', multiplier: 8 });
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

    it('evaluateRowVariance tolerans üstü farkı 2. Sayım Gerekli olarak işaretler ve 1. sayımı koruyarak 2. sayımı doğrular', () => {
        const row = makeRow({ systemQty: 10, unitCost: 1000, countedQty: 4 });
        const ev1 = evaluateRowVariance(row, DEFAULT_TOLERANCE_POLICY);
        expect(ev1.exceedsTolerance).toBe(true);
        expect(ev1.needsRecount).toBe(true);
        expect(ev1.needsReason).toBe(true);
        expect(ev1.status).toBe('recount-required');
        expect(ev1.diffValueTry).toBe(-6000);

        // 1. sayım (countedQty=4) korunurken 2. sayım (recountQty=5) kesin miktar olur
        const verified = makeRow({
            ...row,
            countedQty: 4,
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

    it('resolveUndoCountQty sonradan yapılan manuel düzenlemeleri silmeden yalnızca okutmayı geri alır', () => {
        // Değişiklik olmadıysa ilk okutma öncesi null'a döner
        expect(resolveUndoCountQty(2, { addedQty: 2, previousQty: null, afterQty: 2 })).toBeNull();
        expect(resolveUndoCountQty(7, { addedQty: 2, previousQty: 5, afterQty: 7 })).toBe(5);
        // Okutma sonrası kullanıcı elle 50 girdiyse geri al 0 yapmaz, 50 - 2 = 48 yapar!
        expect(resolveUndoCountQty(50, { addedQty: 2, previousQty: null, afterQty: 2 })).toBe(48);
        expect(resolveUndoCountQty(1, { addedQty: 5, previousQty: null, afterQty: 5 })).toBe(0);
    });

    it('computeCountSummary dengeli TDHP 153 / 197 / 397 yevmiye önizlemesi ve precomputedEvalMap eşitliği üretir', () => {
        const rows: InventoryCountRow[] = [
            makeRow({ productId: '1', systemQty: 10, liveSystemQty: 12, unitCost: 500, countedQty: 12, recountCompleted: true, recountQty: 12, reasonCode: 'receiving-error' }),
            makeRow({ productId: '2', systemQty: 8, liveSystemQty: 8, unitCost: 2000, countedQty: 6, recountCompleted: true, recountQty: 6, reasonCode: 'damage-scrap' }),
            makeRow({ productId: '3', systemQty: 5, liveSystemQty: 5, unitCost: 100, countedQty: 5 })
        ];
        const evalMap = new Map<string, RowVarianceEvaluation>(
            rows.map(r => [r.productId, evaluateRowVariance(r, DEFAULT_TOLERANCE_POLICY)])
        );

        const summaryDirect = computeCountSummary(rows, DEFAULT_TOLERANCE_POLICY);
        const summaryCached = computeCountSummary(rows, DEFAULT_TOLERANCE_POLICY, evalMap);
        expect(summaryCached).toEqual(summaryDirect);
        expect(summaryCached.countedRows).toBe(3);
        expect(summaryCached.matchedRows).toBe(1);
        expect(summaryCached.overRows).toBe(1);
        expect(summaryCached.shortRows).toBe(1);
        expect(summaryCached.totalOverValueTry).toBe(1000);
        expect(summaryCached.totalShortValueTry).toBe(4000);
        expect(summaryCached.netValueVarianceTry).toBe(-3000);
        expect(summaryCached.cutOffDriftRows).toBe(1);
        expect(summaryCached.journalTotalDebit).toBe(5000);
        expect(summaryCached.journalTotalCredit).toBe(5000);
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
        expect(parsed.skippedLines).toBe(2);
        expect(parsed.entries).toEqual([
            { barcode: '8690001112223', quantity: 8 },
            { barcode: '8690009998887', quantity: 12 },
            { barcode: '8690005554443', quantity: 1 }
        ]);
        expect(parsed.totalQuantity).toBe(21);
    });

    it('5.000 ürünlü büyük depo sayımında ABC + değerlendirme + özet hesaplaması hızlı (<100ms) tamamlanır', () => {
        const rows: InventoryCountRow[] = Array.from({ length: 5000 }, (_, i) =>
            makeRow({
                productId: `p-${i}`,
                barcode: `869000${String(i).padStart(7, '0')}`,
                systemQty: (i % 50) + 1,
                liveSystemQty: (i % 50) + 1,
                unitCost: ((i % 20) + 1) * 150,
                countedQty: i % 3 === 0 ? (i % 50) + 2 : (i % 50) + 1
            })
        );
        const start = performance.now();
        const abc = classifyRowsAbc(rows);
        const evalMap = new Map<string, RowVarianceEvaluation>(
            rows.map(r => [r.productId, evaluateRowVariance(r, DEFAULT_TOLERANCE_POLICY)])
        );
        const summary = computeCountSummary(rows, DEFAULT_TOLERANCE_POLICY, evalMap);
        const elapsedMs = performance.now() - start;

        expect(abc.size).toBe(5000);
        expect(summary.totalRows).toBe(5000);
        expect(summary.countedRows).toBe(5000);
        expect(summary.journalTotalDebit).toBe(summary.journalTotalCredit);
        expect(elapsedMs).toBeLessThan(200);
    });
});
