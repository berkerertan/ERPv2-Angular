import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { CompetitorErpService, PaymentLinkRecord } from '../../core/services/competitor-erp.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-payment-links',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Online Tahsilat Linki &amp; Sanal POS<span class="curly">{{ '{' }}{{ links().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">iyzico / PayTR / ParamPOS altyapısıyla müşteriye tek tık WhatsApp/SMS taksitli kredi kartı ödeme linki gönderin</p>
        </div>
        <div class="erp-actions">
          <a routerLink="/pay/PAY-9041" class="btn btn-secondary">
            <span class="material-icons-outlined">open_in_new</span>
            <span>Örnek Ödeme Ekranını Gör</span>
          </a>
        </div>
      </div>

      <!-- KPI Strip -->
      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: #B9FF66">
          <span class="kpi-lbl">Online Tahsil Edilen</span>
          <strong class="kpi-num">₺{{ paidTotal().toLocaleString('tr-TR') }}</strong>
          <small>{{ paidCount() }} başarılı kart işlemi</small>
        </div>
        <div class="kpi-box" style="--accent: #f59e0b">
          <span class="kpi-lbl">Bekleyen Ödeme Linkleri</span>
          <strong class="kpi-num">₺{{ pendingTotal().toLocaleString('tr-TR') }}</strong>
          <small>{{ pendingCount() }} açık tahsilat linki</small>
        </div>
        <div class="kpi-box" style="--accent: #459bbe">
          <span class="kpi-lbl">Ortalama Tahsilat Hızı</span>
          <strong class="kpi-num">18 Dakika</strong>
          <small>Havale beklemeye göre 12x daha hızlı</small>
        </div>
        <div class="kpi-box" style="--accent: #a855f7">
          <span class="kpi-lbl">Aktif Sanal POS Sağlayıcı</span>
          <strong class="kpi-num">3 Sağlayıcı</strong>
          <small>iyzico · PayTR · ParamPOS</small>
        </div>
      </div>

      <!-- Create Link Card -->
      <section class="create-card">
        <div class="create-head">
          <h2><span class="material-icons-outlined">add_card</span> Yeni Hızlı Tahsilat Linki Üret</h2>
          <span class="hint-chip">Ödeme alındığında cari &amp; fatura otomatik kapanır</span>
        </div>
        <div class="form-grid">
          <label>
            <span>Müşteri / Cari Adı</span>
            <input type="text" [(ngModel)]="customer" placeholder="Örn: Marmara İnşaat Ltd." />
          </label>
          <label>
            <span>Fatura / Belge No</span>
            <input type="text" [(ngModel)]="invoiceNo" placeholder="FTR-2026-0855" />
          </label>
          <label>
            <span>Tahsilat Tutarı (₺)</span>
            <input type="number" [(ngModel)]="amount" min="10" />
          </label>
          <label>
            <span>Sanal POS Sağlayıcı</span>
            <select [(ngModel)]="provider">
              <option value="iyzico">iyzico (%2.69 Komisyon)</option>
              <option value="PayTR">PayTR (%2.49 Komisyon)</option>
              <option value="ParamPOS">ParamPOS (%2.39 Komisyon)</option>
            </select>
          </label>
          <label>
            <span>Maksimum Taksit</span>
            <select [(ngModel)]="maxInstallments">
              <option [ngValue]="1">Sadece Tek Çekim</option>
              <option [ngValue]="3">3 Taksite Kadar</option>
              <option [ngValue]="6">6 Taksite Kadar</option>
              <option [ngValue]="9">9 Taksite Kadar</option>
            </select>
          </label>
          <label>
            <span>Açıklama</span>
            <input type="text" [(ngModel)]="description" placeholder="Ödeme açıklaması" />
          </label>
        </div>
        <div class="create-foot">
          <span class="net-preview">Tahmini Net Hesaba Geçen: <strong>₺{{ estimatedNet().toLocaleString('tr-TR') }}</strong></span>
          <button type="button" class="btn-lime" (click)="createLink()">
            <span class="material-icons-outlined">link</span>
            Tahsilat Linki Oluştur
          </button>
        </div>
      </section>

      <!-- Links Table -->
      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Kod &amp; Sağlayıcı</th>
                <th>Müşteri &amp; Fatura</th>
                <th>Tutar &amp; Taksit</th>
                <th>Durum</th>
                <th style="text-align:right">İşlemler</th>
              </tr>
            </thead>
            <tbody>
              @for (p of links(); track p.code) {
                <tr>
                  <td>
                    <div class="code-pill">{{ p.code }}</div>
                    <div class="muted-txt">{{ p.provider }} · %{{ p.commissionPct }}</div>
                  </td>
                  <td>
                    <div class="strong-txt">{{ p.customer }}</div>
                    <div class="muted-txt">{{ p.invoiceNo }} · {{ p.description }}</div>
                  </td>
                  <td>
                    <div class="strong-txt" style="color: #B9FF66">₺{{ p.amount.toLocaleString('tr-TR') }}</div>
                    <div class="muted-txt">{{ p.maxInstallments === 1 ? 'Tek Çekim' : p.maxInstallments + ' Taksit Açık' }}</div>
                  </td>
                  <td>
                    @if (p.status === 'Paid') {
                      <span class="badge badge-ok">Ödendi ✓ ({{ p.paidInstallments }} Taksit · ****{{ p.cardLast4 }})</span>
                    } @else if (p.status === 'Viewed') {
                      <span class="badge badge-info">Müşteri Açtı (İnceliyor)</span>
                    } @else {
                      <span class="badge badge-wait">Ödeme Bekliyor</span>
                    }
                  </td>
                  <td style="text-align:right">
                    <div class="row-actions">
                      <button type="button" class="act-btn" (click)="copyWhatsApp(p)" title="WhatsApp Ödeme Mesajı Kopyala">
                        <span class="material-icons-outlined">content_copy</span>
                        <span>WA Kopyala</span>
                      </button>
                      <a [routerLink]="['/pay', p.code]" class="act-btn act-lime">
                        <span class="material-icons-outlined">credit_card</span>
                        <span>Ödeme Ekranı</span>
                      </a>
                    </div>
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
    .erp-page { display: flex; flex-direction: column; gap: 18px; }
    .erp-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 14px; flex-wrap: wrap; }
    .erp-title { margin: 0 0 4px; font-size: 1.45rem; font-weight: 800; }
    .curly { color: #B9FF66; margin-left: 6px; }
    .erp-sub { margin: 0; font-size: 0.86rem; color: var(--text-secondary); }

    .kpi-strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; }
    .kpi-box {
      padding: 14px 16px; border-radius: 16px; background: var(--bg-card);
      border: 1px solid var(--border-color); border-left: 3px solid var(--accent, #B9FF66);
    }
    .kpi-lbl { display: block; font-size: 0.74rem; color: var(--text-secondary); margin-bottom: 4px; }
    .kpi-num { display: block; font-size: 1.25rem; font-weight: 800; }
    .kpi-box small { font-size: 0.72rem; color: var(--text-secondary); }

    .create-card {
      padding: 18px 20px; border-radius: 18px; background: var(--bg-card);
      border: 1.5px solid rgba(185,255,102,0.28); display: flex; flex-direction: column; gap: 14px;
    }
    .create-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
    .create-head h2 { margin: 0; font-size: 1rem; display: inline-flex; align-items: center; gap: 8px; }
    .create-head .material-icons-outlined { color: #B9FF66; font-size: 20px; }
    .hint-chip { font-size: 0.74rem; padding: 4px 10px; border-radius: 999px; background: rgba(185,255,102,0.12); color: #B9FF66; font-weight: 700; }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(185px, 1fr)); gap: 12px; }
    .form-grid label { display: flex; flex-direction: column; gap: 5px; }
    .form-grid span { font-size: 0.74rem; font-weight: 700; color: var(--text-secondary); }
    .form-grid input, .form-grid select {
      padding: 9px 11px; border-radius: 10px; background: var(--bg-elevated);
      border: 1px solid var(--border-color); color: var(--text-primary); font-size: 0.85rem; font-weight: 600;
    }
    .create-foot { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; }
    .net-preview { font-size: 0.84rem; color: var(--text-secondary); }
    .net-preview strong { color: #B9FF66; }
    .btn-lime {
      display: inline-flex; align-items: center; gap: 6px; padding: 10px 18px; border-radius: 12px;
      background: #B9FF66; color: #0b0f17; border: none; font-weight: 800; font-size: 0.84rem; cursor: pointer;
    }

    .table-card { border-radius: 18px; background: var(--bg-card); border: 1px solid var(--border-color); overflow: hidden; }
    .table-responsive { overflow-x: auto; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 0.85rem; }
    .data-table th { text-align: left; padding: 12px 14px; font-size: 0.74rem; color: var(--text-secondary); border-bottom: 1px solid var(--border-color); }
    .data-table td { padding: 12px 14px; border-bottom: 1px solid var(--border-color); vertical-align: middle; }
    .code-pill { display: inline-block; padding: 3px 8px; border-radius: 7px; background: rgba(185,255,102,0.14); color: #B9FF66; font-weight: 800; font-size: 0.78rem; margin-bottom: 3px; }
    .strong-txt { font-weight: 700; }
    .muted-txt { font-size: 0.76rem; color: var(--text-secondary); }
    .badge { padding: 4px 10px; border-radius: 999px; font-size: 0.72rem; font-weight: 700; }
    .badge-ok { background: rgba(34,197,94,0.16); color: #86efac; }
    .badge-info { background: rgba(69,155,190,0.18); color: #7dd3fc; }
    .badge-wait { background: rgba(245,158,11,0.16); color: #fcd34d; }
    .row-actions { display: inline-flex; gap: 6px; justify-content: flex-end; }
    .act-btn {
      display: inline-flex; align-items: center; gap: 5px; padding: 6px 10px; border-radius: 9px;
      background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-primary);
      font-size: 0.76rem; font-weight: 700; cursor: pointer; text-decoration: none;
    }
    .act-btn .material-icons-outlined { font-size: 15px; }
    .act-lime { background: rgba(185,255,102,0.14); border-color: rgba(185,255,102,0.4); color: #B9FF66; }
  `]
})
export class PaymentLinksComponent {
  private erp = inject(CompetitorErpService);
  private toast = inject(ToastService);

  readonly links = computed(() => this.erp.state().paymentLinks);
  readonly paidCount = computed(() => this.links().filter(l => l.status === 'Paid').length);
  readonly pendingCount = computed(() => this.links().filter(l => l.status !== 'Paid').length);
  readonly paidTotal = computed(() => this.links().filter(l => l.status === 'Paid').reduce((s, l) => s + l.amount, 0));
  readonly pendingTotal = computed(() => this.links().filter(l => l.status !== 'Paid').reduce((s, l) => s + l.amount, 0));

  customer = '';
  invoiceNo = 'FTR-2026-0855';
  description = 'Fatura Online Kart Tahsilatı';
  amount = 28500;
  provider: 'iyzico' | 'PayTR' | 'ParamPOS' = 'iyzico';
  maxInstallments: 1 | 3 | 6 | 9 = 6;

  estimatedNet(): number {
    const fee = this.provider === 'iyzico' ? 0.0269 : this.provider === 'PayTR' ? 0.0249 : 0.0239;
    return Math.round(Math.max(0, this.amount) * (1 - fee));
  }

  createLink(): void {
    const rec = this.erp.createPaymentLink({
      customer: this.customer || 'Yeni Müşteri Ltd.',
      invoiceNo: this.invoiceNo,
      description: this.description,
      amount: this.amount,
      provider: this.provider,
      maxInstallments: this.maxInstallments
    });
    this.customer = '';
    this.toast.success('Tahsilat Linki Oluşturuldu', `${rec.code} (/pay/${rec.code}) paylaşıma hazır.`);
  }

  copyWhatsApp(p: PaymentLinkRecord): void {
    const msg = `Merhaba ${p.customer}, ${p.invoiceNo} numaralı ₺${p.amount.toLocaleString('tr-TR')} tutarındaki faturanızı ${p.maxInstallments} taksite kadar güvenle ödemek için linkiniz: /pay/${p.code}`;
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(msg).catch(() => {});
    }
    this.toast.success('Ödeme Mesajı Kopyalandı', `${p.code} WhatsApp metni panoya alındı.`);
  }
}
