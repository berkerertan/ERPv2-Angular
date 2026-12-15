import { sanitizeCsvDocument } from '../../core/security/security.util';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FxAdvisorService } from '../../core/services/fx-advisor.service';
import { ToastService } from '../../core/services/toast.service';
import { CurrencyRate, VatSummaryPeriod } from '../../core/models/fx-advisor.model';

@Component({
    selector: 'app-fx-advisor',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Çoklu Döviz &amp; Mali Müşavir<span class="curly">{{ '{' }}TCMB{{ '}' }}</span></h1>
          <p class="erp-sub">Canlı döviz kurları, kur farkı hesaplayıcı, KDV/Muhtasar ön hazırlık ve tek tıkla mali müşavir paketi</p>
        </div>
        <div class="erp-actions">
          <button type="button" class="btn btn-secondary" (click)="refreshRates()">
            <span class="material-icons-outlined">currency_exchange</span>
            <span>TCMB Kurlarını Güncelle</span>
          </button>
          <button type="button" class="btn btn-primary" (click)="exportAdvisorCsv()">
            <span class="material-icons-outlined">download</span>
            <span>Mali Müşavir Paketi İndir (CSV)</span>
          </button>
        </div>
      </div>

      <!-- Live FX Cards -->
      <div class="fx-grid">
        @for (r of rates(); track r.code) {
        <div class="fx-card">
          <div class="fx-top">
            <div>
              <span class="fx-code">{{ r.code }} / TRY</span>
              <div class="muted-txt">{{ r.name }}</div>
            </div>
            <span class="badge" [ngClass]="r.changePct >= 0 ? 'badge-success' : 'badge-danger'">
              {{ r.changePct >= 0 ? '+' : '' }}{{ r.changePct }}%
            </span>
          </div>
          <div class="fx-vals">
            <div><small>Alış</small><strong>₺{{ r.buying.toFixed(2) }}</strong></div>
            <div><small>Satış</small><strong style="color:var(--primary-400)">₺{{ r.selling.toFixed(2) }}</strong></div>
          </div>
          <div class="muted-txt" style="margin-top:8px">{{ r.updatedAt }}</div>
        </div>
        }
      </div>

      <!-- FX Difference Calculator -->
      <section class="calc-panel">
        <div class="calc-head">
          <h3>Döviz Kur Farkı Hesaplayıcı (Fatura → Tahsilat)</h3>
          <span class="muted-txt">Fatura tarihi ve ödeme tarihi arasındaki TL kur farkı</span>
        </div>
        <div class="calc-grid">
          <div class="form-group">
            <label class="form-label">Döviz Tutarı</label>
            <input type="number" class="form-input" [ngModel]="calcAmount()" (ngModelChange)="calcAmount.set(+$event || 0)" />
          </div>
          <div class="form-group">
            <label class="form-label">Fatura Kuru (₺)</label>
            <input type="number" step="0.01" class="form-input" [ngModel]="invoiceRate()" (ngModelChange)="invoiceRate.set(+$event || 0)" />
          </div>
          <div class="form-group">
            <label class="form-label">Ödeme Kuru (₺)</label>
            <input type="number" step="0.01" class="form-input" [ngModel]="paymentRate()" (ngModelChange)="paymentRate.set(+$event || 0)" />
          </div>
          <div class="calc-result" [class.positive]="fxDiff() >= 0" [class.negative]="fxDiff() < 0">
            <small>Kur Farkı (TL)</small>
            <strong>{{ fxDiff() >= 0 ? '+' : '' }}₺{{ fxDiff().toLocaleString('tr-TR', { maximumFractionDigits: 2 }) }}</strong>
            <span>{{ fxDiff() >= 0 ? 'Kambiyo Kârı (646)' : 'Kambiyo Zararı (656)' }}</span>
          </div>
        </div>
      </section>

      <!-- VAT & Withholding Advisor Table -->
      <div class="table-card">
        <div class="table-head">
          <h3>KDV &amp; Muhtasar Ön Hazırlık İcmali</h3>
          <span class="muted-txt">Dönem bazlı hesaplanan/indirilecek KDV özeti</span>
        </div>
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Dönem</th>
                <th>Fatura Adedi</th>
                <th>Hesaplanan KDV (Satış)</th>
                <th>İndirilecek KDV (Alış)</th>
                <th>Devreden KDV</th>
                <th>Ödenecek KDV</th>
                <th>Muhtasar Tahmini</th>
                <th>Durum</th>
                <th style="text-align:right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              @for (v of vatPeriods(); track v.period) {
              <tr>
                <td class="doc-no">{{ v.period }}</td>
                <td>{{ v.invoiceCount }} belge</td>
                <td class="strong-txt">₺{{ v.salesVat.toLocaleString('tr-TR') }}</td>
                <td class="muted-txt">₺{{ v.purchaseVat.toLocaleString('tr-TR') }}</td>
                <td class="muted-txt">₺{{ v.carryOverVat.toLocaleString('tr-TR') }}</td>
                <td class="strong-txt" style="color: var(--primary-400)">₺{{ v.payableVat.toLocaleString('tr-TR') }}</td>
                <td>₺{{ v.withholdingTax.toLocaleString('tr-TR') }}</td>
                <td><span class="badge" [ngClass]="vatBadge(v.status)">{{ vatLabel(v.status) }}</span></td>
                <td style="text-align:right">
                  @if (v.status === 'Preparing') {
                  <button type="button" class="btn btn-primary btn-sm" (click)="sendToAdvisor(v.period)">
                    Müşavire Gönder
                  </button>
                  } @else {
                  <span class="muted-txt">İletildi ✓</span>
                  }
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
      .curly { font-family: 'Space Grotesk', sans-serif; font-size: 0.78rem; color: var(--text-muted); vertical-align: super; margin-left: 4px; }
      .erp-sub { font-size: 0.84rem; color: var(--text-muted); margin-top: 2px; }
      .erp-actions { display: flex; gap: 10px; flex-wrap: wrap; }
      .fx-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
      .fx-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 22px; padding: 18px 20px; }
      .fx-top { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px; }
      .fx-code { font-size: 1.05rem; font-weight: 700; color: var(--text-primary); }
      .fx-vals { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; background: var(--bg-elevated); padding: 12px; border-radius: 14px; }
      .fx-vals small { display: block; font-size: 0.7rem; color: var(--text-muted); }
      .fx-vals strong { font-size: 1.25rem; color: var(--text-primary); }
      .calc-panel { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 22px; padding: 20px; }
      .calc-head { display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }
      .calc-head h3 { font-size: 1rem; font-weight: 600; }
      .calc-grid { display: grid; grid-template-columns: 1fr 1fr 1fr 1.3fr; gap: 12px; align-items: end; }
      .calc-result { padding: 12px 16px; border-radius: 16px; background: var(--bg-elevated); border: 1px solid var(--border-color); display: flex; flex-direction: column; gap: 2px; }
      .calc-result small { font-size: 0.7rem; color: var(--text-muted); }
      .calc-result strong { font-size: 1.25rem; }
      .calc-result span { font-size: 0.72rem; color: var(--text-secondary); }
      .calc-result.positive strong { color: var(--primary-400); }
      .calc-result.negative strong { color: var(--danger); }
      .table-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; overflow: hidden; }
      .table-head { padding: 18px 20px 12px; display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 8px; }
      .table-head h3 { font-size: 1.05rem; font-weight: 600; }
      .table-responsive { overflow-x: auto; }
      .doc-no { font-weight: 700; color: var(--primary-400); }
      .strong-txt { color: var(--text-primary); font-weight: 600; }
      .muted-txt { color: var(--text-muted); font-size: 0.76rem; }
      @media (max-width: 900px) { .fx-grid, .calc-grid { grid-template-columns: 1fr; } }
    `]
})
export class FxAdvisorComponent implements OnInit {
    private fxService = inject(FxAdvisorService);
    private toast = inject(ToastService);

    rates = signal<CurrencyRate[]>([]);
    vatPeriods = signal<VatSummaryPeriod[]>([]);

    calcAmount = signal(10000);
    invoiceRate = signal(34.10);
    paymentRate = signal(34.96);

    readonly fxDiff = computed(() =>
        Math.round((this.paymentRate() - this.invoiceRate()) * this.calcAmount() * 100) / 100
    );

    ngOnInit(): void {
        this.fxService.getRates().subscribe(r => this.rates.set(r));
        this.fxService.getVatPeriods().subscribe(v => this.vatPeriods.set(v));
    }

    refreshRates(): void {
        this.fxService.refreshRates().subscribe(r => {
            this.rates.set(r);
            this.toast.success('Kurlar Güncellendi', 'TCMB güncel alış/satış kurları yenilendi.');
        });
    }

    sendToAdvisor(period: string): void {
        this.fxService.markSentToAdvisor(period).subscribe(updated => {
            this.vatPeriods.set(updated);
            this.toast.success('Müşavire İletildi', `${period} dönemi KDV & Muhtasar paketi mali müşavire işaretlendi.`);
        });
    }

    exportAdvisorCsv(): void {
        const headers = ['Donem', 'FaturaAdedi', 'HesaplananKDV', 'IndirilecekKDV', 'DevredenKDV', 'OdenecekKDV', 'MuhtasarTahmini', 'Durum'];
        const rows = this.vatPeriods().map(v => [
            v.period, v.invoiceCount, v.salesVat, v.purchaseVat, v.carryOverVat, v.payableVat, v.withholdingTax, v.status
        ].join(';'));
        const csv = '\uFEFF' + [headers.join(';'), ...rows].join('\n');
        const blob = new Blob([sanitizeCsvDocument(csv)], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `stoknet-mali-musavir-icmal-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        this.toast.success('Paket İndirildi', 'Excel uyumlu Mali Müşavir CSV icmali indirildi.');
    }

    vatLabel(s: string): string {
        return s === 'Declared' ? 'Beyan Edildi' : s === 'SentToAdvisor' ? 'Müşavirde' : 'Hazırlanıyor';
    }

    vatBadge(s: string): string {
        return s === 'Declared' ? 'badge-success' : s === 'SentToAdvisor' ? 'badge-info' : 'badge-warning';
    }
}
