import { sanitizeCsvDocument } from '../../core/security/security.util';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
    ReorderMrpService,
    ReorderRuleItem,
    ReorderUrgency,
    evaluateReorder
} from '../../core/services/reorder-mrp.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
    selector: 'app-reorder-mrp',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Stok Kritik Seviye &amp; Otomatik MRP<span class="curly">{{ '{' }}{{ rows().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">Günlük satış hızı, tedarik süresi (lead time) ve min/max emniyet stoğuna göre akıllı satın alma önerileri</p>
        </div>
        <div class="erp-actions">
          @if (criticalCount() > 0) {
          <button type="button" class="btn btn-secondary" (click)="bulkOrderAllCritical()">
            <span class="material-icons-outlined">shopping_cart_checkout</span>
            <span>Kritikleri Toplu Sipariş Et ({{ criticalCount() }})</span>
          </button>
          }
          <button type="button" class="btn btn-secondary" (click)="exportCriticalCsv()">
            <span class="material-icons-outlined">download</span>
            <span>Kritik Sipariş CSV</span>
          </button>
          <button type="button" class="btn btn-primary" (click)="showModal.set(true)">
            <span class="material-icons-outlined">add</span>
            <span>Yeni MRP Kuralı</span>
          </button>
        </div>
      </div>

      <!-- KPI Strip -->
      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-red)">
          <span class="kpi-lbl">Acil Sipariş Gereken SKU</span>
          <strong class="kpi-num" style="color: var(--danger)">{{ criticalCount() }}</strong>
          <small>Tedarik süresinden az stok kaldı</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-orange)">
          <span class="kpi-lbl">Uyarı / Emniyet Sınırında</span>
          <strong class="kpi-num">{{ warningCount() }}</strong>
          <small>Sipariş noktasına yaklaşanlar</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-lime)">
          <span class="kpi-lbl">Önerilen Toplam Satın Alma</span>
          <strong class="kpi-num" style="color: var(--primary-400)">₺{{ suggestedBudget().toLocaleString('tr-TR') }}</strong>
          <small>{{ suggestedUnits() }} birim toplam öneri</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-blue)">
          <span class="kpi-lbl">Yoldaki Siparişler</span>
          <strong class="kpi-num">{{ totalIncoming() }}</strong>
          <small>Tedarikçiden sevkiyat bekleyen</small>
        </div>
      </div>

      <!-- Filter Strip -->
      <div class="filter-strip">
        <div class="tab-pills">
          <button type="button" class="tab-pill" [class.active]="filter() === 'ALL'" (click)="filter.set('ALL')">Tümü ({{ rows().length }})</button>
          <button type="button" class="tab-pill" [class.active]="filter() === 'Critical'" (click)="filter.set('Critical')">Kritik ({{ criticalCount() }})</button>
          <button type="button" class="tab-pill" [class.active]="filter() === 'Warning'" (click)="filter.set('Warning')">Uyarı ({{ warningCount() }})</button>
          <button type="button" class="tab-pill" [class.active]="filter() === 'Ordered'" (click)="filter.set('Ordered')">Yolda</button>
          <button type="button" class="tab-pill" [class.active]="filter() === 'Healthy'" (click)="filter.set('Healthy')">Yeterli</button>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          <select class="form-input" style="width:auto; min-width:180px; border-radius:999px;" [ngModel]="supplierFilter()" (ngModelChange)="supplierFilter.set($event)">
            <option value="">Tüm Tedarikçiler</option>
            @for (sup of suppliers(); track sup) {
              <option [value]="sup">{{ sup }}</option>
            }
          </select>
          <input class="form-input search-input" type="text" placeholder="SKU, ürün veya tedarikçi ara..." [ngModel]="query()" (ngModelChange)="query.set($event)" />
        </div>
      </div>

      <!-- Table -->
      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>SKU &amp; Ürün</th>
                <th>Tedarikçi &amp; Süre</th>
                <th>Mevcut / Yolda</th>
                <th>Min / Max</th>
                <th>Yeterlilik</th>
                <th>Önerilen Sipariş</th>
                <th>Durum</th>
                <th style="text-align:right">Aksiyon</th>
              </tr>
            </thead>
            <tbody>
              @for (item of filtered(); track item.row.id) {
              <tr>
                <td>
                  <div class="doc-no">{{ item.row.sku }}</div>
                  <div class="strong-txt">{{ item.row.productName }}</div>
                  <div class="muted-txt">{{ item.row.warehouseName }} · {{ item.row.dailySalesRate }} {{ item.row.unit }}/gün</div>
                </td>
                <td>
                  <div class="strong-txt">{{ item.row.supplierName }}</div>
                  <div class="muted-txt">Termin: {{ item.row.leadTimeDays }} gün</div>
                </td>
                <td>
                  <div class="strong-txt">{{ item.row.currentStock }} {{ item.row.unit }}</div>
                  @if (item.row.incomingQty > 0) {
                    <div class="muted-txt" style="color: var(--primary-400)">+{{ item.row.incomingQty }} yolda</div>
                  }
                </td>
                <td class="muted-txt">{{ item.row.minStock }} / {{ item.row.maxStock }}</td>
                <td>
                  <strong [style.color]="item.calc.daysOfCover <= item.row.leadTimeDays ? 'var(--danger)' : 'var(--text-primary)'">
                    {{ item.calc.daysOfCover }} gün
                  </strong>
                </td>
                <td>
                  @if (item.calc.suggestedOrderQty > 0) {
                    <div class="strong-txt" style="color: var(--primary-400)">{{ item.calc.suggestedOrderQty }} {{ item.row.unit }}</div>
                    <div class="muted-txt">₺{{ item.calc.estimatedOrderCost.toLocaleString('tr-TR') }}</div>
                  } @else {
                    <span class="muted-txt">—</span>
                  }
                </td>
                <td><span class="badge" [ngClass]="urgencyBadge(item.calc.urgency)">{{ urgencyLabel(item.calc.urgency) }}</span></td>
                <td style="text-align:right">
                  @if (item.calc.suggestedOrderQty > 0) {
                    <button type="button" class="btn btn-primary btn-sm" (click)="orderNow(item.row, item.calc.suggestedOrderQty)">
                      Sipariş Aç
                    </button>
                  } @else if (item.row.lastOrderedAt) {
                    <span class="muted-txt">Sipariş: {{ item.row.lastOrderedAt }}</span>
                  } @else {
                    <span class="muted-txt">Dengede</span>
                  }
                </td>
              </tr>
              } @empty {
              <tr><td colspan="8" class="muted-txt" style="text-align:center; padding:24px;">Filtreye uygun ürün kuralı bulunamadı.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <!-- New MRP Rule Modal -->
      @if (showModal()) {
      <div class="overlay" (click)="showModal.set(false)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <h3>Yeni Stok Yeniden Sipariş (MRP) Kuralı</h3>
          <button type="button" class="act-btn" (click)="showModal.set(false)"><span class="material-icons-outlined">close</span></button>
        </div>
        <div class="form-grid">
          <div class="form-group"><label class="form-label">SKU Kodu</label><input class="form-input" [(ngModel)]="draft.sku" placeholder="STK-0200" /></div>
          <div class="form-group"><label class="form-label">Ürün Adı</label><input class="form-input" [(ngModel)]="draft.productName" /></div>
          <div class="form-group"><label class="form-label">Depo</label><input class="form-input" [(ngModel)]="draft.warehouseName" /></div>
          <div class="form-group"><label class="form-label">Tedarikçi</label><input class="form-input" [(ngModel)]="draft.supplierName" /></div>
          <div class="form-group"><label class="form-label">Mevcut Stok</label><input type="number" min="0" class="form-input" [(ngModel)]="draft.currentStock" /></div>
          <div class="form-group"><label class="form-label">Min / Max Stok</label>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
              <input type="number" min="1" class="form-input" [(ngModel)]="draft.minStock" placeholder="Min" />
              <input type="number" min="1" class="form-input" [(ngModel)]="draft.maxStock" placeholder="Max" />
            </div>
          </div>
          <div class="form-group"><label class="form-label">Günlük Satış Hızı</label><input type="number" min="0.1" step="0.1" class="form-input" [(ngModel)]="draft.dailySalesRate" /></div>
          <div class="form-group"><label class="form-label">Tedarik Süresi (Gün)</label><input type="number" min="1" class="form-input" [(ngModel)]="draft.leadTimeDays" /></div>
          <div class="form-group"><label class="form-label">Birim Maliyet (₺)</label><input type="number" min="1" class="form-input" [(ngModel)]="draft.unitCost" /></div>
          <div class="form-group"><label class="form-label">Birim</label><input class="form-input" [(ngModel)]="draft.unit" placeholder="Adet / Koli" /></div>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="showModal.set(false)">İptal</button>
          <button type="button" class="btn btn-primary" (click)="saveRule()">Kuralı Kaydet</button>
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
      .erp-actions { display: flex; gap: 10px; flex-wrap: wrap; }
      .kpi-strip { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
      .kpi-box { background: var(--bg-card); border: 1px solid var(--border-color); border-top: 3px solid var(--accent); border-radius: 20px; padding: 16px 18px; display: flex; flex-direction: column; gap: 4px; }
      .kpi-lbl { font-size: 0.76rem; color: var(--text-muted); }
      .kpi-num { font-size: 1.44rem; font-weight: 700; color: var(--text-primary); }
      .kpi-box small { font-size: 0.72rem; color: var(--text-secondary); }
      .filter-strip { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; }
      .tab-pills { display: inline-flex; padding: 4px; border-radius: 999px; background: var(--bg-card); border: 1px solid var(--border-color); flex-wrap: wrap; }
      .tab-pill { padding: 7px 14px; border-radius: 999px; font-size: 0.8rem; color: var(--text-secondary); font-weight: 500; }
      .tab-pill.active { background: var(--bg-hover); color: var(--text-primary); font-weight: 600; }
      .search-input { width: 260px; max-width: 100%; border-radius: 999px; }
      .table-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; overflow: hidden; }
      .table-responsive { overflow-x: auto; }
      .doc-no { font-weight: 700; color: var(--primary-400); font-size: 0.78rem; }
      .strong-txt { color: var(--text-primary); font-weight: 600; font-size: 0.85rem; }
      .muted-txt { color: var(--text-muted); font-size: 0.74rem; }
      .act-btn { width: 32px; height: 32px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-secondary); display: inline-flex; align-items: center; justify-content: center; }
      .erp-modal { width: 640px; max-width: 94vw; border-radius: 26px; padding: 24px; }
      .modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
      .form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
      .modal-foot { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
      @media (max-width: 900px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } .form-grid { grid-template-columns: 1fr; } }
    `]
})
export class ReorderMrpComponent implements OnInit {
    private srv = inject(ReorderMrpService);
    private toast = inject(ToastService);

    rows = signal<ReorderRuleItem[]>([]);
    filter = signal<'ALL' | ReorderUrgency>('ALL');
    supplierFilter = signal('');
    query = signal('');
    showModal = signal(false);

    draft = {
        sku: '',
        productName: '',
        warehouseName: 'Merkez Depo',
        supplierName: '',
        currentStock: 5,
        minStock: 15,
        maxStock: 50,
        dailySalesRate: 2,
        leadTimeDays: 4,
        unitCost: 500,
        unit: 'Adet'
    };

    readonly suppliers = computed(() => Array.from(new Set(this.rows().map(r => r.supplierName))).sort());
    readonly evaluated = computed(() => this.rows().map(row => ({ row, calc: evaluateReorder(row) })));
    readonly filtered = computed(() => {
        const f = this.filter();
        const sup = this.supplierFilter();
        const q = this.query().toLowerCase().trim();
        return this.evaluated().filter(e =>
            (f === 'ALL' || e.calc.urgency === f) &&
            (!sup || e.row.supplierName === sup) &&
            (!q || e.row.sku.toLowerCase().includes(q) || e.row.productName.toLowerCase().includes(q) || e.row.supplierName.toLowerCase().includes(q))
        );
    });

    readonly criticalCount = computed(() => this.evaluated().filter(e => e.calc.urgency === 'Critical').length);
    readonly warningCount = computed(() => this.evaluated().filter(e => e.calc.urgency === 'Warning').length);
    readonly suggestedBudget = computed(() => this.evaluated().reduce((s, e) => s + e.calc.estimatedOrderCost, 0));
    readonly suggestedUnits = computed(() => this.evaluated().reduce((s, e) => s + e.calc.suggestedOrderQty, 0));
    readonly totalIncoming = computed(() => this.rows().reduce((s, r) => s + r.incomingQty, 0));

    ngOnInit(): void {
        this.srv.getAll().subscribe(list => this.rows.set(list));
    }

    bulkOrderAllCritical(): void {
        const targets = this.evaluated().filter(e => e.calc.urgency === 'Critical' && e.calc.suggestedOrderQty > 0);
        if (!targets.length) return;
        let done = 0;
        let totalBudget = 0;
        targets.forEach(item => {
            totalBudget += item.calc.estimatedOrderCost;
            this.srv.placePurchaseOrder(item.row.id, item.calc.suggestedOrderQty).subscribe(updated => {
                if (updated) {
                    this.rows.update(list => list.map(x => x.id === item.row.id ? updated : x));
                }
                done++;
                if (done === targets.length) {
                    this.toast.success('Toplu MRP Siparişi Açıldı', `${targets.length} kritik SKU için toplam ₺${totalBudget.toLocaleString('tr-TR')} satın alma oluşturuldu.`);
                }
            });
        });
    }

    orderNow(row: ReorderRuleItem, qty: number): void {
        this.srv.placePurchaseOrder(row.id, qty).subscribe(updated => {
            if (!updated) return;
            this.rows.update(list => list.map(x => x.id === row.id ? updated : x));
            this.toast.success('Satın Alma Siparişi Açıldı', `${row.sku} · ${qty} ${row.unit} (${row.supplierName})`);
        });
    }

    saveRule(): void {
        if (!this.draft.sku.trim() || !this.draft.productName.trim() || !this.draft.supplierName.trim()) {
            this.toast.warning('Eksik Bilgi', 'SKU, ürün adı ve tedarikçiyi girin.');
            return;
        }
        this.srv.createRule({
            ...this.draft,
            sku: this.draft.sku.trim().toUpperCase(),
            productName: this.draft.productName.trim(),
            supplierName: this.draft.supplierName.trim()
        }).subscribe(created => {
            this.rows.update(list => [created, ...list]);
            this.showModal.set(false);
            this.toast.success('MRP Kuralı Eklendi', `${created.sku} — ${created.productName}`);
        });
    }

    exportCriticalCsv(): void {
        const needOrder = this.evaluated().filter(e => e.calc.suggestedOrderQty > 0);
        const header = 'SKU;Urun;Tedarikci;MevcutStok;MinStok;OnerilenMiktar;Birim;TahminiTutar;Oncelik';
        const lines = needOrder.map(e =>
            `${e.row.sku};${e.row.productName};${e.row.supplierName};${e.row.currentStock};${e.row.minStock};${e.calc.suggestedOrderQty};${e.row.unit};${e.calc.estimatedOrderCost};${this.urgencyLabel(e.calc.urgency)}`
        );
        const blob = new Blob([sanitizeCsvDocument([header, ...lines].join('\n'))], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `stoknet-mrp-siparis-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        this.toast.success('MRP Paketi İndirildi', `${needOrder.length} kritik ürün CSV olarak indirildi.`);
    }

    urgencyLabel(u: ReorderUrgency): string {
        switch (u) {
            case 'Critical': return 'Acil Sipariş';
            case 'Warning': return 'Uyarı';
            case 'Ordered': return 'Yolda';
            default: return 'Yeterli';
        }
    }

    urgencyBadge(u: ReorderUrgency): string {
        switch (u) {
            case 'Critical': return 'badge-danger';
            case 'Warning': return 'badge-warning';
            case 'Ordered': return 'badge-info';
            default: return 'badge-success';
        }
    }
}
