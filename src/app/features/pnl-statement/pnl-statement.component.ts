import { sanitizeCsvDocument } from '../../core/security/security.util';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MonthlyPnlPeriod, PnlStatementService, computePnlMetrics } from '../../core/services/pnl-statement.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
    selector: 'app-pnl-statement',
    standalone: true,
    imports: [CommonModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Gelir Tablosu &amp; Kâr-Zarar (P&amp;L) Analizi</h1>
          <p class="erp-sub">Net satış, SMM, brüt kâr, faaliyet giderleri, FAVÖK (EBITDA) ve net dönem kârı karşılaştırması</p>
        </div>
        <div class="erp-actions">
          <button type="button" class="btn btn-secondary" (click)="exportCsv()">
            <span class="material-icons-outlined">download</span>
            <span>CSV</span>
          </button>
          <button type="button" class="btn btn-secondary" (click)="copySummary()">
            <span class="material-icons-outlined">content_copy</span>
            <span>P&amp;L Özeti Kopyala</span>
          </button>
          <button type="button" class="btn btn-primary" (click)="printPage()">
            <span class="material-icons-outlined">print</span>
            <span>A4 Yazdır</span>
          </button>
        </div>
      </div>

      <div class="tab-pills">
        @for (p of periods(); track p.id) {
          <button type="button" class="tab-pill" [class.active]="selectedId() === p.id" (click)="selectedId.set(p.id)">
            {{ p.label }}
          </button>
        }
      </div>

      @if (active(); as cur) {
      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-blue)">
          <span class="kpi-lbl">Net Satışlar</span>
          <strong class="kpi-num">₺{{ cur.m.netSales.toLocaleString('tr-TR') }}</strong>
          <small>Brüt ₺{{ cur.p.grossSales.toLocaleString('tr-TR') }}{{ momSalesGrowth() !== null ? ' · MoM ' + (momSalesGrowth()! >= 0 ? '+' : '') + momSalesGrowth() + '%' : '' }}</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-green)">
          <span class="kpi-lbl">Brüt Kâr</span>
          <strong class="kpi-num">₺{{ cur.m.grossProfit.toLocaleString('tr-TR') }}</strong>
          <small>Brüt Marj: %{{ cur.m.grossMarginPct }}</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-purple)">
          <span class="kpi-lbl">FAVÖK (EBITDA)</span>
          <strong class="kpi-num">₺{{ cur.m.ebitda.toLocaleString('tr-TR') }}</strong>
          <small>FAVÖK Marjı: %{{ cur.m.ebitdaMarginPct }}</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-lime)">
          <span class="kpi-lbl">Net Dönem Kârı</span>
          <strong class="kpi-num" style="color: var(--primary-400)">₺{{ cur.m.netIncome.toLocaleString('tr-TR') }}</strong>
          <small>Net Marj: %{{ cur.m.netMarginPct }}{{ momProfitGrowth() !== null ? ' · MoM ' + (momProfitGrowth()! >= 0 ? '+' : '') + momProfitGrowth() + '%' : '' }}</small>
        </div>
      </div>

      <!-- Visual Monthly P&L Trend Chart -->
      <section class="table-card chart-panel">
        <div class="chart-head">
          <div>
            <h3>Dönemler Arası Gelir, FAVÖK &amp; Net Kâr Trendi</h3>
            <span class="muted-txt">Tıklayarak dönemi seçebilirsiniz</span>
          </div>
          <div class="chart-legend">
            <span><i style="background: var(--cat-blue)"></i> Net Satış</span>
            <span><i style="background: var(--cat-purple)"></i> FAVÖK</span>
            <span><i style="background: var(--cat-lime)"></i> Net Kâr</span>
          </div>
        </div>
        <div class="chart-bars">
          @for (col of allMetrics(); track col.p.id) {
          <button type="button" class="chart-col" [class.chart-col--active]="selectedId() === col.p.id" (click)="selectedId.set(col.p.id)">
            <div class="bar-group">
              <div class="bar-track"><div class="bar-fill" style="background: var(--cat-blue)" [style.height.%]="barHeight(col.m.netSales)"></div></div>
              <div class="bar-track"><div class="bar-fill" style="background: var(--cat-purple)" [style.height.%]="barHeight(col.m.ebitda)"></div></div>
              <div class="bar-track"><div class="bar-fill" style="background: var(--cat-lime)" [style.height.%]="barHeight(col.m.netIncome)"></div></div>
            </div>
            <span class="chart-lbl">{{ col.p.label }}</span>
            <small class="muted-txt">Net ₺{{ (col.m.netIncome / 1000).toFixed(0) }}K</small>
          </button>
          }
        </div>
      </section>

      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Tekdüzen Gelir Tablosu Kalemi</th>
                @for (col of allMetrics(); track col.p.id) {
                  <th style="text-align:right">{{ col.p.label }}</th>
                }
              </tr>
            </thead>
            <tbody>
              <tr>
                <td class="strong-txt">600 · Brüt Satışlar</td>
                @for (col of allMetrics(); track col.p.id) { <td style="text-align:right">₺{{ col.p.grossSales.toLocaleString('tr-TR') }}</td> }
              </tr>
              <tr>
                <td class="muted-txt">610/611 · Satış İadeleri &amp; İskontolar (−)</td>
                @for (col of allMetrics(); track col.p.id) { <td style="text-align:right" class="muted-txt">−₺{{ col.p.salesReturnsAndDiscounts.toLocaleString('tr-TR') }}</td> }
              </tr>
              <tr class="subtotal-row">
                <td class="strong-txt">Net Satışlar</td>
                @for (col of allMetrics(); track col.p.id) { <td style="text-align:right" class="strong-txt">₺{{ col.m.netSales.toLocaleString('tr-TR') }}</td> }
              </tr>
              <tr>
                <td class="muted-txt">621 · Satılan Ticari Mallar Maliyeti — SMM (−)</td>
                @for (col of allMetrics(); track col.p.id) { <td style="text-align:right" class="muted-txt">−₺{{ col.p.cogs.toLocaleString('tr-TR') }}</td> }
              </tr>
              <tr class="subtotal-row">
                <td class="strong-txt">Brüt Satış Kârı</td>
                @for (col of allMetrics(); track col.p.id) { <td style="text-align:right" class="strong-txt">₺{{ col.m.grossProfit.toLocaleString('tr-TR') }} (%{{ col.m.grossMarginPct }})</td> }
              </tr>
              <tr>
                <td class="muted-txt">770 · Personel &amp; SGK Giderleri (−)</td>
                @for (col of allMetrics(); track col.p.id) { <td style="text-align:right" class="muted-txt">−₺{{ col.p.payrollExpense.toLocaleString('tr-TR') }}</td> }
              </tr>
              <tr>
                <td class="muted-txt">770 · Kira, Enerji &amp; Genel Yönetim (−)</td>
                @for (col of allMetrics(); track col.p.id) { <td style="text-align:right" class="muted-txt">−₺{{ col.p.rentAndUtilities.toLocaleString('tr-TR') }}</td> }
              </tr>
              <tr>
                <td class="muted-txt">760 · Pazarlama, Kargo &amp; Lojistik (−)</td>
                @for (col of allMetrics(); track col.p.id) { <td style="text-align:right" class="muted-txt">−₺{{ col.p.logisticsAndMarketing.toLocaleString('tr-TR') }}</td> }
              </tr>
              <tr class="subtotal-row">
                <td class="strong-txt">FAVÖK (EBITDA)</td>
                @for (col of allMetrics(); track col.p.id) { <td style="text-align:right" class="strong-txt">₺{{ col.m.ebitda.toLocaleString('tr-TR') }} (%{{ col.m.ebitdaMarginPct }})</td> }
              </tr>
              <tr>
                <td class="muted-txt">780 · Finansman &amp; Amortisman Giderleri (−)</td>
                @for (col of allMetrics(); track col.p.id) { <td style="text-align:right" class="muted-txt">−₺{{ col.p.depreciationAndFinance.toLocaleString('tr-TR') }}</td> }
              </tr>
              <tr class="total-row">
                <td class="strong-txt" style="color: var(--primary-400)">NET DÖNEM KÂRI</td>
                @for (col of allMetrics(); track col.p.id) {
                  <td style="text-align:right; color: var(--primary-400);" class="strong-txt">
                    ₺{{ col.m.netIncome.toLocaleString('tr-TR') }} (%{{ col.m.netMarginPct }})
                  </td>
                }
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      }
    </div>
    `,
    styles: [`
      .erp-page { max-width: var(--content-max-width); margin: 0 auto; display: flex; flex-direction: column; gap: 18px; }
      .erp-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px; }
      .erp-title { font-size: 1.9rem; font-weight: 700; letter-spacing: -0.03em; }
      .erp-sub { font-size: 0.84rem; color: var(--text-muted); margin-top: 2px; }
      .erp-actions { display: flex; gap: 10px; flex-wrap: wrap; }
      .tab-pills { display: inline-flex; padding: 4px; border-radius: 999px; background: var(--bg-card); border: 1px solid var(--border-color); align-self: flex-start; }
      .tab-pill { padding: 7px 14px; border-radius: 999px; font-size: 0.8rem; color: var(--text-secondary); font-weight: 500; }
      .tab-pill.active { background: var(--bg-hover); color: var(--text-primary); font-weight: 600; }
      .kpi-strip { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
      .kpi-box { background: var(--bg-card); border: 1px solid var(--border-color); border-top: 3px solid var(--accent); border-radius: 20px; padding: 16px 18px; display: flex; flex-direction: column; gap: 4px; }
      .kpi-lbl { font-size: 0.76rem; color: var(--text-muted); }
      .kpi-num { font-size: 1.42rem; font-weight: 700; color: var(--text-primary); }
      .kpi-box small { font-size: 0.72rem; color: var(--text-secondary); }
      .table-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; overflow: hidden; }
      .table-responsive { overflow-x: auto; }
      .strong-txt { color: var(--text-primary); font-weight: 600; font-size: 0.85rem; }
      .muted-txt { color: var(--text-muted); font-size: 0.78rem; }
      .subtotal-row { background: var(--bg-elevated); }
      .total-row { background: rgba(var(--primary-rgb), 0.08); }
      .chart-panel { padding: 18px 20px; display: flex; flex-direction: column; gap: 14px; }
      .chart-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; }
      .chart-head h3 { font-size: 1rem; font-weight: 700; color: var(--text-primary); }
      .chart-legend { display: flex; gap: 14px; font-size: 0.76rem; color: var(--text-secondary); }
      .chart-legend i { display: inline-block; width: 10px; height: 10px; border-radius: 50%; margin-right: 5px; vertical-align: middle; }
      .chart-bars { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; }
      .chart-col { background: var(--bg-elevated); border: 1px solid var(--border-color); border-radius: 18px; padding: 14px 12px; display: flex; flex-direction: column; align-items: center; gap: 6px; transition: border-color 150ms; }
      .chart-col--active { border-color: var(--cat-lime); box-shadow: 0 0 0 1px rgba(185, 255, 102, 0.3); }
      .bar-group { display: flex; gap: 8px; align-items: flex-end; height: 110px; }
      .bar-track { width: 18px; height: 100%; border-radius: 999px; background: var(--bg-card); display: flex; align-items: flex-end; overflow: hidden; }
      .bar-fill { width: 100%; border-radius: 999px; transition: height 300ms ease; min-height: 6px; }
      .chart-lbl { font-size: 0.82rem; font-weight: 600; color: var(--text-primary); }
      @media (max-width: 900px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } }
    `]
})
export class PnlStatementComponent implements OnInit {
    private srv = inject(PnlStatementService);
    private toast = inject(ToastService);

    periods = signal<MonthlyPnlPeriod[]>([]);
    selectedId = signal('');

    readonly allMetrics = computed(() => this.periods().map(p => ({ p, m: computePnlMetrics(p) })));
    readonly active = computed(() => this.allMetrics().find(x => x.p.id === this.selectedId()) ?? this.allMetrics()[this.allMetrics().length - 1] ?? null);
    readonly maxBarValue = computed(() => Math.max(1, ...this.allMetrics().map(x => x.m.netSales)));

    readonly momSalesGrowth = computed<number | null>(() => {
        const list = this.allMetrics();
        const idx = list.findIndex(x => x.p.id === this.active()?.p.id);
        if (idx <= 0 || list[idx - 1].m.netSales <= 0) return null;
        return Number((((list[idx].m.netSales - list[idx - 1].m.netSales) / list[idx - 1].m.netSales) * 100).toFixed(1));
    });

    readonly momProfitGrowth = computed<number | null>(() => {
        const list = this.allMetrics();
        const idx = list.findIndex(x => x.p.id === this.active()?.p.id);
        if (idx <= 0 || list[idx - 1].m.netIncome <= 0) return null;
        return Number((((list[idx].m.netIncome - list[idx - 1].m.netIncome) / list[idx - 1].m.netIncome) * 100).toFixed(1));
    });

    ngOnInit(): void {
        this.srv.getPeriods().subscribe(rows => {
            this.periods.set(rows);
            if (rows.length) this.selectedId.set(rows[rows.length - 1].id);
        });
    }

    barHeight(val: number): number {
        return Math.min(100, Math.max(6, Math.round((Math.max(0, val) / this.maxBarValue()) * 100)));
    }

    exportCsv(): void {
        const header = 'Donem;BrutSatis;IadeIskonto;NetSatis;SMM;BrutKar;FaaliyetGiderleri;FAVOK;FinansmanAmortisman;NetKar';
        const lines = this.allMetrics().map(x =>
            `${x.p.label};${x.p.grossSales};${x.p.salesReturnsAndDiscounts};${x.m.netSales};${x.p.cogs};${x.m.grossProfit};${x.m.totalOpex};${x.m.ebitda};${x.p.depreciationAndFinance};${x.m.netIncome}`
        );
        const blob = new Blob([sanitizeCsvDocument([header, ...lines].join('\n'))], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `stoknet-gelir-tablosu-pnl-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        this.toast.success('P&L CSV İndirildi', 'Gelir tablosu dönem verileri dışa aktarıldı.');
    }

    copySummary(): void {
        const cur = this.active();
        if (!cur) return;
        const text = `STOKNET GELİR TABLOSU ÖZETİ (${cur.p.label})\nNet Satışlar: ₺${cur.m.netSales.toLocaleString('tr-TR')}\nBrüt Kâr: ₺${cur.m.grossProfit.toLocaleString('tr-TR')} (%${cur.m.grossMarginPct})\nFAVÖK (EBITDA): ₺${cur.m.ebitda.toLocaleString('tr-TR')} (%${cur.m.ebitdaMarginPct})\nNet Dönem Kârı: ₺${cur.m.netIncome.toLocaleString('tr-TR')} (%${cur.m.netMarginPct})`;
        navigator.clipboard?.writeText(text).then(() => this.toast.success('Kopyalandı', 'Gelir tablosu özeti panoya kopyalandı.'));
    }

    printPage(): void {
        window.print();
    }
}
