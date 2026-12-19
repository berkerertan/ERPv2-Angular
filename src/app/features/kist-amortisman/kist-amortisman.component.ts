import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PayrollBordroAssetService } from '../../core/services/payroll-bordro-asset.service';

@Component({
  selector: 'app-kist-amortisman',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Kıst Amortisman (VUK m.320) &amp; 549 Yenileme Fonu</h1>
          <p class="erp-sub">Binek otomobillerde ay bazlı kıst amortisman son yıla devir tablosu + Demirbaş satış kârında 3 yıl vergi erteleme (549 Fon)</p>
        </div>
      </div>

      <!-- SECTION 1: Kıst Amortisman Schedule -->
      <section class="panel-card">
        <h2><span class="material-icons-outlined">directions_car</span> Kıst &amp; Hızlandırılmış Amortisman Planlayıcı</h2>
        <div class="form-grid">
          <label><span>Aktife Giriş Maliyeti (₺)</span><input type="number" [ngModel]="cost()" (ngModelChange)="cost.set(+$event || 100000)" /></label>
          <label><span>Faydalı Ömür (Yıl · Binek Oto = 5)</span><input type="number" [ngModel]="life()" (ngModelChange)="life.set(+$event || 5)" min="2" max="20" /></label>
          <label>
            <span>Aktife Giriş Ayı (1–12)</span>
            <select [ngModel]="acqMonth()" (ngModelChange)="acqMonth.set(+$event)">
              @for (m of months; track m.num) { <option [ngValue]="m.num">{{ m.num }} — {{ m.label }}</option> }
            </select>
          </label>
          <label>
            <span>Amortisman Yöntemi</span>
            <select [ngModel]="method()" (ngModelChange)="method.set($event)">
              <option value="Normal">Normal Amortisman</option>
              <option value="Azalan Bakiyeler">Azalan Bakiyeler (×2 Hızlandırılmış)</option>
            </select>
          </label>
        </div>
        <label class="chk-pill">
          <input type="checkbox" [ngModel]="isKist()" (ngModelChange)="isKist.set($event)" />
          <span>Binek Otomobil Kıst Amortisman Kuralı (VUK m.320) Uygula — Ayrılmayan 1. yıl tutarı son yıla eklenir</span>
        </label>

        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr><th>Yıl</th><th>Dönem Başı Net</th><th>Yıllık Amortisman</th><th>Birikmiş Amortisman</th><th>Yıl Sonu Net Değer</th><th>Yasal Açıklama</th></tr>
            </thead>
            <tbody>
              @for (row of schedule(); track row.year) {
                <tr>
                  <td class="strong-txt">{{ row.year }}. Yıl</td>
                  <td>₺{{ row.openingNet.toLocaleString('tr-TR') }}</td>
                  <td class="strong-txt" style="color:#B9FF66">₺{{ row.annualDepreciation.toLocaleString('tr-TR') }}</td>
                  <td>₺{{ row.accumulatedDep.toLocaleString('tr-TR') }}</td>
                  <td>₺{{ row.endingNet.toLocaleString('tr-TR') }}</td>
                  <td class="muted-txt">{{ row.note }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>

      <!-- SECTION 2: Asset Sale Gain/Loss & 549 Renewal Fund -->
      <section class="panel-card">
        <h2><span class="material-icons-outlined">savings</span> Sabit Kıymet Satış Kâr/Zarar &amp; 549 Yenileme Fonu (VUK m.328)</h2>
        <div class="form-grid">
          <label><span>Kayıtlı Alış Bedeli (₺)</span><input type="number" [ngModel]="saleOrigCost()" (ngModelChange)="saleOrigCost.set(+$event || 0)" /></label>
          <label><span>Birikmiş Amortisman (₺)</span><input type="number" [ngModel]="saleAccDep()" (ngModelChange)="saleAccDep.set(+$event || 0)" /></label>
          <label><span>Satış Bedeli (KDV Hariç ₺)</span><input type="number" [ngModel]="salePrice()" (ngModelChange)="salePrice.set(+$event || 0)" /></label>
        </div>

        <div class="kpi-strip">
          <div class="kpi-box" style="--accent: #459bbe">
            <span class="kpi-lbl">Net Defter Değeri</span>
            <strong class="kpi-num">₺{{ saleResult().netBookValue.toLocaleString('tr-TR') }}</strong>
          </div>
          <div class="kpi-box" [style.--accent]="saleResult().gainOrLoss >= 0 ? '#B9FF66' : '#ef4444'">
            <span class="kpi-lbl">Satış Kârı / Zararı</span>
            <strong class="kpi-num" [style.color]="saleResult().gainOrLoss >= 0 ? '#B9FF66' : '#fca5a5'">
              {{ saleResult().gainOrLoss >= 0 ? '+' : '' }}₺{{ saleResult().gainOrLoss.toLocaleString('tr-TR') }}
            </strong>
          </div>
          <div class="kpi-box" style="--accent: #a855f7">
            <span class="kpi-lbl">549 Yenileme Fonu Vergi Kalkanı (3 Yıl)</span>
            <strong class="kpi-num">₺{{ saleResult().deferredTaxVia549.toLocaleString('tr-TR') }}</strong>
            <small>{{ saleResult().accountPosting }}</small>
          </div>
        </div>
      </section>
    </div>
  `,
  styles: [`
    .erp-page { display: flex; flex-direction: column; gap: 18px; }
    .erp-title { margin: 0 0 4px; font-size: 1.45rem; font-weight: 800; }
    .erp-sub { margin: 0; font-size: 0.85rem; color: var(--text-secondary); }
    .panel-card { padding: 20px; border-radius: 18px; background: var(--bg-card); border: 1px solid var(--border-color); display: flex; flex-direction: column; gap: 14px; }
    .panel-card h2 { margin: 0; font-size: 1.04rem; display: inline-flex; align-items: center; gap: 8px; }
    .panel-card .material-icons-outlined { color: #B9FF66; font-size: 20px; }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(195px, 1fr)); gap: 12px; }
    .form-grid label { display: flex; flex-direction: column; gap: 5px; }
    .form-grid span { font-size: 0.73rem; font-weight: 700; color: var(--text-secondary); }
    .form-grid input, .form-grid select { padding: 9px 11px; border-radius: 10px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-primary); font-size: 0.85rem; font-weight: 700; }
    .chk-pill { display: inline-flex; align-items: center; gap: 8px; padding: 8px 13px; border-radius: 12px; background: rgba(185,255,102,0.08); border: 1px solid rgba(185,255,102,0.3); font-size: 0.8rem; font-weight: 600; cursor: pointer; align-self: flex-start; }
    .table-responsive { overflow-x: auto; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 0.84rem; }
    .data-table th { text-align: left; padding: 10px 12px; font-size: 0.73rem; color: var(--text-secondary); border-bottom: 1px solid var(--border-color); }
    .data-table td { padding: 10px 12px; border-bottom: 1px solid var(--border-color); }
    .strong-txt { font-weight: 700; }
    .muted-txt { font-size: 0.76rem; color: var(--text-secondary); }
    .kpi-strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 12px; }
    .kpi-box { padding: 14px 16px; border-radius: 16px; background: var(--bg-elevated); border: 1px solid var(--border-color); border-left: 3px solid var(--accent, #B9FF66); }
    .kpi-lbl { display: block; font-size: 0.73rem; color: var(--text-secondary); margin-bottom: 4px; }
    .kpi-num { display: block; font-size: 1.22rem; font-weight: 800; }
    .kpi-box small { font-size: 0.72rem; color: var(--text-secondary); }
  `]
})
export class KistAmortismanComponent {
  private svc = inject(PayrollBordroAssetService);

  readonly months = [
    { num: 1, label: 'Ocak' }, { num: 2, label: 'Şubat' }, { num: 3, label: 'Mart' },
    { num: 4, label: 'Nisan' }, { num: 5, label: 'Mayıs' }, { num: 6, label: 'Haziran' },
    { num: 7, label: 'Temmuz' }, { num: 8, label: 'Ağustos' }, { num: 9, label: 'Eylül' },
    { num: 10, label: 'Ekim' }, { num: 11, label: 'Kasım' }, { num: 12, label: 'Aralık' }
  ];

  readonly cost = signal(1800000);
  readonly life = signal(5);
  readonly acqMonth = signal(10); // Ekim -> 3/12 ay ilk yıl!
  readonly method = signal<'Normal' | 'Azalan Bakiyeler'>('Normal');
  readonly isKist = signal(true);

  readonly schedule = computed(() =>
    this.svc.calculateKistDepreciationSchedule(this.cost(), this.life(), this.acqMonth(), this.method(), this.isKist())
  );

  readonly saleOrigCost = signal(1400000);
  readonly saleAccDep = signal(840000);
  readonly salePrice = signal(1150000);

  readonly saleResult = computed(() =>
    this.svc.calculateAssetSaleAnd549Fund(this.saleOrigCost(), this.saleAccDep(), this.salePrice())
  );
}
