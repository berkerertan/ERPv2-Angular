import { escapeHtml } from '../security/security.util';

/**
 * Türkçe karakter duyarlı normalizasyon (İ/I/ı -> i, Ş/ş -> s, Ğ/ğ -> g, Ö/ö -> o, Ü/ü -> u, Ç/ç -> c).
 * Milyonlarca kayıtta hem hızlı hem kullanıcı dostu arama sağlar ("isik" -> "IŞIK", "bakir" -> "Bakır").
 */
export function normalizeTr(input: string | null | undefined): string {
  if (!input) return '';
  return input
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .replace(/ı/g, 'i')
    .replace(/[Şş]/g, 's')
    .replace(/[Ğğ]/g, 'g')
    .replace(/[Öö]/g, 'o')
    .replace(/[Üü]/g, 'u')
    .replace(/[Çç]/g, 'c')
    .toLowerCase()
    .trim();
}

export function tokenizeQuery(query: string | null | undefined): string[] {
  const norm = normalizeTr(query);
  if (!norm) return [];
  return norm.split(/\s+/).filter(Boolean);
}

/** Çoklu kelime (token) araması: tüm kelimeler hedef metin içinde herhangi bir sırada geçmeli */
export function matchesAllTokens(normalizedHaystack: string, tokens: string[]): boolean {
  if (tokens.length === 0) return true;
  for (let i = 0; i < tokens.length; i++) {
    if (!normalizedHaystack.includes(tokens[i])) return false;
  }
  return true;
}

/** XSS güvenli çoklu kelime vurgulama (<mark class="search-highlight">) */
export function highlightTrMatch(text: string | null | undefined, query: string | null | undefined): string {
  const raw = text ?? '';
  const safe = escapeHtml(raw);
  const tokens = tokenizeQuery(query);
  if (tokens.length === 0 || !raw) return safe;

  const normText = normalizeTr(raw);
  const ranges: [number, number][] = [];
  for (const tok of tokens) {
    let idx = normText.indexOf(tok);
    while (idx !== -1) {
      ranges.push([idx, idx + tok.length]);
      idx = normText.indexOf(tok, idx + tok.length);
    }
  }
  if (ranges.length === 0) return safe;

  ranges.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [ranges[0]];
  for (let i = 1; i < ranges.length; i++) {
    const prev = merged[merged.length - 1];
    if (ranges[i][0] <= prev[1]) {
      prev[1] = Math.max(prev[1], ranges[i][1]);
    } else {
      merged.push(ranges[i]);
    }
  }

  let out = '';
  let cursor = 0;
  for (const [start, end] of merged) {
    out += escapeHtml(raw.slice(cursor, start));
    out += `<mark class="search-highlight">${escapeHtml(raw.slice(start, end))}</mark>`;
    cursor = end;
  }
  out += escapeHtml(raw.slice(cursor));
  return out;
}

export interface VirtualWindow {
  startIndex: number;
  endIndex: number;
  topSpacerPx: number;
  bottomSpacerPx: number;
  totalHeightPx: number;
  visibleCount: number;
}

/**
 * O(1) DOM sanal kaydırma (Virtual Scroll) pencere hesaplayıcı.
 * 1.000.000+ satırda bile DOM'da yalnızca ~20 satır tutar.
 */
export function computeVirtualWindow(
  scrollTop: number,
  viewportHeight: number,
  rowHeight: number,
  totalRows: number,
  overscan = 6
): VirtualWindow {
  const safeRowH = Math.max(16, rowHeight);
  const safeTotal = Math.max(0, totalRows);
  const totalHeightPx = safeTotal * safeRowH;
  if (safeTotal === 0) {
    return { startIndex: 0, endIndex: 0, topSpacerPx: 0, bottomSpacerPx: 0, totalHeightPx: 0, visibleCount: 0 };
  }
  const firstVisible = Math.floor(Math.max(0, scrollTop) / safeRowH);
  const visibleRows = Math.ceil(Math.max(safeRowH, viewportHeight) / safeRowH);
  const startIndex = Math.max(0, firstVisible - overscan);
  const endIndex = Math.min(safeTotal, firstVisible + visibleRows + overscan);
  const topSpacerPx = startIndex * safeRowH;
  const bottomSpacerPx = Math.max(0, (safeTotal - endIndex) * safeRowH);
  return {
    startIndex,
    endIndex,
    topSpacerPx,
    bottomSpacerPx,
    totalHeightPx,
    visibleCount: endIndex - startIndex
  };
}

export interface KeysetPageResult<T> {
  items: T[];
  nextCursor: number | null;
  prevCursor: number | null;
  totalEstimate: number;
  hasMore: boolean;
}

/**
 * Keyset / Cursor tabanlı sayfalama (OFFSET tarama maliyeti olmadan O(1) konumlanma).
 */
export function sliceByCursor<T>(allItems: readonly T[], cursor: number, pageSize: number): KeysetPageResult<T> {
  const safeSize = Math.max(1, Math.min(500, pageSize));
  const safeCursor = Math.max(0, Math.min(cursor, Math.max(0, allItems.length - 1)));
  if (allItems.length === 0) {
    return { items: [], nextCursor: null, prevCursor: null, totalEstimate: 0, hasMore: false };
  }
  const end = Math.min(allItems.length, safeCursor + safeSize);
  return {
    items: allItems.slice(safeCursor, end),
    nextCursor: end < allItems.length ? end : null,
    prevCursor: safeCursor > 0 ? Math.max(0, safeCursor - safeSize) : null,
    totalEstimate: allItems.length,
    hasMore: end < allItems.length
  };
}
