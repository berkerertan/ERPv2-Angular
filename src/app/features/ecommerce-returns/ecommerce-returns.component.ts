import { sanitizeCsvDocument } from '../../core/security/security.util';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EcommerceService } from '../../core/services/ecommerce.service';
import { ToastService } from '../../core/services/toast.service';
import { MarketplaceChannel, MarketplaceOrder, ReturnRequest, ReturnStatus } from '../../core/models/ecommerce.model';

@Component({
    selector: 'app-ecommerce-returns',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">E-Ticaret &amp; İade Merkezi<span class="curly">{{ '{' }}{{ orders().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">Trendyol, Hepsiburada, N11 ve Web sipariş senkronizasyonu · tek tıkla iade &amp; e-Gider Pusulası</p>
        </div>
        <div class="erp-actions">
          <div class="tab-pills">
            <button type="button" class="tab-pill" [class.active]="tab() === 'orders'" (click)="tab.set('orders')">
              Pazaryeri Siparişleri ({{ orders().length }})
            </button>
            <button type="button" class="tab-pill" [class.active]="tab() === 'returns'" (click)="tab.set('returns')">
              İade &amp; e-Gider Pusulası ({{ returns().length }})
            </button>
          </div>
          @if (tab() === 'orders' && uninvoicedOrders() > 0) {
          <button type="button" class="btn btn-secondary" (click)="bulkInvoiceOrders()">
            <span class="material-icons-outlined">done_all</span>
            <span>Toplu e-Arşiv Kes ({{ uninvoicedOrders() }})</span>
          </button>
          }
          <button type="button" class="btn btn-secondary" (click)="exportCsv()">
            <span class="material-icons-outlined">download</span>
            <span>CSV Dışa Aktar</span>
          </button>
          <button type="button" class="btn btn-primary" (click)="syncAll()" [disabled]="syncing()">
            <span class="material-icons-outlined">sync</span>
            <span>{{ syncing() ? 'Senkronize Ediliyor...' : 'Stok & Sipariş Çek' }}</span>
          </button>
        </div>
      </div>

      <!-- KPI Strip -->
      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-orange)">
          <span class="kpi-lbl">Toplam Pazaryeri Cirosu</span>
          <strong class="kpi-num">₺{{ grossTotal().toLocaleString('tr-TR') }}</strong>
          <small>Komisyon sonrası net: ₺{{ netTotal().toLocaleString('tr-TR') }}</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-blue)">
          <span class="kpi-lbl">Fatura Bekleyen Sipariş</span>
          <strong class="kpi-num">{{ uninvoicedOrders() }}</strong>
          <small>Tek tıkla e-Arşiv kesilebilir</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-red)">
          <span class="kpi-lbl">Bekleyen İade Talebi</span>
          <strong class="kpi-num">{{ pendingReturns() }}</strong>
          <small>Toplam iade hacmi: ₺{{ totalRefundAmount().toLocaleString('tr-TR') }}</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-green)">
          <span class="kpi-lbl">Ortalama Komisyon</span>
          <strong class="kpi-num">%{{ avgCommission() }}</strong>
          <small>4 aktif satış kanalı</small>
        </div>
      </div>

      @if (tab() === 'orders') {
      <div class="filter-bar">
        <div class="search-box">
          <span class="material-icons-outlined">search</span>
          <input type="text" placeholder="Sipariş no, müşteri, kargo veya takip kodu ara..."
                 [ngModel]="search()" (ngModelChange)="search.set($event)" />
        </div>
        <div class="pill-filters">
          @for (ch of channels; track ch) {
          <button type="button" class="filter-pill" [class.active]="channelFilter() === ch" (click)="channelFilter.set(ch)">
            {{ ch }}
          </button>
          }
        </div>
      </div>

      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Sipariş / Kanal</th>
                <th>Müşteri</th>
                <th>Kargo &amp; Takip</th>
                <th>Brüt / Net Hakediş</th>
                <th>Durum</th>
                <th style="text-align:right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              @for (o of filteredOrders(); track o.id) {
              <tr>
                <td>
                  <div class="doc-no">{{ o.orderNo }}</div>
                  <span class="ch-chip" [attr.data-ch]="o.channel">{{ o.channel }}</span>
                </td>
                <td>
                  <div class="strong-txt">{{ o.customerName }}</div>
                  <div class="muted-txt">{{ o.orderDate }} · {{ o.itemCount }} ürün</div>
                </td>
                <td>
                  <div class="strong-txt">{{ o.cargoCompany }}</div>
                  <div class="muted-txt">{{ o.trackingCode }}</div>
                </td>
                <td>
                  <div class="strong-txt">₺{{ o.grossAmount.toLocaleString('tr-TR') }}</div>
                  <div class="muted-txt">Net: ₺{{ o.netPayout.toLocaleString('tr-TR') }} (%{{ o.commissionRate }})</div>
                </td>
                <td>
                  <span class="badge" [ngClass]="orderBadge(o.status)">{{ orderLabel(o.status) }}</span>
                  @if (o.invoiceCreated) { <div class="muted-txt" style="margin-top:3px">e-Arşiv Kesildi</div> }
                </td>
                <td style="text-align:right">
                  <div class="row-actions">
                    @if (!o.invoiceCreated) {
                    <button type="button" class="act-btn act-btn--lime" title="e-Arşiv Fatura Kes" (click)="issueInvoice(o)">
                      <span class="material-icons-outlined">receipt_long</span>
                    </button>
                    }
                    @if (o.status === 'New' || o.status === 'Preparing') {
                    <button type="button" class="act-btn" title="Kargoya Verildi" (click)="markShipped(o)">
                      <span class="material-icons-outlined">local_shipping</span>
                    </button>
                    }
                  </div>
                </td>
              </tr>
              } @empty {
              <tr><td colspan="6" style="text-align:center; padding:28px" class="muted-txt">Filtreye uyan pazaryeri siparişi bulunamadı.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>
      }

      @if (tab() === 'returns') {
      <div class="filter-bar">
        <div class="search-box">
          <span class="material-icons-outlined">search</span>
          <input type="text" placeholder="İade no, sipariş no, müşteri veya ürün ara..."
                 [ngModel]="search()" (ngModelChange)="search.set($event)" />
        </div>
        <div class="pill-filters">
          <button type="button" class="filter-pill" [class.active]="returnFilter() === 'ALL'" (click)="returnFilter.set('ALL')">Tümü</button>
          <button type="button" class="filter-pill" [class.active]="returnFilter() === 'Pending'" (click)="returnFilter.set('Pending')">Bekleyen</button>
          <button type="button" class="filter-pill" [class.active]="returnFilter() === 'Refunded'" (click)="returnFilter.set('Refunded')">İade Edildi</button>
          <button type="button" class="filter-pill" [class.active]="returnFilter() === 'Rejected'" (click)="returnFilter.set('Rejected')">Reddedildi</button>
        </div>
      </div>

      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>İade No / Kanal</th>
                <th>Müşteri &amp; Ürün</th>
                <th>İade Sebebi</th>
                <th>İade Tutarı</th>
                <th>Stok &amp; e-Gider Pusulası</th>
                <th>Durum</th>
                <th style="text-align:right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              @for (r of filteredReturns(); track r.id) {
              <tr>
                <td>
                  <div class="doc-no">{{ r.returnNo }}</div>
                  <span class="ch-chip" [attr.data-ch]="r.channel">{{ r.channel }}</span>
                </td>
                <td>
                  <div class="strong-txt">{{ r.customerName }}</div>
                  <div class="muted-txt">{{ r.productName }} ({{ r.orderNo }})</div>
                </td>
                <td class="muted-txt">{{ r.reason }}</td>
                <td class="strong-txt" style="color: var(--danger)">₺{{ r.refundAmount.toLocaleString('tr-TR') }}</td>
                <td>
                  <div class="strong-txt">{{ r.stockRestored ? 'Stok İade Edildi ✓' : 'Stok Bekliyor' }}</div>
                  <div class="muted-txt">{{ r.expenseVoucherNo || 'e-Gider Pusulası henüz kesilmedi' }}</div>
                </td>
                <td><span class="badge" [ngClass]="retBadge(r.status)">{{ retLabel(r.status) }}</span></td>
                <td style="text-align:right">
                  <div class="row-actions">
                    @if (r.status === 'Pending') {
                    <button type="button" class="act-btn act-btn--lime" title="Onayla + Stoka Al + e-Gider Pusulası Kes" (click)="handleReturn(r, 'Refunded')">
                      <span class="material-icons-outlined">assignment_turned_in</span>
                    </button>
                    <button type="button" class="act-btn act-btn--danger" title="İadeyi Reddet" (click)="handleReturn(r, 'Rejected')">
                      <span class="material-icons-outlined">close</span>
                    </button>
                    }
                  </div>
                </td>
              </tr>
              } @empty {
              <tr><td colspan="7" style="text-align:center; padding:28px" class="muted-txt">Filtreye uyan iade talebi bulunamadı.</td></tr>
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
      .erp-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
      .tab-pills { display: inline-flex; padding: 4px; border-radius: 999px; background: var(--bg-card); border: 1px solid var(--border-color); }
      .tab-pill { padding: 7px 14px; border-radius: 999px; font-size: 0.8rem; color: var(--text-secondary); font-weight: 500; }
      .tab-pill.active { background: var(--bg-hover); color: var(--text-primary); font-weight: 600; }
      .kpi-strip { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
      .kpi-box { background: var(--bg-card); border: 1px solid var(--border-color); border-top: 3px solid var(--accent); border-radius: 20px; padding: 16px 18px; display: flex; flex-direction: column; gap: 4px; }
      .kpi-lbl { font-size: 0.76rem; color: var(--text-muted); }
      .kpi-num { font-size: 1.48rem; font-weight: 700; color: var(--text-primary); }
      .kpi-box small { font-size: 0.72rem; color: var(--text-secondary); }
      .filter-bar { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
      .search-box { display: flex; align-items: center; gap: 8px; padding: 8px 14px; border-radius: 999px; background: var(--bg-card); border: 1px solid var(--border-color); min-width: 280px; flex: 1; max-width: 420px; }
      .search-box .material-icons-outlined { font-size: 18px; color: var(--text-muted); }
      .search-box input { background: transparent; border: none; color: var(--text-primary); width: 100%; font-size: 0.83rem; outline: none; }
      .pill-filters { display: flex; gap: 6px; flex-wrap: wrap; }
      .filter-pill { padding: 7px 14px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-secondary); font-size: 0.78rem; font-weight: 500; }
      .filter-pill.active { background: var(--cat-lime); color: #0b0f17; border-color: var(--cat-lime); font-weight: 600; }
      .table-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; overflow: hidden; }
      .table-responsive { overflow-x: auto; }
      .doc-no { font-weight: 700; color: var(--primary-400); font-size: 0.83rem; margin-bottom: 3px; }
      .ch-chip { display: inline-block; padding: 2px 9px; border-radius: 999px; font-size: 0.7rem; font-weight: 600; color: #fff; }
      .ch-chip[data-ch="Trendyol"] { background: var(--cat-orange); }
      .ch-chip[data-ch="Hepsiburada"] { background: var(--cat-purple); }
      .ch-chip[data-ch="N11"] { background: var(--cat-blue); }
      .ch-chip[data-ch="Web"] { background: var(--cat-green); }
      .strong-txt { color: var(--text-primary); font-weight: 600; font-size: 0.85rem; }
      .muted-txt { color: var(--text-muted); font-size: 0.74rem; }
      .row-actions { display: inline-flex; gap: 6px; }
      .act-btn { width: 32px; height: 32px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-secondary); display: inline-flex; align-items: center; justify-content: center; }
      .act-btn--lime { background: var(--cat-lime); color: #0b0f17; border-color: var(--cat-lime); }
      .act-btn--danger:hover { background: var(--danger-bg); color: var(--danger); }
      .act-btn .material-icons-outlined { font-size: 16px; }
      @media (max-width: 900px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } }
    `]
})
export class EcommerceReturnsComponent implements OnInit {
    private ecom = inject(EcommerceService);
    private toast = inject(ToastService);

    tab = signal<'orders' | 'returns'>('orders');
    orders = signal<MarketplaceOrder[]>([]);
    returns = signal<ReturnRequest[]>([]);
    channelFilter = signal<'Tümü' | MarketplaceChannel>('Tümü');
    returnFilter = signal<'ALL' | ReturnStatus>('ALL');
    search = signal('');
    syncing = signal(false);

    readonly channels: ('Tümü' | MarketplaceChannel)[] = ['Tümü', 'Trendyol', 'Hepsiburada', 'N11', 'Amazon', 'Web'];

    readonly filteredOrders = computed(() => {
        const ch = this.channelFilter();
        const q = this.search().trim().toLowerCase();
        return this.orders().filter(o =>
            (ch === 'Tümü' || o.channel === ch) &&
            (!q || o.orderNo.toLowerCase().includes(q) || o.customerName.toLowerCase().includes(q) || o.cargoCompany.toLowerCase().includes(q) || o.trackingCode.toLowerCase().includes(q))
        );
    });

    readonly filteredReturns = computed(() => {
        const st = this.returnFilter();
        const q = this.search().trim().toLowerCase();
        return this.returns().filter(r =>
            (st === 'ALL' || r.status === st) &&
            (!q || r.returnNo.toLowerCase().includes(q) || r.orderNo.toLowerCase().includes(q) || r.customerName.toLowerCase().includes(q) || r.productName.toLowerCase().includes(q))
        );
    });

    readonly grossTotal = computed(() => this.orders().reduce((s, o) => s + o.grossAmount, 0));
    readonly netTotal = computed(() => this.orders().reduce((s, o) => s + o.netPayout, 0));
    readonly uninvoicedOrders = computed(() => this.orders().filter(o => !o.invoiceCreated).length);
    readonly pendingReturns = computed(() => this.returns().filter(r => r.status === 'Pending').length);
    readonly totalRefundAmount = computed(() => this.returns().reduce((s, r) => s + r.refundAmount, 0));
    readonly avgCommission = computed(() => {
        const list = this.orders();
        if (!list.length) return 0;
        return Math.round((list.reduce((s, o) => s + o.commissionRate, 0) / list.length) * 10) / 10;
    });

    ngOnInit(): void {
        this.ecom.getOrders().subscribe(list => this.orders.set(list));
        this.ecom.getReturns().subscribe(list => this.returns.set(list));
    }

    syncAll(): void {
        this.syncing.set(true);
        this.ecom.syncNow().subscribe(res => {
            this.syncing.set(false);
            this.toast.success('Senkronizasyon Tamamlandı', `${res.syncedOrders} sipariş ve ${res.syncedStock} stok kalemi eşitlendi.`);
        });
    }

    bulkInvoiceOrders(): void {
        const targets = this.orders().filter(o => !o.invoiceCreated);
        if (!targets.length) return;
        let done = 0;
        targets.forEach(o => {
            this.ecom.updateOrder(o.id, { invoiceCreated: true, status: o.status === 'New' ? 'Preparing' : o.status }).subscribe(updated => {
                if (updated) {
                    this.orders.update(list => list.map(x => x.id === o.id ? updated : x));
                }
                done++;
                if (done === targets.length) {
                    this.toast.success('Toplu e-Arşiv Kesildi', `${targets.length} pazaryeri siparişi faturalandırıldı.`);
                }
            });
        });
    }

    issueInvoice(o: MarketplaceOrder): void {
        this.ecom.updateOrder(o.id, { invoiceCreated: true, status: 'Preparing' }).subscribe(updated => {
            if (updated) {
                this.orders.update(list => list.map(x => x.id === o.id ? updated : x));
                this.toast.success('e-Arşiv Kesildi', `${o.orderNo} için otomatik e-Arşiv faturası oluşturuldu.`);
            }
        });
    }

    markShipped(o: MarketplaceOrder): void {
        this.ecom.updateOrder(o.id, { status: 'Shipped' }).subscribe(updated => {
            if (updated) {
                this.orders.update(list => list.map(x => x.id === o.id ? updated : x));
                this.toast.info('Kargoya Verildi', `${o.orderNo} (${o.cargoCompany}) sevk edildi.`);
            }
        });
    }

    handleReturn(r: ReturnRequest, status: ReturnStatus): void {
        this.ecom.processReturn(r.id, status).subscribe(updated => {
            if (updated) {
                this.returns.update(list => list.map(x => x.id === r.id ? updated : x));
                if (status === 'Refunded') {
                    this.toast.success('İade Tamamlandı', `Stok geri alındı ve ${updated.expenseVoucherNo} e-Gider Pusulası kesildi.`);
                } else {
                    this.toast.warning('İade Reddedildi', `${r.returnNo} reddedildi.`);
                }
            }
        });
    }

    exportCsv(): void {
        let csv = '';
        let filename = '';
        if (this.tab() === 'orders') {
            const headers = ['Sipariş No', 'Kanal', 'Müşteri', 'Tarih', 'Kargo', 'Takip', 'Brüt (₺)', 'Net (₺)', 'Komisyon (%)', 'e-Arşiv', 'Durum'];
            const rows = this.filteredOrders().map(o => [
                o.orderNo, o.channel, o.customerName, o.orderDate, o.cargoCompany, o.trackingCode,
                o.grossAmount, o.netPayout, o.commissionRate, o.invoiceCreated ? 'Evet' : 'Hayır', this.orderLabel(o.status)
            ]);
            csv = '\uFEFF' + [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
            filename = `pazaryeri-siparisler-${new Date().toISOString().split('T')[0]}.csv`;
        } else {
            const headers = ['İade No', 'Sipariş No', 'Kanal', 'Müşteri', 'Ürün', 'Sebep', 'Tutar (₺)', 'Gider Pusulası', 'Durum'];
            const rows = this.filteredReturns().map(r => [
                r.returnNo, r.orderNo, r.channel, r.customerName, r.productName, r.reason,
                r.refundAmount, r.expenseVoucherNo || '', this.retLabel(r.status)
            ]);
            csv = '\uFEFF' + [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
            filename = `pazaryeri-iadeler-${new Date().toISOString().split('T')[0]}.csv`;
        }
        const blob = new Blob([sanitizeCsvDocument(csv)], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
        this.toast.success('CSV İndirildi', `${filename} oluşturuldu.`);
    }

    orderLabel(s: string): string {
        return s === 'New' ? 'Yeni' : s === 'Preparing' ? 'Hazırlanıyor' : s === 'Shipped' ? 'Kargoda' : s === 'Delivered' ? 'Teslim' : 'İade Talebi';
    }

    orderBadge(s: string): string {
        return s === 'Delivered' ? 'badge-success' : s === 'Shipped' ? 'badge-info' : s === 'ReturnRequested' ? 'badge-danger' : 'badge-warning';
    }

    retLabel(s: ReturnStatus): string {
        return s === 'Refunded' ? 'İade + Gider Pusulası' : s === 'Approved' ? 'Onaylandı' : s === 'Rejected' ? 'Reddedildi' : 'Bekliyor';
    }

    retBadge(s: ReturnStatus): string {
        return s === 'Refunded' ? 'badge-success' : s === 'Approved' ? 'badge-primary' : s === 'Rejected' ? 'badge-danger' : 'badge-warning';
    }
}
