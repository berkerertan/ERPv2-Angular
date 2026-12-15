import { sanitizeCsvDocument } from '../../core/security/security.util';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
    CargoShipment,
    ShipmentCargoService,
    ShipmentStatus
} from '../../core/services/shipment-cargo.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
    selector: 'app-shipment-cargo',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Kargo &amp; Sevkiyat Takip Merkezi<span class="curly">{{ '{' }}{{ shipments().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">Yurtiçi, Aras, MNG, HepsiJet ve Horoz Lojistik gönderileri · desi maliyeti, kapıda ödeme ve müşteri SMS takibi</p>
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          @if (preparingCount() > 0) {
          <button type="button" class="btn btn-secondary" (click)="bulkDispatchPreparing()">
            <span class="material-icons-outlined">local_shipping</span>
            <span>Toplu Kargoya Ver ({{ preparingCount() }})</span>
          </button>
          }
          <button type="button" class="btn btn-secondary" (click)="exportCsv()">
            <span class="material-icons-outlined">download</span>
            <span>CSV Dışa Aktar</span>
          </button>
          <button type="button" class="btn btn-primary" (click)="showModal.set(true)">
            <span class="material-icons-outlined">add</span>
            <span>Yeni Kargo Gönderisi</span>
          </button>
        </div>
      </div>

      <!-- KPI Strip -->
      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-blue)">
          <span class="kpi-lbl">Yoldaki / Dağıtımda</span>
          <strong class="kpi-num">{{ inTransitCount() }}</strong>
          <small>Aktif teslimat sürecinde</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-green)">
          <span class="kpi-lbl">Teslim Edilen</span>
          <strong class="kpi-num">{{ deliveredCount() }}</strong>
          <small>Başarıyla kapanan sevkiyat</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-orange)">
          <span class="kpi-lbl">Kapıda Ödeme (COD) Havuzu</span>
          <strong class="kpi-num" style="color: var(--primary-400)">₺{{ totalCod().toLocaleString('tr-TR') }}</strong>
          <small>Kargo firmasından tahsil edilecek</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-purple)">
          <span class="kpi-lbl">Toplam Kargo Maliyeti</span>
          <strong class="kpi-num">₺{{ totalShippingCost().toLocaleString('tr-TR') }}</strong>
          <small>Toplam {{ totalDesi() }} desi</small>
        </div>
      </div>

      <!-- Filter Strip -->
      <div class="filter-strip">
        <div class="tab-pills">
          <button type="button" class="tab-pill" [class.active]="filter() === 'ALL'" (click)="filter.set('ALL')">Tümü</button>
          <button type="button" class="tab-pill" [class.active]="filter() === 'Preparing'" (click)="filter.set('Preparing')">Hazırlanıyor</button>
          <button type="button" class="tab-pill" [class.active]="filter() === 'InTransit'" (click)="filter.set('InTransit')">Kargoda</button>
          <button type="button" class="tab-pill" [class.active]="filter() === 'OutForDelivery'" (click)="filter.set('OutForDelivery')">Dağıtımda</button>
          <button type="button" class="tab-pill" [class.active]="filter() === 'Delivered'" (click)="filter.set('Delivered')">Teslim Edildi</button>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          <select class="form-input" style="width:auto; min-width:160px; border-radius:999px;" [ngModel]="carrierFilter()" (ngModelChange)="carrierFilter.set($event)">
            <option value="">Tüm Kargo Firmaları</option>
            @for (c of carriers(); track c) {
              <option [value]="c">{{ c }}</option>
            }
          </select>
          <input class="form-input search-input" type="text" placeholder="Takip no, müşteri veya kargo ara..." [ngModel]="query()" (ngModelChange)="query.set($event)" />
        </div>
      </div>

      <!-- Table -->
      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Gönderi &amp; Sipariş</th>
                <th>Müşteri &amp; Şehir</th>
                <th>Kargo &amp; Takip No</th>
                <th>Desi / Maliyet</th>
                <th>Kapıda Ödeme</th>
                <th>Durum</th>
                <th style="text-align:right">Aksiyon</th>
              </tr>
            </thead>
            <tbody>
              @for (s of filtered(); track s.id) {
              <tr>
                <td>
                  <div class="doc-no">{{ s.shipmentNo }}</div>
                  <div class="muted-txt">{{ s.orderNo }} · {{ s.shipDate }}</div>
                </td>
                <td>
                  <div class="strong-txt">{{ s.customerName }}</div>
                  <div class="muted-txt">{{ s.city }}</div>
                </td>
                <td>
                  <span class="pill-chip">{{ s.carrier }}</span>
                  <div class="muted-txt" style="margin-top:3px; font-family:monospace;">{{ s.trackingNo }}</div>
                </td>
                <td>
                  <div class="strong-txt">{{ s.desi }} desi</div>
                  <div class="muted-txt">₺{{ s.shippingCost.toLocaleString('tr-TR') }}</div>
                </td>
                <td>
                  @if (s.codAmount > 0) {
                    <strong style="color: var(--warning)">₺{{ s.codAmount.toLocaleString('tr-TR') }}</strong>
                  } @else { <span class="muted-txt">—</span> }
                </td>
                <td><span class="badge" [ngClass]="statusBadge(s.status)">{{ statusLabel(s.status) }}</span></td>
                <td style="text-align:right">
                  <div class="row-actions">
                    <button type="button" class="act-btn" title="Müşteri SMS / Takip Metni Kopyala" (click)="copySms(s)">
                      <span class="material-icons-outlined">sms</span>
                    </button>
                    @if (nextStatus(s.status); as next) {
                      <button type="button" class="btn btn-primary btn-sm" (click)="advance(s, next)">
                        {{ nextLabel(next) }}
                      </button>
                    }
                  </div>
                </td>
              </tr>
              } @empty {
              <tr><td colspan="7" class="muted-txt" style="text-align:center; padding:24px;">Filtreye uygun gönderi bulunmuyor.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <!-- New Shipment Modal -->
      @if (showModal()) {
      <div class="overlay" (click)="showModal.set(false)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <h3>Yeni Kargo / Sevkiyat Kaydı</h3>
          <button type="button" class="act-btn" (click)="showModal.set(false)"><span class="material-icons-outlined">close</span></button>
        </div>
        <div class="form-grid">
          <div class="form-group"><label class="form-label">Sipariş No</label><input class="form-input" [(ngModel)]="draft.orderNo" placeholder="SIP-2026-420" /></div>
          <div class="form-group"><label class="form-label">Müşteri Adı</label><input class="form-input" [(ngModel)]="draft.customerName" /></div>
          <div class="form-group"><label class="form-label">Varış Şehri</label><input class="form-input" [(ngModel)]="draft.city" placeholder="İstanbul / Ankara" /></div>
          <div class="form-group">
            <label class="form-label">Kargo / Nakliye Firması</label>
            <select class="form-input" [(ngModel)]="draft.carrier">
              <option value="Yurtiçi Kargo">Yurtiçi Kargo</option>
              <option value="Aras Kargo">Aras Kargo</option>
              <option value="MNG Kargo">MNG Kargo</option>
              <option value="HepsiJet">HepsiJet</option>
              <option value="Horoz Lojistik">Horoz Lojistik</option>
              <option value="Kendi Filo">Kendi Filo</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">Kargo Takip No</label><input class="form-input" [(ngModel)]="draft.trackingNo" placeholder="YK9048..." /></div>
          <div class="form-group"><label class="form-label">Sevk Tarihi</label><input type="date" class="form-input" [(ngModel)]="draft.shipDate" /></div>
          <div class="form-group"><label class="form-label">Desi / Ağırlık</label><input type="number" min="1" class="form-input" [(ngModel)]="draft.desi" /></div>
          <div class="form-group"><label class="form-label">Kargo Maliyeti (₺)</label><input type="number" min="0" class="form-input" [(ngModel)]="draft.shippingCost" /></div>
          <div class="form-group"><label class="form-label">Kapıda Ödeme Tutarı (₺)</label><input type="number" min="0" class="form-input" [(ngModel)]="draft.codAmount" /></div>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="showModal.set(false)">İptal</button>
          <button type="button" class="btn btn-primary" (click)="save()">Gönderiyi Kaydet</button>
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
      .kpi-strip { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
      .kpi-box { background: var(--bg-card); border: 1px solid var(--border-color); border-top: 3px solid var(--accent); border-radius: 20px; padding: 16px 18px; display: flex; flex-direction: column; gap: 4px; }
      .kpi-lbl { font-size: 0.76rem; color: var(--text-muted); }
      .kpi-num { font-size: 1.42rem; font-weight: 700; color: var(--text-primary); }
      .kpi-box small { font-size: 0.72rem; color: var(--text-secondary); }
      .filter-strip { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; }
      .tab-pills { display: inline-flex; padding: 4px; border-radius: 999px; background: var(--bg-card); border: 1px solid var(--border-color); flex-wrap: wrap; }
      .tab-pill { padding: 7px 14px; border-radius: 999px; font-size: 0.8rem; color: var(--text-secondary); font-weight: 500; }
      .tab-pill.active { background: var(--bg-hover); color: var(--text-primary); font-weight: 600; }
      .search-input { width: 260px; max-width: 100%; border-radius: 999px; }
      .table-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; overflow: hidden; }
      .table-responsive { overflow-x: auto; }
      .doc-no { font-weight: 700; color: var(--primary-400); font-size: 0.8rem; }
      .strong-txt { color: var(--text-primary); font-weight: 600; font-size: 0.85rem; }
      .muted-txt { color: var(--text-muted); font-size: 0.74rem; }
      .pill-chip { padding: 3px 10px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); font-size: 0.76rem; color: var(--text-primary); }
      .row-actions { display: inline-flex; gap: 6px; align-items: center; }
      .act-btn { width: 32px; height: 32px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-secondary); display: inline-flex; align-items: center; justify-content: center; }
      .act-btn .material-icons-outlined { font-size: 16px; }
      .erp-modal { width: 620px; max-width: 94vw; border-radius: 26px; padding: 24px; }
      .modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
      .form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
      .modal-foot { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
      @media (max-width: 900px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } .form-grid { grid-template-columns: 1fr; } }
    `]
})
export class ShipmentCargoComponent implements OnInit {
    private srv = inject(ShipmentCargoService);
    private toast = inject(ToastService);

    shipments = signal<CargoShipment[]>([]);
    filter = signal<'ALL' | ShipmentStatus>('ALL');
    carrierFilter = signal('');
    query = signal('');
    showModal = signal(false);

    draft = {
        orderNo: '',
        customerName: '',
        city: 'İstanbul',
        carrier: 'Yurtiçi Kargo' as CargoShipment['carrier'],
        trackingNo: '',
        desi: 10,
        shippingCost: 220,
        codAmount: 0,
        shipDate: new Date().toISOString().split('T')[0]
    };

    readonly carriers = computed(() => Array.from(new Set(this.shipments().map(s => s.carrier))).sort());
    readonly preparingCount = computed(() => this.shipments().filter(s => s.status === 'Preparing').length);
    readonly filtered = computed(() => {
        const f = this.filter();
        const car = this.carrierFilter();
        const q = this.query().toLowerCase().trim();
        return this.shipments().filter(s =>
            (f === 'ALL' || s.status === f) &&
            (!car || s.carrier === car) &&
            (!q || s.trackingNo.toLowerCase().includes(q) || s.customerName.toLowerCase().includes(q) || s.carrier.toLowerCase().includes(q) || s.orderNo.toLowerCase().includes(q))
        );
    });
    readonly inTransitCount = computed(() => this.shipments().filter(s => s.status === 'InTransit' || s.status === 'OutForDelivery').length);
    readonly deliveredCount = computed(() => this.shipments().filter(s => s.status === 'Delivered').length);
    readonly totalCod = computed(() => this.shipments().filter(s => s.status !== 'Delivered' && s.status !== 'Returned').reduce((sum, s) => sum + s.codAmount, 0));
    readonly totalShippingCost = computed(() => this.shipments().reduce((sum, s) => sum + s.shippingCost, 0));
    readonly totalDesi = computed(() => this.shipments().reduce((sum, s) => sum + s.desi, 0));

    ngOnInit(): void {
        this.srv.getAll().subscribe(rows => this.shipments.set(rows));
    }

    bulkDispatchPreparing(): void {
        const targets = this.shipments().filter(s => s.status === 'Preparing');
        if (!targets.length) return;
        let done = 0;
        targets.forEach(s => {
            this.srv.advanceStatus(s.id, 'InTransit').subscribe(updated => {
                if (updated) {
                    this.shipments.update(list => list.map(x => x.id === s.id ? updated : x));
                }
                done++;
                if (done === targets.length) {
                    this.toast.success('Toplu Sevkiyat Başladı', `${targets.length} gönderi kargoya teslim edildi.`);
                }
            });
        });
    }

    exportCsv(): void {
        const headers = ['Gönderi No', 'Sipariş No', 'Tarih', 'Müşteri', 'Şehir', 'Kargo', 'Takip No', 'Desi', 'Maliyet (₺)', 'Kapıda Ödeme (₺)', 'Durum'];
        const rows = this.filtered().map(s => [
            s.shipmentNo, s.orderNo, s.shipDate, s.customerName, s.city, s.carrier, s.trackingNo,
            s.desi, s.shippingCost, s.codAmount, this.statusLabel(s.status)
        ]);
        const csv = '\uFEFF' + [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
        const blob = new Blob([sanitizeCsvDocument(csv)], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `kargo-sevkiyat-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        this.toast.success('CSV İndirildi', 'Kargo ve sevkiyat listesi dışa aktarıldı.');
    }

    advance(s: CargoShipment, status: ShipmentStatus): void {
        this.srv.advanceStatus(s.id, status).subscribe(updated => {
            if (!updated) return;
            this.shipments.update(list => list.map(x => x.id === s.id ? updated : x));
            this.toast.success('Sevkiyat Güncellendi', `${s.shipmentNo} → ${this.statusLabel(status)}`);
        });
    }

    save(): void {
        if (!this.draft.customerName.trim() || !this.draft.trackingNo.trim()) {
            this.toast.warning('Eksik Bilgi', 'Müşteri adı ve kargo takip numarasını girin.');
            return;
        }
        this.srv.create({
            ...this.draft,
            orderNo: this.draft.orderNo.trim() || 'SIP-MANUEL',
            customerName: this.draft.customerName.trim(),
            trackingNo: this.draft.trackingNo.trim().toUpperCase()
        }).subscribe(created => {
            this.shipments.update(list => [created, ...list]);
            this.showModal.set(false);
            this.toast.success('Kargo Oluşturuldu', `${created.shipmentNo} (${created.carrier})`);
        });
    }

    copySms(s: CargoShipment): void {
        const text = `Sayın ${s.customerName}, ${s.orderNo} nolu siparişiniz ${s.carrier} ile yola çıkmıştır. Takip No: ${s.trackingNo} (Durum: ${this.statusLabel(s.status)}).`;
        navigator.clipboard?.writeText(text).then(() =>
            this.toast.success('SMS Metni Kopyalandı', 'Kargo bilgilendirme mesajı panoya kopyalandı.')
        );
    }

    nextStatus(s: ShipmentStatus): ShipmentStatus | null {
        switch (s) {
            case 'Preparing': return 'InTransit';
            case 'InTransit': return 'OutForDelivery';
            case 'OutForDelivery': return 'Delivered';
            default: return null;
        }
    }

    nextLabel(next: ShipmentStatus): string {
        return next === 'InTransit' ? 'Kargoya Ver' : next === 'OutForDelivery' ? 'Dağıtıma Çıktı' : 'Teslim Edildi';
    }

    statusLabel(s: ShipmentStatus): string {
        switch (s) {
            case 'Preparing': return 'Hazırlanıyor';
            case 'InTransit': return 'Kargoda';
            case 'OutForDelivery': return 'Dağıtımda';
            case 'Delivered': return 'Teslim Edildi';
            default: return 'İade Dönüş';
        }
    }

    statusBadge(s: ShipmentStatus): string {
        switch (s) {
            case 'Delivered': return 'badge-success';
            case 'OutForDelivery': return 'badge-primary';
            case 'InTransit': return 'badge-info';
            case 'Preparing': return 'badge-warning';
            default: return 'badge-danger';
        }
    }
}
