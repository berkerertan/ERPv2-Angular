import { Component, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ToastService } from '../../core/services/toast.service';

interface B2bProduct {
    sku: string;
    name: string;
    category: string;
    listPrice: number;
    dealerPrice: number;
    stock: number;
    minQty: number;
}

@Component({
    selector: 'app-b2b-portal',
    standalone: true,
    imports: [CommonModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">B2B Bayi Sipariş Portalı<span class="curly">{{ '{' }}VIP -%18{{ '}' }}</span></h1>
          <p class="erp-sub">Bayilerin kendi özel fiyat listesi ve kredi limiti dahilinde self-servis toptan sipariş ekranı</p>
        </div>
        <div class="credit-pill">
          <span>Kullanılabilir Bayi Limiti:</span>
          <strong>₺{{ (creditLimit - cartTotal()).toLocaleString('tr-TR') }}</strong>
        </div>
      </div>

      <div class="b2b-layout">
        <!-- Catalog -->
        <div class="catalog-grid">
          @for (p of catalog; track p.sku) {
          <div class="prod-card">
            <div class="prod-top">
              <span class="sku-tag">{{ p.sku }}</span>
              <span class="badge badge-success">{{ p.stock }} stok</span>
            </div>
            <h3>{{ p.name }}</h3>
            <p class="muted-txt">{{ p.category }} · Min. {{ p.minQty }} adet</p>
            <div class="price-row">
              <span class="old-price">₺{{ p.listPrice.toLocaleString('tr-TR') }}</span>
              <strong class="dealer-price">₺{{ p.dealerPrice.toLocaleString('tr-TR') }}</strong>
            </div>
            <button type="button" class="btn btn-primary btn-sm" (click)="addToCart(p)">
              <span class="material-icons-outlined">add_shopping_cart</span>
              <span>Sepete Ekle (+{{ p.minQty }})</span>
            </button>
          </div>
          }
        </div>

        <!-- Dealer Cart -->
        <aside class="cart-panel">
          <h3>Bayi Sipariş Sepeti</h3>
          @if (cart().length === 0) {
          <p class="muted-txt">Sepetiniz boş. Katalogdan ürün ekleyin.</p>
          } @else {
          <div class="cart-list">
            @for (item of cart(); track item.product.sku) {
            <div class="cart-row">
              <div>
                <div class="strong-txt">{{ item.product.name }}</div>
                <div class="muted-txt">{{ item.qty }} × ₺{{ item.product.dealerPrice.toLocaleString('tr-TR') }}</div>
              </div>
              <strong>₺{{ (item.qty * item.product.dealerPrice).toLocaleString('tr-TR') }}</strong>
            </div>
            }
          </div>
          <div class="cart-total">
            <span>Genel Toplam</span>
            <strong>₺{{ cartTotal().toLocaleString('tr-TR') }}</strong>
          </div>
          <button type="button" class="btn btn-primary w-full" (click)="submitOrder()">B2B Siparişini Onayla</button>
          }
        </aside>
      </div>
    </div>
    `,
    styles: [`
      .erp-page { max-width: var(--content-max-width); margin: 0 auto; display: flex; flex-direction: column; gap: 18px; }
      .erp-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px; }
      .erp-title { font-size: 1.9rem; font-weight: 700; letter-spacing: -0.03em; }
      .curly { font-family: 'Space Grotesk', sans-serif; font-size: 0.78rem; color: var(--text-muted); vertical-align: super; margin-left: 4px; }
      .erp-sub { font-size: 0.84rem; color: var(--text-muted); margin-top: 2px; }
      .credit-pill { padding: 10px 16px; border-radius: 999px; background: var(--bg-card); border: 1px solid var(--border-color); font-size: 0.82rem; display: flex; gap: 8px; align-items: center; }
      .credit-pill strong { color: var(--primary-400); font-size: 0.95rem; }
      .b2b-layout { display: grid; grid-template-columns: minmax(0, 8fr) minmax(290px, 4fr); gap: 18px; align-items: start; }
      .catalog-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 14px; }
      .prod-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 22px; padding: 18px; display: flex; flex-direction: column; gap: 10px; }
      .prod-top { display: flex; justify-content: space-between; align-items: center; }
      .sku-tag { font-size: 0.72rem; font-weight: 700; color: var(--primary-400); }
      .prod-card h3 { font-size: 0.96rem; font-weight: 700; line-height: 1.3; }
      .price-row { display: flex; align-items: baseline; gap: 8px; margin-top: auto; }
      .old-price { font-size: 0.78rem; color: var(--text-muted); text-decoration: line-through; }
      .dealer-price { font-size: 1.2rem; color: var(--primary-400); }
      .cart-panel { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; padding: 20px; display: flex; flex-direction: column; gap: 14px; }
      .cart-list { display: flex; flex-direction: column; gap: 10px; }
      .cart-row { display: flex; justify-content: space-between; gap: 10px; padding-bottom: 10px; border-bottom: 1px solid var(--border-color); font-size: 0.82rem; }
      .cart-total { display: flex; justify-content: space-between; align-items: center; font-size: 1rem; padding-top: 4px; }
      .cart-total strong { color: var(--primary-400); font-size: 1.3rem; }
      .strong-txt { color: var(--text-primary); font-weight: 600; }
      .muted-txt { color: var(--text-muted); font-size: 0.75rem; }
      @media (max-width: 960px) { .b2b-layout { grid-template-columns: 1fr; } }
    `]
})
export class B2bPortalComponent {
    private toast = inject(ToastService);

    readonly creditLimit = 350000;
    readonly catalog: B2bProduct[] = [
        { sku: 'SKU-1042', name: 'Endüstriyel Matkap Seti 18V', category: 'El Aletleri', listPrice: 3890, dealerPrice: 3190, stock: 92, minQty: 5 },
        { sku: 'SKU-4012', name: 'Akrilik Dış Cephe Boyası 15L', category: 'Boya & Kimya', listPrice: 1240, dealerPrice: 1015, stock: 48, minQty: 10 },
        { sku: 'SKU-9021', name: 'LED Panel 60x60 40W', category: 'Aydınlatma', listPrice: 420, dealerPrice: 344, stock: 220, minQty: 20 },
        { sku: 'SKU-1189', name: 'Bakır Kablo 3x2.5mm 100m', category: 'Elektrik', listPrice: 1650, dealerPrice: 1350, stock: 76, minQty: 5 },
        { sku: 'SKU-3304', name: 'Pirinç Küresel Vana 1/2', category: 'Tesisat', listPrice: 210, dealerPrice: 172, stock: 120, minQty: 25 },
        { sku: 'SKU-7741', name: 'İş Güvenliği Montu Reflektörlü', category: 'İş Güvenliği', listPrice: 1450, dealerPrice: 1189, stock: 69, minQty: 10 }
    ];

    cart = signal<{ product: B2bProduct; qty: number }[]>([]);
    readonly cartTotal = computed(() => this.cart().reduce((s, c) => s + c.qty * c.product.dealerPrice, 0));

    addToCart(p: B2bProduct): void {
        this.cart.update(list => {
            const exists = list.find(i => i.product.sku === p.sku);
            if (exists) return list.map(i => i.product.sku === p.sku ? { ...i, qty: i.qty + p.minQty } : i);
            return [...list, { product: p, qty: p.minQty }];
        });
    }

    submitOrder(): void {
        if (this.cartTotal() > this.creditLimit) {
            this.toast.warning('Limit Aşımı', 'Sipariş tutarı bayi limitini aştığı için Onay Kuyruğu\'na yönlendirildi.');
            return;
        }
        const total = this.cartTotal();
        this.cart.set([]);
        this.toast.success('B2B Siparişi Alındı', `₺${total.toLocaleString('tr-TR')} tutarlı bayi siparişi ERP kuyruğuna aktarıldı.`);
    }
}
