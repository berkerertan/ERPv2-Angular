import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { B2B_CATALOG, MrpPivotPortalService } from '../../core/services/mrp-pivot-portal.service';

@Component({
  selector: 'app-public-portal',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  template: `
    <div class="portal-page">
      <div class="portal-shell">
        <header class="portal-top">
          <a routerLink="/" class="portal-brand">
            <span class="dot"></span>
            <strong>Multifo</strong>
            <span>B2B Bayi &amp; Müşteri Self-Servis Portalı</span>
          </a>
          <div class="dealer-pills">
            @for (c of sampleDealers; track c) {
              <button type="button" class="d-pill" [class.active]="dealerCode() === c" (click)="switchDealer(c)">{{ c }}</button>
            }
            <a routerLink="/dashboard" class="back-btn">ERP Paneline Dön</a>
          </div>
        </header>

        @if (dealer(); as d) {
          <!-- Dealer Balance & Limit Card -->
          <section class="dealer-hero">
            <div>
              <span class="badge-lime">Bayi Özel İskonto: %{{ d.discountPct }} · {{ d.code }}</span>
              <h1>{{ d.name }}</h1>
              <p>{{ d.city }} · Canlı Cari Bakiyeniz, Açık Faturalarınız ve ATP Stok Sipariş Portalı</p>
            </div>
            <div class="limit-card">
              <div class="lc-row"><span>Açık Bakiye</span><strong>₺{{ d.openBalance.toLocaleString('tr-TR') }}</strong></div>
              <div class="lc-row"><span>Kalan Kredi Limiti</span><strong style="color:#B9FF66">₺{{ (d.creditLimit - d.openBalance).toLocaleString('tr-TR') }}</strong></div>
              <div class="bar-bg"><div class="bar-fill" [style.width.%]="Math.min(100, (d.openBalance / d.creditLimit) * 100)"></div></div>
              <a [routerLink]="['/pay', d.paymentLinkCode]" class="btn-pay-now">
                <span class="material-icons-outlined">credit_card</span>
                Kredi Kartıyla Hızlı Bakiye Öde
              </a>
            </div>
          </section>

          <div class="portal-grid">
            <!-- LEFT: ATP Live Catalog & Order Builder -->
            <section class="p-card">
              <h2><span class="material-icons-outlined">shopping_bag</span> Canlı ATP Stok Kataloğu (%{{ d.discountPct }} Bayi İskontolu)</h2>
              <div class="cat-list">
                @for (item of catalog; track item.sku) {
                  @let netPrice = Math.round(item.listPrice * (1 - d.discountPct / 100));
                  <div class="cat-row">
                    <div>
                      <strong>{{ item.name }}</strong>
                      <div class="muted">{{ item.sku }} · Canlı ATP Stok: <span style="color:#B9FF66">{{ item.atpStock }} {{ item.unit }}</span></div>
                    </div>
                    <div class="cat-right">
                      <div class="price-box">
                        <del>₺{{ item.listPrice.toLocaleString('tr-TR') }}</del>
                        <strong>₺{{ netPrice.toLocaleString('tr-TR') }}</strong>
                      </div>
                      <input type="number" min="0" [max]="item.atpStock" [ngModel]="cart()[item.sku] || 0" (ngModelChange)="setCartQty(item.sku, +$event || 0)" class="qty-in" />
                    </div>
                  </div>
                }
              </div>

              <div class="order-foot">
                <div>Sepet Toplamı (KDV Hariç): <strong style="color:#B9FF66">₺{{ cartTotal().toLocaleString('tr-TR') }}</strong></div>
                <button type="button" class="btn-lime" [disabled]="cartTotal() <= 0" (click)="placeOrder()">
                  <span class="material-icons-outlined">send</span>
                  B2B Siparişi Gönder
                </button>
              </div>

              @if (lastOrderNo()) {
                <div class="confirm-box">
                  <span class="material-icons-outlined">check_circle</span>
                  <span>Siparişiniz <strong>{{ lastOrderNo() }}</strong> numarasıyla alındı ve merkez depoya iletildi!</span>
                </div>
              }
            </section>

            <!-- RIGHT: Open Invoices & Submitted Orders -->
            <div style="display:flex; flex-direction:column; gap:18px;">
              <section class="p-card">
                <h2><span class="material-icons-outlined">receipt_long</span> Açık Faturalarınız</h2>
                @for (inv of d.openInvoices; track inv.invoiceNo) {
                  <div class="inv-row">
                    <div>
                      <strong>{{ inv.invoiceNo }}</strong>
                      <div class="muted">Tarih: {{ inv.date }} · Vade: {{ inv.dueDate }}</div>
                    </div>
                    <div style="text-align:right">
                      <strong style="color:#fcd34d">₺{{ inv.amount.toLocaleString('tr-TR') }}</strong>
                      <div class="muted">{{ inv.status }}</div>
                    </div>
                  </div>
                }
              </section>

              <section class="p-card">
                <h2><span class="material-icons-outlined">local_shipping</span> Son B2B Siparişleriniz</h2>
                @for (ord of dealerOrders(); track ord.id) {
                  <div class="inv-row">
                    <div>
                      <strong>{{ ord.orderNo }} · {{ ord.date }}</strong>
                      <div class="muted">{{ ord.itemSummary }}</div>
                    </div>
                    <div style="text-align:right">
                      <strong style="color:#B9FF66">₺{{ ord.totalNet.toLocaleString('tr-TR') }}</strong>
                      <div class="muted">{{ ord.status }}</div>
                    </div>
                  </div>
                } @empty {
                  <p class="muted">Henüz yeni portal siparişi yok.</p>
                }
              </section>
            </div>
          </div>
        }
      </div>
    </div>
  `,
  styles: [`
    .portal-page { min-height: 100vh; background: #0b0f17; color: #f8fafc; padding: 24px 20px 60px; }
    .portal-shell { max-width: 1120px; margin: 0 auto; display: flex; flex-direction: column; gap: 20px; }
    .portal-top { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; }
    .portal-brand { display: inline-flex; align-items: center; gap: 9px; text-decoration: none; color: #fff; font-size: 1.05rem; }
    .dot { width: 14px; height: 14px; border-radius: 5px; background: #B9FF66; }
    .portal-brand span:last-child { font-size: 0.78rem; color: #94a3b8; border-left: 1px solid rgba(255,255,255,0.14); padding-left: 10px; }
    .dealer-pills { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
    .d-pill { padding: 6px 12px; border-radius: 999px; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.12); color: #cbd5e1; font-size: 0.76rem; font-weight: 700; cursor: pointer; }
    .d-pill.active { background: #B9FF66; border-color: #B9FF66; color: #0b0f17; }
    .back-btn { padding: 7px 13px; border-radius: 999px; background: rgba(69,155,190,0.16); color: #7dd3fc; text-decoration: none; font-size: 0.78rem; font-weight: 700; }
    .dealer-hero { display: flex; justify-content: space-between; align-items: center; gap: 20px; flex-wrap: wrap; padding: 22px 24px; border-radius: 22px; background: #131926; border: 1px solid rgba(185,255,102,0.28); }
    .badge-lime { display: inline-block; padding: 4px 10px; border-radius: 999px; background: rgba(185,255,102,0.14); color: #B9FF66; font-size: 0.74rem; font-weight: 800; margin-bottom: 8px; }
    .dealer-hero h1 { margin: 0 0 6px; font-size: 1.4rem; }
    .dealer-hero p { margin: 0; color: #94a3b8; font-size: 0.86rem; }
    .limit-card { min-width: 280px; padding: 14px 16px; border-radius: 16px; background: #0c111b; border: 1px solid rgba(255,255,255,0.1); display: flex; flex-direction: column; gap: 8px; }
    .lc-row { display: flex; justify-content: space-between; font-size: 0.84rem; }
    .bar-bg { height: 7px; border-radius: 999px; background: rgba(255,255,255,0.08); overflow: hidden; }
    .bar-fill { height: 100%; background: #B9FF66; }
    .btn-pay-now { display: inline-flex; justify-content: center; align-items: center; gap: 6px; padding: 9px 12px; border-radius: 10px; background: #B9FF66; color: #0b0f17; text-decoration: none; font-weight: 800; font-size: 0.8rem; margin-top: 4px; }
    .btn-pay-now .material-icons-outlined { font-size: 17px; }
    .portal-grid { display: grid; grid-template-columns: 1.35fr 1fr; gap: 18px; align-items: start; }
    @media (max-width: 900px) { .portal-grid { grid-template-columns: 1fr; } }
    .p-card { padding: 20px; border-radius: 20px; background: #131926; border: 1px solid rgba(255,255,255,0.09); display: flex; flex-direction: column; gap: 12px; }
    .p-card h2 { margin: 0; font-size: 1rem; display: inline-flex; align-items: center; gap: 8px; }
    .p-card h2 .material-icons-outlined { color: #B9FF66; font-size: 20px; }
    .cat-list { display: flex; flex-direction: column; gap: 10px; }
    .cat-row, .inv-row { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 11px 13px; border-radius: 13px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.07); }
    .muted { font-size: 0.76rem; color: #94a3b8; margin-top: 2px; }
    .cat-right { display: flex; align-items: center; gap: 12px; }
    .price-box { text-align: right; }
    .price-box del { display: block; font-size: 0.72rem; color: #64748b; }
    .price-box strong { color: #B9FF66; font-size: 0.92rem; }
    .qty-in { width: 64px; padding: 7px 8px; border-radius: 9px; background: #0c111b; border: 1px solid rgba(255,255,255,0.14); color: #fff; font-weight: 800; text-align: center; }
    .order-foot { display: flex; justify-content: space-between; align-items: center; padding-top: 10px; border-top: 1px solid rgba(255,255,255,0.08); }
    .btn-lime { display: inline-flex; align-items: center; gap: 6px; padding: 10px 16px; border-radius: 11px; background: #B9FF66; color: #0b0f17; border: none; font-weight: 800; font-size: 0.84rem; cursor: pointer; }
    .btn-lime:disabled { opacity: 0.45; cursor: not-allowed; }
    .confirm-box { display: flex; align-items: center; gap: 8px; padding: 11px 14px; border-radius: 12px; background: rgba(34,197,94,0.14); border: 1px solid rgba(34,197,94,0.4); color: #86efac; font-size: 0.82rem; }
  `]
})
export class PublicPortalComponent implements OnInit {
  readonly Math = Math;
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private svc = inject(MrpPivotPortalService);

  readonly sampleDealers = ['BAYI-ANADOLU', 'BAYI-EGE', 'BAYI-KUZEY'];
  readonly catalog = B2B_CATALOG;
  readonly dealerCode = signal('BAYI-ANADOLU');
  readonly cart = signal<Record<string, number>>({ 'ELK-325': 5, 'BOY-15L': 4 });
  readonly lastOrderNo = signal('');

  readonly dealer = computed(() => this.svc.resolveDealer(this.dealerCode()));
  readonly dealerOrders = computed(() =>
    this.svc.state().b2bOrders.filter(o => o.dealerCode === this.dealerCode())
  );

  readonly cartTotal = computed(() => {
    const d = this.dealer();
    if (!d) return 0;
    const c = this.cart();
    return this.catalog.reduce((sum, item) => {
      const qty = Math.max(0, c[item.sku] || 0);
      const net = Math.round(item.listPrice * (1 - d.discountPct / 100));
      return sum + qty * net;
    }, 0);
  });

  ngOnInit(): void {
    this.route.paramMap.subscribe(p => {
      const code = p.get('cariCode');
      if (code && this.svc.resolveDealer(code)) {
        this.dealerCode.set(code.toUpperCase());
      }
    });
  }

  switchDealer(code: string): void {
    this.dealerCode.set(code);
    this.lastOrderNo.set('');
    this.router.navigate(['/portal', code], { replaceUrl: true });
  }

  setCartQty(sku: string, qty: number): void {
    this.cart.update(curr => ({ ...curr, [sku]: Math.max(0, qty) }));
  }

  placeOrder(): void {
    const d = this.dealer();
    if (!d) return;
    const c = this.cart();
    const lines = this.catalog
      .filter(i => (c[i.sku] || 0) > 0)
      .map(i => ({ name: i.name, qty: c[i.sku], netUnit: Math.round(i.listPrice * (1 - d.discountPct / 100)) }));
    if (lines.length === 0) return;
    const ord = this.svc.submitB2BOrder(d, lines);
    this.lastOrderNo.set(ord.orderNo);
    this.cart.set({});
  }
}
