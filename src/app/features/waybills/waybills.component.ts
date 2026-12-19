import { sanitizeCsvDocument } from '../../core/security/security.util';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { WaybillService } from '../../core/services/waybill.service';
import { SectorPainkillersService } from '../../core/services/sector-painkillers.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmService } from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { Waybill, WaybillDirection, WaybillItem, WaybillStatus } from '../../core/models/waybill.model';

@Component({
    selector: 'app-waybills',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <!-- Page Header -->
      <div class="erp-head">
        <div>
          <h1 class="erp-title">İrsaliye &amp; Sevkiyat<span class="curly">{{ '{' }}{{ filtered().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">e-İrsaliye, mal kabul, depolar arası transfer ve faturalandırılmamış sevkiyat havuzu</p>
        </div>
        <div class="erp-actions">
          <button type="button" class="pill-toggle" [class.active]="onlyUninvoiced()" (click)="onlyUninvoiced.set(!onlyUninvoiced())">
            <span class="material-icons-outlined">receipt_long</span>
            <span>Faturasız Havuz ({{ uninvoicedCount() }})</span>
          </button>
          @if (selectedIds().length > 0) {
          <button type="button" class="btn btn-primary" (click)="mergeSelectedToSingleEFatura()">
            <span class="material-icons-outlined">merge_type</span>
            <span>Seçili {{ selectedIds().length }} İrsaliyeyi Tek e-Faturada Birleştir</span>
          </button>
          }
          @if (uninvoicedCount() > 0) {
          <button type="button" class="btn btn-secondary" (click)="bulkInvoiceAll()">
            <span class="material-icons-outlined">done_all</span>
            <span>Havuzu Toplu Faturalaştır</span>
          </button>
          }
          <button type="button" class="btn btn-secondary" (click)="exportCsv()">
            <span class="material-icons-outlined">download</span>
            <span>CSV</span>
          </button>
          <button type="button" class="btn btn-primary" (click)="openCreateModal()">
            <span class="material-icons-outlined">add</span>
            <span>Yeni İrsaliye</span>
          </button>
        </div>
      </div>

      <!-- KPI Cards -->
      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-blue)">
          <span class="kpi-lbl">Toplam İrsaliye</span>
          <strong class="kpi-num">{{ waybills().length }}</strong>
          <small>Sevk + Mal Kabul + Transfer</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-orange)">
          <span class="kpi-lbl">Faturalanmamış Havuz</span>
          <strong class="kpi-num">{{ uninvoicedCount() }}</strong>
          <small>₺{{ uninvoicedTotal().toLocaleString('tr-TR') }} faturalanabilir</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-cyan)">
          <span class="kpi-lbl">Yolda / Sevk Edildi</span>
          <strong class="kpi-num">{{ dispatchedCount() }}</strong>
          <small>Aktif taşıma aşamasında</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-green)">
          <span class="kpi-lbl">Faturalandı</span>
          <strong class="kpi-num">{{ invoicedCount() }}</strong>
          <small>e-Fatura ile eşleşti</small>
        </div>
      </div>

      <!-- Filter Bar -->
      <div class="filter-bar">
        <div class="search-wrap">
          <span class="material-icons-outlined">search</span>
          <input type="text" placeholder="İrsaliye no, cari, plaka veya şoför ara..." [ngModel]="search()" (ngModelChange)="search.set($event)" />
        </div>
        <div class="pill-filters">
          @for (d of directions; track d.key) {
          <button type="button" class="filter-pill" [class.active]="directionFilter() === d.key" (click)="directionFilter.set(d.key)">
            {{ d.label }}
          </button>
          }
        </div>
      </div>

      <!-- Table -->
      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th style="width:36px">Seç</th>
                <th>İrsaliye No</th>
                <th>Tür</th>
                <th>Cari / Hedef</th>
                <th>Lojistik &amp; Plaka</th>
                <th>Tarih</th>
                <th>Tutar</th>
                <th>Durum</th>
                <th style="text-align:right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              @if (filtered().length === 0) {
              <tr><td colspan="9" class="empty-cell">Kriterlere uygun irsaliye bulunamadı.</td></tr>
              } @else {
              @for (w of filtered(); track w.id) {
              <tr>
                <td>
                  @if (w.status !== 'Invoiced' && w.status !== 'Cancelled' && w.direction !== 'Transfer') {
                    <input type="checkbox" [checked]="isSelected(w.id)" (change)="toggleSelect(w.id)" aria-label="İrsaliye seç" />
                  }
                </td>
                <td>
                  <div class="doc-no">{{ w.waybillNo }}</div>
                  <div class="doc-meta">
                    @if (w.isEWaybill) { <span class="mini-tag">e-İrsaliye</span> }
                    @if (w.linkedOrderNo) { <span>{{ w.linkedOrderNo }}</span> }
                  </div>
                </td>
                <td>
                  <span class="dir-chip" [attr.data-dir]="w.direction">{{ dirLabel(w.direction) }}</span>
                </td>
                <td>
                  <div class="strong-txt">{{ w.cariName }}</div>
                  <div class="muted-txt">{{ w.warehouseName }} · {{ w.items.length }} kalem</div>
                </td>
                <td>
                  <div class="strong-txt">{{ w.vehiclePlate || '—' }}</div>
                  <div class="muted-txt">{{ w.carrierName }} / {{ w.driverName }}</div>
                </td>
                <td class="muted-txt">{{ w.dispatchDate }}</td>
                <td class="strong-txt">₺{{ w.totalAmount.toLocaleString('tr-TR') }}</td>
                <td>
                  <span class="badge" [ngClass]="statusClass(w.status)">{{ statusLabel(w.status) }}</span>
                  @if (w.linkedInvoiceNo) {
                  <div class="muted-txt" style="margin-top:3px">{{ w.linkedInvoiceNo }}</div>
                  }
                </td>
                <td style="text-align:right">
                  <div class="row-actions">
                    @if (w.status === 'Draft') {
                    <button type="button" class="act-btn" title="Sevk Et" (click)="changeStatus(w, 'Dispatched')">
                      <span class="material-icons-outlined">local_shipping</span>
                    </button>
                    }
                    @if (w.status === 'Dispatched') {
                    <button type="button" class="act-btn" title="Teslim Edildi" (click)="changeStatus(w, 'Delivered')">
                      <span class="material-icons-outlined">check_circle</span>
                    </button>
                    }
                    @if ((w.status === 'Delivered' || w.status === 'Dispatched') && w.direction !== 'Transfer') {
                    <button type="button" class="act-btn act-btn--lime" title="Tek Tıkla Faturaya Dönüştür" (click)="convertInvoice(w)">
                      <span class="material-icons-outlined">receipt</span>
                    </button>
                    }
                    <button type="button" class="act-btn" title="Detay" (click)="selectedWaybill.set(w)">
                      <span class="material-icons-outlined">visibility</span>
                    </button>
                    <button type="button" class="act-btn act-btn--danger" title="Sil" (click)="remove(w)">
                      <span class="material-icons-outlined">delete_outline</span>
                    </button>
                  </div>
                </td>
              </tr>
              }
              }
            </tbody>
          </table>
        </div>
      </div>

      <!-- Detail Modal -->
      @if (selectedWaybill(); as wb) {
      <div class="overlay" (click)="selectedWaybill.set(null)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <div>
            <h3>{{ wb.waybillNo }}</h3>
            <p class="muted-txt">{{ wb.cariName }} · {{ wb.dispatchDate }}</p>
          </div>
          <button type="button" class="act-btn" (click)="selectedWaybill.set(null)">
            <span class="material-icons-outlined">close</span>
          </button>
        </div>
        <div class="detail-grid">
          <div><small>Depo</small><strong>{{ wb.warehouseName }}</strong></div>
          <div><small>Taşıyıcı</small><strong>{{ wb.carrierName }}</strong></div>
          <div><small>Plaka</small><strong>{{ wb.vehiclePlate }}</strong></div>
          <div><small>Şoför</small><strong>{{ wb.driverName }}</strong></div>
        </div>
        <table class="data-table" style="margin-top:14px">
          <thead><tr><th>SKU</th><th>Ürün</th><th>Miktar</th><th>Birim Fiyat</th><th>Toplam</th></tr></thead>
          <tbody>
            @for (item of wb.items; track $index) {
            <tr>
              <td class="doc-no">{{ item.sku }}</td>
              <td>{{ item.productName }}</td>
              <td>{{ item.quantity }} {{ item.unit }}</td>
              <td>₺{{ item.unitPrice.toLocaleString('tr-TR') }}</td>
              <td class="strong-txt">₺{{ (item.quantity * item.unitPrice).toLocaleString('tr-TR') }}</td>
            </tr>
            }
          </tbody>
        </table>
        @if (wb.notes) {
        <div class="note-box">{{ wb.notes }}</div>
        }
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="copyWaybillText(wb)">
            <span class="material-icons-outlined">content_copy</span>
            <span>Sevk Özeti Kopyala</span>
          </button>
          <button type="button" class="btn btn-primary" (click)="printWaybill()">
            <span class="material-icons-outlined">print</span>
            <span>Yazdır</span>
          </button>
        </div>
      </div>
      }

      <!-- Create Modal -->
      @if (showCreateModal()) {
      <div class="overlay" (click)="showCreateModal.set(false)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <h3>Yeni İrsaliye Oluştur</h3>
          <button type="button" class="act-btn" (click)="showCreateModal.set(false)">
            <span class="material-icons-outlined">close</span>
          </button>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">İrsaliye Türü</label>
            <select class="form-input" [(ngModel)]="draft.direction">
              <option value="Sales">Satış (Sevk) İrsaliyesi</option>
              <option value="Purchase">Satın Alma (Mal Kabul)</option>
              <option value="Transfer">Depolar Arası Transfer</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Cari / Hedef</label>
            <input class="form-input" [(ngModel)]="draft.cariName" placeholder="Örn: Anadolu Teknik A.Ş." />
          </div>
          <div class="form-group">
            <label class="form-label">Depo</label>
            <input class="form-input" [(ngModel)]="draft.warehouseName" placeholder="Merkez Depo" />
          </div>
          <div class="form-group">
            <label class="form-label">Sevk Tarihi</label>
            <input type="date" class="form-input" [(ngModel)]="draft.dispatchDate" />
          </div>
          <div class="form-group">
            <label class="form-label">Taşıyıcı Firma</label>
            <input class="form-input" [(ngModel)]="draft.carrierName" placeholder="Yurtiçi / Kendi Aracı" />
          </div>
          <div class="form-group">
            <label class="form-label">Araç Plakası</label>
            <input class="form-input" [(ngModel)]="draft.vehiclePlate" placeholder="34 ABC 123" />
          </div>
          <div class="form-group">
            <label class="form-label">Şoför Adı</label>
            <input class="form-input" [(ngModel)]="draft.driverName" placeholder="Ad Soyad" />
          </div>
          <div class="form-group">
            <label class="form-label">Bağlı Sipariş No</label>
            <input class="form-input" [(ngModel)]="draft.linkedOrderNo" placeholder="SIP-2026-..." />
          </div>
        </div>

        <div class="items-box">
          <div class="items-head">
            <span>Sevk Kalemleri</span>
            <button type="button" class="btn btn-secondary btn-sm" (click)="addDraftItem()">+ Satır Ekle</button>
          </div>
          @for (item of draft.items; track $index) {
          <div class="item-row">
            <input class="form-input" [(ngModel)]="item.productName" placeholder="Ürün adı" />
            <input class="form-input" type="number" min="1" [(ngModel)]="item.quantity" placeholder="Adet" />
            <input class="form-input" type="number" min="0" [(ngModel)]="item.unitPrice" placeholder="Birim ₺" />
            <button type="button" class="act-btn act-btn--danger" (click)="removeDraftItem($index)">
              <span class="material-icons-outlined">close</span>
            </button>
          </div>
          }
        </div>

        <div class="modal-foot">
          <span class="strong-txt" style="margin-right:auto; color: var(--primary-400);">Toplam: ₺{{ draftTotal().toLocaleString('tr-TR') }}</span>
          <button type="button" class="btn btn-secondary" (click)="showCreateModal.set(false)">İptal</button>
          <button type="button" class="btn btn-primary" (click)="saveWaybill()">İrsaliyeyi Kaydet</button>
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
      .pill-toggle { display: inline-flex; align-items: center; gap: 7px; padding: 9px 15px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-secondary); font-size: 0.82rem; font-weight: 500; transition: all 160ms; }
      .pill-toggle.active { background: rgba(220,111,49,0.2); border-color: var(--cat-orange); color: var(--text-primary); }
      .kpi-strip { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
      .kpi-box { background: var(--bg-card); border: 1px solid var(--border-color); border-top: 3px solid var(--accent); border-radius: 20px; padding: 16px 18px; display: flex; flex-direction: column; gap: 4px; }
      .kpi-lbl { font-size: 0.76rem; color: var(--text-muted); }
      .kpi-num { font-size: 1.6rem; font-weight: 700; color: var(--text-primary); }
      .kpi-box small { font-size: 0.72rem; color: var(--text-secondary); }
      .filter-bar { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; }
      .search-wrap { display: flex; align-items: center; gap: 8px; padding: 9px 14px; border-radius: 999px; background: var(--bg-card); border: 1px solid var(--border-color); min-width: 260px; flex: 1; max-width: 420px; }
      .search-wrap input { flex: 1; color: var(--text-primary); font-size: 0.84rem; }
      .search-wrap .material-icons-outlined { font-size: 18px; color: var(--text-muted); }
      .pill-filters { display: flex; gap: 6px; flex-wrap: wrap; }
      .filter-pill { padding: 7px 14px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-secondary); font-size: 0.78rem; font-weight: 500; }
      .filter-pill.active { background: var(--cat-lime); color: #0b0f17; border-color: var(--cat-lime); font-weight: 600; }
      .table-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; overflow: hidden; }
      .table-responsive { overflow-x: auto; }
      .doc-no { font-weight: 700; color: var(--primary-400); font-size: 0.83rem; }
      .doc-meta { display: flex; align-items: center; gap: 6px; margin-top: 3px; font-size: 0.72rem; color: var(--text-muted); }
      .mini-tag { padding: 1px 7px; border-radius: 999px; background: rgba(185,255,102,0.14); color: var(--primary-400); font-weight: 600; }
      .strong-txt { color: var(--text-primary); font-weight: 600; font-size: 0.85rem; }
      .muted-txt { color: var(--text-muted); font-size: 0.74rem; }
      .dir-chip { padding: 4px 10px; border-radius: 999px; font-size: 0.72rem; font-weight: 600; color: #fff; }
      .dir-chip[data-dir="Sales"] { background: var(--cat-blue); }
      .dir-chip[data-dir="Purchase"] { background: var(--cat-orange); }
      .dir-chip[data-dir="Transfer"] { background: var(--cat-purple); }
      .row-actions { display: inline-flex; gap: 6px; }
      .act-btn { width: 32px; height: 32px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-secondary); display: inline-flex; align-items: center; justify-content: center; transition: all 150ms; }
      .act-btn:hover { background: var(--bg-hover); color: var(--text-primary); }
      .act-btn--lime { background: var(--cat-lime); color: #0b0f17; border-color: var(--cat-lime); }
      .act-btn--danger:hover { background: var(--danger-bg); color: var(--danger); }
      .act-btn .material-icons-outlined { font-size: 16px; }
      .empty-cell { text-align: center; padding: 36px !important; color: var(--text-muted); }
      .erp-modal { width: 660px; max-width: 94vw; border-radius: 26px; padding: 24px; }
      .modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
      .detail-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; background: var(--bg-elevated); padding: 12px 14px; border-radius: 16px; }
      .detail-grid small { display: block; font-size: 0.7rem; color: var(--text-muted); }
      .detail-grid strong { font-size: 0.84rem; color: var(--text-primary); }
      .note-box { margin-top: 14px; padding: 12px 14px; border-radius: 14px; background: var(--bg-elevated); font-size: 0.82rem; color: var(--text-secondary); }
      .form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
      .items-box { margin-top: 16px; padding: 14px; border-radius: 16px; background: var(--bg-elevated); display: flex; flex-direction: column; gap: 8px; }
      .items-head { display: flex; justify-content: space-between; align-items: center; font-size: 0.82rem; font-weight: 600; }
      .item-row { display: grid; grid-template-columns: 2fr 80px 100px 34px; gap: 8px; align-items: center; }
      .modal-foot { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
      @media (max-width: 900px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } .detail-grid, .form-grid { grid-template-columns: 1fr; } }
    `]
})
export class WaybillsComponent implements OnInit {
    private waybillService = inject(WaybillService);
    private toast = inject(ToastService);
    private confirm = inject(ConfirmService);

    waybills = signal<Waybill[]>([]);
    search = signal('');
    directionFilter = signal<'All' | WaybillDirection>('All');
    onlyUninvoiced = signal(false);
    selectedWaybill = signal<Waybill | null>(null);
    showCreateModal = signal(false);
    selectedIds = signal<string[]>([]);
    private pk = inject(SectorPainkillersService);
    private router = inject(Router);

    readonly directions: { key: 'All' | WaybillDirection; label: string }[] = [
        { key: 'All', label: 'Tümü' },
        { key: 'Sales', label: 'Satış Sevk' },
        { key: 'Purchase', label: 'Mal Kabul' },
        { key: 'Transfer', label: 'Depo Transfer' }
    ];

    draft: {
        direction: WaybillDirection;
        cariName: string;
        warehouseName: string;
        dispatchDate: string;
        carrierName: string;
        vehiclePlate: string;
        driverName: string;
        linkedOrderNo: string;
        items: WaybillItem[];
    } = this.emptyDraft();

    readonly filtered = computed(() => {
        const q = this.search().toLowerCase().trim();
        const dir = this.directionFilter();
        const uninv = this.onlyUninvoiced();
        return this.waybills().filter(w => {
            if (dir !== 'All' && w.direction !== dir) return false;
            if (uninv && (w.status === 'Invoiced' || w.status === 'Cancelled' || w.direction === 'Transfer')) return false;
            if (!q) return true;
            return (
                w.waybillNo.toLowerCase().includes(q) ||
                w.cariName.toLowerCase().includes(q) ||
                (w.vehiclePlate || '').toLowerCase().includes(q) ||
                (w.driverName || '').toLowerCase().includes(q)
            );
        });
    });

    readonly uninvoicedCount = computed(() =>
        this.waybills().filter(w => w.direction !== 'Transfer' && w.status !== 'Invoiced' && w.status !== 'Cancelled').length
    );

    readonly uninvoicedTotal = computed(() =>
        this.waybills()
            .filter(w => w.direction !== 'Transfer' && w.status !== 'Invoiced' && w.status !== 'Cancelled')
            .reduce((s, w) => s + w.totalAmount, 0)
    );

    readonly dispatchedCount = computed(() => this.waybills().filter(w => w.status === 'Dispatched').length);
    readonly invoicedCount = computed(() => this.waybills().filter(w => w.status === 'Invoiced').length);

    ngOnInit(): void {
        this.load();
    }

    load(): void {
        this.waybillService.getAll().subscribe(list => this.waybills.set(list));
    }

    openCreateModal(): void {
        this.draft = this.emptyDraft();
        this.showCreateModal.set(true);
    }

    addDraftItem(): void {
        this.draft.items.push({ productName: '', sku: `SKU-${Math.floor(1000 + Math.random() * 8999)}`, quantity: 1, unit: 'Adet', unitPrice: 0 });
    }

    removeDraftItem(idx: number): void {
        if (this.draft.items.length > 1) this.draft.items.splice(idx, 1);
    }

    saveWaybill(): void {
        if (!this.draft.cariName.trim()) {
            this.toast.warning('Eksik Bilgi', 'Cari veya hedef depo adını girin.');
            return;
        }
        const validItems = this.draft.items.filter(i => i.productName.trim() && i.quantity > 0);
        if (validItems.length === 0) {
            this.toast.warning('Eksik Kalem', 'En az bir geçerli ürün satırı ekleyin.');
            return;
        }

        this.waybillService.create({
            direction: this.draft.direction,
            status: 'Draft',
            cariName: this.draft.cariName.trim(),
            warehouseName: this.draft.warehouseName.trim() || 'Merkez Depo',
            dispatchDate: this.draft.dispatchDate,
            carrierName: this.draft.carrierName.trim() || 'Kendi Aracı',
            vehiclePlate: this.draft.vehiclePlate.trim().toUpperCase(),
            driverName: this.draft.driverName.trim() || '—',
            isEWaybill: this.draft.direction !== 'Transfer',
            linkedOrderNo: this.draft.linkedOrderNo.trim() || undefined,
            items: validItems
        }).subscribe(created => {
            this.waybills.update(list => [created, ...list]);
            this.showCreateModal.set(false);
            this.toast.success('İrsaliye Oluşturuldu', `${created.waybillNo} başarıyla kaydedildi.`);
        });
    }

    changeStatus(w: Waybill, status: WaybillStatus): void {
        this.waybillService.updateStatus(w.id, status).subscribe(() => {
            this.waybills.update(list => list.map(x => x.id === w.id ? { ...x, status } : x));
            this.toast.success('Durum Güncellendi', `${w.waybillNo} → ${this.statusLabel(status)}`);
        });
    }

    convertInvoice(w: Waybill): void {
        this.waybillService.convertToInvoice(w.id).subscribe(res => {
            this.waybills.update(list => list.map(x => x.id === w.id ? { ...x, status: 'Invoiced', linkedInvoiceNo: res.invoiceNo } : x));
            this.toast.success('Faturaya Dönüştürüldü', `${w.waybillNo} için ${res.invoiceNo} oluşturuldu.`);
        });
    }

    draftTotal(): number {
        return this.draft.items.reduce((s, i) => s + (Number(i.quantity) || 0) * (Number(i.unitPrice) || 0), 0);
    }

    isSelected(id: string): boolean {
        return this.selectedIds().includes(id);
    }

    toggleSelect(id: string): void {
        this.selectedIds.update(curr => curr.includes(id) ? curr.filter(x => x !== id) : [...curr, id]);
    }

    mergeSelectedToSingleEFatura(): void {
        const ids = this.selectedIds();
        const selected = this.waybills().filter(w => ids.includes(w.id));
        if (selected.length === 0) return;
        const total = selected.reduce((s, w) => s + w.totalAmount, 0);
        const nos = selected.map(w => w.waybillNo).join(', ');
        this.pk.queueErpBridgeDraft({
            sourceSector: 'İrsaliye Birleştirme',
            target: 'efatura',
            customer: selected[0].cariName,
            description: `Birleştirilmiş İrsaliyeler (${selected.length} Adet): ${nos}`,
            amount: total
        });
        this.selectedIds.set([]);
        this.toast.success('Tek e-Fatura Taslağı Hazır', `${selected.length} irsaliye (₺${total.toLocaleString('tr-TR')}) tek e-Fatura taslağında birleştirildi.`);
        this.router.navigate(['/invoices/efatura']);
    }

    async bulkInvoiceAll(): Promise<void> {
        const targets = this.waybills().filter(w => w.direction !== 'Transfer' && (w.status === 'Delivered' || w.status === 'Dispatched'));
        if (targets.length === 0) {
            this.toast.info('Bilgi', 'Sevk veya teslim edilmiş faturasız irsaliye bulunmuyor.');
            return;
        }
        const ok = await this.confirm.confirm({
            title: 'Toplu Faturalaştırma',
            message: `${targets.length} adet sevk/teslim edilmiş irsaliye tek seferde e-Faturaya dönüştürülsün mü?`,
            confirmText: 'Tümünü Faturalaştır',
            type: 'warning'
        });
        if (!ok) return;
        for (const w of targets) {
            this.waybillService.convertToInvoice(w.id).subscribe(res => {
                this.waybills.update(list => list.map(x => x.id === w.id ? { ...x, status: 'Invoiced', linkedInvoiceNo: res.invoiceNo } : x));
            });
        }
        this.toast.success('Toplu Faturalandı', `${targets.length} irsaliye faturaya dönüştürüldü.`);
    }

    copyWaybillText(wb: Waybill): void {
        const items = wb.items.map(i => `• ${i.productName} (${i.quantity} ${i.unit}) — ₺${(i.quantity * i.unitPrice).toLocaleString('tr-TR')}`).join('\n');
        const text = `İRSALİYE SEVK ÖZETİ\nNo: ${wb.waybillNo} (${wb.dispatchDate})\nCari: ${wb.cariName}\nDepo: ${wb.warehouseName}\nTaşıyıcı: ${wb.carrierName} / ${wb.vehiclePlate || '—'}\n${items}\nToplam: ₺${wb.totalAmount.toLocaleString('tr-TR')}`;
        navigator.clipboard?.writeText(text).then(() => this.toast.success('Kopyalandı', 'İrsaliye sevk özeti panoya kopyalandı.'));
    }

    printWaybill(): void {
        window.print();
    }

    exportCsv(): void {
        const header = 'IrsaliyeNo;Yon;Cari;Depo;Tarih;Plaka;Tutar;Durum;FaturaNo';
        const lines = this.filtered().map(w =>
            `${w.waybillNo};${this.dirLabel(w.direction)};${w.cariName};${w.warehouseName};${w.dispatchDate};${w.vehiclePlate || ''};${w.totalAmount};${this.statusLabel(w.status)};${w.linkedInvoiceNo || ''}`
        );
        const blob = new Blob([sanitizeCsvDocument([header, ...lines].join('\n'))], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `multifo-irsaliyeler-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        this.toast.success('CSV İndirildi', `${this.filtered().length} irsaliye kaydı dışa aktarıldı.`);
    }

    async remove(w: Waybill): Promise<void> {
        const ok = await this.confirm.confirm({
            title: 'İrsaliyeyi Sil',
            message: `${w.waybillNo} numaralı irsaliyeyi silmek istediğinize emin misiniz?`,
            confirmText: 'Sil',
            type: 'danger'
        });
        if (!ok) return;
        this.waybillService.delete(w.id).subscribe(() => {
            this.waybills.update(list => list.filter(x => x.id !== w.id));
            this.toast.info('Silindi', `${w.waybillNo} kaydı kaldırıldı.`);
        });
    }

    dirLabel(d: WaybillDirection): string {
        return d === 'Sales' ? 'Satış Sevk' : d === 'Purchase' ? 'Mal Kabul' : 'Transfer';
    }

    statusLabel(s: WaybillStatus): string {
        switch (s) {
            case 'Draft': return 'Taslak';
            case 'Dispatched': return 'Sevk Edildi';
            case 'Delivered': return 'Teslim Edildi';
            case 'Invoiced': return 'Faturalandı';
            case 'Cancelled': return 'İptal';
        }
    }

    statusClass(s: WaybillStatus): string {
        switch (s) {
            case 'Invoiced': return 'badge-success';
            case 'Delivered': return 'badge-primary';
            case 'Dispatched': return 'badge-info';
            case 'Draft': return 'badge-warning';
            default: return 'badge-danger';
        }
    }

    private emptyDraft() {
        return {
            direction: 'Sales' as WaybillDirection,
            cariName: '',
            warehouseName: 'Merkez Depo',
            dispatchDate: new Date().toISOString().split('T')[0],
            carrierName: 'Yurtiçi Lojistik',
            vehiclePlate: '',
            driverName: '',
            linkedOrderNo: '',
            items: [{ productName: '', sku: 'SKU-1001', quantity: 1, unit: 'Adet', unitPrice: 0 }]
        };
    }
}
