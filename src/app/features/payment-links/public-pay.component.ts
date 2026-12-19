import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { CompetitorErpService } from '../../core/services/competitor-erp.service';

@Component({
  selector: 'app-public-pay',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  template: `
    <div class="pay-page">
      <div class="pay-shell">
        <header class="pay-top">
          <a routerLink="/" class="pay-brand">
            <span class="dot"></span>
            <strong>Multifo</strong>
            <span>Güvenli Online Tahsilat</span>
          </a>
          <a routerLink="/payment-links" class="back-btn">
            <span class="material-icons-outlined">arrow_back</span>
            Tahsilat Linklerine Dön
          </a>
        </header>

        @if (link(); as p) {
          <div class="pay-grid">
            <section class="invoice-summary">
              <span class="sec-badge"><span class="material-icons-outlined">verified_user</span> 256-Bit 3D Secure · {{ p.provider }}</span>
              <h1>{{ p.customer }}</h1>
              <p class="inv-desc">{{ p.invoiceNo }} · {{ p.description }}</p>

              <div class="amt-box">
                <span>Ödenecek Toplam Tutar</span>
                <strong>₺{{ totalWithInstallment().toLocaleString('tr-TR') }}</strong>
                <small>{{ selectedInstallment() === 1 ? 'Tek Çekim · Vade Farksız' : selectedInstallment() + ' Taksit × ₺' + monthlyAmount().toLocaleString('tr-TR') }}</small>
              </div>

              <div class="inst-list">
                <label class="inst-lbl">Taksit Seçeneği</label>
                <div class="inst-pills">
                  @for (opt of installmentOptions(); track opt) {
                    <button type="button" class="inst-pill" [class.active]="selectedInstallment() === opt" (click)="selectedInstallment.set(opt)">
                      {{ opt === 1 ? 'Tek Çekim' : opt + ' Taksit' }}
                    </button>
                  }
                </div>
              </div>
            </section>

            <section class="checkout-card">
              @if (p.status === 'Paid') {
                <div class="paid-state">
                  <span class="material-icons-outlined">check_circle</span>
                  <h2>Ödeme Başarıyla Tamamlandı!</h2>
                  <p>₺{{ p.amount.toLocaleString('tr-TR') }} tutarındaki tahsilatınız ({{ p.paidInstallments }} Taksit · ****{{ p.cardLast4 }}) {{ p.paidAt }} itibarıyla cari hesabınıza işlendi.</p>
                  <a routerLink="/payment-links" class="btn-pay-lime">ERP Tahsilat Paneline Dön</a>
                </div>
              } @else {
                <h2>Kart Bilgileri (Demo Güvenli Önizleme)</h2>
                <div class="card-fields">
                  <label>
                    <span>Kart Üzerindeki İsim</span>
                    <input type="text" [(ngModel)]="cardHolder" placeholder="AD SOYAD" />
                  </label>
                  <label>
                    <span>Kart Numarası (Demo)</span>
                    <input type="text" [(ngModel)]="cardNumber" maxlength="19" placeholder="4543 6000 0000 4242" />
                  </label>
                  <div class="two-col">
                    <label>
                      <span>Son Kullanma</span>
                      <input type="text" [(ngModel)]="expiry" placeholder="09/29" />
                    </label>
                    <label>
                      <span>CVV</span>
                      <input type="text" [(ngModel)]="cvv" maxlength="3" placeholder="312" />
                    </label>
                  </div>
                </div>
                <button type="button" class="btn-pay-lime" (click)="completePayment(p.code)">
                  <span class="material-icons-outlined">lock</span>
                  ₺{{ totalWithInstallment().toLocaleString('tr-TR') }} Güvenle Öde
                </button>
                <p class="demo-note">Bu ekran demo önizlemesidir; gerçek kart çekimi yapılmaz. Ödeme tamamlandığında Multifo cari/link durumu anında "Ödendi" olur.</p>
              }
            </section>
          </div>
        } @else {
          <div class="not-found">
            <span class="material-icons-outlined">link_off</span>
            <h2>Ödeme linki bulunamadı</h2>
            <p>Geçerli bir link kodu girin (örn. <code>/pay/PAY-9041</code>) veya panelden yeni tahsilat linki üretin.</p>
            <a routerLink="/pay/PAY-9041" class="btn-pay-lime">Örnek Linki Aç (PAY-9041)</a>
          </div>
        }
      </div>
    </div>
  `,
  styles: [`
    .pay-page { min-height: 100vh; background: #0b0f17; color: #f8fafc; padding: 28px 20px 60px; }
    .pay-shell { max-width: 960px; margin: 0 auto; display: flex; flex-direction: column; gap: 22px; }
    .pay-top { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; }
    .pay-brand { display: inline-flex; align-items: center; gap: 9px; text-decoration: none; color: #fff; font-size: 1.05rem; }
    .dot { width: 14px; height: 14px; border-radius: 5px; background: #B9FF66; }
    .pay-brand span:last-child { font-size: 0.78rem; color: #94a3b8; border-left: 1px solid rgba(255,255,255,0.14); padding-left: 10px; }
    .back-btn {
      display: inline-flex; align-items: center; gap: 6px; padding: 8px 14px; border-radius: 999px;
      background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.12); color: #cbd5e1;
      text-decoration: none; font-size: 0.82rem; font-weight: 600;
    }
    .pay-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
    @media (max-width: 820px) { .pay-grid { grid-template-columns: 1fr; } }
    .invoice-summary, .checkout-card, .not-found {
      background: #131926; border: 1px solid rgba(255,255,255,0.09); border-radius: 22px; padding: 24px;
    }
    .sec-badge {
      display: inline-flex; align-items: center; gap: 6px; padding: 5px 11px; border-radius: 999px;
      background: rgba(185,255,102,0.12); color: #B9FF66; font-size: 0.74rem; font-weight: 700; margin-bottom: 12px;
    }
    .sec-badge .material-icons-outlined { font-size: 15px; }
    .invoice-summary h1 { margin: 0 0 6px; font-size: 1.35rem; }
    .inv-desc { margin: 0 0 18px; color: #94a3b8; font-size: 0.88rem; }
    .amt-box {
      padding: 16px; border-radius: 16px; background: rgba(185,255,102,0.08);
      border: 1px solid rgba(185,255,102,0.3); margin-bottom: 18px;
    }
    .amt-box span { display: block; font-size: 0.76rem; color: #cbd5e1; }
    .amt-box strong { display: block; font-size: 1.9rem; font-weight: 900; color: #B9FF66; margin: 4px 0; }
    .amt-box small { font-size: 0.78rem; color: #94a3b8; }
    .inst-lbl { display: block; font-size: 0.78rem; font-weight: 700; color: #cbd5e1; margin-bottom: 8px; }
    .inst-pills { display: flex; gap: 8px; flex-wrap: wrap; }
    .inst-pill {
      padding: 8px 14px; border-radius: 10px; background: rgba(255,255,255,0.05);
      border: 1px solid rgba(255,255,255,0.12); color: #cbd5e1; font-weight: 700; cursor: pointer;
    }
    .inst-pill.active { background: #B9FF66; border-color: #B9FF66; color: #0b0f17; }
    .checkout-card h2 { margin: 0 0 16px; font-size: 1.05rem; }
    .card-fields { display: flex; flex-direction: column; gap: 12px; margin-bottom: 18px; }
    .card-fields label { display: flex; flex-direction: column; gap: 5px; }
    .card-fields span { font-size: 0.74rem; color: #94a3b8; font-weight: 700; }
    .card-fields input {
      padding: 11px 12px; border-radius: 12px; background: #0c111b; border: 1px solid rgba(255,255,255,0.12);
      color: #fff; font-size: 0.92rem; font-weight: 600;
    }
    .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .btn-pay-lime {
      width: 100%; display: inline-flex; justify-content: center; align-items: center; gap: 8px;
      padding: 13px 18px; border-radius: 14px; background: #B9FF66; color: #0b0f17;
      border: none; font-weight: 800; font-size: 0.94rem; cursor: pointer; text-decoration: none;
    }
    .demo-note { margin: 12px 0 0; font-size: 0.74rem; color: #64748b; line-height: 1.45; }
    .paid-state { text-align: center; padding: 20px 8px; display: flex; flex-direction: column; align-items: center; gap: 12px; }
    .paid-state .material-icons-outlined { font-size: 52px; color: #B9FF66; }
    .paid-state h2 { margin: 0; }
    .paid-state p { margin: 0; color: #cbd5e1; font-size: 0.88rem; }
    .not-found { text-align: center; padding: 40px 24px; display: flex; flex-direction: column; align-items: center; gap: 10px; }
    .not-found .material-icons-outlined { font-size: 44px; color: #64748b; }
  `]
})
export class PublicPayComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private erp = inject(CompetitorErpService);

  readonly code = signal('PAY-9041');
  readonly selectedInstallment = signal(1);
  cardHolder = 'AHMET YILMAZ';
  cardNumber = '4543 6000 0000 4242';
  expiry = '09/29';
  cvv = '312';

  readonly link = computed(() => this.erp.resolvePaymentLink(this.code()));

  readonly installmentOptions = computed(() => {
    const max = this.link()?.maxInstallments ?? 1;
    return [1, 3, 6, 9].filter(n => n <= max);
  });

  readonly totalWithInstallment = computed(() => {
    const base = this.link()?.amount ?? 0;
    const inst = this.selectedInstallment();
    if (inst === 1) return base;
    const rate = inst === 3 ? 0.04 : inst === 6 ? 0.09 : 0.14;
    return Math.round(base * (1 + rate));
  });

  readonly monthlyAmount = computed(() =>
    Math.round(this.totalWithInstallment() / Math.max(1, this.selectedInstallment()))
  );

  ngOnInit(): void {
    this.route.paramMap.subscribe(p => {
      const c = p.get('code');
      if (c) this.code.set(c.trim().toUpperCase());
    });
  }

  completePayment(code: string): void {
    const digits = this.cardNumber.replace(/\D/g, '');
    const last4 = digits.slice(-4) || '4242';
    this.erp.markPaymentLinkPaid(code, this.selectedInstallment(), last4);
  }
}
