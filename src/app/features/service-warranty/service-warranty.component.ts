import { sanitizeCsvDocument } from '../../core/security/security.util';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ServiceWarrantyService } from '../../core/services/service-warranty.service';
import { ToastService } from '../../core/services/toast.service';
import { ServiceStage, ServiceTicket } from '../../core/models/service-warranty.model';

@Component({
    selector: 'app-service-warranty',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Teknik Servis &amp; Garanti<span class="curly">{{ '{' }}{{ tickets().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">Seri no bazlı garanti sorgulama, arıza kabul, yedek parça/işçilik ve servis teslim formu</p>
        </div>
        <div class="erp-actions">
          <button type="button" class="btn btn-secondary" (click)="exportCsv()">
            <span class="material-icons-outlined">download</span>
            <span>CSV Dışa Aktar</span>
          </button>
          <button type="button" class="btn btn-primary" (click)="showModal.set(true)">
            <span class="material-icons-outlined">add</span>
            <span>Yeni Servis Kaydı</span>
          </button>
        </div>
      </div>

      <!-- KPI Strip -->
      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-orange)">
          <span class="kpi-lbl">Açık Servis Talebi</span>
          <strong class="kpi-num">{{ openCount() }}</strong>
          <small>İnceleme &amp; parça aşamasında</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-green)">
          <span class="kpi-lbl">Garanti Kapsamında</span>
          <strong class="kpi-num">{{ warrantyCount() }}</strong>
          <small>Ücretsiz garanti onarımı</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-blue)">
          <span class="kpi-lbl">Teslime Hazır</span>
          <strong class="kpi-num">{{ repairedCount() }}</strong>
          <small>Müşteri teslimi bekliyor</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-purple)">
          <span class="kpi-lbl">Ücretli Servis Geliri</span>
          <strong class="kpi-num">₺{{ totalRevenue().toLocaleString('tr-TR') }}</strong>
          <small>Parça + işçilik toplamı</small>
        </div>
      </div>

      <div class="filter-bar">
        <div class="search-box">
          <span class="material-icons-outlined">search</span>
          <input type="text" placeholder="Servis no, müşteri, ürün veya seri no ara..."
                 [ngModel]="search()" (ngModelChange)="search.set($event)" />
        </div>
        <div class="pill-filters">
          <button type="button" class="filter-pill" [class.active]="stageFilter() === 'ALL'" (click)="stageFilter.set('ALL')">Tümü</button>
          <button type="button" class="filter-pill" [class.active]="stageFilter() === 'Received'" (click)="stageFilter.set('Received')">Kabul</button>
          <button type="button" class="filter-pill" [class.active]="stageFilter() === 'Diagnosing'" (click)="stageFilter.set('Diagnosing')">İnceleme</button>
          <button type="button" class="filter-pill" [class.active]="stageFilter() === 'WaitingPart'" (click)="stageFilter.set('WaitingPart')">Parça Bekliyor</button>
          <button type="button" class="filter-pill" [class.active]="stageFilter() === 'Repaired'" (click)="stageFilter.set('Repaired')">Hazır</button>
          <button type="button" class="filter-pill" [class.active]="stageFilter() === 'Delivered'" (click)="stageFilter.set('Delivered')">Teslim</button>
          <button type="button" class="filter-pill" [class.active]="warrantyOnly()" (click)="warrantyOnly.set(!warrantyOnly())">
            {{ warrantyOnly() ? '✓ Sadece Garantili' : 'Garantili' }}
          </button>
        </div>
      </div>

      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Servis No</th>
                <th>Müşteri &amp; Ürün</th>
                <th>Seri No / Garanti</th>
                <th>Arıza Açıklaması</th>
                <th>Teknisyen</th>
                <th>Ücret</th>
                <th>Aşama</th>
                <th style="text-align:right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              @for (t of filteredTickets(); track t.id) {
              <tr>
                <td class="doc-no">{{ t.ticketNo }}</td>
                <td>
                  <div class="strong-txt">{{ t.customerName }}</div>
                  <div class="muted-txt">{{ t.productName }}</div>
                </td>
                <td>
                  <div class="strong-txt">{{ t.serialNo }}</div>
                  <span class="badge" [ngClass]="t.underWarranty ? 'badge-success' : 'badge-warning'" style="margin-top:3px">
                    {{ t.underWarranty ? 'Garantili (' + t.warrantyExpiry + ')' : 'Garanti Dışı' }}
                  </span>
                </td>
                <td class="muted-txt" style="max-width:220px">{{ t.issueDescription }}</td>
                <td>{{ t.technicianName }}</td>
                <td class="strong-txt" style="color:var(--primary-400)">
                  {{ (t.partsCost + t.laborCost) > 0 ? '₺' + (t.partsCost + t.laborCost).toLocaleString('tr-TR') : 'Ücretsiz' }}
                </td>
                <td><span class="badge" [ngClass]="stageBadge(t.stage)">{{ stageLabel(t.stage) }}</span></td>
                <td style="text-align:right">
                  <div class="row-actions">
                    <button type="button" class="act-btn" title="Servis Teslim Formu Kopyala" (click)="copyForm(t)">
                      <span class="material-icons-outlined">content_copy</span>
                    </button>
                    @if (prevStage(t.stage); as prv) {
                    <button type="button" class="act-btn" title="Önceki Aşamaya Al" (click)="advance(t, prv)">
                      <span class="material-icons-outlined">arrow_back</span>
                    </button>
                    }
                    @if (nextStage(t.stage); as nxt) {
                    <button type="button" class="act-btn act-btn--lime" title="Sonraki Aşamaya Geçir" (click)="advance(t, nxt)">
                      <span class="material-icons-outlined">arrow_forward</span>
                    </button>
                    }
                  </div>
                </td>
              </tr>
              } @empty {
              <tr><td colspan="8" style="text-align:center; padding:28px" class="muted-txt">Filtreye uyan teknik servis kaydı bulunamadı.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      @if (showModal()) {
      <div class="overlay" (click)="showModal.set(false)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <h3>Yeni Teknik Servis Kaydı</h3>
          <button type="button" class="act-btn" (click)="showModal.set(false)"><span class="material-icons-outlined">close</span></button>
        </div>
        <div class="form-grid">
          <div class="form-group"><label class="form-label">Müşteri / Cari</label><input class="form-input" [(ngModel)]="draft.customerName" /></div>
          <div class="form-group"><label class="form-label">Telefon</label><input class="form-input" [(ngModel)]="draft.phone" /></div>
          <div class="form-group"><label class="form-label">Ürün / Cihaz Adı</label><input class="form-input" [(ngModel)]="draft.productName" /></div>
          <div class="form-group"><label class="form-label">Seri No / Lot</label><input class="form-input" [(ngModel)]="draft.serialNo" /></div>
          <div class="form-group"><label class="form-label">Teknisyen</label><input class="form-input" [(ngModel)]="draft.technicianName" /></div>
          <div class="form-group">
            <label class="form-label">Garanti Durumu</label>
            <select class="form-input" [(ngModel)]="draft.underWarranty">
              <option [ngValue]="true">Garanti Kapsamında</option>
              <option [ngValue]="false">Garanti Dışı (Ücretli)</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">Yedek Parça (₺)</label><input type="number" class="form-input" [(ngModel)]="draft.partsCost" /></div>
          <div class="form-group"><label class="form-label">İşçilik (₺)</label><input type="number" class="form-input" [(ngModel)]="draft.laborCost" /></div>
        </div>
        <div class="form-group" style="margin-top:12px">
          <label class="form-label">Arıza Açıklaması</label>
          <input class="form-input" [(ngModel)]="draft.issueDescription" placeholder="Müşteri şikayeti ve ilk tespit..." />
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="showModal.set(false)">İptal</button>
          <button type="button" class="btn btn-primary" (click)="save()">Servis Kaydı Aç</button>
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
      .kpi-strip { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
      .kpi-box { background: var(--bg-card); border: 1px solid var(--border-color); border-top: 3px solid var(--accent); border-radius: 20px; padding: 16px 18px; display: flex; flex-direction: column; gap: 4px; }
      .kpi-lbl { font-size: 0.76rem; color: var(--text-muted); }
      .kpi-num { font-size: 1.48rem; font-weight: 700; color: var(--text-primary); }
      .kpi-box small { font-size: 0.72rem; color: var(--text-secondary); }
      .filter-bar { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
      .search-box { display: flex; align-items: center; gap: 8px; padding: 8px 14px; border-radius: 999px; background: var(--bg-card); border: 1px solid var(--border-color); min-width: 260px; flex: 1; max-width: 380px; }
      .search-box .material-icons-outlined { font-size: 18px; color: var(--text-muted); }
      .search-box input { background: transparent; border: none; color: var(--text-primary); width: 100%; font-size: 0.83rem; outline: none; }
      .pill-filters { display: flex; gap: 6px; flex-wrap: wrap; }
      .filter-pill { padding: 7px 12px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-secondary); font-size: 0.76rem; font-weight: 500; }
      .filter-pill.active { background: var(--cat-lime); color: #0b0f17; border-color: var(--cat-lime); font-weight: 600; }
      .table-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; overflow: hidden; }
      .table-responsive { overflow-x: auto; }
      .doc-no { font-weight: 700; color: var(--primary-400); font-size: 0.83rem; }
      .strong-txt { color: var(--text-primary); font-weight: 600; font-size: 0.85rem; }
      .muted-txt { color: var(--text-muted); font-size: 0.74rem; }
      .row-actions { display: inline-flex; gap: 6px; }
      .act-btn { width: 32px; height: 32px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-secondary); display: inline-flex; align-items: center; justify-content: center; }
      .act-btn--lime { background: var(--cat-lime); color: #0b0f17; border-color: var(--cat-lime); }
      .act-btn .material-icons-outlined { font-size: 16px; }
      .erp-modal { width: 620px; max-width: 94vw; border-radius: 26px; padding: 24px; }
      .modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
      .form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
      .modal-foot { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
      @media (max-width: 900px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } .form-grid { grid-template-columns: 1fr; } }
    `]
})
export class ServiceWarrantyComponent implements OnInit {
    private srv = inject(ServiceWarrantyService);
    private toast = inject(ToastService);

    tickets = signal<ServiceTicket[]>([]);
    search = signal('');
    stageFilter = signal<'ALL' | ServiceStage>('ALL');
    warrantyOnly = signal(false);
    showModal = signal(false);

    draft = {
        customerName: '',
        phone: '',
        productName: '',
        serialNo: '',
        underWarranty: true,
        warrantyExpiry: '2028-12-31',
        issueDescription: '',
        technicianName: 'Emre Yılmaz',
        receivedDate: new Date().toISOString().split('T')[0],
        partsCost: 0,
        laborCost: 0,
        stage: 'Received' as ServiceStage
    };

    readonly filteredTickets = computed(() => {
        const q = this.search().trim().toLowerCase();
        const st = this.stageFilter();
        const w = this.warrantyOnly();
        return this.tickets().filter(t =>
            (st === 'ALL' || t.stage === st) &&
            (!w || t.underWarranty) &&
            (!q || t.ticketNo.toLowerCase().includes(q) || t.customerName.toLowerCase().includes(q) || t.productName.toLowerCase().includes(q) || t.serialNo.toLowerCase().includes(q))
        );
    });

    readonly openCount = computed(() => this.tickets().filter(t => t.stage !== 'Delivered').length);
    readonly warrantyCount = computed(() => this.tickets().filter(t => t.underWarranty).length);
    readonly repairedCount = computed(() => this.tickets().filter(t => t.stage === 'Repaired').length);
    readonly totalRevenue = computed(() => this.tickets().reduce((s, t) => s + t.partsCost + t.laborCost, 0));

    ngOnInit(): void {
        this.srv.getAll().subscribe(list => this.tickets.set(list));
    }

    prevStage(s: ServiceStage): ServiceStage | null {
        const order: ServiceStage[] = ['Received', 'Diagnosing', 'WaitingPart', 'Repaired', 'Delivered'];
        const i = order.indexOf(s);
        return i > 0 ? order[i - 1] : null;
    }

    nextStage(s: ServiceStage): ServiceStage | null {
        const order: ServiceStage[] = ['Received', 'Diagnosing', 'WaitingPart', 'Repaired', 'Delivered'];
        const i = order.indexOf(s);
        return i >= 0 && i < order.length - 1 ? order[i + 1] : null;
    }

    advance(t: ServiceTicket, stage: ServiceStage): void {
        this.srv.updateStage(t.id, stage).subscribe(updated => {
            if (updated) {
                this.tickets.update(list => list.map(x => x.id === t.id ? updated : x));
                this.toast.success('Servis Güncellendi', `${t.ticketNo} → ${this.stageLabel(stage)}`);
            }
        });
    }

    save(): void {
        if (!this.draft.customerName.trim() || !this.draft.productName.trim()) {
            this.toast.warning('Eksik Bilgi', 'Müşteri ve ürün adını girin.');
            return;
        }
        this.srv.create({ ...this.draft }).subscribe(created => {
            this.tickets.update(list => [created, ...list]);
            this.showModal.set(false);
            this.draft.customerName = '';
            this.draft.productName = '';
            this.draft.serialNo = '';
            this.draft.issueDescription = '';
            this.toast.success('Servis Kaydı Açıldı', `${created.ticketNo} teknisyene atandı.`);
        });
    }

    copyForm(t: ServiceTicket): void {
        const text = `TEKNİK SERVİS TESLİM FORMU\nKayıt No: ${t.ticketNo}\nMüşteri: ${t.customerName}\nÜrün: ${t.productName} (S/N: ${t.serialNo})\nGaranti: ${t.underWarranty ? 'Kapsamında' : 'Garanti Dışı'}\nDurum: ${this.stageLabel(t.stage)}\nToplam Tutar: ₺${(t.partsCost + t.laborCost).toLocaleString('tr-TR')}`;
        navigator.clipboard?.writeText(text).then(() => this.toast.success('Kopyalandı', 'Servis teslim formu panoya kopyalandı.'));
    }

    exportCsv(): void {
        const headers = ['Servis No', 'Müşteri', 'Ürün', 'Seri No', 'Garanti', 'Teknisyen', 'Parça (₺)', 'İşçilik (₺)', 'Aşama'];
        const rows = this.filteredTickets().map(t => [
            t.ticketNo, t.customerName, t.productName, t.serialNo, t.underWarranty ? 'Garantili' : 'Garanti Dışı',
            t.technicianName, t.partsCost, t.laborCost, this.stageLabel(t.stage)
        ]);
        const csv = '\uFEFF' + [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
        const blob = new Blob([sanitizeCsvDocument(csv)], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `teknik-servis-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        this.toast.success('CSV İndirildi', 'Teknik servis kayıtları dışa aktarıldı.');
    }

    stageLabel(s: ServiceStage): string {
        return s === 'Received' ? 'Kabul Edildi' : s === 'Diagnosing' ? 'İnceleniyor' : s === 'WaitingPart' ? 'Parça Bekliyor' : s === 'Repaired' ? 'Onarım Tamam' : 'Teslim Edildi';
    }

    stageBadge(s: ServiceStage): string {
        return s === 'Delivered' ? 'badge-success' : s === 'Repaired' ? 'badge-primary' : s === 'WaitingPart' ? 'badge-danger' : 'badge-warning';
    }
}
