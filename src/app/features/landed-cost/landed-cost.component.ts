import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EnterpriseErpWave2Service } from '../../core/services/enterprise-erp-wave2.service';
import { ToastService } from '../../core/services/toast.service';
import { buildSafeCsv } from '../../core/security/security.util';

@Component({
  selector: 'app-landed-cost',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">İthalat Dosyası &amp; Maliyet Dağıtımı (Landed Cost)</h1>
          <p class="erp-sub">Navlun, sigorta, gümrük vergisi, ardiye ve müşavirlik giderlerini ithalat kalemlerine dağıtarak gerçek depo giriş maliyetini hesaplayın</p>
        </div>
        <div class="erp-actions">
          <button type="button" class="btn btn-primary" (click)="exportCsv()">
            <span class="material-icons-outlined">download</span>
            <span>Maliyet Dağıtım Dekontu CSV</span>
          </button>
        </div>
      </div>

      <!-- Import Cost Inputs -->
      <section class="ctrl-card">
        <div class="form-grid">
          <label><span>İthalat Dosya No</span><input type="text" [(ngModel)]="fileNo" /></label>
          <label><span>Gümrük USD Kuru (₺/$)</span><input type="number" [ngModel]="usdRate()" (ngModelChange)="usdRate.set(+$event || 1)" step="0.1" /></label>
          <label><span>Navlun + Sigorta (₺)</span><input type="number" [ngModel]="freightTl()" (ngModelChange)="freightTl.set(+$event || 0)" /></label>
          <label><span>Gümrük Vergisi + Damga (₺)</span><input type="number" [ngModel]="customsTl()" (ngModelChange)="customsTl.set(+$event || 0)" /></label>
          <label><span>Ardiye + Müşavirlik + İç Nakliye (₺)</span><input type="number" [ngModel]="brokerTl()" (ngModelChange)="brokerTl.set(+$event || 0)" /></label>
          <label>
            <span>Dağıtım Anahtarı (Yöntem)</span>
            <select [ngModel]="method()" (ngModelChange)="method.set($event)">
              <option value="value">Mal Bedeline (FOB Tutar) Göre</option>
              <option value="weight">Ağırlığa (kg) Göre</option>
              <option value="qty">Miktara (Adet) Göre</option>
            </select>
          </label>
        </div>

        <div class="kpi-strip">
          <div class="kpi-box" style="--accent: #459bbe">
            <span class="kpi-lbl">Toplam FOB Mal Bedeli</span>
            <strong class="kpi-num">₺{{ totalFobTl().toLocaleString('tr-TR') }}</strong>
          </div>
          <div class="kpi-box" style="--accent: #f59e0b">
            <span class="kpi-lbl">Dağıtılacak İthalat Masrafları</span>
            <strong class="kpi-num">₺{{ totalExpensesTl().toLocaleString('tr-TR') }}</strong>
          </div>
          <div class="kpi-box" style="--accent: #B9FF66">
            <span class="kpi-lbl">Toplam Depo Giriş Maliyeti</span>
            <strong class="kpi-num">₺{{ (totalFobTl() + totalExpensesTl()).toLocaleString('tr-TR') }}</strong>
          </div>
          <div class="kpi-box" style="--accent: #a855f7">
            <span class="kpi-lbl">Ortalama Masraf Biniş Oranı</span>
            <strong class="kpi-num">+%{{ avgUpliftPct() }}</strong>
          </div>
        </div>
      </section>

      <!-- Allocated Lines Table -->
      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>SKU &amp; İthal Ürün</th>
                <th>Adet &amp; Ağırlık</th>
                <th>Birim FOB ($)</th>
                <th>FOB Toplam (₺)</th>
                <th>Payına Düşen Masraf (₺)</th>
                <th>Gerçek Birim Depo Maliyeti</th>
                <th>Maliyet Artışı</th>
              </tr>
            </thead>
            <tbody>
              @for (row of allocated(); track row.line.id) {
                <tr>
                  <td>
                    <div class="strong-txt">{{ row.line.name }}</div>
                    <div class="muted-txt">{{ row.line.sku }}</div>
                  </td>
                  <td>{{ row.line.qty }} Adet · {{ row.line.totalWeightKg }} kg</td>
                  <td>\${{ row.line.unitFobUsd }}</td>
                  <td>₺{{ row.fobTl.toLocaleString('tr-TR') }}</td>
                  <td style="color:#fcd34d; font-weight:700">+₺{{ row.allocatedExpenseTl.toLocaleString('tr-TR') }}</td>
                  <td class="strong-txt" style="color:#B9FF66">₺{{ row.unitLandedTl.toLocaleString('tr-TR') }} / Adet</td>
                  <td><span class="up-chip">+%{{ row.upliftPct }}</span></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .erp-page { display: flex; flex-direction: column; gap: 18px; }
    .erp-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 14px; flex-wrap: wrap; }
    .erp-title { margin: 0 0 4px; font-size: 1.45rem; font-weight: 800; }
    .erp-sub { margin: 0; font-size: 0.86rem; color: var(--text-secondary); }
    .ctrl-card { padding: 18px 20px; border-radius: 18px; background: var(--bg-card); border: 1.5px solid rgba(185,255,102,0.28); display: flex; flex-direction: column; gap: 16px; }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(185px, 1fr)); gap: 12px; }
    .form-grid label { display: flex; flex-direction: column; gap: 5px; }
    .form-grid span { font-size: 0.74rem; font-weight: 700; color: var(--text-secondary); }
    .form-grid input, .form-grid select { padding: 9px 11px; border-radius: 10px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-primary); font-size: 0.85rem; font-weight: 700; }
    .kpi-strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; }
    .kpi-box { padding: 13px 15px; border-radius: 14px; background: var(--bg-elevated); border: 1px solid var(--border-color); border-left: 3px solid var(--accent, #B9FF66); }
    .kpi-lbl { display: block; font-size: 0.72rem; color: var(--text-secondary); margin-bottom: 4px; }
    .kpi-num { font-size: 1.2rem; font-weight: 800; }
    .table-card { border-radius: 18px; background: var(--bg-card); border: 1px solid var(--border-color); overflow: hidden; }
    .table-responsive { overflow-x: auto; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 0.85rem; }
    .data-table th { text-align: left; padding: 12px 14px; font-size: 0.74rem; color: var(--text-secondary); border-bottom: 1px solid var(--border-color); }
    .data-table td { padding: 12px 14px; border-bottom: 1px solid var(--border-color); vertical-align: middle; }
    .strong-txt { font-weight: 700; }
    .muted-txt { font-size: 0.75rem; color: var(--text-secondary); }
    .up-chip { padding: 3px 9px; border-radius: 999px; background: rgba(245,158,11,0.16); color: #fcd34d; font-weight: 800; font-size: 0.74rem; }
  `]
})
export class LandedCostComponent {
  private wave2 = inject(EnterpriseErpWave2Service);
  private toast = inject(ToastService);

  fileNo = 'ITH-2026-0048 (Shenzhen → Ambarlı)';
  readonly usdRate = signal(39.2);
  readonly freightTl = signal(94000);
  readonly customsTl = signal(128500);
  readonly brokerTl = signal(42500);
  readonly method = signal<'value' | 'weight' | 'qty'>('value');

  readonly totalExpensesTl = computed(() => this.freightTl() + this.customsTl() + this.brokerTl());

  readonly allocated = computed(() =>
    this.wave2.allocateLandedCosts(this.usdRate(), this.totalExpensesTl(), this.method())
  );

  readonly totalFobTl = computed(() =>
    this.allocated().reduce((s, r) => s + r.fobTl, 0)
  );

  readonly avgUpliftPct = computed(() =>
    Math.round((this.totalExpensesTl() / Math.max(1, this.totalFobTl())) * 1000) / 10
  );

  exportCsv(): void {
    const csv = buildSafeCsv(
      ['Dosya', 'SKU', 'Ürün', 'Adet', 'Ağırlık (kg)', 'FOB (₺)', 'Dağıtılan Masraf (₺)', 'Birim Landed Cost (₺)'],
      this.allocated().map(r => [
        this.fileNo, r.line.sku, r.line.name, r.line.qty, r.line.totalWeightKg,
        r.fobTl, r.allocatedExpenseTl, r.unitLandedTl
      ])
    );
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'multifo-ithalat-maliyet-dagitimi.csv';
    a.click();
    URL.revokeObjectURL(url);
    this.toast.success('Maliyet Dekontu İndirildi', 'Stok giriş birim maliyetleri CSV olarak hazır.');
  }
}
