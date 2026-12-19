import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  CompetitorErpService,
  FxDifferenceRecord,
  GIB_TEVKIFAT_CODES
} from '../../core/services/competitor-erp.service';
import { SectorPainkillersService } from '../../core/services/sector-painkillers.service';
import { ToastService } from '../../core/services/toast.service';
import { escapeHtml } from '../../core/security/security.util';

@Component({
  selector: 'app-fx-tevkifat',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Döviz Kur Farkı &amp; KDV Tevkifat Merkezi</h1>
          <p class="erp-sub">Fatura vs. tahsilat kuru farklarını otomatik faturalandırın · GİB 601–627 kodlarıyla 2 No'lu KDV tevkifatı hesaplayın</p>
        </div>
      </div>

      <div class="split-2">
        <!-- LEFT: KDV Tevkifat (GİB 601-627) -->
        <section class="panel-card">
          <div class="panel-head">
            <div>
              <h2><span class="material-icons-outlined">percent</span> KDV Tevkifat (2 No'lu KDV) Hesaplayıcı</h2>
              <p>GİB kısmi tevkifat kodlarıyla alıcı/satıcı KDV bölüşümünü hatasız çıkarır ve e-Fatura’ya aktarır.</p>
            </div>
          </div>

          <div class="form-grid">
            <label>
              <span>Müşteri / Alıcı Unvanı</span>
              <input type="text" [(ngModel)]="tevCustomer" />
            </label>
            <label>
              <span>GİB Tevkifat Kodu &amp; Oranı</span>
              <select [ngModel]="selectedCode()" (ngModelChange)="selectedCode.set($event)">
                @for (c of gibCodes; track c.code) {
                  <option [value]="c.code">{{ c.code }} — {{ c.label }}</option>
                }
              </select>
            </label>
            <label>
              <span>Hizmet / Mal Matrahı (KDV Hariç ₺)</span>
              <input type="number" [ngModel]="tevNet()" (ngModelChange)="tevNet.set(+$event || 0)" min="100" />
            </label>
            <label>
              <span>KDV Oranı (%)</span>
              <select [ngModel]="tevVatRate()" (ngModelChange)="tevVatRate.set(+$event)">
                <option [ngValue]="20">%20 (Standart)</option>
                <option [ngValue]="10">%10 (İndirimli)</option>
              </select>
            </label>
          </div>

          <div class="calc-kpis">
            <div class="ck"><span>Toplam Hesaplanan KDV</span><strong>₺{{ tevResult().totalVat.toLocaleString('tr-TR') }}</strong></div>
            <div class="ck ck-warn"><span>Alıcı Tevkif (2 No'lu KDV · {{ activeGib().numerator }}/10)</span><strong>₺{{ tevResult().buyerWithheldVat.toLocaleString('tr-TR') }}</strong></div>
            <div class="ck ck-info"><span>Satıcı Beyan KDV ({{ 10 - activeGib().numerator }}/10)</span><strong>₺{{ tevResult().sellerCollectedVat.toLocaleString('tr-TR') }}</strong></div>
            <div class="ck ck-lime"><span>Müşteriden Tahsil Edilecek Net</span><strong>₺{{ tevResult().payableToSeller.toLocaleString('tr-TR') }}</strong></div>
          </div>

          <div class="panel-actions">
            <button type="button" class="btn-lime" (click)="sendTevkifatToEFatura()">
              <span class="material-icons-outlined">receipt_long</span>
              Tevkifatlı e-Fatura Taslağına Aktar
            </button>
            <button type="button" class="btn-outline" (click)="printTevkifatSlip()">
              <span class="material-icons-outlined">print</span>
              A4 Tevkifat Özeti Yazdır
            </button>
          </div>
        </section>

        <!-- RIGHT: Döviz Kur Farkı Faturası -->
        <section class="panel-card">
          <div class="panel-head">
            <div>
              <h2><span class="material-icons-outlined">currency_exchange</span> Döviz Kur Farkı Faturası Motoru</h2>
              <p>Fatura kuru ile tahsilat günü kuru arasındaki farktan doğan lehine/aleyhine kur farkı faturası.</p>
            </div>
            <span class="kpi-pill">Açık: {{ openFxCount() }} Kayıt</span>
          </div>

          <div class="inline-fx">
            <input type="text" [(ngModel)]="fxCustomer" placeholder="Cari Adı" />
            <select [(ngModel)]="fxCurrency"><option value="USD">USD</option><option value="EUR">EUR</option></select>
            <input type="number" [(ngModel)]="fxAmount" placeholder="Tutar" />
            <input type="number" [(ngModel)]="fxInvRate" step="0.05" placeholder="Fatura Kuru" />
            <input type="number" [(ngModel)]="fxPayRate" step="0.05" placeholder="Ödeme Kuru" />
            <button type="button" class="btn-lime btn-sm" (click)="addFx()">+ Ekle</button>
          </div>

          <div class="fx-list">
            @for (f of fxItems(); track f.id) {
              @let calc = erp.computeFxDifference(f);
              <div class="fx-row" [class.done]="f.invoiced">
                <div>
                  <strong>{{ f.customer }}</strong>
                  <div class="muted-txt">
                    {{ f.invoiceNo }} · {{ f.fxAmount.toLocaleString('tr-TR') }} {{ f.currency }} · Kur {{ f.invoiceRate }} → {{ f.paymentRate }}
                  </div>
                </div>
                <div class="fx-right">
                  <div class="fx-amt" [class.neg]="calc.direction.startsWith('Aleyhine')">
                    {{ calc.direction }}: ₺{{ calc.totalTl.toLocaleString('tr-TR') }}
                  </div>
                  @if (f.invoiced) {
                    <span class="badge-ok">Faturalandı ✓</span>
                  } @else {
                    <button type="button" class="mini-lime" (click)="invoiceFx(f)">e-Fatura Kes</button>
                  }
                </div>
              </div>
            }
          </div>
        </section>
      </div>
    </div>
  `,
  styles: [`
    .erp-page { display: flex; flex-direction: column; gap: 18px; }
    .erp-title { margin: 0 0 4px; font-size: 1.45rem; font-weight: 800; }
    .erp-sub { margin: 0; font-size: 0.86rem; color: var(--text-secondary); }
    .split-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(420px, 1fr)); gap: 18px; align-items: start; }
    .panel-card { padding: 20px; border-radius: 18px; background: var(--bg-card); border: 1px solid var(--border-color); display: flex; flex-direction: column; gap: 16px; }
    .panel-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; }
    .panel-head h2 { margin: 0 0 4px; font-size: 1.05rem; display: inline-flex; align-items: center; gap: 8px; }
    .panel-head .material-icons-outlined { color: #B9FF66; font-size: 20px; }
    .panel-head p { margin: 0; font-size: 0.8rem; color: var(--text-secondary); }
    .kpi-pill { padding: 4px 10px; border-radius: 999px; background: rgba(245,158,11,0.16); color: #fcd34d; font-size: 0.74rem; font-weight: 700; white-space: nowrap; }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(185px, 1fr)); gap: 12px; }
    .form-grid label { display: flex; flex-direction: column; gap: 5px; }
    .form-grid span { font-size: 0.74rem; font-weight: 700; color: var(--text-secondary); }
    .form-grid input, .form-grid select { padding: 9px 11px; border-radius: 10px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-primary); font-size: 0.84rem; font-weight: 600; }
    .calc-kpis { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }
    .ck { padding: 12px; border-radius: 12px; background: var(--bg-elevated); border: 1px solid var(--border-color); }
    .ck span { display: block; font-size: 0.72rem; color: var(--text-secondary); margin-bottom: 4px; }
    .ck strong { font-size: 1.08rem; font-weight: 800; }
    .ck-lime { border-color: rgba(185,255,102,0.45); background: rgba(185,255,102,0.09); }
    .ck-lime strong { color: #B9FF66; }
    .ck-warn { border-color: rgba(245,158,11,0.4); background: rgba(245,158,11,0.08); }
    .ck-warn strong { color: #fcd34d; }
    .ck-info { border-color: rgba(69,155,190,0.4); background: rgba(69,155,190,0.08); }
    .ck-info strong { color: #7dd3fc; }
    .panel-actions { display: flex; gap: 10px; flex-wrap: wrap; }
    .btn-lime, .btn-outline { display: inline-flex; align-items: center; gap: 6px; padding: 10px 15px; border-radius: 11px; font-size: 0.82rem; font-weight: 800; cursor: pointer; }
    .btn-lime { background: #B9FF66; color: #0b0f17; border: none; }
    .btn-sm { padding: 8px 12px; }
    .btn-outline { background: var(--bg-elevated); color: var(--text-primary); border: 1px solid var(--border-color); }
    .inline-fx { display: grid; grid-template-columns: 1.4fr 0.7fr 0.8fr 0.8fr 0.8fr auto; gap: 6px; }
    @media (max-width: 720px) { .inline-fx { grid-template-columns: 1fr 1fr; } }
    .inline-fx input, .inline-fx select { padding: 8px; border-radius: 9px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-primary); font-size: 0.8rem; min-width: 0; }
    .fx-list { display: flex; flex-direction: column; gap: 10px; }
    .fx-row { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 12px 14px; border-radius: 14px; background: var(--bg-elevated); border: 1px solid var(--border-color); }
    .fx-row.done { opacity: 0.7; }
    .muted-txt { font-size: 0.75rem; color: var(--text-secondary); margin-top: 2px; }
    .fx-right { text-align: right; display: flex; flex-direction: column; align-items: flex-end; gap: 6px; }
    .fx-amt { font-weight: 800; font-size: 0.86rem; color: #B9FF66; }
    .fx-amt.neg { color: #f87171; }
    .mini-lime { padding: 5px 10px; border-radius: 8px; background: #B9FF66; color: #0b0f17; border: none; font-weight: 800; font-size: 0.74rem; cursor: pointer; }
    .badge-ok { font-size: 0.72rem; padding: 3px 8px; border-radius: 999px; background: rgba(34,197,94,0.16); color: #86efac; font-weight: 700; }
  `]
})
export class FxTevkifatComponent {
  public erp = inject(CompetitorErpService);
  private pk = inject(SectorPainkillersService);
  private toast = inject(ToastService);
  private router = inject(Router);

  readonly gibCodes = GIB_TEVKIFAT_CODES;
  readonly selectedCode = signal('601');
  readonly tevNet = signal(250000);
  readonly tevVatRate = signal(20);
  tevCustomer = 'Kuzey Yapı İnşaat A.Ş.';

  readonly activeGib = computed(() =>
    this.gibCodes.find(c => c.code === this.selectedCode()) ?? this.gibCodes[0]
  );

  readonly tevResult = computed(() =>
    this.erp.calculateTevkifat(this.tevNet(), this.tevVatRate(), this.activeGib().numerator, this.activeGib().denominator)
  );

  readonly fxItems = computed(() => this.erp.state().fxDifferences);
  readonly openFxCount = computed(() => this.fxItems().filter(f => !f.invoiced).length);

  fxCustomer = '';
  fxCurrency: 'USD' | 'EUR' = 'USD';
  fxAmount = 10000;
  fxInvRate = 37.5;
  fxPayRate = 39.2;

  addFx(): void {
    this.erp.addFxDifference({
      customer: this.fxCustomer.trim() || 'Döviz Cari Ltd.',
      invoiceNo: `FTR-2026-0${Math.floor(860 + Math.random() * 99)}`,
      currency: this.fxCurrency,
      fxAmount: Math.max(100, Number(this.fxAmount) || 5000),
      invoiceRate: Number(this.fxInvRate) || 37.5,
      paymentRate: Number(this.fxPayRate) || 39.2
    });
    this.fxCustomer = '';
    this.toast.success('Kur Farkı Kaydı Eklendi', 'Tahsilat kur farkı otomatik hesaplandı.');
  }

  invoiceFx(f: FxDifferenceRecord): void {
    const calc = this.erp.computeFxDifference(f);
    this.erp.markFxInvoiced(f.id);
    this.pk.queueErpBridgeDraft({
      sourceSector: 'Kur Farkı Faturası Motoru',
      target: 'efatura',
      customer: f.customer,
      description: `${f.invoiceNo} Kur Farkı (${f.fxAmount} ${f.currency} · ${f.invoiceRate}→${f.paymentRate})`,
      amount: calc.diffTl
    });
    this.toast.success('Kur Farkı e-Fatura Taslağı Hazır', `₺${calc.totalTl.toLocaleString('tr-TR')} e-Fatura ekranına aktarılıyor.`);
    this.router.navigate(['/invoices/efatura']);
  }

  sendTevkifatToEFatura(): void {
    const g = this.activeGib();
    const res = this.tevResult();
    this.pk.queueErpBridgeDraft({
      sourceSector: `KDV Tevkifat (${g.code} · ${g.numerator}/10)`,
      target: 'efatura',
      customer: this.tevCustomer || 'Kurumsal Müşteri',
      description: `GİB ${g.code} Tevkifatlı Fatura (${g.numerator}/10 · 2 No'lu KDV: ₺${res.buyerWithheldVat.toLocaleString('tr-TR')})`,
      amount: res.netAmount
    });
    this.toast.success('Tevkifatlı Taslak Hazır', `GİB ${g.code} e-Fatura ekranına aktarılıyor.`);
    this.router.navigate(['/invoices/efatura']);
  }

  printTevkifatSlip(): void {
    const g = this.activeGib();
    const r = this.tevResult();
    const win = window.open('', '_blank', 'noopener,noreferrer,width=680,height=560');
    if (!win) return;
    win.opener = null;
    win.document.write(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>KDV Tevkifat Özeti</title></head><body style="font-family:Inter,Arial,sans-serif;padding:28px;">
      <h2>Multifo — KDV Tevkifatı (2 No'lu KDV) Hesap Özeti</h2>
      <p><strong>Alıcı:</strong> ${escapeHtml(this.tevCustomer)} · <strong>GİB Kodu:</strong> ${escapeHtml(g.code + ' - ' + g.label)}</p>
      <table style="width:100%;border-collapse:collapse;margin-top:14px;">
        <tr><td style="padding:9px;border-bottom:1px solid #ddd;">Matrah (KDV Hariç)</td><td style="padding:9px;border-bottom:1px solid #ddd;font-weight:700;">₺${r.netAmount.toLocaleString('tr-TR')}</td></tr>
        <tr><td style="padding:9px;border-bottom:1px solid #ddd;">Toplam KDV (%${this.tevVatRate()})</td><td style="padding:9px;border-bottom:1px solid #ddd;font-weight:700;">₺${r.totalVat.toLocaleString('tr-TR')}</td></tr>
        <tr><td style="padding:9px;border-bottom:1px solid #ddd;">Alıcı Tevkifatı (2 No'lu KDV · ${g.numerator}/10)</td><td style="padding:9px;border-bottom:1px solid #ddd;font-weight:700;">₺${r.buyerWithheldVat.toLocaleString('tr-TR')}</td></tr>
        <tr><td style="padding:9px;border-bottom:1px solid #ddd;">Satıcı Beyan KDV (${10 - g.numerator}/10)</td><td style="padding:9px;border-bottom:1px solid #ddd;font-weight:700;">₺${r.sellerCollectedVat.toLocaleString('tr-TR')}</td></tr>
        <tr><td style="padding:10px;background:#f1f5f9;font-weight:800;">Müşteriden Tahsil Edilecek Toplam</td><td style="padding:10px;background:#f1f5f9;font-weight:800;">₺${r.payableToSeller.toLocaleString('tr-TR')}</td></tr>
      </table>
    </body></html>`);
    win.document.close();
    setTimeout(() => win.print(), 250);
  }
}
