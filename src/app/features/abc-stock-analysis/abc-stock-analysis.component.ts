import { sanitizeCsvDocument } from '../../core/security/security.util';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbcClass, AbcStockService, StockVelocityItem, classifyAbcStock } from '../../core/services/abc-stock.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
    selector: 'app-abc-stock-analysis',
    standalone: true,
    imports: [CommonModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">ABC Stok Sınıflandırma &amp; Ölü Stok Radarı</h1>
          <p class="erp-sub">Pareto (80/20) ciro katkısı analizi ve 90+ gündür satılmayan nakit kilitleyici ölü stok tespiti</p>
        </div>
        <button type="button" class="btn btn-primary" (click)="exportClearanceCsv()">
          <span class="material-icons-outlined">download</span>
          <span>Ölü Stok Eritme CSV</span>
        </button>
      </div>

      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-lime)">
          <span class="kpi-lbl">A Sınıfı Lokomotif Ürün</span>
          <strong class="kpi-num" style="color: var(--primary-400)">{{ countClass('A') }} SKU</strong>
          <small>Cironun lokomotif %75+ payı</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-blue)">
          <span class="kpi-lbl">B &amp; C Sınıfı Ürünler</span>
          <strong class="kpi-num">{{ countClass('B') }} B · {{ countClass('C') }} C</strong>
          <small>Dengeli ve düşük devirli kalemler</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-red)">
          <span class="kpi-lbl">Ölü Stoka Bağlı Nakit (90+ Gün)</span>
          <strong class="kpi-num" style="color: var(--danger)">₺{{ deadStockValue().toLocaleString('tr-TR') }}</strong>
          <small>{{ deadStockCount() }} hareketsiz ürün kalemi</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-green)">
          <span class="kpi-lbl">Eritme İle Serbest Kalacak Nakit</span>
          <strong class="kpi-num">₺{{ recoverableCash().toLocaleString('tr-TR') }}</strong>
          <small>Önerilen iskonto sonrası tahmini dönüş</small>
        </div>
      </div>

      <div class="tab-pills">
        <button type="button" class="tab-pill" [class.active]="filter() === 'ALL'" (click)="filter.set('ALL')">Tümü ({{ classified().length }})</button>
        <button type="button" class="tab-pill" [class.active]="filter() === 'DEAD'" (click)="filter.set('DEAD')">Ölü Stoklar ({{ deadStockCount() }})</button>
        <button type="button" class="tab-pill" [class.active]="filter() === 'A'" (click)="filter.set('A')">A Sınıfı</button>
        <button type="button" class="tab-pill" [class.active]="filter() === 'B'" (click)="filter.set('B')">B Sınıfı</button>
        <button type="button" class="tab-pill" [class.active]="filter() === 'C'" (click)="filter.set('C')">C Sınıfı</button>
      </div>

      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>SKU &amp; Ürün</th>
                <th>ABC Sınıfı</th>
                <th>Yıllık Ciro / Pay</th>
                <th>Depo Stok Değeri</th>
                <th>Son Satıştan Bu Yana</th>
                <th>Önerilen Aksiyon</th>
              </tr>
            </thead>
            <tbody>
              @for (row of filtered(); track row.item.id) {
              <tr>
                <td>
                  <div class="doc-no">{{ row.item.sku }}</div>
                  <div class="strong-txt">{{ row.item.productName }}</div>
                  <div class="muted-txt">{{ row.item.category }} · {{ row.item.stockQty }} adet</div>
                </td>
                <td><span class="badge" [ngClass]="abcBadge(row.abcClass)">{{ row.abcClass }} Sınıfı</span></td>
                <td>
                  <div class="strong-txt">₺{{ row.item.annualRevenue.toLocaleString('tr-TR') }}</div>
                  <div class="muted-txt">Ciro payı: %{{ row.revenueSharePct }}</div>
                </td>
                <td class="strong-txt">₺{{ row.item.stockValue.toLocaleString('tr-TR') }}</td>
                <td>
                  <span class="badge" [ngClass]="row.isDeadStock ? 'badge-danger' : 'badge-success'">
                    {{ row.item.daysSinceLastSale }} gün{{ row.isDeadStock ? ' · Ölü Stok' : '' }}
                  </span>
                </td>
                <td class="strong-txt" [style.color]="row.isDeadStock ? 'var(--warning)' : 'var(--text-secondary)'">
                  {{ row.recommendedAction }}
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
      .kpi-num { font-size: 1.42rem; font-weight: 700; color: var(--text-primary); }
      .kpi-box small { font-size: 0.72rem; color: var(--text-secondary); }
      .tab-pills { display: inline-flex; padding: 4px; border-radius: 999px; background: var(--bg-card); border: 1px solid var(--border-color); flex-wrap: wrap; align-self: flex-start; }
      .tab-pill { padding: 7px 14px; border-radius: 999px; font-size: 0.8rem; color: var(--text-secondary); font-weight: 500; }
      .tab-pill.active { background: var(--bg-hover); color: var(--text-primary); font-weight: 600; }
      .table-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; overflow: hidden; }
      .table-responsive { overflow-x: auto; }
      .doc-no { font-weight: 700; color: var(--primary-400); font-size: 0.78rem; }
      .strong-txt { color: var(--text-primary); font-weight: 600; font-size: 0.85rem; }
      .muted-txt { color: var(--text-muted); font-size: 0.74rem; }
      @media (max-width: 900px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } }
    `]
})
export class AbcStockAnalysisComponent implements OnInit {
    private srv = inject(AbcStockService);
    private toast = inject(ToastService);

    rawItems = signal<StockVelocityItem[]>([]);
    filter = signal<'ALL' | 'DEAD' | AbcClass>('ALL');

    readonly classified = computed(() => classifyAbcStock(this.rawItems()));
    readonly filtered = computed(() => {
        const f = this.filter();
        if (f === 'ALL') return this.classified();
        if (f === 'DEAD') return this.classified().filter(x => x.isDeadStock);
        return this.classified().filter(x => x.abcClass === f);
    });
    readonly deadStockCount = computed(() => this.classified().filter(x => x.isDeadStock).length);
    readonly deadStockValue = computed(() => this.classified().filter(x => x.isDeadStock).reduce((s, x) => s + x.item.stockValue, 0));
    readonly recoverableCash = computed(() =>
        Math.round(this.classified().filter(x => x.isDeadStock)
            .reduce((s, x) => s + x.item.stockValue * (1 - (x.item.suggestedClearancePct || 20) / 100), 0))
    );

    ngOnInit(): void {
        this.srv.getAll().subscribe(rows => this.rawItems.set(rows));
    }

    countClass(c: AbcClass): number {
        return this.classified().filter(x => x.abcClass === c).length;
    }

    abcBadge(c: AbcClass): string {
        return c === 'A' ? 'badge-success' : c === 'B' ? 'badge-info' : 'badge-warning';
    }

    exportClearanceCsv(): void {
        const dead = this.classified().filter(x => x.isDeadStock);
        const header = 'SKU;Urun;StokAdet;StokDegeri;SonSatisGun;OnerilenIndirimPct';
        const lines = dead.map(d =>
            `${d.item.sku};${d.item.productName};${d.item.stockQty};${d.item.stockValue};${d.item.daysSinceLastSale};${d.item.suggestedClearancePct}`
        );
        const blob = new Blob([sanitizeCsvDocument([header, ...lines].join('\n'))], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `stoknet-olu-stok-eritme-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        this.toast.success('Eritme Listesi İndirildi', `${dead.length} ölü stok kalemi CSV olarak indirildi.`);
    }
}
