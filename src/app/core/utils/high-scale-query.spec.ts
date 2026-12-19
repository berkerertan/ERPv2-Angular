import {
  KeysetPageResult,
  computeVirtualWindow,
  highlightTrMatch,
  matchesAllTokens,
  normalizeTr,
  sliceByCursor,
  tokenizeQuery
} from './high-scale-query.util';

describe('High-Scale Query, Turkish Search & 1M Virtual Scroll Engine', () => {
  it('Türkçe karakter normalizasyonu ve çoklu kelime (multi-token) aramasını hatasız uygular', () => {
    expect(normalizeTr('IŞIKLI ÇELİK GÖVDE ÜNİTESİ')).toBe('isikli celik govde unitesi');
    const tokens = tokenizeQuery('isik celik 3x2');
    expect(tokens).toEqual(['isik', 'celik', '3x2']);

    const hay = normalizeTr('3x2.5mm Işıklı Çelik Pano Kablosu');
    expect(matchesAllTokens(hay, tokens)).toBe(true);
    expect(matchesAllTokens(hay, ['isik', 'olmayan'])).toBe(false);
  });

  it('highlightTrMatch XSS kaçışını koruyarak eşleşen Türkçe kelimeleri vurgular', () => {
    const html = highlightTrMatch('Işıklı <script> Bakır Kablo', 'isik bakir');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('<mark class="search-highlight">Işık</mark>');
    expect(html).toContain('<mark class="search-highlight">Bakır</mark>');
  });

  it('1.000.000 satırlık veri setinde O(1) sanal pencere (DOM <= 30 satır) hesaplar', () => {
    const totalRows = 1_000_000;
    const rowH = 44;
    const viewportH = 520;
    const scrollTop = 500_000 * rowH; // Tam ortada (#500.000)

    const win = computeVirtualWindow(scrollTop, viewportH, rowH, totalRows, 5);
    expect(win.startIndex).toBe(499_995);
    expect(win.visibleCount).toBeLessThanOrEqual(25);
    expect(win.topSpacerPx + win.visibleCount * rowH + win.bottomSpacerPx).toBe(totalRows * rowH);
  });

  it('Keyset cursor sayfalama kayıt atlamadan veya tekrarlamadan tüm sayfaları gezer', () => {
    const data = Array.from({ length: 125 }, (_, i) => i + 1);
    const collected: number[] = [];
    let cursor: number | null = 0;
    while (cursor !== null) {
      const page: KeysetPageResult<number> = sliceByCursor(data, cursor, 50);
      collected.push(...page.items);
      cursor = page.nextCursor;
    }
    expect(collected.length).toBe(125);
    expect(collected[0]).toBe(1);
    expect(collected[124]).toBe(125);
  });

  it('100.000 satırlık bellek içi arama + filtreleme performans bütçesi içinde tamamlanır (<250ms)', () => {
    const count = 100_000;
    const items = new Array<string>(count);
    for (let i = 0; i < count; i++) {
      items[i] = `sku-${i} bakir kablo marmara kategori-${i % 10}`;
    }
    const tokens = tokenizeQuery('kablo kategori-7');
    const t0 = performance.now();
    let hits = 0;
    for (let i = 0; i < count; i++) {
      if (matchesAllTokens(items[i], tokens)) hits++;
    }
    const elapsed = performance.now() - t0;
    expect(hits).toBe(10_000);
    expect(elapsed).toBeLessThan(250);
  });
});
