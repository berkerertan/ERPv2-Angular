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
          <small>Brüt ₺{{ cur.p.grossSales.toLocaleString('tr-TR') }}</small>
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
          <small>Net Kâr Marjı: %{{ cur.m.netMarginPct }}</small>
        </div>
      </div>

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

    ngOnInit(): void {
        this.srv.getPeriods().subscribe(rows => {
            this.periods.set(rows);
            if (rows.length) this.selectedId.set(rows[rows.length - 1].id);
        });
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
