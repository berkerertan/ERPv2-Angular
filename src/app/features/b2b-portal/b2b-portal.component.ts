import { sanitizeCsvDocument } from '../../core/security/security.util';
import { Component, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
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

interface B2bCartItem {
    product: B2bProduct;
    qty: number;
}

interface B2bOrderRecord {
    orderNo: string;
    date: string;
    itemCount: number;
    totalAmount: number;
    savings: number;
    status: 'Onaylandı' | 'Limit Onayında';
    items: { sku: string; qty: number }[];
}

const HISTORY_KEY = 'multifo_b2b_orders_v2';

const DEMO_B2B_ORDERS: B2bOrderRecord[] = [
    { orderNo: 'B2B-2026-105', date: '2026-12-14', itemCount: 55, totalAmount: 98420,  savings: 21580, status: 'Onaylandı',      items: [{ sku: 'SKU-1042', qty: 10 }, { sku: 'SKU-9021', qty: 40 }, { sku: 'SKU-1189', qty: 5 }] },
    { orderNo: 'B2B-2026-104', date: '2026-12-11', itemCount: 35, totalAmount: 142800, savings: 31200, status: 'Onaylandı',      items: [{ sku: 'PHN-002', qty: 2 },  { sku: 'SKU-4012', qty: 20 }, { sku: 'SKU-7741', qty: 13 }] },
    { orderNo: 'B2B-2026-103', date: '2026-12-08', itemCount: 60, totalAmount: 64150,  savings: 14090, status: 'Onaylandı',      items: [{ sku: 'SKU-3304', qty: 50 }, { sku: 'SKU-5510', qty: 10 }] },
    { orderNo: 'B2B-2026-102', date: '2026-12-04', itemCount: 24, totalAmount: 278400, savings: 61100, status: 'Limit Onayında', items: [{ sku: 'LPT-001', qty: 4 },  { sku: 'SES-001', qty: 20 }] },
    { orderNo: 'B2B-2026-101', date: '2026-11-29', itemCount: 45, totalAmount: 81900,  savings: 17980, status: 'Onaylandı',      items: [{ sku: 'SKU-9021', qty: 40 }, { sku: 'SKU-1189', qty: 5 }] }
];

@Component({
    selector: 'app-b2b-portal',
    standalone: true,
    imports: [CommonModule, FormsModule, RouterLink],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">B2B Bayi Sipariş Portalı<span class="curly">{{ '{' }}VIP -%18{{ '}' }}</span></h1>
          <p class="erp-sub">Bayilerin kendi özel fiyat listesi, kredi limiti ve geçmiş sipariş tekrarlama akışıyla self-servis toptan siparişi</p>
        </div>
        <div class="head-right">
          <a routerLink="/portal/BAYI-ANADOLU" class="btn btn-primary">
            <span class="material-icons-outlined">open_in_new</span>
            <span>Halka Açık Bayi Portalı (/portal)</span>
          </a>
          @if (orderHistory().length > 0) {
          <button type="button" class="btn btn-secondary" (click)="exportHistoryCsv()">
            <span class="material-icons-outlined">download</span>
            <span>Sipariş Geçmişi CSV</span>
          </button>
          }
          <div class="credit-pill" [class.over]="cartTotal() > creditLimit">
            <span>Kullanılabilir Bayi Limiti:</span>
            <strong>₺{{ (creditLimit - cartTotal()).toLocaleString('tr-TR') }}</strong>
          </div>
        </div>
      </div>

      <div class="filter-bar">
        <div class="search-box">
          <span class="material-icons-outlined">search</span>
          <input type="text" placeholder="SKU, ürün adı veya kategori ara..."
                 [ngModel]="search()" (ngModelChange)="search.set($event)" />
        </div>
        <div class="pill-filters">
          @for (cat of categories; track cat) {
          <button type="button" class="filter-pill" [class.active]="categoryFilter() === cat" (click)="categoryFilter.set(cat)">{{ cat }}</button>
          }
        </div>
      </div>

      <div class="b2b-layout">
        <!-- Catalog -->
        <div class="catalog-grid">
          @for (p of filteredCatalog(); track p.sku) {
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
          } @empty {
          <div class="empty-card">Aramanıza uygun B2B katalog ürünü bulunamadı.</div>
          }
        </div>

        <!-- Dealer Cart -->
        <aside class="cart-panel">
          <div class="cart-head">
            <h3>Bayi Sipariş Sepeti ({{ totalUnits() }} ad)</h3>
            @if (cart().length > 0) {
            <button type="button" class="clear-btn" (click)="cart.set([])">Temizle</button>
            }
          </div>
          @if (cart().length === 0) {
          <p class="muted-txt">Sepetiniz boş. Katalogdan ürün ekleyin veya geçmiş siparişten tek tıkla tekrarlayın.</p>
          } @else {
          <div class="cart-list">
            @for (item of cart(); track item.product.sku) {
            <div class="cart-row">
              <div class="cart-info">
                <div class="strong-txt">{{ item.product.name }}</div>
                <div class="muted-txt">₺{{ item.product.dealerPrice.toLocaleString('tr-TR') }} / adet</div>
              </div>
              <div class="qty-controls">
                <button type="button" class="qty-btn" (click)="updateQty(item.product.sku, -item.product.minQty)">−</button>
                <span class="qty-val">{{ item.qty }}</span>
                <button type="button" class="qty-btn" (click)="updateQty(item.product.sku, item.product.minQty)">+</button>
                <button type="button" class="qty-btn qty-btn--del" title="Sil" (click)="removeFromCart(item.product.sku)">×</button>
              </div>
              <strong class="line-sum">₺{{ (item.qty * item.product.dealerPrice).toLocaleString('tr-TR') }}</strong>
            </div>
            }
          </div>
          <div class="savings-bar">
            <span>VIP Bayi Tasarrufunuz</span>
            <strong>₺{{ totalSavings().toLocaleString('tr-TR') }}</strong>
          </div>
          <div class="cart-total">
            <span>Genel Toplam</span>
            <strong>₺{{ cartTotal().toLocaleString('tr-TR') }}</strong>
          </div>
          <button type="button" class="btn btn-primary w-full" (click)="submitOrder()">B2B Siparişini Onayla</button>
          }
        </aside>
      </div>

      @if (orderHistory().length > 0) {
      <div class="table-card">
        <div class="section-head">
          <h3>Son Bayi Siparişleri</h3>
          <span class="muted-txt">{{ orderHistory().length }} kayıt</span>
        </div>
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Sipariş No</th>
                <th>Tarih</th>
                <th>Toplam Adet</th>
                <th>Bayi Tasarrufu</th>
                <th>Tutar</th>
                <th>Durum</th>
                <th style="text-align:right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              @for (h of orderHistory(); track h.orderNo) {
              <tr>
                <td class="sku-tag">{{ h.orderNo }}</td>
                <td class="muted-txt">{{ h.date }}</td>
                <td>{{ h.itemCount }} adet</td>
                <td style="color:var(--cat-green); font-weight:600">₺{{ h.savings.toLocaleString('tr-TR') }}</td>
                <td class="strong-txt">₺{{ h.totalAmount.toLocaleString('tr-TR') }}</td>
                <td><span class="badge" [ngClass]="h.status === 'Onaylandı' ? 'badge-success' : 'badge-warning'">{{ h.status }}</span></td>
                <td style="text-align:right">
                  <button type="button" class="btn btn-secondary btn-sm" (click)="reorder(h)">Sepete Aktar</button>
                </td>
              </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
      }
    </div>
    `,
    styles: [`
      .erp-page { max-width: var(--content-max-width); margin: 0 auto; display: flex; flex-direction: column; gap: 18px; }
      .erp-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px; }
      .erp-title { font-size: 1.9rem; font-weight: 700; letter-spacing: -0.03em; }
      .curly { font-family: 'Space Grotesk', sans-serif; font-size: 0.78rem; color: var(--text-muted); vertical-align: super; margin-left: 4px; }
      .erp-sub { font-size: 0.84rem; color: var(--text-muted); margin-top: 2px; }
      .head-right { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
      .credit-pill { padding: 10px 16px; border-radius: 999px; background: var(--bg-card); border: 1px solid var(--border-color); font-size: 0.82rem; display: flex; gap: 8px; align-items: center; }
      .credit-pill strong { color: var(--primary-400); font-size: 0.95rem; }
      .credit-pill.over { border-color: var(--danger); }
      .credit-pill.over strong { color: var(--danger); }
      .filter-bar { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
      .search-box { display: flex; align-items: center; gap: 8px; padding: 8px 14px; border-radius: 999px; background: var(--bg-card); border: 1px solid var(--border-color); min-width: 240px; flex: 1; max-width: 380px; }
      .search-box .material-icons-outlined { font-size: 18px; color: var(--text-muted); }
      .search-box input { background: transparent; border: none; color: var(--text-primary); width: 100%; font-size: 0.83rem; outline: none; }
      .pill-filters { display: flex; gap: 6px; flex-wrap: wrap; }
      .filter-pill { padding: 7px 12px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-secondary); font-size: 0.76rem; font-weight: 500; }
      .filter-pill.active { background: var(--cat-lime); color: #0b0f17; border-color: var(--cat-lime); font-weight: 600; }
      .b2b-layout { display: grid; grid-template-columns: minmax(0, 7.5fr) minmax(320px, 4.5fr); gap: 18px; align-items: start; }
      .catalog-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; }
      .prod-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 22px; padding: 18px; display: flex; flex-direction: column; gap: 10px; }
      .prod-top { display: flex; justify-content: space-between; align-items: center; }
      .sku-tag { font-size: 0.75rem; font-weight: 700; color: var(--primary-400); }
      .prod-card h3 { font-size: 0.96rem; font-weight: 700; line-height: 1.3; }
      .price-row { display: flex; align-items: baseline; gap: 8px; margin-top: auto; }
      .old-price { font-size: 0.78rem; color: var(--text-muted); text-decoration: line-through; }
      .dealer-price { font-size: 1.2rem; color: var(--primary-400); }
      .empty-card { grid-column: 1 / -1; padding: 28px; text-align: center; background: var(--bg-card); border: 1px dashed var(--border-color); border-radius: 20px; color: var(--text-muted); font-size: 0.85rem; }
      .cart-panel { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; padding: 20px; display: flex; flex-direction: column; gap: 14px; }
      .cart-head { display: flex; justify-content: space-between; align-items: center; }
      .clear-btn { font-size: 0.76rem; color: var(--danger); background: transparent; font-weight: 600; }
      .cart-list { display: flex; flex-direction: column; gap: 10px; }
      .cart-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; padding-bottom: 10px; border-bottom: 1px solid var(--border-color); font-size: 0.82rem; }
      .cart-info { flex: 1 1 140px; }
      .qty-controls { display: inline-flex; align-items: center; gap: 4px; }
      .qty-btn { width: 24px; height: 24px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-primary); font-weight: 700; display: inline-flex; align-items: center; justify-content: center; }
      .qty-btn--del { color: var(--danger); }
      .qty-val { min-width: 26px; text-align: center; font-weight: 700; font-size: 0.8rem; }
      .line-sum { min-width: 78px; text-align: right; }
      .savings-bar { display: flex; justify-content: space-between; font-size: 0.78rem; padding: 8px 12px; border-radius: 12px; background: rgba(78, 149, 106, 0.14); color: var(--cat-green); }
      .cart-total { display: flex; justify-content: space-between; align-items: center; font-size: 1rem; padding-top: 4px; }
      .cart-total strong { color: var(--primary-400); font-size: 1.3rem; }
      .table-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; overflow: hidden; }
      .section-head { display: flex; justify-content: space-between; align-items: center; padding: 16px 20px; border-bottom: 1px solid var(--border-color); }
      .section-head h3 { font-size: 1rem; font-weight: 700; }
      .table-responsive { overflow-x: auto; }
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
        { sku: 'SKU-4012', name: 'Akrilik Dış Cephe Boyası 15L',        category: 'Boya & Kimya', listPrice: 1240,  dealerPrice: 1015,  stock: 48,  minQty: 10 },
        { sku: 'SKU-9021', name: 'LED Panel 60x60 40W',                  category: 'Aydınlatma',   listPrice: 420,   dealerPrice: 344,   stock: 220, minQty: 20 },
        { sku: 'SKU-1189', name: 'Bakır Kablo 3x2.5mm 100m',             category: 'Elektrik',     listPrice: 1650,  dealerPrice: 1350,  stock: 76,  minQty: 5 },
        { sku: 'SKU-3304', name: 'Pirinç Küresel Vana 1/2',              category: 'Tesisat',      listPrice: 210,   dealerPrice: 172,   stock: 120, minQty: 25 },
        { sku: 'SKU-7741', name: 'İş Güvenliği Montu Reflektörlü',       category: 'İş Güvenliği', listPrice: 1450,  dealerPrice: 1189,  stock: 69,  minQty: 10 },
        { sku: 'SKU-5510', name: 'Epoksi Yapıştırıcı Kartuş 400ml',      category: 'Boya & Kimya', listPrice: 360,   dealerPrice: 295,   stock: 94,  minQty: 10 },
        { sku: 'SKU-9085', name: 'LED Projektör 100W IP66 Dış Mekan',    category: 'Aydınlatma',   listPrice: 890,   dealerPrice: 729,   stock: 110, minQty: 10 },
        { sku: 'SKU-7742', name: 'Çelik Burunlu İş Ayakkabısı S3',       category: 'İş Güvenliği', listPrice: 1890,  dealerPrice: 1549,  stock: 68,  minQty: 6 },
        { sku: 'PHN-002',  name: 'Samsung Galaxy S24 Ultra 512GB',       category: 'Elektronik',   listPrice: 47999, dealerPrice: 39350, stock: 14,  minQty: 2 },
        { sku: 'LPT-001',  name: 'Apple MacBook Pro M3 14" 512GB',       category: 'Elektronik',   listPrice: 79999, dealerPrice: 65600, stock: 8,   minQty: 1 },
        { sku: 'SES-001',  name: 'Sony WH-1000XM5 ANC Kulaklık',         category: 'Elektronik',   listPrice: 8500,  dealerPrice: 6970,  stock: 26,  minQty: 5 }
    ];

    readonly categories: string[] = ['Tümü', ...Array.from(new Set(this.catalog.map(p => p.category)))];

    search = signal('');
    categoryFilter = signal('Tümü');
    cart = signal<B2bCartItem[]>([]);
    orderHistory = signal<B2bOrderRecord[]>(this.readHistory());

    readonly filteredCatalog = computed(() => {
        const q = this.search().trim().toLowerCase();
        const cat = this.categoryFilter();
        return this.catalog.filter(p =>
            (cat === 'Tümü' || p.category === cat) &&
            (!q || p.sku.toLowerCase().includes(q) || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q))
        );
    });

    readonly totalUnits = computed(() => this.cart().reduce((s, c) => s + c.qty, 0));
    readonly cartTotal = computed(() => this.cart().reduce((s, c) => s + c.qty * c.product.dealerPrice, 0));
    readonly totalSavings = computed(() => this.cart().reduce((s, c) => s + c.qty * (c.product.listPrice - c.product.dealerPrice), 0));

    private readHistory(): B2bOrderRecord[] {
        try {
            const raw = localStorage.getItem(HISTORY_KEY);
            if (raw) return JSON.parse(raw);
            const u = localStorage.getItem('multifo_user');
            if (u && JSON.parse(u)?.userName === 'demo') {
                localStorage.setItem(HISTORY_KEY, JSON.stringify(DEMO_B2B_ORDERS));
                return [...DEMO_B2B_ORDERS];
            }
        } catch { /* ignore */ }
        return [];
    }

    private persistHistory(list: B2bOrderRecord[]): void {
        try { localStorage.setItem(HISTORY_KEY, JSON.stringify(list)); } catch { /* ignore */ }
    }

    addToCart(p: B2bProduct): void {
        this.cart.update(list => {
            const exists = list.find(i => i.product.sku === p.sku);
            if (exists) return list.map(i => i.product.sku === p.sku ? { ...i, qty: i.qty + p.minQty } : i);
            return [...list, { product: p, qty: p.minQty }];
        });
    }

    updateQty(sku: string, delta: number): void {
        this.cart.update(list =>
            list
                .map(i => i.product.sku === sku ? { ...i, qty: i.qty + delta } : i)
                .filter(i => i.qty > 0)
        );
    }

    removeFromCart(sku: string): void {
        this.cart.update(list => list.filter(i => i.product.sku !== sku));
    }

    reorder(record: B2bOrderRecord): void {
        const restored: B2bCartItem[] = [];
        for (const row of record.items) {
            const prod = this.catalog.find(p => p.sku === row.sku);
            if (prod) restored.push({ product: prod, qty: row.qty });
        }
        this.cart.set(restored);
        this.toast.info('Sepete Aktarıldı', `${record.orderNo} kalemleri tekrar sipariş için sepete yüklendi.`);
    }

    submitOrder(): void {
        const total = this.cartTotal();
        const savings = this.totalSavings();
        const overLimit = total > this.creditLimit;
        const record: B2bOrderRecord = {
            orderNo: `B2B-${new Date().getFullYear()}-${String(this.orderHistory().length + 101)}`,
            date: new Date().toISOString().split('T')[0],
            itemCount: this.totalUnits(),
            totalAmount: total,
            savings,
            status: overLimit ? 'Limit Onayında' : 'Onaylandı',
            items: this.cart().map(i => ({ sku: i.product.sku, qty: i.qty }))
        };
        this.orderHistory.update(list => {
            const next = [record, ...list];
            this.persistHistory(next);
            return next;
        });
        this.cart.set([]);
        if (overLimit) {
            this.toast.warning('Limit Aşımı', `${record.orderNo} tutarı bayi limitini aştığı için Onay Kuyruğu'na yönlendirildi.`);
        } else {
            this.toast.success('B2B Siparişi Alındı', `${record.orderNo} (₺${total.toLocaleString('tr-TR')}) ERP kuyruğuna aktarıldı.`);
        }
    }

    exportHistoryCsv(): void {
        const headers = ['Sipariş No', 'Tarih', 'Adet', 'Bayi Tasarrufu (₺)', 'Tutar (₺)', 'Durum'];
        const rows = this.orderHistory().map(h => [h.orderNo, h.date, h.itemCount, h.savings, h.totalAmount, h.status]);
        const csv = '\uFEFF' + [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
        const blob = new Blob([sanitizeCsvDocument(csv)], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `b2b-siparis-gecmisi-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        this.toast.success('CSV İndirildi', 'B2B sipariş geçmişi dışa aktarıldı.');
    }
}
