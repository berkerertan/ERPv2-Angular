import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { SupplierScorecardService } from '../../core/services/supplier-scorecard.service';
import { SupplierScore } from '../../core/models/supplier-scorecard.model';

@Component({
    selector: 'app-supplier-scorecard',
    standalone: true,
    imports: [CommonModule, RouterModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Tedarikçi Performans Karnesi<span class="curly">{{ '{' }}{{ scores().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">Zamanında teslimat, kalite kabul oranı, fiyat rekabetçiliği ve termin hızı bazlı A+/A/B/C puanlama</p>
        </div>
        <a routerLink="/supplier-quotes" class="btn btn-primary">
          <span class="material-icons-outlined">price_check</span>
          <span>Teklif Karşılaştırmaya Git</span>
        </a>
      </div>

      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-lime)">
          <span class="kpi-lbl">Ortalama Tedarikçi Puanı</span>
          <strong class="kpi-num" style="color:var(--primary-400)">{{ avgScore() }} / 100</strong>
          <small>4 ana tedarikçi ortalaması</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-green)">
          <span class="kpi-lbl">Zamanında Teslimat</span>
          <strong class="kpi-num">%{{ avgOnTime() }}</strong>
          <small>Termin uyumu ortalaması</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-blue)">
          <span class="kpi-lbl">Ortalama Termin Süresi</span>
          <strong class="kpi-num">{{ avgLeadDays() }} Gün</strong>
          <small>Siparişten mal kabule</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-purple)">
          <span class="kpi-lbl">Yıllık Alım Hacmi</span>
          <strong class="kpi-num">₺{{ totalVolume().toLocaleString('tr-TR') }}</strong>
          <small>Değerlendirilen tedarikçiler</small>
        </div>
      </div>

      <div class="score-grid">
        @for (s of scores(); track s.id) {
        <div class="score-card">
          <div class="score-top">
            <div>
              <span class="cat-pill">{{ s.category }}</span>
              <h3>{{ s.supplierName }}</h3>
              <p class="muted-txt">Yıllık Hacim: ₺{{ s.annualVolume.toLocaleString('tr-TR') }} · Termin: {{ s.avgLeadTimeDays }} gün</p>
            </div>
            <div class="grade-circle" [attr.data-grade]="s.grade">{{ s.grade }}</div>
          </div>

          <div class="metrics-list">
            <div class="m-row">
              <span>Zamanında Teslimat</span>
              <strong>%{{ s.onTimeRatePct }}</strong>
            </div>
            <div class="m-bar"><div class="m-fill" [style.width.%]="s.onTimeRatePct" style="background:var(--cat-lime)"></div></div>

            <div class="m-row">
              <span>Kalite Kabul Oranı</span>
              <strong>%{{ s.qualityPassPct }}</strong>
            </div>
            <div class="m-bar"><div class="m-fill" [style.width.%]="s.qualityPassPct" style="background:var(--cat-cyan)"></div></div>

            <div class="m-row">
              <span>Genel Performans Skoru</span>
              <strong style="color:var(--primary-400)">{{ s.overallScore }} / 100</strong>
            </div>
            <div class="m-bar"><div class="m-fill" [style.width.%]="s.overallScore" style="background:var(--cat-green)"></div></div>
          </div>

          <div class="score-foot">
            <span class="muted-txt">Fiyat Endeksi: {{ s.priceIndex }} (100 = piyasa)</span>
            <a routerLink="/purchase-orders" class="btn btn-secondary btn-sm">Sipariş Aç ↗</a>
          </div>
        </div>
        }
      </div>
    </div>
    `,
    styles: [`
      .erp-page { max-width: var(--content-max-width); margin: 0 auto; display: flex; flex-direction: column; gap: 18px; }
      .erp-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px; }
      .erp-title { font-size: 1.9rem; font-weight: 700; letter-spacing: -0.03em; }
      .curly { font-family: 'Space Grotesk', sans-serif; font-size: 0.78rem; color: var(--text-muted); vertical-align: super; margin-left: 4px; }
      .erp-sub { font-size: 0.84rem; color: var(--text-muted); margin-top: 2px; }
      .kpi-strip { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
      .kpi-box { background: var(--bg-card); border: 1px solid var(--border-color); border-top: 3px solid var(--accent); border-radius: 20px; padding: 16px 18px; display: flex; flex-direction: column; gap: 4px; }
      .kpi-lbl { font-size: 0.76rem; color: var(--text-muted); }
      .kpi-num { font-size: 1.48rem; font-weight: 700; color: var(--text-primary); }
      .kpi-box small { font-size: 0.72rem; color: var(--text-secondary); }
      .score-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(340px, 1fr)); gap: 16px; }
      .score-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; padding: 20px; display: flex; flex-direction: column; gap: 14px; }
      .score-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
      .cat-pill { display: inline-block; padding: 2px 9px; border-radius: 999px; background: var(--bg-elevated); font-size: 0.72rem; color: var(--text-secondary); margin-bottom: 5px; }
      .score-top h3 { font-size: 1.05rem; font-weight: 700; }
      .grade-circle { width: 46px; height: 46px; border-radius: 999px; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 1rem; flex-shrink: 0; }
      .grade-circle[data-grade="A+"] { background: var(--cat-lime); color: #0b0f17; }
      .grade-circle[data-grade="A"] { background: var(--cat-green); color: #fff; }
      .grade-circle[data-grade="B"] { background: var(--cat-orange); color: #fff; }
      .grade-circle[data-grade="C"] { background: var(--cat-red); color: #fff; }
      .metrics-list { display: flex; flex-direction: column; gap: 6px; background: var(--bg-elevated); padding: 12px 14px; border-radius: 16px; }
      .m-row { display: flex; justify-content: space-between; font-size: 0.76rem; color: var(--text-secondary); }
      .m-row strong { color: var(--text-primary); }
      .m-bar { height: 6px; border-radius: 999px; background: var(--bg-card); overflow: hidden; margin-bottom: 4px; }
      .m-fill { height: 100%; border-radius: 999px; }
      .score-foot { display: flex; justify-content: space-between; align-items: center; }
      .muted-txt { color: var(--text-muted); font-size: 0.74rem; }
      @media (max-width: 900px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } }
    `]
})
export class SupplierScorecardComponent implements OnInit {
    private srv = inject(SupplierScorecardService);
    scores = signal<SupplierScore[]>([]);

    readonly avgScore = computed(() => this.scores().length ? Math.round(this.scores().reduce((s, x) => s + x.overallScore, 0) / this.scores().length) : 0);
    readonly avgOnTime = computed(() => this.scores().length ? Math.round(this.scores().reduce((s, x) => s + x.onTimeRatePct, 0) / this.scores().length) : 0);
    readonly avgLeadDays = computed(() => this.scores().length ? Math.round((this.scores().reduce((s, x) => s + x.avgLeadTimeDays, 0) / this.scores().length) * 10) / 10 : 0);
    readonly totalVolume = computed(() => this.scores().reduce((s, x) => s + x.annualVolume, 0));

    ngOnInit(): void {
        this.srv.getAll().subscribe(list => this.scores.set(list));
    }
}
