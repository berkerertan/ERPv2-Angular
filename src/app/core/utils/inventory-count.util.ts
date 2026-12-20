/**
 * Multifo ERP — Pure Inventory Count (Stok Sayım) Domain Engine
 * Covers:
 * - Barcode + carton multiplier parsing (e.g. "12*8690000123456" or "8690000123456*12")
 * - Safe quantity sanitization (blocks negative, NaN, Infinity, IEEE-754 drift)
 * - Dynamic Pareto ABC classification by stock value
 * - Tolerance threshold evaluation, mandatory recount flagging & cut-off drift detection
 * - Financial variance calculation + TDHP 153 / 197 / 397 balanced journal preview
 * - Handheld terminal CSV/TSV/line-list import parser
 */

export type CountScopeMode = 'full' | 'abc-a' | 'low-stock' | 'zero-stock' | 'location';
export type RowFilterTab = 'all' | 'pending' | 'counted' | 'diff' | 'recount' | 'abc-a';

export type VarianceReasonCode =
    | 'none'
    | 'damage-scrap'
    | 'receiving-error'
    | 'theft-loss'
    | 'uom-mixup'
    | 'misplaced-bin'
    | 'unprocessed-return'
    | 'other';

export interface VarianceReasonOption {
    code: VarianceReasonCode;
    label: string;
    shortLabel: string;
    tdhpHint: string;
}

export const VARIANCE_REASON_OPTIONS: VarianceReasonOption[] = [
    { code: 'none', label: 'Neden seçilmedi', shortLabel: 'Seçiniz', tdhpHint: '197 / 397' },
    { code: 'damage-scrap', label: 'Fire / Kırık / Hasarlı Ürün', shortLabel: 'Fire / Hasar', tdhpHint: '197 → 689 KKEG / Fire' },
    { code: 'receiving-error', label: 'Mal Kabul / İrsaliye Giriş Hatası', shortLabel: 'İrsaliye Hatası', tdhpHint: '197 / 397 → 320 Mutabakat' },
    { code: 'theft-loss', label: 'Kayıp / Eksik Teslim / Çalıntı Şüphesi', shortLabel: 'Kayıp / Eksik', tdhpHint: '197 → 135 / 689' },
    { code: 'uom-mixup', label: 'Ölçü Birimi / Koli-Adet Karışıklığı', shortLabel: 'Birim Hatası', tdhpHint: '153 Düzeltme' },
    { code: 'misplaced-bin', label: 'Yanlış Raf / Şube Transferi İşlenmemiş', shortLabel: 'Raf / Transfer', tdhpHint: '153 Depolar Arası' },
    { code: 'unprocessed-return', label: 'Müşteri / Tedarikçi İadesi İşlenmemiş', shortLabel: 'İşlenmemiş İade', tdhpHint: '153 / 610 İade' },
    { code: 'other', label: 'Diğer (Notlarda Açıklandı)', shortLabel: 'Diğer', tdhpHint: '197 / 397' }
];

export interface CountTolerancePolicy {
    maxQtyDiff: number;
    maxPctDiff: number;
    maxValueDiffTry: number;
    requireReasonOnDiff: boolean;
    requireRecountAboveThreshold: boolean;
}

export const DEFAULT_TOLERANCE_POLICY: CountTolerancePolicy = {
    maxQtyDiff: 5,
    maxPctDiff: 5,
    maxValueDiffTry: 5000,
    requireReasonOnDiff: true,
    requireRecountAboveThreshold: true
};

export interface InventoryCountRow {
    productId: string;
    productName: string;
    barcode: string;
    unit: string;
    warehouseName: string;
    systemQty: number;
    liveSystemQty: number;
    unitCost: number;
    countedQty: number | null;
    recountQty: number | null;
    recountRequested: boolean;
    recountCompleted: boolean;
    reasonCode: VarianceReasonCode;
    rowNote: string;
    binLocation: string;
    abcClass: 'A' | 'B' | 'C';
    lastUpdatedAtUtc?: string;
}

export interface UnmatchedBarcodeScan {
    barcode: string;
    qty: number;
    scannedAtUtc: string;
    mappedProductId?: string;
}

export interface ScanUndoEntry {
    id: string;
    productId: string;
    productName: string;
    barcode: string;
    addedQty: number;
    previousQty: number | null;
    afterQty: number;
    scannedAtUtc: string;
}

/**
 * Safely undoes a barcode scan without wiping out manual edits made afterward.
 * - If currentQty still equals afterQty, restores exact previousQty (including null).
 * - Otherwise subtracts addedQty cleanly (clamped to >= 0).
 */
export function resolveUndoCountQty(
    currentQty: number | null,
    entry: Pick<ScanUndoEntry, 'addedQty' | 'previousQty' | 'afterQty'>
): number | null {
    if (currentQty === null) return null;
    if (roundQty(currentQty) === roundQty(entry.afterQty)) {
        return entry.previousQty;
    }
    return roundQty(Math.max(0, currentQty - entry.addedQty));
}

export type EvaluatedRowStatus = 'pending' | 'matched' | 'over' | 'short' | 'recount-required';

export interface RowVarianceEvaluation {
    effectiveCountedQty: number | null;
    diffQty: number;
    diffPct: number;
    diffValueTry: number;
    cutOffDelta: number;
    exceedsTolerance: boolean;
    needsRecount: boolean;
    needsReason: boolean;
    status: EvaluatedRowStatus;
}

export interface TdhpJournalPreviewLine {
    accountCode: string;
    accountName: string;
    debit: number;
    credit: number;
    description: string;
}

export interface InventoryCountSummary {
    totalRows: number;
    countedRows: number;
    pendingRows: number;
    progressPct: number;
    matchedRows: number;
    diffRows: number;
    overRows: number;
    shortRows: number;
    totalOverQty: number;
    totalShortQty: number;
    totalOverValueTry: number;
    totalShortValueTry: number;
    netValueVarianceTry: number;
    recountPendingRows: number;
    missingReasonRows: number;
    cutOffDriftRows: number;
    journalLines: TdhpJournalPreviewLine[];
    journalTotalDebit: number;
    journalTotalCredit: number;
}

export interface ParsedTerminalLine {
    barcode: string;
    quantity: number;
}

export interface TerminalImportParseResult {
    entries: ParsedTerminalLine[];
    skippedLines: number;
    totalQuantity: number;
}

export function roundQty(value: number): number {
    return Math.round(value * 1000) / 1000;
}

export function roundMoney(value: number): number {
    return Math.round(value * 100) / 100;
}

/**
 * Sanitizes manual or numeric count input.
 * Empty input -> null (not counted yet).
 * Invalid/NaN/Infinity -> null.
 * Negative values -> clamped to 0 (physical inventory cannot be negative).
 */
export function sanitizeCountQty(raw: string | number | null | undefined): number | null {
    if (raw === null || raw === undefined) return null;
    if (typeof raw === 'string') {
        const trimmed = raw.trim().replace(',', '.');
        if (!trimmed) return null;
        const parsed = Number(trimmed);
        if (!Number.isFinite(parsed)) return null;
        return roundQty(Math.max(0, parsed));
    }
    if (!Number.isFinite(raw)) return null;
    return roundQty(Math.max(0, raw));
}

/**
 * Parses barcode scanner input with optional carton/pack multiplier:
 * - "8690000123456" -> { barcode: "8690000123456", multiplier: null }
 * - "12*8690000123456" -> { barcode: "8690000123456", multiplier: 12 }
 * - "8690000123456*6" -> { barcode: "8690000123456", multiplier: 6 }
 * - "24x8690000123456" -> { barcode: "8690000123456", multiplier: 24 }
 */
export function parseBarcodeInput(raw: string): { barcode: string; multiplier: number | null } {
    const cleaned = (raw || '').trim();
    if (!cleaned) return { barcode: '', multiplier: null };

    const splitMatch = cleaned.match(/^(.+?)\s*([*xX])\s*(.+)$/);
    if (splitMatch) {
        const left = splitMatch[1].trim();
        const op = splitMatch[2];
        const right = splitMatch[3].trim();
        const isNum = (v: string) => /^\d+(?:[.,]\d+)?$/.test(v);
        const leftNum = isNum(left);
        const rightNum = isNum(right);

        // Both sides numeric: e.g. "12*8690000123456" vs "8690000123456*6"
        if (leftNum && rightNum) {
            if (left.length <= 4 && right.length >= 5) {
                const mult = sanitizeCountQty(left);
                if (mult && mult > 0) return { barcode: right, multiplier: mult };
            }
            if (right.length <= 4 && left.length >= 5) {
                const mult = sanitizeCountQty(right);
                if (mult && mult > 0) return { barcode: left, multiplier: mult };
            }
        } else if (leftNum && !rightNum) {
            const mult = sanitizeCountQty(left);
            if (mult && mult > 0 && right) return { barcode: right, multiplier: mult };
        } else if (rightNum && !leftNum && op === '*') {
            const mult = sanitizeCountQty(right);
            if (mult && mult > 0 && left) return { barcode: left, multiplier: mult };
        }
    }

    return { barcode: cleaned, multiplier: null };
}

/**
 * Computes dynamic Pareto ABC classification based on row stock value (systemQty * unitCost).
 * Top 75% cumulative value -> 'A', next 19% (<=94%) -> 'B', remaining -> 'C'.
 */
export function classifyRowsAbc<T extends { productId: string; systemQty: number; unitCost: number }>(
    rows: T[]
): Map<string, 'A' | 'B' | 'C'> {
    const result = new Map<string, 'A' | 'B' | 'C'>();
    if (!rows.length) return result;

    const scored = rows
        .map(r => ({ id: r.productId, val: Math.max(0, r.systemQty) * Math.max(0, r.unitCost) }))
        .sort((a, b) => b.val - a.val);

    const totalValue = scored.reduce((s, x) => s + x.val, 0);
    if (totalValue <= 0) {
        rows.forEach(r => result.set(r.productId, 'C'));
        return result;
    }

    let cumulative = 0;
    for (const item of scored) {
        const prevPct = (cumulative / totalValue) * 100;
        cumulative += item.val;
        const cls: 'A' | 'B' | 'C' = prevPct < 75 ? 'A' : prevPct < 94 ? 'B' : 'C';
        result.set(item.id, cls);
    }

    return result;
}

export function getEffectiveCountedQty(row: InventoryCountRow): number | null {
    if (row.recountCompleted && row.recountQty !== null) {
        return row.recountQty;
    }
    return row.countedQty;
}

export function evaluateRowVariance(
    row: InventoryCountRow,
    policy: CountTolerancePolicy = DEFAULT_TOLERANCE_POLICY
): RowVarianceEvaluation {
    const effective = getEffectiveCountedQty(row);
    const cutOffDelta = roundQty(row.liveSystemQty - row.systemQty);

    if (effective === null) {
        return {
            effectiveCountedQty: null,
            diffQty: 0,
            diffPct: 0,
            diffValueTry: 0,
            cutOffDelta,
            exceedsTolerance: false,
            needsRecount: false,
            needsReason: false,
            status: 'pending'
        };
    }

    const diffQty = roundQty(effective - row.systemQty);
    const absDiff = Math.abs(diffQty);
    const diffPct = row.systemQty > 0
        ? roundMoney((absDiff / row.systemQty) * 100)
        : (absDiff > 0 ? 100 : 0);
    const diffValueTry = roundMoney(diffQty * Math.max(0, row.unitCost));
    const absValue = Math.abs(diffValueTry);

    const exceedsTolerance =
        absDiff > 0 && (
            absDiff >= policy.maxQtyDiff ||
            diffPct >= policy.maxPctDiff ||
            absValue >= policy.maxValueDiffTry
        );

    const needsRecount =
        !row.recountCompleted && (
            row.recountRequested ||
            (policy.requireRecountAboveThreshold && exceedsTolerance)
        );

    const needsReason =
        policy.requireReasonOnDiff &&
        absDiff > 0 &&
        (!row.reasonCode || row.reasonCode === 'none');

    let status: EvaluatedRowStatus;
    if (needsRecount) {
        status = 'recount-required';
    } else if (diffQty === 0) {
        status = 'matched';
    } else if (diffQty > 0) {
        status = 'over';
    } else {
        status = 'short';
    }

    return {
        effectiveCountedQty: effective,
        diffQty,
        diffPct,
        diffValueTry,
        cutOffDelta,
        exceedsTolerance,
        needsRecount,
        needsReason,
        status
    };
}

export function computeCountSummary(
    rows: InventoryCountRow[],
    policy: CountTolerancePolicy = DEFAULT_TOLERANCE_POLICY,
    precomputedEvalMap?: ReadonlyMap<string, RowVarianceEvaluation>
): InventoryCountSummary {
    let countedRows = 0;
    let matchedRows = 0;
    let diffRows = 0;
    let overRows = 0;
    let shortRows = 0;
    let totalOverQty = 0;
    let totalShortQty = 0;
    let totalOverValueTry = 0;
    let totalShortValueTry = 0;
    let recountPendingRows = 0;
    let missingReasonRows = 0;
    let cutOffDriftRows = 0;

    for (const row of rows) {
        const ev = precomputedEvalMap?.get(row.productId) ?? evaluateRowVariance(row, policy);
        if (ev.cutOffDelta !== 0) cutOffDriftRows++;
        if (ev.effectiveCountedQty === null) continue;

        countedRows++;
        if (ev.needsRecount) recountPendingRows++;
        if (ev.needsReason) missingReasonRows++;

        if (ev.diffQty === 0) {
            matchedRows++;
        } else {
            diffRows++;
            if (ev.diffQty > 0) {
                overRows++;
                totalOverQty = roundQty(totalOverQty + ev.diffQty);
                totalOverValueTry = roundMoney(totalOverValueTry + ev.diffValueTry);
            } else {
                shortRows++;
                totalShortQty = roundQty(totalShortQty + Math.abs(ev.diffQty));
                totalShortValueTry = roundMoney(totalShortValueTry + Math.abs(ev.diffValueTry));
            }
        }
    }

    const totalRows = rows.length;
    const pendingRows = totalRows - countedRows;
    const progressPct = totalRows > 0 ? Math.round((countedRows / totalRows) * 100) : 0;
    const netValueVarianceTry = roundMoney(totalOverValueTry - totalShortValueTry);

    // Balanced TDHP Journal Entry Preview (153 Ticari Mallar / 197 Sayım Noksanı / 397 Sayım Fazlası)
    const journalLines: TdhpJournalPreviewLine[] = [];
    if (totalOverValueTry > 0) {
        journalLines.push({
            accountCode: '153.01',
            accountName: 'Ticari Mallar (Sayım Fazlası Giriş)',
            debit: totalOverValueTry,
            credit: 0,
            description: `${overRows} kalem sayım fazlası (+${totalOverQty} birim)`
        });
        journalLines.push({
            accountCode: '397.01',
            accountName: 'Sayım ve Tesellüm Fazlaları',
            debit: 0,
            credit: totalOverValueTry,
            description: 'Geçici sayım fazlası mutabakat hesabı'
        });
    }
    if (totalShortValueTry > 0) {
        journalLines.push({
            accountCode: '197.01',
            accountName: 'Sayım ve Tesellüm Noksanları',
            debit: totalShortValueTry,
            credit: 0,
            description: `${shortRows} kalem sayım noksanı (-${totalShortQty} birim)`
        });
        journalLines.push({
            accountCode: '153.01',
            accountName: 'Ticari Mallar (Sayım Noksanı Çıkış)',
            debit: 0,
            credit: totalShortValueTry,
            description: 'Fiili envanter noksanı stok düşümü'
        });
    }

    const journalTotalDebit = roundMoney(journalLines.reduce((s, l) => s + l.debit, 0));
    const journalTotalCredit = roundMoney(journalLines.reduce((s, l) => s + l.credit, 0));

    return {
        totalRows,
        countedRows,
        pendingRows,
        progressPct,
        matchedRows,
        diffRows,
        overRows,
        shortRows,
        totalOverQty,
        totalShortQty,
        totalOverValueTry,
        totalShortValueTry,
        netValueVarianceTry,
        recountPendingRows,
        missingReasonRows,
        cutOffDriftRows,
        journalLines,
        journalTotalDebit,
        journalTotalCredit
    };
}

/**
 * Parses handheld-terminal CSV / TSV / semicolon / raw barcode text.
 * Supports:
 * - "8690001234567,5" or "8690001234567;5" or "8690001234567\t5"
 * - "12*8690001234567"
 * - "8690001234567" (defaults to quantity 1)
 * Automatically skips header rows ("barkod,miktar") and aggregates repeated barcodes.
 */
export function parseTerminalImportText(rawText: string): TerminalImportParseResult {
    const lines = (rawText || '').split(/\r?\n/);
    const aggregated = new Map<string, number>();
    let skippedLines = 0;

    for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line) continue;

        const lower = line.toLowerCase();
        if (
            lower.startsWith('barkod') ||
            lower.startsWith('barcode') ||
            lower.startsWith('sku') ||
            lower.startsWith('ürün') ||
            lower.startsWith('urun')
        ) {
            skippedLines++;
            continue;
        }

        const parts = line.split(/[;,\t]+/).map(p => p.trim()).filter(Boolean);
        let barcode = '';
        let qty: number | null = null;

        if (parts.length >= 2) {
            barcode = parts[0].replace(/^"|"$/g, '').trim();
            qty = sanitizeCountQty(parts[1].replace(/^"|"$/g, ''));
        } else {
            const parsed = parseBarcodeInput(parts[0].replace(/^"|"$/g, ''));
            barcode = parsed.barcode;
            qty = parsed.multiplier ?? 1;
        }

        if (!barcode || qty === null || qty <= 0) {
            skippedLines++;
            continue;
        }

        aggregated.set(barcode, roundQty((aggregated.get(barcode) ?? 0) + qty));
    }

    const entries: ParsedTerminalLine[] = Array.from(aggregated.entries()).map(([barcode, quantity]) => ({
        barcode,
        quantity
    }));

    const totalQuantity = roundQty(entries.reduce((sum, e) => sum + e.quantity, 0));
    return { entries, skippedLines, totalQuantity };
}
