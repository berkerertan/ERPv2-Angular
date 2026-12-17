import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
    BranchBenchmarkRow,
    BranchBenchmarkService,
    BranchMetrics,
    scoreBranchPerformance
} from '../../core/services/branch-benchmark.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
    selector: 'app-branch-benchmark',
    standalone: true,
    imports: [CommonModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Şube Performans &amp; Kârlılık Kıyaslama</h1>
          <p class="erp-sub">Şube bazlı ciro, net kâr marjı, kişi başı verimlilik ve kira/ciro dengesi karşılaştırma tablosu</p>
        </div>
        <button type="button" class="btn btn-secondary" (click)="copyBoardSummary()">
          <span class="material-icons-outlined">content_copy</span>
          <span>Yönetim Kurulu Özeti Kopyala</span>
        </button>
      </div>

      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-blue)">
          <span class="kpi-lbl">Konsolide Aylık Ciro</span>
          <strong class="kpi-num">₺{{ totalRevenue().toLocaleString('tr-TR') }}</strong>
          <small>{{ branches().length }} aktif şube toplamı</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-lime)">
          <span class="kpi-lbl">Konsolide Net Şube Kârı</span>
          <strong class="kpi-num" style="color: var(--primary-400)">₺{{ totalNetProfit().toLocaleString('tr-TR') }}</strong>
          <small>Ort. Net Marj: %{{ avgNetMargin() }}</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-green)">
          <span class="kpi-lbl">En Verimli Şube</span>
          <strong class="kpi-num">{{ topBranchName() }}</strong>
          <small>En yüksek net kâr &amp; hedef uyumu</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-purple)">
          <span class="kpi-lbl">Kişi Başı Ortalama Ciro</span>
          <strong class="kpi-num">₺{{ avgPerHead().toLocaleString('tr-TR') }}</strong>
          <small>Toplam {{ totalHeadcount() }} personel</small>
        </div>
      </div>

      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Şube &amp; Şehir</th>
                <th>Aylık Ciro / Hedef</th>
                <th>Net Şube Kârı</th>
                <th>Kişi Başı Ciro</th>
                <th>Kira / Ciro Oranı</th>
                <th>Performans Notu</th>
              </tr>
            </thead>
            <tbody>
              @for (r of ranked(); track r.branch.id) {
              <tr>
                <td>
                  <div class="doc-no">{{ r.branch.branchCode }} · {{ r.branch.city }}</div>
                  <div class="strong-txt">{{ r.branch.branchName }}</div>
                  <div class="muted-txt">{{ r.branch.headcount }} personel</div>
                </td>
                <td>
                  <div class="strong-txt">₺{{ r.branch.monthlyRevenue.toLocaleString('tr-TR') }} (%{{ r.targetAttainmentPct }})</div>
                  <div class="prog-track"><div class="prog-fill" [style.width.%]="min100(r.targetAttainmentPct)"></div></div>
                </td>
                <td>
                  <div class="strong-txt" style="color: var(--primary-400)">₺{{ r.netProfit.toLocaleString('tr-TR') }}</div>
                  <div class="muted-txt">Net Marj: %{{ r.netMarginPct }}</div>
                </td>
                <td class="strong-txt">₺{{ r.revenuePerHead.toLocaleString('tr-TR') }}</td>
                <td>
                  <span class="badge" [ngClass]="r.rentToRevenuePct <= 6 ? 'badge-success' : r.rentToRevenuePct <= 9 ? 'badge-warning' : 'badge-danger'">
                    %{{ r.rentToRevenuePct }}
                  </span>
                </td>
                <td>
                  <span class="badge" [ngClass]="gradeBadge(r.grade)">{{ r.grade }}</span>
                </td>
              </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
    `,
    styles: [`
      .erp-page { max-width: var(--content-max-width); margin: 0 auto; display: flex; flex-direction: column; gap: 18px; }
      .erp-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px; }
      .erp-title { font-size: 1.9rem; font-weight: 700; letter-spacing: -0.03em; }
      .erp-sub { font-size: 0.84rem; color: var(--text-muted); margin-top: 2px; }
      .kpi-strip { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
      .kpi-box { background: var(--bg-card); border: 1px solid var(--border-color); border-top: 3px solid var(--accent); border-radius: 20px; padding: 16px 18px; display: flex; flex-direction: column; gap: 4px; }
      .kpi-lbl { font-size: 0.76rem; color: var(--text-muted); }
      .kpi-num { font-size: 1.38rem; font-weight: 700; color: var(--text-primary); }
      .kpi-box small { font-size: 0.72rem; color: var(--text-secondary); }
      .table-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; overflow: hidden; }
      .table-responsive { overflow-x: auto; }
      .doc-no { font-weight: 700; color: var(--primary-400); font-size: 0.78rem; }
      .strong-txt { color: var(--text-primary); font-weight: 600; font-size: 0.85rem; }
      .muted-txt { color: var(--text-muted); font-size: 0.74rem; }
      .prog-track { height: 6px; border-radius: 999px; background: var(--bg-elevated); margin-top: 5px; width: 120px; overflow: hidden; }
      .prog-fill { height: 100%; border-radius: 999px; background: var(--cat-lime); }
      @media (max-width: 900px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } }
    `]
})
export class BranchBenchmarkComponent implements OnInit {
    private srv = inject(BranchBenchmarkService);
    private toast = inject(ToastService);

    branches = signal<BranchMetrics[]>([]);

    readonly ranked = computed(() =>
        this.branches().map(b => scoreBranchPerformance(b)).sort((a, b) => b.netProfit - a.netProfit)
    );
    readonly totalRevenue = computed(() => this.branches().reduce((s, b) => s + b.monthlyRevenue, 0));
    readonly totalNetProfit = computed(() => this.ranked().reduce((s, r) => s + r.netProfit, 0));
    readonly totalHeadcount = computed(() => this.branches().reduce((s, b) => s + b.headcount, 0));
    readonly avgPerHead = computed(() => this.totalHeadcount() > 0 ? Math.round(this.totalRevenue() / this.totalHeadcount()) : 0);
    readonly avgNetMargin = computed(() => this.totalRevenue() > 0 ? ((this.totalNetProfit() / this.totalRevenue()) * 100).toFixed(1) : '0.0');
    readonly topBranchName = computed(() => this.ranked()[0]?.branch.branchName ?? '—');

    ngOnInit(): void {
        this.srv.getAll().subscribe(rows => this.branches.set(rows));
    }

    min100(n: number): number {
        return Math.min(100, Math.max(0, n));
    }

    gradeBadge(g: BranchBenchmarkRow['grade']): string {
        return g === 'A+' || g === 'A' ? 'badge-success' : g === 'B' ? 'badge-warning' : 'badge-danger';
    }

    copyBoardSummary(): void {
        const lines = [
            'MULTIFO ŞUBE PERFORMANS KIYASLAMA ÖZETİ',
            ...this.ranked().map(r =>
                `• [${r.grade}] ${r.branch.branchName}: Ciro ₺${r.branch.monthlyRevenue.toLocaleString('tr-TR')} (%${r.targetAttainmentPct} hedef) | Net Kâr ₺${r.netProfit.toLocaleString('tr-TR')} (%${r.netMarginPct})`
            ),
            `Konsolide Net Kâr: ₺${this.totalNetProfit().toLocaleString('tr-TR')}`
        ];
        navigator.clipboard?.writeText(lines.join('\n')).then(() =>
            this.toast.success('Kopyalandı', 'Şube performans özeti panoya kopyalandı.')
        );
    }
}
