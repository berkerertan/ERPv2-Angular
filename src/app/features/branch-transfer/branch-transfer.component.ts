import { sanitizeCsvDocument } from '../../core/security/security.util';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
    BranchTransferOrder,
    BranchTransferService,
    TransferStatus
} from '../../core/services/branch-transfer.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
    selector: 'app-branch-transfer',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Şubeler Arası Depo Transfer &amp; Talep<span class="curly">{{ '{' }}{{ transfers().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">Merkez depo ve şubeler arası stok ikmal talepleri, sevk onayı ve eksiksiz tesellüm akışı</p>
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          @if (requestedCount() > 0) {
          <button type="button" class="btn btn-secondary" (click)="bulkApproveRequested()">
            <span class="material-icons-outlined">done_all</span>
            <span>Talepleri Onayla ({{ requestedCount() }})</span>
          </button>
          }
          <button type="button" class="btn btn-secondary" (click)="exportCsv()">
            <span class="material-icons-outlined">download</span>
            <span>CSV Dışa Aktar</span>
          </button>
          <button type="button" class="btn btn-primary" (click)="showModal.set(true)">
            <span class="material-icons-outlined">add</span>
            <span>Yeni Transfer Talebi</span>
          </button>
        </div>
      </div>

      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-orange)">
          <span class="kpi-lbl">Onay Bekleyen Talep</span>
          <strong class="kpi-num">{{ requestedCount() }}</strong>
          <small>Depo müdürü onayı bekliyor</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-blue)">
          <span class="kpi-lbl">Yoldaki Transfer</span>
          <strong class="kpi-num">{{ inTransitCount() }}</strong>
          <small>Tesellüm bekleyen sevkiyat</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-lime)">
          <span class="kpi-lbl">Aktif Transfer Değeri</span>
          <strong class="kpi-num" style="color: var(--primary-400)">₺{{ activeValue().toLocaleString('tr-TR') }}</strong>
          <small>Süreçteki toplam stok değeri</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-green)">
          <span class="kpi-lbl">Teslim Alınan</span>
          <strong class="kpi-num">{{ receivedCount() }}</strong>
          <small>Hedef depoya işlendi</small>
        </div>
      </div>

      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
        <div class="tab-pills">
          <button type="button" class="tab-pill" [class.active]="statusFilter() === 'ALL'" (click)="statusFilter.set('ALL')">Tümü</button>
          <button type="button" class="tab-pill" [class.active]="statusFilter() === 'Requested'" (click)="statusFilter.set('Requested')">Talep</button>
          <button type="button" class="tab-pill" [class.active]="statusFilter() === 'Approved'" (click)="statusFilter.set('Approved')">Onaylandı</button>
          <button type="button" class="tab-pill" [class.active]="statusFilter() === 'InTransit'" (click)="statusFilter.set('InTransit')">Yolda</button>
          <button type="button" class="tab-pill" [class.active]="statusFilter() === 'Received'" (click)="statusFilter.set('Received')">Teslim Alındı</button>
        </div>
        <input type="text" class="form-input" style="width:260px; border-radius:999px;" placeholder="Transfer no, depo veya kalem ara..." [ngModel]="search()" (ngModelChange)="search.set($event)" />
      </div>

      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Transfer No</th>
                <th>Güzergâh</th>
                <th>Kalem Özeti</th>
                <th>Toplam Adet / Değer</th>
                <th>Talep Eden</th>
                <th>Durum</th>
                <th style="text-align:right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              @for (t of filteredTransfers(); track t.id) {
              <tr>
                <td>
                  <div class="doc-no">{{ t.transferNo }}</div>
                  <div class="muted-txt">{{ t.requestDate }}</div>
                </td>
                <td>
                  <div class="strong-txt">{{ t.fromWarehouse }} → {{ t.toWarehouse }}</div>
                  @if (t.notes) { <div class="muted-txt">{{ t.notes }}</div> }
                </td>
                <td class="strong-txt">{{ t.itemSummary }}</td>
                <td>
                  <div class="strong-txt">{{ t.totalUnits }} birim</div>
                  <div class="muted-txt">₺{{ t.estimatedValue.toLocaleString('tr-TR') }}</div>
                </td>
                <td class="muted-txt">{{ t.requestedBy }}</td>
                <td><span class="badge" [ngClass]="statusBadge(t.status)">{{ statusLabel(t.status) }}</span></td>
                <td style="text-align:right">
                  <div class="row-actions">
                    <button type="button" class="act-btn" title="Transfer Fişi Kopyala" (click)="copySlip(t)">
                      <span class="material-icons-outlined">content_copy</span>
                    </button>
                    @if (nextStatus(t.status); as next) {
                      <button type="button" class="btn btn-sm" [ngClass]="next === 'Received' ? 'btn-primary' : 'btn-secondary'" (click)="advance(t, next)">
                        {{ nextLabel(next) }}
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

      @if (showModal()) {
      <div class="overlay" (click)="showModal.set(false)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <h3>Yeni Depolar Arası Transfer Talebi</h3>
          <button type="button" class="act-btn" (click)="showModal.set(false)"><span class="material-icons-outlined">close</span></button>
        </div>
        <div class="form-grid">
          <div class="form-group"><label class="form-label">Kaynak Depo</label><input class="form-input" [(ngModel)]="draft.fromWarehouse" /></div>
          <div class="form-group"><label class="form-label">Hedef Depo / Şube</label><input class="form-input" [(ngModel)]="draft.toWarehouse" /></div>
          <div class="form-group"><label class="form-label">Talep Eden</label><input class="form-input" [(ngModel)]="draft.requestedBy" /></div>
          <div class="form-group"><label class="form-label">Talep Tarihi</label><input type="date" class="form-input" [(ngModel)]="draft.requestDate" /></div>
          <div class="form-group"><label class="form-label">Toplam Adet</label><input type="number" min="1" class="form-input" [(ngModel)]="draft.totalUnits" /></div>
          <div class="form-group"><label class="form-label">Tahmini Değer (₺)</label><input type="number" min="0" class="form-input" [(ngModel)]="draft.estimatedValue" /></div>
        </div>
        <div class="form-group" style="margin-top:12px;"><label class="form-label">Ürün Kalemleri Özeti</label><input class="form-input" [(ngModel)]="draft.itemSummary" placeholder="Örn: Matkap (5 ad), Kablo (10 top)" /></div>
        <div class="form-group" style="margin-top:10px;"><label class="form-label">Not</label><input class="form-input" [(ngModel)]="draft.notes" /></div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="showModal.set(false)">İptal</button>
          <button type="button" class="btn btn-primary" (click)="save()">Talebi Oluştur</button>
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
      .tab-pills { display: inline-flex; padding: 4px; border-radius: 999px; background: var(--bg-card); border: 1px solid var(--border-color); flex-wrap: wrap; }
      .tab-pill { padding: 7px 14px; border-radius: 999px; font-size: 0.8rem; color: var(--text-secondary); font-weight: 500; }
      .tab-pill.active { background: var(--bg-hover); color: var(--text-primary); font-weight: 600; }
      .table-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; overflow: hidden; }
      .table-responsive { overflow-x: auto; }
      .doc-no { font-weight: 700; color: var(--primary-400); font-size: 0.8rem; }
      .strong-txt { color: var(--text-primary); font-weight: 600; font-size: 0.85rem; }
      .muted-txt { color: var(--text-muted); font-size: 0.74rem; }
      .row-actions { display: inline-flex; gap: 6px; align-items: center; }
      .act-btn { width: 32px; height: 32px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-secondary); display: inline-flex; align-items: center; justify-content: center; }
      .act-btn .material-icons-outlined { font-size: 16px; }
      .erp-modal { width: 600px; max-width: 94vw; border-radius: 26px; padding: 24px; }
      .modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
      .form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
      .modal-foot { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
      @media (max-width: 900px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } .form-grid { grid-template-columns: 1fr; } }
    `]
})
export class BranchTransferComponent implements OnInit {
    private srv = inject(BranchTransferService);
    private toast = inject(ToastService);

    transfers = signal<BranchTransferOrder[]>([]);
    statusFilter = signal<'ALL' | TransferStatus>('ALL');
    search = signal('');
    showModal = signal(false);

    draft = {
        fromWarehouse: 'Merkez Depo',
        toWarehouse: 'Kadıköy Şube',
        requestedBy: 'Emre Yılmaz',
        requestDate: new Date().toISOString().split('T')[0],
        itemSummary: '',
        totalUnits: 10,
        estimatedValue: 15000,
        notes: ''
    };

    readonly filteredTransfers = computed(() => {
        const st = this.statusFilter();
        const q = this.search().trim().toLowerCase();
        return this.transfers().filter(t =>
            (st === 'ALL' || t.status === st) &&
            (!q || t.transferNo.toLowerCase().includes(q) || t.fromWarehouse.toLowerCase().includes(q) || t.toWarehouse.toLowerCase().includes(q) || t.itemSummary.toLowerCase().includes(q))
        );
    });
    readonly requestedCount = computed(() => this.transfers().filter(t => t.status === 'Requested').length);
    readonly inTransitCount = computed(() => this.transfers().filter(t => t.status === 'InTransit').length);
    readonly receivedCount = computed(() => this.transfers().filter(t => t.status === 'Received').length);
    readonly activeValue = computed(() => this.transfers().filter(t => t.status !== 'Received').reduce((s, t) => s + t.estimatedValue, 0));

    ngOnInit(): void {
        this.srv.getAll().subscribe(rows => this.transfers.set(rows));
    }

    bulkApproveRequested(): void {
        const targets = this.transfers().filter(t => t.status === 'Requested');
        if (!targets.length) return;
        let done = 0;
        targets.forEach(t => {
            this.srv.advance(t.id, 'Approved').subscribe(updated => {
                if (updated) {
                    this.transfers.update(list => list.map(x => x.id === t.id ? updated : x));
                }
                done++;
                if (done === targets.length) {
                    this.toast.success('Toplu Onay Tamamlandı', `${targets.length} şube transfer talebi onaylandı.`);
                }
            });
        });
    }

    exportCsv(): void {
        const headers = ['Transfer No', 'Tarih', 'Kaynak Depo', 'Hedef Depo', 'Kalemler', 'Toplam Adet', 'Değer (₺)', 'Talep Eden', 'Durum'];
        const rows = this.filteredTransfers().map(t => [
            t.transferNo, t.requestDate, t.fromWarehouse, t.toWarehouse, t.itemSummary,
            t.totalUnits, t.estimatedValue, t.requestedBy, this.statusLabel(t.status)
        ]);
        const csv = '\uFEFF' + [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
        const blob = new Blob([sanitizeCsvDocument(csv)], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `depo-transfer-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        this.toast.success('CSV İndirildi', 'Depolar arası transfer listesi dışa aktarıldı.');
    }

    advance(t: BranchTransferOrder, next: TransferStatus): void {
        this.srv.advance(t.id, next).subscribe(updated => {
            if (!updated) return;
            this.transfers.update(list => list.map(x => x.id === t.id ? updated : x));
            this.toast.success('Transfer Güncellendi', `${t.transferNo} → ${this.statusLabel(next)}`);
        });
    }

    save(): void {
        if (!this.draft.itemSummary.trim() || this.draft.fromWarehouse.trim() === this.draft.toWarehouse.trim()) {
            this.toast.warning('Eksik veya Hatalı Bilgi', 'Farklı iki depo ve kalem özetini girin.');
            return;
        }
        this.srv.create({ ...this.draft, itemSummary: this.draft.itemSummary.trim() }).subscribe(created => {
            this.transfers.update(list => [created, ...list]);
            this.showModal.set(false);
            this.toast.success('Transfer Talebi Açıldı', `${created.transferNo} (${created.fromWarehouse} → ${created.toWarehouse})`);
        });
    }

    copySlip(t: BranchTransferOrder): void {
        const text = `DEPO TRANSFER SEVK FİŞİ\nNo: ${t.transferNo} (${t.requestDate})\nGüzergâh: ${t.fromWarehouse} → ${t.toWarehouse}\nKalemler: ${t.itemSummary}\nToplam: ${t.totalUnits} birim · ₺${t.estimatedValue.toLocaleString('tr-TR')}\nDurum: ${this.statusLabel(t.status)}`;
        navigator.clipboard?.writeText(text).then(() => this.toast.success('Kopyalandı', 'Transfer sevk fişi metni panoya kopyalandı.'));
    }

    nextStatus(s: TransferStatus): TransferStatus | null {
        switch (s) {
            case 'Requested': return 'Approved';
            case 'Approved': return 'InTransit';
            case 'InTransit': return 'Received';
            default: return null;
        }
    }

    nextLabel(next: TransferStatus): string {
        return next === 'Approved' ? 'Onayla' : next === 'InTransit' ? 'Sevk Et' : 'Teslim Al';
    }

    statusLabel(s: TransferStatus): string {
        switch (s) {
            case 'Requested': return 'Talep Edildi';
            case 'Approved': return 'Onaylandı';
            case 'InTransit': return 'Yolda';
            default: return 'Teslim Alındı';
        }
    }

    statusBadge(s: TransferStatus): string {
        switch (s) {
            case 'Received': return 'badge-success';
            case 'InTransit': return 'badge-primary';
            case 'Approved': return 'badge-info';
            default: return 'badge-warning';
        }
    }
}
