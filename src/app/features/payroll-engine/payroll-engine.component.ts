import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PayrollBordroAssetService } from '../../core/services/payroll-bordro-asset.service';
import { ToastService } from '../../core/services/toast.service';
import { buildSafeCsv, escapeHtml } from '../../core/security/security.util';

@Component({
  selector: 'app-payroll-engine',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">12 Aylık Türk SGK Bordro Motoru (Brüt ↔ Net)</h1>
          <p class="erp-sub">Logo Bordro Plus muadili: Kümülatif Gelir Vergisi dilimleri (%15–%40) · 7349 Asgari Ücret istisnası · 5510 %5 teşvik · BES &amp; MUHSGK</p>
        </div>
        <div class="erp-actions">
          <button type="button" class="btn btn-secondary" (click)="exportBankEftCsv()">
            <span class="material-icons-outlined">download</span>
            <span>Banka Maaş EFT CSV</span>
          </button>
          <button type="button" class="btn btn-primary" (click)="printPayslip()">
            <span class="material-icons-outlined">print</span>
            <span>A4 Maaş Pusulası Yazdır</span>
          </button>
        </div>
      </div>

      <!-- Mode & Parameters -->
      <section class="ctrl-card">
        <div class="mode-row">
          <button type="button" class="mode-pill" [class.active]="calcMode() === 'gross2net'" (click)="calcMode.set('gross2net')">
            Brütten Nete (12 Ay)
          </button>
          <button type="button" class="mode-pill" [class.active]="calcMode() === 'net2gross'" (click)="calcMode.set('net2gross')">
            Netten Brüte (Sabit Net Anlaşma Çözücü)
          </button>
          <div class="emp-quick">
            <span>Personel Seç:</span>
            @for (e of employees(); track e.id) {
              <button type="button" class="emp-chip" (click)="selectEmployee(e.fullName, e.monthlyGross, e.overtimeHours, e.besEnabled)">
                {{ e.fullName }}
              </button>
            }
          </div>
        </div>

        <div class="form-grid">
          <label><span>Personel Adı</span><input type="text" [(ngModel)]="employeeName" /></label>
          <label>
            <span>{{ calcMode() === 'gross2net' ? 'Aylık Brüt Ücret (₺)' : 'Hedeflenen Sabit Net Maaş (₺)' }}</span>
            <input type="number" [ngModel]="inputSalary()" (ngModelChange)="inputSalary.set(+$event || 33000)" min="20000" step="1000" />
          </label>
          <label><span>Asgari Ücret Brüt Bazı (₺)</span><input type="number" [ngModel]="minWage()" (ngModelChange)="minWage.set(+$event || 33000)" min="20000" /></label>
          <label><span>Aylık Fazla Mesai (Saat · ×1.5)</span><input type="number" [ngModel]="overtimeHrs()" (ngModelChange)="overtimeHrs.set(+$event || 0)" min="0" max="60" /></label>
        </div>

        <div class="toggles-row">
          <label class="chk-pill">
            <input type="checkbox" [ngModel]="use5510()" (ngModelChange)="use5510.set($event)" />
            <span>5510 %5 Hazine Teşviki (İşveren SGK %15,75)</span>
          </label>
          <label class="chk-pill">
            <input type="checkbox" [ngModel]="useBes()" (ngModelChange)="useBes.set($event)" />
            <span>BES Otomatik Katılım (%3 Kesinti)</span>
          </label>
        </div>
      </section>

      <!-- Annual KPI Strip -->
      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: #B9FF66">
          <span class="kpi-lbl">12 Ay Ortalama Net Maaş</span>
          <strong class="kpi-num">₺{{ annualSummary().avgNet.toLocaleString('tr-TR') }}</strong>
          <small>Ocak: ₺{{ rows()[0].netSalary.toLocaleString('tr-TR') }} → Aralık: ₺{{ rows()[11].netSalary.toLocaleString('tr-TR') }}</small>
        </div>
        <div class="kpi-box" style="--accent: #459bbe">
          <span class="kpi-lbl">Yıllık Toplam İşveren Maliyeti</span>
          <strong class="kpi-num">₺{{ annualSummary().totalEmployer.toLocaleString('tr-TR') }}</strong>
          <small>Aylık ort. ₺{{ Math.round(annualSummary().totalEmployer / 12).toLocaleString('tr-TR') }}</small>
        </div>
        <div class="kpi-box" style="--accent: #f59e0b">
          <span class="kpi-lbl">MUHSGK Yıllık Vergi + SGK</span>
          <strong class="kpi-num">₺{{ annualSummary().totalMuhsgk.toLocaleString('tr-TR') }}</strong>
          <small>Ödenecek Gelir/Damga + SGK Primi</small>
        </div>
        <div class="kpi-box" style="--accent: #a855f7">
          <span class="kpi-lbl">7349 Asgari Ücret Vergi İstisnası</span>
          <strong class="kpi-num">₺{{ annualSummary().totalTaxExempt.toLocaleString('tr-TR') }}</strong>
          <small>Yıl boyu düşülen yasal istisna</small>
        </div>
      </div>

      <!-- 12-Month Breakdown Table -->
      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Ay</th>
                <th>Toplam Brüt</th>
                <th>SGK+İşs. İşçi</th>
                <th>Kümülatif Matrah &amp; Dilim</th>
                <th>Ödenecek GV (İstisna Sonrası)</th>
                <th>Damga + BES</th>
                <th>Ele Geçen Net</th>
                <th>Toplam İşveren Maliyeti</th>
              </tr>
            </thead>
            <tbody>
              @for (r of rows(); track r.monthIndex) {
                <tr>
                  <td class="strong-txt">{{ r.monthName }}</td>
                  <td>₺{{ r.totalGross.toLocaleString('tr-TR') }}</td>
                  <td class="muted-txt">-₺{{ (r.sgkWorker + r.unempWorker).toLocaleString('tr-TR') }}</td>
                  <td>
                    <span>₺{{ r.cumulativeTaxBase.toLocaleString('tr-TR') }}</span>
                    <span class="br-chip" [class.high]="r.effectiveBracketPct >= 27">%{{ r.effectiveBracketPct }}</span>
                  </td>
                  <td style="color:#fcd34d">₺{{ r.payableIncomeTax.toLocaleString('tr-TR') }}</td>
                  <td class="muted-txt">₺{{ (r.payableStampTax + r.besDeduction).toLocaleString('tr-TR') }}</td>
                  <td class="strong-txt" style="color:#B9FF66">₺{{ r.netSalary.toLocaleString('tr-TR') }}</td>
                  <td class="strong-txt">₺{{ r.totalEmployerCost.toLocaleString('tr-TR') }}</td>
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
    .erp-sub { margin: 0; font-size: 0.85rem; color: var(--text-secondary); }
    .erp-actions { display: flex; gap: 8px; flex-wrap: wrap; }
    .ctrl-card { padding: 18px 20px; border-radius: 18px; background: var(--bg-card); border: 1.5px solid rgba(185,255,102,0.28); display: flex; flex-direction: column; gap: 14px; }
    .mode-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .mode-pill { padding: 8px 14px; border-radius: 11px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-secondary); font-weight: 700; font-size: 0.82rem; cursor: pointer; }
    .mode-pill.active { background: #B9FF66; border-color: #B9FF66; color: #0b0f17; }
    .emp-quick { margin-left: auto; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font-size: 0.76rem; color: var(--text-secondary); }
    .emp-chip { padding: 5px 10px; border-radius: 999px; background: rgba(69,155,190,0.14); border: 1px solid rgba(69,155,190,0.35); color: #7dd3fc; font-size: 0.74rem; font-weight: 700; cursor: pointer; }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(195px, 1fr)); gap: 12px; }
    .form-grid label { display: flex; flex-direction: column; gap: 5px; }
    .form-grid span { font-size: 0.73rem; font-weight: 700; color: var(--text-secondary); }
    .form-grid input { padding: 9px 11px; border-radius: 10px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-primary); font-size: 0.86rem; font-weight: 700; }
    .toggles-row { display: flex; gap: 10px; flex-wrap: wrap; }
    .chk-pill { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); font-size: 0.78rem; font-weight: 600; cursor: pointer; }
    .kpi-strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; }
    .kpi-box { padding: 14px 16px; border-radius: 16px; background: var(--bg-card); border: 1px solid var(--border-color); border-left: 3px solid var(--accent, #B9FF66); }
    .kpi-lbl { display: block; font-size: 0.73rem; color: var(--text-secondary); margin-bottom: 4px; }
    .kpi-num { display: block; font-size: 1.24rem; font-weight: 800; }
    .kpi-box small { font-size: 0.72rem; color: var(--text-secondary); }
    .table-card { border-radius: 18px; background: var(--bg-card); border: 1px solid var(--border-color); overflow: hidden; }
    .table-responsive { overflow-x: auto; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 0.83rem; }
    .data-table th { text-align: left; padding: 11px 12px; font-size: 0.72rem; color: var(--text-secondary); border-bottom: 1px solid var(--border-color); }
    .data-table td { padding: 10px 12px; border-bottom: 1px solid var(--border-color); vertical-align: middle; }
    .strong-txt { font-weight: 700; }
    .muted-txt { font-size: 0.76rem; color: var(--text-secondary); }
    .br-chip { margin-left: 6px; padding: 2px 7px; border-radius: 6px; background: rgba(69,155,190,0.16); color: #7dd3fc; font-size: 0.7rem; font-weight: 800; }
    .br-chip.high { background: rgba(245,158,11,0.2); color: #fcd34d; }
  `]
})
export class PayrollEngineComponent {
  readonly Math = Math;
  private svc = inject(PayrollBordroAssetService);
  private toast = inject(ToastService);

  readonly employees = computed(() => this.svc.state().employees);
  readonly calcMode = signal<'gross2net' | 'net2gross'>('gross2net');
  employeeName = 'Ahmet Yılmaz';
  readonly inputSalary = signal(82000);
  readonly minWage = signal(33000);
  readonly overtimeHrs = signal(4);
  readonly use5510 = signal(true);
  readonly useBes = signal(false);

  readonly rows = computed(() => {
    const opts = {
      minWageGross: this.minWage(),
      apply5510Incentive: this.use5510(),
      includeBes3Pct: this.useBes(),
      overtimeHours: this.overtimeHrs()
    };
    return this.calcMode() === 'gross2net'
      ? this.svc.simulate12MonthGrossToNet(this.inputSalary(), opts)
      : this.svc.solve12MonthNetToGross(this.inputSalary(), opts);
  });

  readonly annualSummary = computed(() => {
    const list = this.rows();
    const totalNet = list.reduce((s, r) => s + r.netSalary, 0);
    const totalEmployer = list.reduce((s, r) => s + r.totalEmployerCost, 0);
    const totalMuhsgk = list.reduce((s, r) => s + r.payableIncomeTax + r.payableStampTax + r.sgkWorker + r.unempWorker + r.employerSgk + r.employerUnemp, 0);
    const totalTaxExempt = list.reduce((s, r) => s + r.minWageTaxExempt, 0);
    return {
      avgNet: Math.round(totalNet / 12),
      totalEmployer: Math.round(totalEmployer),
      totalMuhsgk: Math.round(totalMuhsgk),
      totalTaxExempt: Math.round(totalTaxExempt)
    };
  });

  selectEmployee(name: string, gross: number, ot: number, bes: boolean): void {
    this.employeeName = name;
    this.calcMode.set('gross2net');
    this.inputSalary.set(gross);
    this.overtimeHrs.set(ot);
    this.useBes.set(bes);
  }

  exportBankEftCsv(): void {
    const emps = this.employees();
    const csv = buildSafeCsv(
      ['Personel', 'Departman', 'TCKN', 'IBAN', 'Brüt (₺)', 'Aralık Net Ödenecek (₺)'],
      emps.map(e => {
        const dec = this.svc.simulate12MonthGrossToNet(e.monthlyGross, {
          minWageGross: this.minWage(),
          apply5510Incentive: this.use5510(),
          includeBes3Pct: e.besEnabled,
          overtimeHours: e.overtimeHours
        })[11];
        return [e.fullName, e.department, e.tckn, e.iban, e.monthlyGross, dec.netSalary];
      })
    );
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'multifo-banka-maas-eft-listesi.csv';
    a.click();
    URL.revokeObjectURL(url);
    this.toast.success('Banka EFT Dosyası İndirildi', 'Tüm personelin net maaş transfer listesi hazır.');
  }

  printPayslip(): void {
    const dec = this.rows()[11];
    const win = window.open('', '_blank', 'noopener,noreferrer,width=720,height=620');
    if (!win) return;
    win.opener = null;
    win.document.write(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Ücret Hesap Pusulası</title></head><body style="font-family:Inter,Arial,sans-serif;padding:28px;">
      <h2>Multifo İK — 4857 Sayılı İş Kanunu Ücret Hesap Pusulası (Aralık 2026)</h2>
      <p><strong>Personel:</strong> ${escapeHtml(this.employeeName)} · <strong>Kümülatif Dilim:</strong> %${dec.effectiveBracketPct}</p>
      <table style="width:100%;border-collapse:collapse;margin-top:14px;">
        <tr><td style="padding:8px;border-bottom:1px solid #ddd;">Toplam Brüt Ücret (Mesai Dahil)</td><td style="padding:8px;border-bottom:1px solid #ddd;font-weight:700;">₺${dec.totalGross.toLocaleString('tr-TR')}</td></tr>
        <tr><td style="padding:8px;border-bottom:1px solid #ddd;">SGK İşçi (%14) + İşsizlik (%1)</td><td style="padding:8px;border-bottom:1px solid #ddd;">-₺${(dec.sgkWorker + dec.unempWorker).toLocaleString('tr-TR')}</td></tr>
        <tr><td style="padding:8px;border-bottom:1px solid #ddd;">Gelir Vergisi (Asgari Ücret İstisnası Düşülmüş)</td><td style="padding:8px;border-bottom:1px solid #ddd;">-₺${dec.payableIncomeTax.toLocaleString('tr-TR')}</td></tr>
        <tr><td style="padding:8px;border-bottom:1px solid #ddd;">Damga Vergisi + BES</td><td style="padding:8px;border-bottom:1px solid #ddd;">-₺${(dec.payableStampTax + dec.besDeduction).toLocaleString('tr-TR')}</td></tr>
        <tr><td style="padding:10px;background:#f1f5f9;font-weight:800;">NET ELE GEÇEN ÜCRET</td><td style="padding:10px;background:#f1f5f9;font-weight:800;">₺${dec.netSalary.toLocaleString('tr-TR')}</td></tr>
      </table>
      <p style="margin-top:34px;font-size:13px;">İşçi İmza: _____________________ &nbsp;&nbsp;&nbsp; İşveren Kaşe/İmza: _____________________</p>
    </body></html>`);
    win.document.close();
    setTimeout(() => win.print(), 250);
  }
}
