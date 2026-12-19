import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  DEFAULT_COST_CENTERS,
  DEFAULT_OVERHEAD_POOLS,
  EnterpriseKatmanService,
  HOLDING_ENTITIES,
  OverheadPool
} from '../../core/services/enterprise-katman.service';
import { ToastService } from '../../core/services/toast.service';
import { buildSafeCsv } from '../../core/security/security.util';

@Component({
  selector: 'app-holding-consolidation',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="hc-shell">
      <div class="hc-head">
        <div>
          <h1>Holding Konsolidasyon &amp; Masraf Merkezi Dağıtımı</h1>
          <p>Çoklu VKN grup şirketlerinin grup içi (intercompany) eliminasyonu, paralel USD/EUR raporlaması ve ortak gider dağıtım anahtarları.</p>
        </div>
        <div class="hc-controls">
          <div class="seg">
            @for (cur of currencies; track cur.code) {
              <button type="button" [class.active]="reportCurrency() === cur.code" (click)="reportCurrency.set(cur.code)">
                {{ cur.symbol }} {{ cur.code }}
              </button>
            }
          </div>
          <label class="toggle-chip">
            <input type="checkbox" [ngModel]="eliminateIc()" (ngModelChange)="eliminateIc.set($event)" />
            <span>Grup İçi Eliminasyon Aktif</span>
          </label>
          <button type="button" class="btn-lime" (click)="exportCsv()">
            <span class="material-icons-outlined">download</span>
            Konsolide CSV
          </button>
        </div>
      </div>

      <!-- KPI Strip -->
      <div class="kpi-grid">
        <div class="kpi-card">
          <span class="kpi-lbl">Konsolide Net Ciro ({{ reportCurrency() }})</span>
          <strong class="kpi-val lime">{{ sym() }}{{ cons().consolidatedRevenue.toLocaleString('tr-TR', { maximumFractionDigits: 0 }) }}</strong>
          <small>Elimine edilen grup içi: -{{ sym() }}{{ cons().eliminatedSales.toLocaleString('tr-TR', { maximumFractionDigits: 0 }) }}</small>
        </div>
        <div class="kpi-card">
          <span class="kpi-lbl">Konsolide Faaliyet Kârı (EBIT)</span>
          <strong class="kpi-val">{{ sym() }}{{ cons().consolidatedEbit.toLocaleString('tr-TR', { maximumFractionDigits: 0 }) }}</strong>
          <small>Konsolide EBIT Marjı: %{{ cons().ebitMarginPct }}</small>
        </div>
        <div class="kpi-card">
          <span class="kpi-lbl">Konsolide Nakit &amp; Alacaklar</span>
          <strong class="kpi-val cyan">{{ sym() }}{{ (cons().consolidatedCash + cons().consolidatedReceivables).toLocaleString('tr-TR', { maximumFractionDigits: 0 }) }}</strong>
          <small>Elimine cari alacak: -{{ sym() }}{{ cons().eliminatedReceivables.toLocaleString('tr-TR', { maximumFractionDigits: 0 }) }}</small>
        </div>
        <div class="kpi-card">
          <span class="kpi-lbl">Toplam Grup Öz Kaynak</span>
          <strong class="kpi-val">{{ sym() }}{{ cons().consolidatedEquity.toLocaleString('tr-TR', { maximumFractionDigits: 0 }) }}</strong>
          <small>{{ selectedIds().size }} / {{ entities.length }} grup şirketi dahil</small>
        </div>
      </div>

      <!-- Entities Table -->
      <section class="panel">
        <div class="panel-head">
          <h2><span class="material-icons-outlined">account_balance</span> Çok Şirketli Grup Bilanço &amp; Eliminasyon Matrisi</h2>
          <span class="hint">1 USD = ₺{{ fxRates.USD }} · 1 EUR = ₺{{ fxRates.EUR }}</span>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Dahil</th>
                <th>Şirket &amp; VKN</th>
                <th>Sektör</th>
                <th class="num">Brüt Ciro</th>
                <th class="num">Grup İçi Satış</th>
                <th class="num">Nakit</th>
                <th class="num">Ticari Alacak</th>
                <th class="num">Öz Kaynak</th>
              </tr>
            </thead>
            <tbody>
              @for (e of entities; track e.id) {
                <tr [class.muted-row]="!selectedIds().has(e.id)">
                  <td>
                    <input type="checkbox" [checked]="selectedIds().has(e.id)" (change)="toggleEntity(e.id)" />
                  </td>
                  <td>
                    <strong>{{ e.name }}</strong>
                    <div class="sub">VKN: {{ e.vkn }}</div>
                  </td>
                  <td><span class="pill">{{ e.sector }}</span></td>
                  <td class="num">{{ fmt(e.revenueTry) }}</td>
                  <td class="num warn">-{{ fmt(e.intercompanySalesTry) }}</td>
                  <td class="num">{{ fmt(e.cashTry) }}</td>
                  <td class="num">{{ fmt(e.receivablesTry) }}</td>
                  <td class="num lime">{{ fmt(e.equityTry) }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>

      <!-- Cost Center Overhead Allocation -->
      <section class="panel">
        <div class="panel-head">
          <h2><span class="material-icons-outlined">hub</span> Ortak Gider &amp; Masraf Merkezi Dağıtım Anahtarı (760/770)</h2>
          <span class="hint">Toplam Dağıtılan Havuz: ₺{{ allocation().grandTotal.toLocaleString('tr-TR') }}</span>
        </div>

        <div class="pool-grid">
          @for (pool of pools(); track pool.id) {
            <div class="pool-card">
              <div class="pool-top">
                <span class="acct">{{ pool.accountCode }}</span>
                <strong>{{ pool.name }}</strong>
              </div>
              <div class="pool-inputs">
                <label>
                  <span>Tutar (₺)</span>
                  <input type="number" [ngModel]="pool.amountTry" (ngModelChange)="updatePoolAmount(pool.id, $event)" />
                </label>
                <label>
                  <span>Dağıtım Anahtarı</span>
                  <select [ngModel]="pool.driver" (ngModelChange)="updatePoolDriver(pool.id, $event)">
                    <option value="sqm">Alan (m²)</option>
                    <option value="headcount">Personel Sayısı</option>
                    <option value="revenue">Ciro Payı</option>
                    <option value="equal">Eşit Dağıtım</option>
                  </select>
                </label>
              </div>
            </div>
          }
        </div>

        <div class="table-wrap" style="margin-top:14px;">
          <table>
            <thead>
              <tr>
                <th>Gider Havuzu</th>
                <th>Anahtar</th>
                @for (c of centers; track c.id) {
                  <th class="num">{{ c.name }}</th>
                }
                <th class="num">Toplam</th>
              </tr>
            </thead>
            <tbody>
              @for (row of allocation().allocations; track row.poolName) {
                <tr>
                  <td><strong>{{ row.poolName }}</strong></td>
                  <td><span class="pill">{{ row.driverLabel }}</span></td>
                  @for (s of row.shares; track s.centerId) {
                    <td class="num">
                      ₺{{ s.allocatedTry.toLocaleString('tr-TR') }}
                      <div class="sub">%{{ s.pct }}</div>
                    </td>
                  }
                  <td class="num lime">₺{{ row.totalAmount.toLocaleString('tr-TR') }}</td>
                </tr>
              }
            </tbody>
            <tfoot>
              <tr>
                <td colspan="2"><strong>Masraf Merkezi Toplam Yük</strong></td>
                @for (c of centers; track c.id) {
                  <td class="num lime"><strong>₺{{ allocation().centerTotals[c.id].toLocaleString('tr-TR') }}</strong></td>
                }
                <td class="num lime"><strong>₺{{ allocation().grandTotal.toLocaleString('tr-TR') }}</strong></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
    </div>
  `,
  styles: [`
    .hc-shell { display:flex; flex-direction:column; gap:18px; }
    .hc-head { display:flex; justify-content:space-between; align-items:flex-end; gap:14px; flex-wrap:wrap; }
    .hc-head h1 { margin:0; font-size:1.35rem; color:var(--text-primary); }
    .hc-head p { margin:4px 0 0; font-size:0.84rem; color:var(--text-secondary); }
    .hc-controls { display:flex; align-items:center; gap:10px; flex-wrap:wrap; }
    .seg { display:inline-flex; background:var(--bg-elevated); border:1px solid var(--border-color); border-radius:999px; padding:3px; }
    .seg button { border:none; background:transparent; color:var(--text-secondary); padding:6px 12px; border-radius:999px; font-size:0.78rem; font-weight:700; cursor:pointer; }
    .seg button.active { background:#B9FF66; color:#0B1218; }
    .toggle-chip { display:inline-flex; align-items:center; gap:7px; padding:7px 12px; border-radius:999px; background:var(--bg-elevated); border:1px solid var(--border-color); font-size:0.78rem; color:var(--text-primary); cursor:pointer; }
    .btn-lime { display:inline-flex; align-items:center; gap:6px; padding:8px 14px; border-radius:999px; border:none; background:#B9FF66; color:#0B1218; font-weight:700; font-size:0.8rem; cursor:pointer; }
    .btn-lime .material-icons-outlined { font-size:18px; }

    .kpi-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(220px,1fr)); gap:12px; }
    .kpi-card { background:var(--bg-card); border:1px solid var(--border-color); border-radius:18px; padding:16px; display:flex; flex-direction:column; gap:4px; }
    .kpi-lbl { font-size:0.75rem; color:var(--text-muted); }
    .kpi-val { font-size:1.35rem; color:var(--text-primary); }
    .kpi-val.lime { color:var(--accent-text); }
    .kpi-val.cyan { color:var(--tone-info-fg); }
    .kpi-card small { font-size:0.74rem; color:var(--text-secondary); }

    .panel { background:var(--bg-card); border:1px solid var(--border-color); border-radius:20px; padding:18px; }
    .panel-head { display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:14px; }
    .panel-head h2 { margin:0; font-size:1rem; display:flex; align-items:center; gap:8px; color:var(--text-primary); }
    .panel-head h2 .material-icons-outlined { color:var(--accent-text); font-size:20px; }
    .hint { font-size:0.76rem; color:var(--text-muted); }

    .table-wrap { overflow-x:auto; }
    table { width:100%; border-collapse:collapse; font-size:0.82rem; }
    th, td { padding:10px 12px; border-bottom:1px solid var(--border-color); text-align:left; }
    th { color:var(--text-muted); font-weight:600; font-size:0.75rem; text-transform:uppercase; }
    .num { text-align:right; font-variant-numeric:tabular-nums; }
    .sub { font-size:0.72rem; color:var(--text-muted); }
    .lime { color:var(--accent-text); }
    .warn { color:var(--tone-warn-fg); }
    .muted-row { opacity:0.45; }
    .pill { display:inline-block; padding:3px 9px; border-radius:999px; background:var(--bg-elevated); border:1px solid var(--border-color); font-size:0.72rem; color:var(--text-secondary); }

    .pool-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(240px,1fr)); gap:10px; }
    .pool-card { background:var(--bg-elevated); border:1px solid var(--border-color); border-radius:14px; padding:12px; display:flex; flex-direction:column; gap:10px; }
    .pool-top { display:flex; align-items:center; gap:8px; font-size:0.84rem; }
    .acct { padding:2px 7px; border-radius:6px; background:rgba(185,255,102,0.14); color:#B9FF66; font-size:0.72rem; font-weight:700; }
    .pool-inputs { display:grid; grid-template-columns:1fr 1fr; gap:8px; }
    .pool-inputs label { display:flex; flex-direction:column; gap:4px; font-size:0.72rem; color:var(--text-muted); }
    .pool-inputs input, .pool-inputs select { background:var(--bg-card); border:1px solid var(--border-color); border-radius:8px; padding:6px 8px; color:var(--text-primary); font-size:0.78rem; }
  `]
})
export class HoldingConsolidationComponent {
  private readonly svc = inject(EnterpriseKatmanService);
  private readonly toast = inject(ToastService);

  readonly entities = HOLDING_ENTITIES;
  readonly centers = DEFAULT_COST_CENTERS;
  readonly fxRates = { TRY: 1, USD: 35.4, EUR: 38.2 };
  readonly currencies: { code: 'TRY' | 'USD' | 'EUR'; symbol: string }[] = [
    { code: 'TRY', symbol: '₺' },
    { code: 'USD', symbol: '$' },
    { code: 'EUR', symbol: '€' }
  ];

  readonly reportCurrency = signal<'TRY' | 'USD' | 'EUR'>('TRY');
  readonly eliminateIc = signal(true);
  readonly selectedIds = signal<Set<string>>(new Set(HOLDING_ENTITIES.map(e => e.id)));
  readonly pools = signal<OverheadPool[]>(DEFAULT_OVERHEAD_POOLS.map(p => ({ ...p })));

  readonly sym = computed(() => this.currencies.find(c => c.code === this.reportCurrency())?.symbol ?? '₺');

  readonly activeEntities = computed(() => this.entities.filter(e => this.selectedIds().has(e.id)));

  readonly cons = computed(() =>
    this.svc.consolidateHolding(this.activeEntities(), this.fxRates[this.reportCurrency()], this.eliminateIc())
  );

  readonly allocation = computed(() => this.svc.allocateOverheads(this.pools(), this.centers));

  fmt(tryVal: number): string {
    const converted = tryVal / this.fxRates[this.reportCurrency()];
    return `${this.sym()}${Math.round(converted).toLocaleString('tr-TR')}`;
  }

  toggleEntity(id: string): void {
    const next = new Set(this.selectedIds());
    if (next.has(id)) {
      if (next.size === 1) return;
      next.delete(id);
    } else {
      next.add(id);
    }
    this.selectedIds.set(next);
  }

  updatePoolAmount(id: string, val: number): void {
    const amountTry = Math.max(0, Number(val) || 0);
    this.pools.update(list => list.map(p => p.id === id ? { ...p, amountTry } : p));
  }

  updatePoolDriver(id: string, driver: OverheadPool['driver']): void {
    this.pools.update(list => list.map(p => p.id === id ? { ...p, driver } : p));
  }

  exportCsv(): void {
    const c = this.cons();
    const headers = ['Metrik', `Değer (${this.reportCurrency()})`];
    const rows: (string | number)[][] = [
      ['Brüt Grup Cirosu', c.grossRevenue],
      ['Grup İçi Eliminasyon', -c.eliminatedSales],
      ['Konsolide Net Ciro', c.consolidatedRevenue],
      ['Konsolide Faaliyet Kârı (EBIT)', c.consolidatedEbit],
      ['Konsolide Nakit', c.consolidatedCash],
      ['Konsolide Alacaklar', c.consolidatedReceivables],
      ['Konsolide Öz Kaynak', c.consolidatedEquity]
    ];
    const csv = buildSafeCsv(headers, rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `multifo-holding-konsolidasyon-${this.reportCurrency()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    this.toast.success('İndirildi', 'Konsolide grup raporu CSV olarak kaydedildi.');
  }
}
