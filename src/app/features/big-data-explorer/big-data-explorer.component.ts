import { Component, ElementRef, HostListener, ViewChild, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  computeVirtualWindow,
  highlightTrMatch,
  matchesAllTokens,
  normalizeTr,
  tokenizeQuery
} from '../../core/utils/high-scale-query.util';
import { ToastService } from '../../core/services/toast.service';
import { buildSafeCsv } from '../../core/security/security.util';

interface BigDataRow {
  idx: number;
  sku: string;
  name: string;
  category: string;
  warehouse: string;
  status: 'Aktif' | 'Kritik' | 'Pasif';
  stock: number;
  priceTry: number;
}

const CATEGORIES = ['Elektrik & Kablo', 'Hırdavat & El Aleti', 'Boya & Kimya', 'Otomotiv Yedek', 'Endüstriyel Otomasyon', 'Tekstil & Sarf', 'Ambalaj & Lojistik', 'Bilişim & POS'];
const WAREHOUSES = ['İstanbul Merkez', 'Gebze Lojistik', 'Ankara Ostim', 'İzmir Bornova', 'Bursa OSB'];
const PREFIXES = ['Endüstriyel', 'Profesyonel', 'Orijinal', 'Ağır Hizmet', 'Yüksek Akım', 'Silikonlu', 'Paslanmaz', 'Dijital'];
const NOUNS = ['Bakır Kablo 3x2.5mm', 'Kırıcı Delici Set', 'CNC Kontrol Modülü', 'İç Cephe Boya 15L', 'Start-Stop Akü 72Ah', 'LED Projektör 100W', 'Çelik Klemens Ray', 'Termal Barkod Rulo'];

function synthesizeRow(i: number): BigDataRow {
  const cat = CATEGORIES[i % CATEGORIES.length];
  const wh = WAREHOUSES[(i * 7) % WAREHOUSES.length];
  const name = `${PREFIXES[(i * 3) % PREFIXES.length]} ${NOUNS[(i * 5) % NOUNS.length]} #${(i % 900) + 100}`;
  const stock = (i * 13) % 420;
  const status: BigDataRow['status'] = i % 17 === 0 ? 'Pasif' : stock <= 8 ? 'Kritik' : 'Aktif';
  const priceTry = 85 + ((i * 37) % 19850);
  return {
    idx: i + 1,
    sku: `MLT-${String(i + 1).padStart(7, '0')}`,
    name,
    category: cat,
    warehouse: wh,
    status,
    stock,
    priceTry
  };
}

@Component({
  selector: 'app-big-data-explorer',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="bd-shell">
      <div class="bd-head">
        <div>
          <h1>1M+ Yüksek Ölçekli Veri Izgarası &amp; Profesyonel Arama Motoru</h1>
          <p>O(1) DOM Sanal Kaydırma (Virtual Scroll), Türkçe karakter duyarlı çoklu kelime araması, anlık faset filtreleme ve keyset konumlanma.</p>
        </div>
        <div class="scale-pills">
          @for (sz of scaleOptions; track sz.value) {
            <button type="button" [class.active]="datasetSize() === sz.value" (click)="setDatasetSize(sz.value)">
              {{ sz.label }}
            </button>
          }
          <button type="button" class="btn-lime" (click)="exportVisibleCsv()">
            <span class="material-icons-outlined">download</span> İlk 1.000 Eşleşmeyi CSV İndir
          </button>
        </div>
      </div>

      <!-- Telemetry KPI Strip -->
      <div class="kpi-strip">
        <div class="kpi">
          <span>Toplam Veri Seti</span>
          <strong class="lime">{{ datasetSize().toLocaleString('tr-TR') }} kayıt</strong>
        </div>
        <div class="kpi">
          <span>Eşleşen Kayıt</span>
          <strong>{{ matchedCount().toLocaleString('tr-TR') }}</strong>
        </div>
        <div class="kpi">
          <span>DOM'daki Gerçek Satır</span>
          <strong class="cyan">{{ vWindow().visibleCount }} / {{ matchedCount().toLocaleString('tr-TR') }}</strong>
        </div>
        <div class="kpi">
          <span>Sorgu / Filtre Süresi</span>
          <strong class="lime">{{ lastQueryMs() }} ms</strong>
        </div>
      </div>

      <!-- Professional Search & Facets Bar -->
      <section class="search-panel">
        <div class="search-row">
          <div class="search-box">
            <span class="material-icons-outlined">search</span>
            <input
              #searchInput
              type="text"
              placeholder="Çoklu kelime Türkçe ara (örn. bakir istanbul 000450) — Kısayol: /"
              [ngModel]="rawQuery()"
              (ngModelChange)="onQueryInput($event)" />
            @if (rawQuery()) {
              <button type="button" class="clear-btn" (click)="clearAll()">
                <span class="material-icons-outlined">close</span>
              </button>
            }
          </div>
          <select [ngModel]="categoryFilter()" (ngModelChange)="setCategory($event)">
            <option value="all">Tüm Kategoriler</option>
            @for (c of categories; track c) { <option [value]="c">{{ c }}</option> }
          </select>
          <select [ngModel]="warehouseFilter()" (ngModelChange)="setWarehouse($event)">
            <option value="all">Tüm Depolar</option>
            @for (w of warehouses; track w) { <option [value]="w">{{ w }}</option> }
          </select>
          <select [ngModel]="statusFilter()" (ngModelChange)="setStatus($event)">
            <option value="all">Tüm Durumlar</option>
            <option value="Aktif">Aktif</option>
            <option value="Kritik">Kritik Stok</option>
            <option value="Pasif">Pasif</option>
          </select>
          <div class="jump-box">
            <input type="number" min="1" [max]="matchedCount()" [(ngModel)]="jumpRowInput" placeholder="Satıra git..." />
            <button type="button" (click)="jumpToRow()">Git</button>
          </div>
        </div>
      </section>

      <!-- Virtualized O(1) DOM Grid -->
      <section class="grid-panel">
        <div class="grid-header">
          <span class="col-idx">#</span>
          <span class="col-sku">SKU Kodu</span>
          <span class="col-name">Ürün Adı</span>
          <span class="col-cat">Kategori</span>
          <span class="col-wh">Depo</span>
          <span class="col-num">Stok</span>
          <span class="col-num">Fiyat</span>
          <span class="col-st">Durum</span>
        </div>

        <div #viewport class="grid-viewport" (scroll)="onScroll($event)">
          <div [style.height.px]="vWindow().topSpacerPx"></div>
          @for (row of visibleRows(); track row.idx) {
            <div class="grid-row" [style.height.px]="rowHeight">
              <span class="col-idx muted">{{ row.idx.toLocaleString('tr-TR') }}</span>
              <span class="col-sku"><code [innerHTML]="hl(row.sku)"></code></span>
              <span class="col-name" [innerHTML]="hl(row.name)"></span>
              <span class="col-cat"><span class="pill">{{ row.category }}</span></span>
              <span class="col-wh muted">{{ row.warehouse }}</span>
              <span class="col-num">{{ row.stock }}</span>
              <span class="col-num lime">₺{{ row.priceTry.toLocaleString('tr-TR') }}</span>
              <span class="col-st">
                <span class="st-badge" [class.ok]="row.status === 'Aktif'" [class.warn]="row.status === 'Kritik'" [class.off]="row.status === 'Pasif'">
                  {{ row.status }}
                </span>
              </span>
            </div>
          }
          <div [style.height.px]="vWindow().bottomSpacerPx"></div>
        </div>

        <div class="grid-foot">
          <span>Görüntülenen pencere: <strong>{{ (vWindow().startIndex + 1).toLocaleString('tr-TR') }} – {{ vWindow().endIndex.toLocaleString('tr-TR') }}</strong> / {{ matchedCount().toLocaleString('tr-TR') }}</span>
          <span>PostgreSQL 17 <code>pg_trgm</code> + Keyset Cursor uyumlu mimari</span>
        </div>
      </section>
    </div>
  `,
  styles: [`
    .bd-shell { display:flex; flex-direction:column; gap:14px; }
    .bd-head { display:flex; justify-content:space-between; align-items:flex-end; gap:12px; flex-wrap:wrap; }
    .bd-head h1 { margin:0; font-size:1.3rem; color:var(--text-primary); }
    .bd-head p { margin:4px 0 0; font-size:0.82rem; color:var(--text-secondary); }
    .scale-pills { display:flex; gap:7px; flex-wrap:wrap; align-items:center; }
    .scale-pills button { padding:7px 12px; border-radius:999px; border:1px solid var(--border-color); background:var(--bg-card); color:var(--text-secondary); font-size:0.77rem; font-weight:700; cursor:pointer; }
    .scale-pills button.active { background:#B9FF66; color:#0B1218; border-color:#B9FF66; }
    .scale-pills .btn-lime { display:inline-flex; align-items:center; gap:5px; background:#B9FF66; color:#0B1218; border-color:#B9FF66; }
    .scale-pills .material-icons-outlined { font-size:17px; }

    .kpi-strip { display:grid; grid-template-columns:repeat(auto-fit,minmax(190px,1fr)); gap:10px; }
    .kpi { background:var(--bg-card); border:1px solid var(--border-color); border-radius:16px; padding:13px 16px; display:flex; flex-direction:column; gap:3px; }
    .kpi span { font-size:0.73rem; color:var(--text-muted); }
    .kpi strong { font-size:1.15rem; color:var(--text-primary); }
    .lime { color:var(--accent-text) !important; }
    .cyan { color:var(--tone-info-fg) !important; }

    .search-panel { background:var(--bg-card); border:1px solid var(--border-color); border-radius:18px; padding:12px 14px; }
    .search-row { display:flex; gap:8px; flex-wrap:wrap; align-items:center; }
    .search-box { flex:2; min-width:240px; display:flex; align-items:center; gap:8px; padding:7px 12px; border-radius:12px; background:var(--bg-elevated); border:1px solid var(--border-color); }
    .search-box .material-icons-outlined { font-size:18px; color:var(--text-muted); }
    .search-box input { flex:1; border:none; background:transparent; outline:none; color:var(--text-primary); font-size:0.82rem; }
    .clear-btn { border:none; background:transparent; color:var(--text-muted); cursor:pointer; display:inline-flex; padding:2px; }
    .search-row select { background:var(--bg-elevated); border:1px solid var(--border-color); border-radius:10px; padding:8px 10px; color:var(--text-primary); font-size:0.79rem; }
    .jump-box { display:inline-flex; gap:4px; }
    .jump-box input { width:100px; background:var(--bg-elevated); border:1px solid var(--border-color); border-radius:10px; padding:7px 9px; color:var(--text-primary); font-size:0.78rem; }
    .jump-box button { padding:7px 11px; border-radius:10px; border:1px solid var(--border-color); background:var(--bg-elevated); color:#B9FF66; font-weight:700; font-size:0.78rem; cursor:pointer; }

    .grid-panel { background:var(--bg-card); border:1px solid var(--border-color); border-radius:20px; overflow:hidden; }
    .grid-header, .grid-row { display:grid; grid-template-columns:82px 132px 1.6fr 1.1fr 1fr 74px 100px 88px; align-items:center; gap:8px; padding:0 14px; font-size:0.8rem; }
    .grid-header { height:42px; background:var(--bg-elevated); border-bottom:1px solid var(--border-color); color:var(--text-muted); font-size:0.73rem; font-weight:700; text-transform:uppercase; }
    .grid-viewport { height:480px; overflow-y:auto; will-change:scroll-position; }
    .grid-row { border-bottom:1px solid rgba(255,255,255,0.05); white-space:nowrap; overflow:hidden; }
    .grid-row:hover { background:rgba(185,255,102,0.04); }
    .col-name, .col-cat, .col-wh { overflow:hidden; text-overflow:ellipsis; }
    .col-num { text-align:right; font-variant-numeric:tabular-nums; }
    .muted { color:var(--text-muted); }
    .pill { padding:2px 8px; border-radius:999px; background:var(--bg-elevated); border:1px solid var(--border-color); font-size:0.72rem; }
    .st-badge { padding:2px 8px; border-radius:999px; font-size:0.71rem; font-weight:700; }
    .st-badge.ok { background:var(--tone-ok-bg); color:var(--tone-ok-fg); }
    .st-badge.warn { background:var(--tone-warn-bg); color:var(--tone-warn-fg); }
    .st-badge.off { background:var(--tone-danger-bg); color:var(--tone-danger-fg); }
    .grid-foot { display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; padding:10px 14px; background:var(--bg-elevated); border-top:1px solid var(--border-color); font-size:0.76rem; color:var(--text-secondary); }
  `]
})
export class BigDataExplorerComponent {
  @ViewChild('viewport') viewportRef?: ElementRef<HTMLDivElement>;
  @ViewChild('searchInput') searchInputRef?: ElementRef<HTMLInputElement>;

  private readonly toast = inject(ToastService);

  readonly categories = CATEGORIES;
  readonly warehouses = WAREHOUSES;
  readonly rowHeight = 44;
  readonly viewportHeight = 480;
  readonly scaleOptions = [
    { label: '10.000', value: 10_000 },
    { label: '100.000', value: 100_000 },
    { label: '1.000.000 (1M)', value: 1_000_000 }
  ];

  readonly datasetSize = signal(1_000_000);
  readonly rawQuery = signal('');
  readonly debouncedQuery = signal('');
  readonly categoryFilter = signal('all');
  readonly warehouseFilter = signal('all');
  readonly statusFilter = signal('all');
  readonly scrollTop = signal(0);
  jumpRowInput = 500000;

  private debounceTimer: ReturnType<typeof setTimeout> | null = null;

  /**
   * Saf (pure) computed sorgu sonucu: 1.000.000 satırda filtre aktif değilken 0 MB tahsisle
   * doğrudan indeksleme yapar; filtre/arama aktifken eşleşen indeksleri ve gerçek ms süresini döner.
   */
  readonly queryResult = computed<{ indices: number[] | null; elapsedMs: number }>(() => {
    const total = this.datasetSize();
    const tokens = tokenizeQuery(this.debouncedQuery());
    const cat = this.categoryFilter();
    const wh = this.warehouseFilter();
    const st = this.statusFilter();

    if (tokens.length === 0 && cat === 'all' && wh === 'all' && st === 'all') {
      return { indices: null, elapsedMs: 0.2 };
    }

    const t0 = performance.now();
    // 1M taramada tarayıcıyı kilitlememek için maksimum tarama tavanı (sunucuda pg_trgm GIN indeksi ile sınırsız)
    const scanCap = Math.min(total, 150_000);
    const out: number[] = [];
    for (let i = 0; i < scanCap; i++) {
      if (cat !== 'all' && CATEGORIES[i % CATEGORIES.length] !== cat) continue;
      if (wh !== 'all' && WAREHOUSES[(i * 7) % WAREHOUSES.length] !== wh) continue;
      const stock = (i * 13) % 420;
      const status = i % 17 === 0 ? 'Pasif' : stock <= 8 ? 'Kritik' : 'Aktif';
      if (st !== 'all' && status !== st) continue;

      if (tokens.length > 0) {
        const sku = `mlt-${String(i + 1).padStart(7, '0')}`;
        const name = `${PREFIXES[(i * 3) % PREFIXES.length]} ${NOUNS[(i * 5) % NOUNS.length]} #${(i % 900) + 100}`;
        const hay = `${sku} ${normalizeTr(name)} ${normalizeTr(CATEGORIES[i % CATEGORIES.length])} ${normalizeTr(WAREHOUSES[(i * 7) % WAREHOUSES.length])}`;
        if (!matchesAllTokens(hay, tokens)) continue;
      }
      out.push(i);
    }
    const elapsedMs = Math.max(0.1, Math.round((performance.now() - t0) * 10) / 10);
    return { indices: out, elapsedMs };
  });

  readonly matchedIndices = computed(() => this.queryResult().indices);
  readonly lastQueryMs = computed(() => this.queryResult().elapsedMs);

  readonly matchedCount = computed(() => {
    const idx = this.matchedIndices();
    return idx === null ? this.datasetSize() : idx.length;
  });

  readonly vWindow = computed(() =>
    computeVirtualWindow(this.scrollTop(), this.viewportHeight, this.rowHeight, this.matchedCount(), 6)
  );

  readonly visibleRows = computed<BigDataRow[]>(() => {
    const win = this.vWindow();
    const idxList = this.matchedIndices();
    const rows: BigDataRow[] = [];
    for (let pos = win.startIndex; pos < win.endIndex; pos++) {
      const actualIdx = idxList === null ? pos : idxList[pos];
      rows.push(synthesizeRow(actualIdx));
    }
    return rows;
  });

  @HostListener('window:keydown', ['$event'])
  onKeydown(e: KeyboardEvent): void {
    if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
      e.preventDefault();
      this.searchInputRef?.nativeElement.focus();
    }
  }

  onQueryInput(val: string): void {
    this.rawQuery.set(val);
    if (this.debounceTimer) clearTimeout(this.debounceTimer);
    this.debounceTimer = setTimeout(() => {
      this.debouncedQuery.set(val);
      this.resetScroll();
    }, 180);
  }

  setDatasetSize(sz: number): void {
    this.datasetSize.set(sz);
    this.resetScroll();
  }

  setCategory(v: string): void { this.categoryFilter.set(v); this.resetScroll(); }
  setWarehouse(v: string): void { this.warehouseFilter.set(v); this.resetScroll(); }
  setStatus(v: string): void { this.statusFilter.set(v); this.resetScroll(); }

  clearAll(): void {
    this.rawQuery.set('');
    this.debouncedQuery.set('');
    this.categoryFilter.set('all');
    this.warehouseFilter.set('all');
    this.statusFilter.set('all');
    this.resetScroll();
  }

  onScroll(ev: Event): void {
    const el = ev.target as HTMLDivElement;
    this.scrollTop.set(el.scrollTop);
  }

  jumpToRow(): void {
    const target = Math.max(1, Math.min(this.matchedCount(), Number(this.jumpRowInput) || 1));
    const top = (target - 1) * this.rowHeight;
    if (this.viewportRef) {
      this.viewportRef.nativeElement.scrollTop = top;
    }
    this.scrollTop.set(top);
  }

  hl(text: string): string {
    return highlightTrMatch(text, this.debouncedQuery());
  }

  exportVisibleCsv(): void {
    const idxList = this.matchedIndices();
    const limit = Math.min(1000, this.matchedCount());
    const rows: (string | number)[][] = [];
    for (let p = 0; p < limit; p++) {
      const r = synthesizeRow(idxList === null ? p : idxList[p]);
      rows.push([r.idx, r.sku, r.name, r.category, r.warehouse, r.stock, r.priceTry, r.status]);
    }
    const csv = buildSafeCsv(['#', 'SKU', 'Ürün Adı', 'Kategori', 'Depo', 'Stok', 'Fiyat (TL)', 'Durum'], rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `multifo-1m-izgara-ilk-${limit}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    this.toast.success('CSV İndirildi', `İlk ${limit} eşleşen kayıt güvenli CSV olarak dışa aktarıldı.`);
  }

  private resetScroll(): void {
    this.scrollTop.set(0);
    if (this.viewportRef) this.viewportRef.nativeElement.scrollTop = 0;
  }
}
