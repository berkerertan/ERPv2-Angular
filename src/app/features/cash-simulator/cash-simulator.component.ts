import { sanitizeCsvDocument } from '../../core/security/security.util';
import { Component, signal, computed, Optional } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ToastService } from '../../core/services/toast.service';

type SimPreset = 'crisis' | 'base' | 'growth' | 'fastCash';

@Component({
    selector: 'app-cash-simulator',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">90 Günlük Nakit Akışı &amp; Kâr Simülatörü<span class="curly">{{ '{' }}What-If{{ '}' }}</span></h1>
          <p class="erp-sub">Satış hacmi, tahsilat vadesi, maliyet enflasyonu ve sabit giderlerin nakit pozisyonuna anlık etkisi</p>
        </div>
        <div class="erp-actions">
          <button type="button" class="btn btn-secondary btn-sm" (click)="exportCsv()">
            <span class="material-icons-outlined">download</span>
            <span>Senaryo CSV</span>
          </button>
          <button type="button" class="btn btn-secondary btn-sm" (click)="resetDefaults()">Varsayılana Sıfırla</button>
        </div>
      </div>

      <!-- Scenario Presets -->
      <div class="preset-bar">
        <span class="preset-lbl">Hazır Stres Testi:</span>
        <button type="button" class="preset-pill" [class.active]="activePreset() === 'crisis'" (click)="applyPreset('crisis')">Kriz / Daralma (-%20)</button>
        <button type="button" class="preset-pill" [class.active]="activePreset() === 'base'" (click)="applyPreset('base')">Baz Plan</button>
        <button type="button" class="preset-pill" [class.active]="activePreset() === 'growth'" (click)="applyPreset('growth')">Agresif Büyüme (+%35)</button>
        <button type="button" class="preset-pill" [class.active]="activePreset() === 'fastCash'" (click)="applyPreset('fastCash')">Hızlı Tahsilat (10 Gün)</button>
      </div>

      <div class="sim-layout">
        <!-- Sliders -->
        <section class="controls-panel">
          <h3>Senaryo Parametreleri</h3>

          <div class="base-inputs">
            <div class="form-group">
              <label class="form-label">Başlangıç Nakit (₺)</label>
              <input type="number" class="form-input" [ngModel]="startingCash()" (ngModelChange)="startingCash.set(+$event || 0); activePreset.set(null)" />
            </div>
            <div class="form-group">
              <label class="form-label">Baz Aylık Ciro (₺)</label>
              <input type="number" class="form-input" [ngModel]="baseMonthlySales()" (ngModelChange)="baseMonthlySales.set(+$event || 0); activePreset.set(null)" />
            </div>
          </div>

          <div class="slider-row">
            <div class="sl-head"><span>Aylık Satış Büyümesi</span><strong>{{ salesGrowthPct() >= 0 ? '+' : '' }}{{ salesGrowthPct() }}%</strong></div>
            <input type="range" min="-30" max="60" [ngModel]="salesGrowthPct()" (ngModelChange)="salesGrowthPct.set(+$event); activePreset.set(null)" />
          </div>

          <div class="slider-row">
            <div class="sl-head"><span>Brüt Kâr Marjı</span><strong>%{{ grossMarginPct() }}</strong></div>
            <input type="range" min="10" max="55" [ngModel]="grossMarginPct()" (ngModelChange)="grossMarginPct.set(+$event); activePreset.set(null)" />
          </div>

          <div class="slider-row">
            <div class="sl-head"><span>Ortalama Tahsilat Vadesi</span><strong>{{ collectionDays() }} Gün</strong></div>
            <input type="range" min="0" max="90" step="5" [ngModel]="collectionDays()" (ngModelChange)="collectionDays.set(+$event); activePreset.set(null)" />
          </div>

          <div class="slider-row">
            <div class="sl-head"><span>Aylık Sabit Gider (Kira + Personel)</span><strong>₺{{ monthlyFixedCost().toLocaleString('tr-TR') }}</strong></div>
            <input type="range" min="100000" max="600000" step="10000" [ngModel]="monthlyFixedCost()" (ngModelChange)="monthlyFixedCost.set(+$event); activePreset.set(null)" />
          </div>

          <div class="slider-row">
            <div class="sl-head"><span>Kur / Maliyet Enflasyonu Şoku</span><strong>+{{ costShockPct() }}%</strong></div>
            <input type="range" min="0" max="25" step="1" [ngModel]="costShockPct()" (ngModelChange)="costShockPct.set(+$event); activePreset.set(null)" />
          </div>
        </section>

        <!-- Live Forecast Results -->
        <section class="results-panel">
          <div class="res-kpis">
            <div class="res-card">
              <small>90 Gün Sonu Tahmini Nakit</small>
              <strong [style.color]="endingCash() >= 0 ? 'var(--primary-400)' : 'var(--danger)'">
                ₺{{ endingCash().toLocaleString('tr-TR') }}
              </strong>
            </div>
            <div class="res-card">
              <small>3 Aylık Tahmini Net Kâr</small>
              <strong [style.color]="netProfit90() >= 0 ? 'var(--cat-green)' : 'var(--danger)'">
                ₺{{ netProfit90().toLocaleString('tr-TR') }}
              </strong>
            </div>
            <div class="res-card">
              <small>Başabaş Aylık Ciro</small>
              <strong>₺{{ breakEvenSales().toLocaleString('tr-TR') }}</strong>
            </div>
            <div class="res-card">
              <small>KOBİ Nakit Sağlık Skoru</small>
              <strong [style.color]="healthScore() >= 70 ? 'var(--primary-400)' : healthScore() >= 50 ? 'var(--cat-orange)' : 'var(--danger)'">
                {{ healthScore() }} / 100
              </strong>
            </div>
          </div>

          <div class="bars-box">
            <h4>3 Aylık Nakit Akışı Projeksiyonu</h4>
            <div class="month-bars">
              @for (m of projections(); track m.label) {
              <div class="m-col">
                <div class="m-bar-wrap">
                  <div class="m-bar" [style.height.%]="m.barPct" [class.neg]="m.netCash < 0"></div>
                </div>
                <strong class="m-val">₺{{ m.netCash.toLocaleString('tr-TR') }}</strong>
                <span class="m-lbl">{{ m.label }} ({{ m.monthlyNet >= 0 ? '+' : '' }}₺{{ m.monthlyNet.toLocaleString('tr-TR') }})</span>
              </div>
              }
            </div>
          </div>

          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Dönem</th>
                  <th>Tahmini Ciro</th>
                  <th>Tahsil Edilen Brüt</th>
                  <th>Sabit Gider</th>
                  <th>Aylık Net Akış</th>
                  <th>Kümülatif Nakit</th>
                </tr>
              </thead>
              <tbody>
                @for (m of projections(); track m.label) {
                <tr>
                  <td class="strong-txt">{{ m.label }}</td>
                  <td>₺{{ m.sales.toLocaleString('tr-TR') }}</td>
                  <td>₺{{ m.grossCollected.toLocaleString('tr-TR') }}</td>
                  <td class="muted-txt">₺{{ m.fixedCost.toLocaleString('tr-TR') }}</td>
                  <td [style.color]="m.monthlyNet >= 0 ? 'var(--cat-green)' : 'var(--danger)'" style="font-weight:600">
                    {{ m.monthlyNet >= 0 ? '+' : '' }}₺{{ m.monthlyNet.toLocaleString('tr-TR') }}
                  </td>
                  <td class="strong-txt" style="color:var(--primary-400)">₺{{ m.netCash.toLocaleString('tr-TR') }}</td>
                </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
    `,
    styles: [`
      .erp-page { max-width: var(--content-max-width); margin: 0 auto; display: flex; flex-direction: column; gap: 18px; }
      .erp-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px; }
      .erp-title { font-size: 1.9rem; font-weight: 700; letter-spacing: -0.03em; }
      .curly { font-family: 'Space Grotesk', sans-serif; font-size: 0.78rem; color: var(--text-muted); vertical-align: super; margin-left: 4px; }
      .erp-sub { font-size: 0.84rem; color: var(--text-muted); margin-top: 2px; }
      .erp-actions { display: flex; gap: 8px; flex-wrap: wrap; }
      .preset-bar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .preset-lbl { font-size: 0.78rem; color: var(--text-muted); font-weight: 600; }
      .preset-pill { padding: 7px 14px; border-radius: 999px; background: var(--bg-card); border: 1px solid var(--border-color); color: var(--text-secondary); font-size: 0.78rem; font-weight: 500; }
      .preset-pill.active { background: var(--cat-lime); color: #0b0f17; border-color: var(--cat-lime); font-weight: 600; }
      .sim-layout { display: grid; grid-template-columns: minmax(290px, 5fr) minmax(0, 7fr); gap: 18px; align-items: start; }
      .controls-panel, .results-panel { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; padding: 22px; display: flex; flex-direction: column; gap: 16px; }
      .base-inputs { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }
      .slider-row { display: flex; flex-direction: column; gap: 8px; }
      .sl-head { display: flex; justify-content: space-between; font-size: 0.84rem; color: var(--text-secondary); }
      .sl-head strong { color: var(--primary-400); }
      input[type="range"] { width: 100%; accent-color: var(--cat-lime); cursor: pointer; }
      .res-kpis { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
      .res-card { background: var(--bg-elevated); border: 1px solid var(--border-color); border-radius: 18px; padding: 14px; display: flex; flex-direction: column; gap: 4px; }
      .res-card small { font-size: 0.7rem; color: var(--text-muted); }
      .res-card strong { font-size: 1.12rem; color: var(--text-primary); }
      .bars-box { background: var(--bg-elevated); border-radius: 20px; padding: 18px; }
      .bars-box h4 { font-size: 0.9rem; margin-bottom: 16px; }
      .month-bars { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; align-items: end; }
      .m-col { display: flex; flex-direction: column; align-items: center; gap: 6px; }
      .m-bar-wrap { height: 140px; width: 100%; display: flex; align-items: flex-end; justify-content: center; background: var(--bg-card); border-radius: 16px; padding: 10px; }
      .m-bar { width: 54%; min-height: 18px; border-radius: 12px; background: linear-gradient(180deg, #c7ff80, #b9ff66); transition: height 220ms ease; }
      .m-bar.neg { background: linear-gradient(180deg, #e06262, #c55050); }
      .m-val { font-size: 0.84rem; color: var(--text-primary); }
      .m-lbl { font-size: 0.72rem; color: var(--text-muted); text-align: center; }
      .table-responsive { overflow-x: auto; }
      .strong-txt { color: var(--text-primary); font-weight: 600; }
      .muted-txt { color: var(--text-muted); font-size: 0.76rem; }
      @media (max-width: 960px) { .sim-layout, .res-kpis, .base-inputs { grid-template-columns: 1fr; } }
    `]
})
export class CashSimulatorComponent {
    constructor(@Optional() private toast?: ToastService) {}

    baseMonthlySales = signal(1400000);
    startingCash = signal(650000);
    salesGrowthPct = signal(12);
    grossMarginPct = signal(28);
    collectionDays = signal(30);
    monthlyFixedCost = signal(240000);
    costShockPct = signal(0);
    activePreset = signal<SimPreset | null>('base');

    readonly projections = computed(() => {
        const growth = 1 + this.salesGrowthPct() / 100;
        const effectiveMargin = Math.max(0.05, (this.grossMarginPct() - this.costShockPct() * 0.45) / 100);
        const collectionFactor = Math.max(0.45, 1 - (this.collectionDays() / 150));
        const fixed = Math.round(this.monthlyFixedCost() * (1 + this.costShockPct() / 100));

        let runningCash = this.startingCash();
        const raw = [1, 2, 3].map(idx => {
            const sales = Math.round(this.baseMonthlySales() * Math.pow(growth, idx / 2));
            const grossCollected = Math.round(sales * effectiveMargin * collectionFactor);
            const net = grossCollected - fixed;
            runningCash += net;
            return { label: `${idx}. Ay`, sales, grossCollected, fixedCost: fixed, netCash: runningCash, monthlyNet: net };
        });

        const maxAbs = Math.max(...raw.map(r => Math.abs(r.netCash)), 1);
        return raw.map(r => ({
            ...r,
            barPct: Math.max(15, Math.min(100, Math.round((Math.abs(r.netCash) / maxAbs) * 95)))
        }));
    });

    readonly endingCash = computed(() => this.projections()[2]?.netCash ?? this.startingCash());
    readonly netProfit90 = computed(() => this.projections().reduce((s, m) => s + m.monthlyNet, 0));
    readonly breakEvenSales = computed(() => {
        const effectiveMargin = Math.max(0.05, (this.grossMarginPct() - this.costShockPct() * 0.45) / 100);
        const collectionFactor = Math.max(0.45, 1 - (this.collectionDays() / 150));
        const fixed = this.monthlyFixedCost() * (1 + this.costShockPct() / 100);
        return Math.round(fixed / (effectiveMargin * collectionFactor));
    });

    readonly healthScore = computed(() => {
        const cash = this.endingCash();
        if (cash >= 1200000) return 96;
        if (cash >= 800000) return 84;
        if (cash >= 400000) return 68;
        if (cash >= 0) return 52;
        return 28;
    });

    applyPreset(preset: SimPreset): void {
        this.activePreset.set(preset);
        if (preset === 'crisis') {
            this.salesGrowthPct.set(-20);
            this.grossMarginPct.set(22);
            this.collectionDays.set(65);
            this.monthlyFixedCost.set(270000);
            this.costShockPct.set(12);
        } else if (preset === 'growth') {
            this.salesGrowthPct.set(35);
            this.grossMarginPct.set(32);
            this.collectionDays.set(25);
            this.monthlyFixedCost.set(290000);
            this.costShockPct.set(4);
        } else if (preset === 'fastCash') {
            this.salesGrowthPct.set(12);
            this.grossMarginPct.set(28);
            this.collectionDays.set(10);
            this.monthlyFixedCost.set(240000);
            this.costShockPct.set(0);
        } else {
            this.resetDefaults();
        }
    }

    resetDefaults(): void {
        this.baseMonthlySales.set(1400000);
        this.startingCash.set(650000);
        this.salesGrowthPct.set(12);
        this.grossMarginPct.set(28);
        this.collectionDays.set(30);
        this.monthlyFixedCost.set(240000);
        this.costShockPct.set(0);
        this.activePreset.set('base');
    }

    exportCsv(): void {
        const headers = ['Dönem', 'Tahmini Ciro (₺)', 'Tahsil Edilen Brüt (₺)', 'Sabit Gider (₺)', 'Aylık Net Akış (₺)', 'Kümülatif Nakit (₺)'];
        const rows = this.projections().map(m => [m.label, m.sales, m.grossCollected, m.fixedCost, m.monthlyNet, m.netCash]);
        const csv = '\uFEFF' + [headers, ...rows].map(r => r.map(v => `"${String(v)}"`).join(';')).join('\n');
        const blob = new Blob([sanitizeCsvDocument(csv)], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `nakit-simulasyon-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        this.toast?.success('CSV İndirildi', '90 günlük nakit akışı senaryosu dışa aktarıldı.');
    }
}
