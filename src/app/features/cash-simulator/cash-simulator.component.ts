import { Component, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
    selector: 'app-cash-simulator',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">90 Günlük Nakit Akışı &amp; Kâr Simülatörü<span class="curly">{{ '{' }}What-If{{ '}' }}</span></h1>
          <p class="erp-sub">Satış hacmi, tahsilat vadesi, maliyet artışı ve kur değişiminin nakit pozisyonuna anlık etkisi</p>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" (click)="resetDefaults()">Varsayılana Sıfırla</button>
      </div>

      <div class="sim-layout">
        <!-- Sliders -->
        <section class="controls-panel">
          <h3>Senaryo Parametreleri</h3>

          <div class="slider-row">
            <div class="sl-head"><span>Aylık Satış Büyümesi</span><strong>{{ salesGrowthPct() >= 0 ? '+' : '' }}{{ salesGrowthPct() }}%</strong></div>
            <input type="range" min="-30" max="60" [ngModel]="salesGrowthPct()" (ngModelChange)="salesGrowthPct.set(+$event)" />
          </div>

          <div class="slider-row">
            <div class="sl-head"><span>Brüt Kâr Marjı</span><strong>%{{ grossMarginPct() }}</strong></div>
            <input type="range" min="10" max="55" [ngModel]="grossMarginPct()" (ngModelChange)="grossMarginPct.set(+$event)" />
          </div>

          <div class="slider-row">
            <div class="sl-head"><span>Ortalama Tahsilat Vadesi</span><strong>{{ collectionDays() }} Gün</strong></div>
            <input type="range" min="0" max="90" step="5" [ngModel]="collectionDays()" (ngModelChange)="collectionDays.set(+$event)" />
          </div>

          <div class="slider-row">
            <div class="sl-head"><span>Aylık Sabit Gider (Kira + Personel)</span><strong>₺{{ monthlyFixedCost().toLocaleString('tr-TR') }}</strong></div>
            <input type="range" min="100000" max="600000" step="10000" [ngModel]="monthlyFixedCost()" (ngModelChange)="monthlyFixedCost.set(+$event)" />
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
              <small>KOBİ Nakit Sağlık Skoru</small>
              <strong>{{ healthScore() }} / 100</strong>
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
                <span class="m-lbl">{{ m.label }}</span>
              </div>
              }
            </div>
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
      .sim-layout { display: grid; grid-template-columns: minmax(280px, 5fr) minmax(0, 7fr); gap: 18px; align-items: start; }
      .controls-panel, .results-panel { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; padding: 22px; display: flex; flex-direction: column; gap: 18px; }
      .slider-row { display: flex; flex-direction: column; gap: 8px; }
      .sl-head { display: flex; justify-content: space-between; font-size: 0.84rem; color: var(--text-secondary); }
      .sl-head strong { color: var(--primary-400); }
      input[type="range"] { width: 100%; accent-color: var(--cat-lime); cursor: pointer; }
      .res-kpis { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
      .res-card { background: var(--bg-elevated); border: 1px solid var(--border-color); border-radius: 18px; padding: 14px; display: flex; flex-direction: column; gap: 4px; }
      .res-card small { font-size: 0.72rem; color: var(--text-muted); }
      .res-card strong { font-size: 1.25rem; color: var(--text-primary); }
      .bars-box { background: var(--bg-elevated); border-radius: 20px; padding: 18px; }
      .bars-box h4 { font-size: 0.9rem; margin-bottom: 16px; }
      .month-bars { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; align-items: end; }
      .m-col { display: flex; flex-direction: column; align-items: center; gap: 6px; }
      .m-bar-wrap { height: 150px; width: 100%; display: flex; align-items: flex-end; justify-content: center; background: var(--bg-card); border-radius: 16px; padding: 10px; }
      .m-bar { width: 54%; min-height: 18px; border-radius: 12px; background: linear-gradient(180deg, #c7ff80, #b9ff66); transition: height 220ms ease; }
      .m-bar.neg { background: linear-gradient(180deg, #e06262, #c55050); }
      .m-val { font-size: 0.84rem; color: var(--text-primary); }
      .m-lbl { font-size: 0.74rem; color: var(--text-muted); }
      @media (max-width: 960px) { .sim-layout, .res-kpis { grid-template-columns: 1fr; } }
    `]
})
export class CashSimulatorComponent {
    private readonly baseMonthlySales = 1400000;
    private readonly startingCash = 650000;

    salesGrowthPct = signal(12);
    grossMarginPct = signal(28);
    collectionDays = signal(30);
    monthlyFixedCost = signal(240000);

    readonly projections = computed(() => {
        const growth = 1 + this.salesGrowthPct() / 100;
        const margin = this.grossMarginPct() / 100;
        const collectionFactor = Math.max(0.45, 1 - (this.collectionDays() / 150));
        const fixed = this.monthlyFixedCost();

        let runningCash = this.startingCash;
        const raw = [1, 2, 3].map(idx => {
            const sales = Math.round(this.baseMonthlySales * Math.pow(growth, idx / 2));
            const grossProfit = Math.round(sales * margin * collectionFactor);
            const net = grossProfit - fixed;
            runningCash += net;
            return { label: `${idx}. Ay`, netCash: runningCash, monthlyNet: net };
        });

        const maxAbs = Math.max(...raw.map(r => Math.abs(r.netCash)), 1);
        return raw.map(r => ({
            ...r,
            barPct: Math.max(15, Math.min(100, Math.round((Math.abs(r.netCash) / maxAbs) * 95)))
        }));
    });

    readonly endingCash = computed(() => this.projections()[2]?.netCash ?? this.startingCash);
    readonly netProfit90 = computed(() => this.projections().reduce((s, m) => s + m.monthlyNet, 0));
    readonly healthScore = computed(() => {
        const cash = this.endingCash();
        if (cash >= 1200000) return 96;
        if (cash >= 800000) return 84;
        if (cash >= 400000) return 68;
        if (cash >= 0) return 52;
        return 28;
    });

    resetDefaults(): void {
        this.salesGrowthPct.set(12);
        this.grossMarginPct.set(28);
        this.collectionDays.set(30);
        this.monthlyFixedCost.set(240000);
    }
}
