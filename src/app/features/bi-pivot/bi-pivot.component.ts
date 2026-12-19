import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  BI_SALES_FACTS,
  MrpPivotPortalService,
  PivotColDim,
  PivotMetric,
  PivotRowDim
} from '../../core/services/mrp-pivot-portal.service';
import { ToastService } from '../../core/services/toast.service';
import { buildSafeCsv } from '../../core/security/security.util';

@Component({
  selector: 'app-bi-pivot',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Dinamik BI Pivot &amp; KDV İcmal Sihirbazı</h1>
          <p class="erp-sub">Logo Küp &amp; DİA Pivot muadili: Satır × Sütun × Metrik seçerek anlık çok boyutlu kârlılık tablosu ve KDV İcmal raporu üretin</p>
        </div>
        <div class="erp-actions">
          <button type="button" class="btn btn-primary" (click)="exportPivotCsv()">
            <span class="material-icons-outlined">download</span>
            <span>Pivot Tabloyu Excel/CSV İndir</span>
          </button>
        </div>
      </div>

      <!-- Preset Quick Pills -->
      <div class="preset-strip">
        <span class="preset-lbl">Kayıtlı Görünümler:</span>
        @for (p of presets(); track p.id) {
          <button type="button" class="preset-pill" (click)="applyPreset(p.rowDim, p.colDim, p.metric)">
            <span class="material-icons-outlined">pivot_table_chart</span>
            {{ p.name }}
          </button>
        }
      </div>

      <!-- Pivot Dimension Controls -->
      <section class="ctrl-card">
        <div class="form-grid">
          <label>
            <span>Satır Boyutu (Row)</span>
            <select [ngModel]="rowDim()" (ngModelChange)="rowDim.set($event)">
              <option value="branch">Şube</option>
              <option value="customer">Müşteri / Cari</option>
              <option value="category">Ürün Kategorisi</option>
              <option value="salesRep">Plasiyer / Satış Temsilcisi</option>
              <option value="costCenter">Masraf Merkezi</option>
            </select>
          </label>
          <label>
            <span>Sütun Boyutu (Column)</span>
            <select [ngModel]="colDim()" (ngModelChange)="colDim.set($event)">
              <option value="month">Ay (Ekim / Kasım / Aralık)</option>
              <option value="channel">Satış Kanalı (Mağaza / B2B / E-Ticaret)</option>
              <option value="vatRate">KDV Oranı (%1 / %10 / %20)</option>
            </select>
          </label>
          <label>
            <span>Hesaplanan Metrik</span>
            <select [ngModel]="metric()" (ngModelChange)="metric.set($event)">
              <option value="revenue">Net Satış Cirosu (₺)</option>
              <option value="netProfit">Brüt Kâr (₺)</option>
              <option value="marginPct">Kâr Marjı (%)</option>
              <option value="qty">Satılan Miktar (Adet)</option>
            </select>
          </label>
          <label>
            <span>Görünüm Adı (Kaydet)</span>
            <div style="display:flex; gap:6px;">
              <input type="text" [(ngModel)]="presetName" placeholder="Örn: Plasiyer Aylık Kâr" style="flex:1" />
              <button type="button" class="btn-lime" (click)="savePreset()">Kaydet</button>
            </div>
          </label>
        </div>
      </section>

      <!-- Live Cross-Tab Pivot Table -->
      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>{{ dimLabel(rowDim()) }}</th>
                @for (col of pivot().colKeys; track col) {
                  <th style="text-align:right">{{ col }}</th>
                }
                <th style="text-align:right; color:#B9FF66">TOPLAM</th>
              </tr>
            </thead>
            <tbody>
              @for (r of pivot().rows; track r.rowKey) {
                <tr>
                  <td class="strong-txt">{{ r.rowKey }}</td>
                  @for (col of pivot().colKeys; track col) {
                    <td style="text-align:right">{{ formatCell(r.cells[col]) }}</td>
                  }
                  <td style="text-align:right; font-weight:800; color:#B9FF66">{{ formatCell(r.rowTotal) }}</td>
                </tr>
              }
            </tbody>
            <tfoot>
              <tr class="total-row">
                <td>GENEL TOPLAM</td>
                @for (col of pivot().colKeys; track col) {
                  <td style="text-align:right">{{ formatCell(pivot().colTotals[col]) }}</td>
                }
                <td style="text-align:right; color:#B9FF66">{{ formatCell(pivot().grandTotal) }}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <!-- GİB KDV İcmal Summary Strip -->
      <section class="ctrl-card">
        <h2 style="margin:0; font-size:1rem; display:inline-flex; align-items:center; gap:8px;">
          <span class="material-icons-outlined" style="color:#B9FF66">receipt_long</span>
          GİB Satış KDV İcmal Özeti (Oran Bazlı Matrah &amp; KDV)
        </h2>
        <div class="icmal-grid">
          @for (k of kdvIcmal(); track k.rate) {
            <div class="icm-box">
              <span>KDV {{ k.rate }} Satış Matrahı</span>
              <strong>₺{{ k.net.toLocaleString('tr-TR') }}</strong>
              <small>Hesaplanan KDV: ₺{{ k.vat.toLocaleString('tr-TR') }} ({{ k.count }} belge)</small>
            </div>
          }
        </div>
      </section>
    </div>
  `,
  styles: [`
    .erp-page { display: flex; flex-direction: column; gap: 18px; }
    .erp-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 14px; flex-wrap: wrap; }
    .erp-title { margin: 0 0 4px; font-size: 1.45rem; font-weight: 800; }
    .erp-sub { margin: 0; font-size: 0.85rem; color: var(--text-secondary); }
    .preset-strip { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .preset-lbl { font-size: 0.76rem; font-weight: 700; color: var(--text-secondary); }
    .preset-pill { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 999px; background: var(--bg-card); border: 1px solid var(--border-color); color: var(--text-primary); font-size: 0.76rem; font-weight: 700; cursor: pointer; }
    .preset-pill:hover { border-color: #B9FF66; color: #B9FF66; }
    .preset-pill .material-icons-outlined { font-size: 15px; color: #B9FF66; }
    .ctrl-card { padding: 18px 20px; border-radius: 18px; background: var(--bg-card); border: 1px solid var(--border-color); display: flex; flex-direction: column; gap: 14px; }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; }
    .form-grid label { display: flex; flex-direction: column; gap: 5px; }
    .form-grid span { font-size: 0.73rem; font-weight: 700; color: var(--text-secondary); }
    .form-grid input, .form-grid select { padding: 9px 11px; border-radius: 10px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-primary); font-size: 0.84rem; font-weight: 700; }
    .btn-lime { padding: 9px 14px; border-radius: 10px; background: #B9FF66; color: #0b0f17; border: none; font-weight: 800; font-size: 0.8rem; cursor: pointer; }
    .table-card { border-radius: 18px; background: var(--bg-card); border: 1px solid var(--border-color); overflow: hidden; }
    .table-responsive { overflow-x: auto; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 0.86rem; }
    .data-table th { text-align: left; padding: 12px 14px; font-size: 0.74rem; color: var(--text-secondary); border-bottom: 1px solid var(--border-color); }
    .data-table td { padding: 12px 14px; border-bottom: 1px solid var(--border-color); }
    .strong-txt { font-weight: 700; }
    .total-row td { font-weight: 800; background: rgba(185,255,102,0.06); border-top: 2px solid rgba(185,255,102,0.35); }
    .icmal-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
    .icm-box { padding: 13px 15px; border-radius: 14px; background: var(--bg-elevated); border: 1px solid var(--border-color); }
    .icm-box span { display: block; font-size: 0.72rem; color: var(--text-secondary); margin-bottom: 4px; }
    .icm-box strong { display: block; font-size: 1.18rem; font-weight: 800; color: #B9FF66; }
    .icm-box small { font-size: 0.72rem; color: var(--text-secondary); }
  `]
})
export class BiPivotComponent {
  private svc = inject(MrpPivotPortalService);
  private toast = inject(ToastService);

  readonly presets = computed(() => this.svc.state().savedPivotPresets);
  readonly rowDim = signal<PivotRowDim>('branch');
  readonly colDim = signal<PivotColDim>('month');
  readonly metric = signal<PivotMetric>('netProfit');
  presetName = '';

  readonly pivot = computed(() => this.svc.buildPivot(this.rowDim(), this.colDim(), this.metric()));

  readonly kdvIcmal = computed(() => {
    const rates: ('%20' | '%10' | '%1')[] = ['%20', '%10', '%1'];
    return rates.map(rate => {
      const items = BI_SALES_FACTS.filter(f => f.vatRate === rate);
      const net = items.reduce((s, f) => s + f.revenue, 0);
      const mult = rate === '%20' ? 0.2 : rate === '%10' ? 0.1 : 0.01;
      return { rate, net, vat: Math.round(net * mult), count: items.length };
    });
  });

  dimLabel(d: PivotRowDim): string {
    const map: Record<PivotRowDim, string> = {
      branch: 'Şube', customer: 'Müşteri / Cari', category: 'Ürün Kategorisi',
      salesRep: 'Plasiyer', costCenter: 'Masraf Merkezi'
    };
    return map[d];
  }

  formatCell(val: number): string {
    const m = this.metric();
    if (m === 'marginPct') return `%${val}`;
    if (m === 'qty') return `${val.toLocaleString('tr-TR')} Ad`;
    return `₺${val.toLocaleString('tr-TR')}`;
  }

  applyPreset(r: PivotRowDim, c: PivotColDim, m: PivotMetric): void {
    this.rowDim.set(r);
    this.colDim.set(c);
    this.metric.set(m);
  }

  savePreset(): void {
    this.svc.savePivotPreset(this.presetName, this.rowDim(), this.colDim(), this.metric());
    this.presetName = '';
    this.toast.success('Pivot Görünümü Kaydedildi', 'Kayıtlı görünümler çubuğuna eklendi.');
  }

  exportPivotCsv(): void {
    const p = this.pivot();
    const headers = [this.dimLabel(this.rowDim()), ...p.colKeys, 'TOPLAM'];
    const rows = [
      ...p.rows.map(r => [r.rowKey, ...p.colKeys.map(c => r.cells[c]), r.rowTotal]),
      ['GENEL TOPLAM', ...p.colKeys.map(c => p.colTotals[c]), p.grandTotal]
    ];
    const csv = buildSafeCsv(headers, rows);
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'multifo-bi-pivot-raporu.csv';
    a.click();
    URL.revokeObjectURL(url);
    this.toast.success('Pivot CSV İndirildi', 'Excel ile açılmaya hazır.');
  }
}
