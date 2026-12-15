import { sanitizeCsvDocument } from '../../core/security/security.util';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LotTrackingService } from '../../core/services/lot-tracking.service';
import { ToastService } from '../../core/services/toast.service';
import { LotBatch, LotStatus, ProductVariantRow } from '../../core/models/lot-tracking.model';

@Component({
    selector: 'app-lot-tracking',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Seri / Lot / SKT &amp; Varyant<span class="curly">{{ '{' }}{{ lots().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">Parti/seri numarası izlenebilirliği, son kullanma tarihi (SKT) uyarıları ve renk-beden varyant matrisi</p>
        </div>
        <div class="erp-actions">
          <div class="tab-pills">
            <button type="button" class="tab-pill" [class.active]="tab() === 'lots'" (click)="tab.set('lots')">
              Seri / Lot / SKT ({{ lots().length }})
            </button>
            <button type="button" class="tab-pill" [class.active]="tab() === 'variants'" (click)="tab.set('variants')">
              Varyant Matrisi ({{ variants().length }})
            </button>
          </div>
          <button type="button" class="btn btn-secondary" (click)="exportCsv()">
            <span class="material-icons-outlined">download</span>
            <span>CSV</span>
          </button>
          <button type="button" class="btn btn-primary" (click)="openLotModal()">
            <span class="material-icons-outlined">add</span>
            <span>Yeni Parti (Lot)</span>
          </button>
        </div>
      </div>

      <!-- KPI Strip -->
      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-green)">
          <span class="kpi-lbl">Sağlıklı Parti</span>
          <strong class="kpi-num">{{ countLot('Active') }}</strong>
          <small>SKT süresi 30+ gün</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-orange)">
          <span class="kpi-lbl">SKT Yaklaşan (&lt;30 Gün)</span>
          <strong class="kpi-num">{{ countLot('ExpiringSoon') }}</strong>
          <small>FEFO öncelikli çıkış önerilir</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-red)">
          <span class="kpi-lbl">Süresi Dolmuş / Karantina</span>
          <strong class="kpi-num">{{ countLot('Expired') + countLot('Quarantine') }}</strong>
          <small>Satışa kapalı partiler</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-cyan)">
          <span class="kpi-lbl">Toplam Varyant SKU</span>
          <strong class="kpi-num">{{ variants().length }}</strong>
          <small>Renk / beden bazlı stok</small>
        </div>
      </div>

      @if (tab() === 'lots') {
      <div class="lot-toolbar">
        <div class="search-wrap">
          <span class="material-icons-outlined">qr_code_scanner</span>
          <input type="text" placeholder="Lot no, seri aralığı, ürün adı veya raf kodu ara..." [ngModel]="search()" (ngModelChange)="search.set($event)" />
        </div>
        <div class="tab-pills">
          <button type="button" class="tab-pill" [class.active]="statusFilter() === 'ALL'" (click)="statusFilter.set('ALL')">Tümü</button>
          <button type="button" class="tab-pill" [class.active]="statusFilter() === 'Active'" (click)="statusFilter.set('Active')">Sağlıklı</button>
          <button type="button" class="tab-pill" [class.active]="statusFilter() === 'ExpiringSoon'" (click)="statusFilter.set('ExpiringSoon')">SKT Yakın</button>
          <button type="button" class="tab-pill" [class.active]="statusFilter() === 'RISK'" (click)="statusFilter.set('RISK')">Dolmuş / Karantina</button>
        </div>
        <button type="button" class="btn btn-sm" [ngClass]="fefoSort() ? 'btn-primary' : 'btn-secondary'" (click)="fefoSort.set(!fefoSort())">
          FEFO Sırala {{ fefoSort() ? '(Aktif)' : '' }}
        </button>
      </div>

      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Lot No &amp; Seri Aralığı</th>
                <th>Ürün / SKU</th>
                <th>Depo &amp; Raf</th>
                <th>Miktar</th>
                <th>Üretim / SKT</th>
                <th>Durum</th>
                <th style="text-align:right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              @for (l of filteredLots(); track l.id) {
              <tr>
                <td>
                  <div class="doc-no">{{ l.lotNo }}</div>
                  <div class="muted-txt">{{ l.serialRange }}</div>
                </td>
                <td>
                  <div class="strong-txt">{{ l.productName }}</div>
                  <div class="muted-txt">{{ l.sku }}</div>
                </td>
                <td>
                  <div class="strong-txt">{{ l.warehouseName }}</div>
                  <div class="muted-txt">Raf: {{ l.shelfCode }}</div>
                </td>
                <td class="strong-txt">{{ l.quantity }} {{ l.unit }}</td>
                <td>
                  <div class="muted-txt">Ürt: {{ l.productionDate }}</div>
                  <div class="strong-txt" [style.color]="l.status === 'Expired' ? 'var(--danger)' : l.status === 'ExpiringSoon' ? 'var(--warning)' : 'var(--text-primary)'">
                    SKT: {{ l.expiryDate }}
                  </div>
                </td>
                <td><span class="badge" [ngClass]="lotBadge(l.status)">{{ lotLabel(l.status) }}</span></td>
                <td style="text-align:right">
                  <div class="row-actions">
                    @if (l.status !== 'Quarantine') {
                    <button type="button" class="act-btn act-btn--danger" title="Karantinaya Al" (click)="setStatus(l, 'Quarantine')">
                      <span class="material-icons-outlined">block</span>
                    </button>
                    } @else {
                    <button type="button" class="act-btn act-btn--lime" title="Tekrar Aktif Et" (click)="setStatus(l, 'Active')">
                      <span class="material-icons-outlined">check</span>
                    </button>
                    }
                  </div>
                </td>
              </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
      }

      @if (tab() === 'variants') {
      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Varyant SKU</th>
                <th>Ana Ürün</th>
                <th>Renk</th>
                <th>Beden / Ölçü</th>
                <th>Barkod</th>
                <th>Stok</th>
                <th>Satış Fiyatı</th>
              </tr>
            </thead>
            <tbody>
              @for (v of variants(); track v.id) {
              <tr>
                <td class="doc-no">{{ v.variantSku }}</td>
                <td class="strong-txt">{{ v.parentProduct }}</td>
                <td><span class="pill-chip">{{ v.color }}</span></td>
                <td><span class="pill-chip">{{ v.size }}</span></td>
                <td class="muted-txt">{{ v.barcode }}</td>
                <td>
                  <span class="badge" [ngClass]="v.stockQty <= 8 ? 'badge-danger' : 'badge-success'">
                    {{ v.stockQty }} Adet
                  </span>
                </td>
                <td class="strong-txt" style="color: var(--primary-400)">₺{{ v.price.toLocaleString('tr-TR') }}</td>
              </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
      }

      @if (showLotModal()) {
      <div class="overlay" (click)="showLotModal.set(false)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <h3>Yeni Seri / Lot Partisi</h3>
          <button type="button" class="act-btn" (click)="showLotModal.set(false)">
            <span class="material-icons-outlined">close</span>
          </button>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Lot Numarası</label>
            <input class="form-input" [(ngModel)]="draft.lotNo" placeholder="LOT-2026-..." />
          </div>
          <div class="form-group">
            <label class="form-label">Seri No Aralığı</label>
            <input class="form-input" [(ngModel)]="draft.serialRange" placeholder="SN-001 — SN-050" />
          </div>
          <div class="form-group">
            <label class="form-label">Ürün Adı</label>
            <input class="form-input" [(ngModel)]="draft.productName" placeholder="Ürün adı" />
          </div>
          <div class="form-group">
            <label class="form-label">SKU</label>
            <input class="form-input" [(ngModel)]="draft.sku" placeholder="SKU-..." />
          </div>
          <div class="form-group">
            <label class="form-label">Depo</label>
            <input class="form-input" [(ngModel)]="draft.warehouseName" />
          </div>
          <div class="form-group">
            <label class="form-label">Raf Kodu</label>
            <input class="form-input" [(ngModel)]="draft.shelfCode" placeholder="A-02-01" />
          </div>
          <div class="form-group">
            <label class="form-label">Miktar</label>
            <input type="number" min="1" class="form-input" [(ngModel)]="draft.quantity" />
          </div>
          <div class="form-group">
            <label class="form-label">Son Kullanma Tarihi (SKT)</label>
            <input type="date" class="form-input" [(ngModel)]="draft.expiryDate" />
          </div>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="showLotModal.set(false)">İptal</button>
          <button type="button" class="btn btn-primary" (click)="saveLot()">Partiyi Kaydet</button>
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
      .lot-toolbar { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px; }
      .search-wrap { display: flex; align-items: center; gap: 8px; padding: 9px 14px; border-radius: 999px; background: var(--bg-card); border: 1px solid var(--border-color); min-width: 240px; flex: 1; max-width: 380px; }
      .search-wrap input { flex: 1; color: var(--text-primary); font-size: 0.84rem; }
      .search-wrap .material-icons-outlined { font-size: 18px; color: var(--text-muted); }
      .table-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; overflow: hidden; }
      .table-responsive { overflow-x: auto; }
      .doc-no { font-weight: 700; color: var(--primary-400); font-size: 0.83rem; }
      .strong-txt { color: var(--text-primary); font-weight: 600; font-size: 0.85rem; }
      .muted-txt { color: var(--text-muted); font-size: 0.74rem; }
      .pill-chip { padding: 3px 10px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); font-size: 0.76rem; color: var(--text-primary); }
      .row-actions { display: inline-flex; gap: 6px; }
      .act-btn { width: 32px; height: 32px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-secondary); display: inline-flex; align-items: center; justify-content: center; }
      .act-btn--lime { background: var(--cat-lime); color: #0b0f17; border-color: var(--cat-lime); }
      .act-btn--danger:hover { background: var(--danger-bg); color: var(--danger); }
      .act-btn .material-icons-outlined { font-size: 16px; }
      .erp-modal { width: 620px; max-width: 94vw; border-radius: 26px; padding: 24px; }
      .modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
      .form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
      .modal-foot { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
      @media (max-width: 900px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } .form-grid { grid-template-columns: 1fr; } }
    `]
})
export class LotTrackingComponent implements OnInit {
    private lotService = inject(LotTrackingService);
    private toast = inject(ToastService);

    tab = signal<'lots' | 'variants'>('lots');
    lots = signal<LotBatch[]>([]);
    variants = signal<ProductVariantRow[]>([]);
    search = signal('');
    statusFilter = signal<'ALL' | 'Active' | 'ExpiringSoon' | 'RISK'>('ALL');
    fefoSort = signal(true);
    showLotModal = signal(false);

    draft = this.emptyDraft();

    readonly filteredLots = computed(() => {
        const q = this.search().toLowerCase().trim();
        const st = this.statusFilter();
        const list = this.lots().filter(l => {
            if (st === 'Active' && l.status !== 'Active') return false;
            if (st === 'ExpiringSoon' && l.status !== 'ExpiringSoon') return false;
            if (st === 'RISK' && l.status !== 'Expired' && l.status !== 'Quarantine') return false;
            if (!q) return true;
            return (
                l.lotNo.toLowerCase().includes(q) ||
                l.productName.toLowerCase().includes(q) ||
                l.sku.toLowerCase().includes(q) ||
                l.shelfCode.toLowerCase().includes(q)
            );
        });
        if (!this.fefoSort()) return list;
        return [...list].sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
    });

    exportCsv(): void {
        const header = 'LotNo;SeriAraligi;SKU;Urun;Depo;Raf;Miktar;Birim;Uretim;SKT;Durum';
        const lines = this.filteredLots().map(l =>
            `${l.lotNo};${l.serialRange};${l.sku};${l.productName};${l.warehouseName};${l.shelfCode};${l.quantity};${l.unit};${l.productionDate};${l.expiryDate};${this.lotLabel(l.status)}`
        );
        const blob = new Blob([sanitizeCsvDocument([header, ...lines].join('\n'))], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `stoknet-lot-skt-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        this.toast.success('CSV İndirildi', `${this.filteredLots().length} parti kaydı dışa aktarıldı.`);
    }

    ngOnInit(): void {
        this.lotService.getLots().subscribe(list => this.lots.set(list));
        this.lotService.getVariants().subscribe(list => this.variants.set(list));
    }

    countLot(s: LotStatus): number {
        return this.lots().filter(l => l.status === s).length;
    }

    openLotModal(): void {
        this.draft = this.emptyDraft();
        this.showLotModal.set(true);
    }

    saveLot(): void {
        if (!this.draft.lotNo.trim() || !this.draft.productName.trim()) {
            this.toast.warning('Eksik Bilgi', 'Lot numarası ve ürün adını girin.');
            return;
        }
        this.lotService.createLot({ ...this.draft }).subscribe(created => {
            this.lots.update(list => [created, ...list]);
            this.showLotModal.set(false);
            this.toast.success('Parti Eklendi', `${created.lotNo} (${created.shelfCode}) kaydedildi.`);
        });
    }

    setStatus(l: LotBatch, status: LotStatus): void {
        this.lotService.updateLotStatus(l.id, status).subscribe(updated => {
            if (updated) {
                this.lots.update(list => list.map(x => x.id === l.id ? updated : x));
                this.toast.info('Parti Güncellendi', `${l.lotNo} → ${this.lotLabel(status)}`);
            }
        });
    }

    lotLabel(s: LotStatus): string {
        return s === 'Active' ? 'Sağlıklı' : s === 'ExpiringSoon' ? 'SKT Yakın' : s === 'Expired' ? 'SKT Dolmuş' : s === 'Quarantine' ? 'Karantina' : 'Tükendi';
    }

    lotBadge(s: LotStatus): string {
        return s === 'Active' ? 'badge-success' : s === 'ExpiringSoon' ? 'badge-warning' : 'badge-danger';
    }

    private emptyDraft() {
        const today = new Date().toISOString().split('T')[0];
        return {
            lotNo: `LOT-2026-${Math.floor(100 + Math.random() * 899)}`,
            serialRange: 'SN-001 — SN-050',
            sku: 'SKU-1001',
            productName: '',
            warehouseName: 'Merkez Depo',
            shelfCode: 'A-01-01',
            quantity: 50,
            unit: 'Adet',
            productionDate: today,
            expiryDate: '2027-12-31'
        };
    }
}
