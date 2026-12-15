import { sanitizeCsvDocument } from '../../core/security/security.util';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
    CustomerTicket,
    CustomerTicketsService,
    TicketPriority,
    TicketStatus
} from '../../core/services/customer-tickets.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
    selector: 'app-customer-tickets',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Müşteri Destek, Şikayet &amp; SLA Masası<span class="curly">{{ '{' }}{{ tickets().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">Kargo hasarı, eksik ürün, fatura itirazı ve B2B bayi talepleri için SLA hedefli çözüm takibi</p>
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          <button type="button" class="btn btn-secondary" (click)="exportCsv()">
            <span class="material-icons-outlined">download</span>
            <span>CSV Dışa Aktar</span>
          </button>
          <button type="button" class="btn btn-primary" (click)="showModal.set(true)">
            <span class="material-icons-outlined">add</span>
            <span>Yeni Destek Kaydı</span>
          </button>
        </div>
      </div>

      <!-- KPI Strip -->
      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-red)">
          <span class="kpi-lbl">Açık / Acil Talepler</span>
          <strong class="kpi-num" style="color: var(--danger)">{{ openCount() }}</strong>
          <small>{{ urgentOpenCount() }} adet yüksek/acil öncelikli</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-orange)">
          <span class="kpi-lbl">SLA Sınırında</span>
          <strong class="kpi-num">{{ slaRiskCount() }}</strong>
          <small>Hedef sürenin %75'i dolmuş</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-green)">
          <span class="kpi-lbl">Çözülen Talepler</span>
          <strong class="kpi-num" style="color: var(--primary-400)">{{ resolvedCount() }}</strong>
          <small>SLA uyum oranı: %{{ slaCompliancePct() }}</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-blue)">
          <span class="kpi-lbl">Ortalama Yanıt Süresi</span>
          <strong class="kpi-num">{{ avgHours() }} saat</strong>
          <small>Aktif ekip performansı</small>
        </div>
      </div>

      <!-- Filter Bar -->
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
        <div class="tab-pills">
          <button type="button" class="tab-pill" [class.active]="filter() === 'ALL'" (click)="filter.set('ALL')">Tümü</button>
          <button type="button" class="tab-pill" [class.active]="filter() === 'Open'" (click)="filter.set('Open')">Açık</button>
          <button type="button" class="tab-pill" [class.active]="filter() === 'Investigating'" (click)="filter.set('Investigating')">İnceleniyor</button>
          <button type="button" class="tab-pill" [class.active]="filter() === 'WaitingCustomer'" (click)="filter.set('WaitingCustomer')">Müşteri Bekleniyor</button>
          <button type="button" class="tab-pill" [class.active]="filter() === 'Resolved'" (click)="filter.set('Resolved')">Çözüldü</button>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          <select class="form-input" style="width:auto; min-width:150px; border-radius:999px;" [ngModel]="priorityFilter()" (ngModelChange)="priorityFilter.set($event)">
            <option value="ALL">Tüm Öncelikler</option>
            <option value="Urgent">Acil (4 saat)</option>
            <option value="High">Yüksek (12 saat)</option>
            <option value="Normal">Normal (24 saat)</option>
          </select>
          <input type="text" class="form-input" style="width:240px; border-radius:999px;" placeholder="Talep no, müşteri veya konu ara..." [ngModel]="search()" (ngModelChange)="search.set($event)" />
        </div>
      </div>

      <!-- Table -->
      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Talep No &amp; Konu</th>
                <th>Müşteri &amp; Kategori</th>
                <th>Öncelik</th>
                <th>SLA İlerleme</th>
                <th>Sorumlu</th>
                <th>Durum</th>
                <th style="text-align:right">Aksiyon</th>
              </tr>
            </thead>
            <tbody>
              @for (t of filtered(); track t.id) {
              <tr>
                <td>
                  <div class="doc-no">{{ t.ticketNo }} · {{ t.createdDate }}</div>
                  <div class="strong-txt">{{ t.subject }}</div>
                </td>
                <td>
                  <div class="strong-txt">{{ t.customerName }}</div>
                  <span class="pill-chip">{{ t.category }}</span>
                </td>
                <td><span class="badge" [ngClass]="priorityBadge(t.priority)">{{ priorityLabel(t.priority) }}</span></td>
                <td>
                  <div class="strong-txt" [style.color]="t.status !== 'Resolved' && t.elapsedHours >= t.slaHours * 0.75 ? 'var(--danger)' : ''">
                    {{ t.elapsedHours }} / {{ t.slaHours }} saat
                  </div>
                  <div class="prog-track"><div class="prog-fill" [style.width.%]="slaPct(t)" [style.background]="t.elapsedHours >= t.slaHours * 0.75 ? 'var(--danger)' : 'var(--cat-lime)'"></div></div>
                </td>
                <td class="muted-txt">{{ t.assignedTo }}</td>
                <td><span class="badge" [ngClass]="statusBadge(t.status)">{{ statusLabel(t.status) }}</span></td>
                <td style="text-align:right">
                  <div class="row-actions">
                    <button type="button" class="act-btn" title="Müşteri Yanıt Metni Kopyala" (click)="copyReply(t)">
                      <span class="material-icons-outlined">content_copy</span>
                    </button>
                    @if (nextStatus(t.status); as next) {
                      <button type="button" class="btn btn-sm" [ngClass]="next === 'Resolved' ? 'btn-primary' : 'btn-secondary'" (click)="advance(t, next)">
                        {{ nextLabel(next) }}
                      </button>
                    }
                  </div>
                </td>
              </tr>
              } @empty {
              <tr><td colspan="7" class="muted-txt" style="text-align:center; padding:24px;">Filtreye uygun destek kaydı bulunmuyor.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <!-- New Ticket Modal -->
      @if (showModal()) {
      <div class="overlay" (click)="showModal.set(false)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <h3>Yeni Müşteri Destek / Şikayet Kaydı</h3>
          <button type="button" class="act-btn" (click)="showModal.set(false)"><span class="material-icons-outlined">close</span></button>
        </div>
        <div class="form-grid">
          <div class="form-group"><label class="form-label">Müşteri / Bayi Adı</label><input class="form-input" [(ngModel)]="draft.customerName" /></div>
          <div class="form-group">
            <label class="form-label">Kategori</label>
            <select class="form-input" [(ngModel)]="draft.category">
              <option value="Kargo Hasarı">Kargo Hasarı</option>
              <option value="Eksik Ürün">Eksik Ürün</option>
              <option value="Fatura İtirazı">Fatura İtirazı</option>
              <option value="İade / Değişim">İade / Değişim</option>
              <option value="Teknik Destek">Teknik Destek</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Öncelik</label>
            <select class="form-input" [(ngModel)]="draft.priority">
              <option value="Urgent">Acil (4 saat SLA)</option>
              <option value="High">Yüksek (12 saat SLA)</option>
              <option value="Normal">Normal (24 saat SLA)</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">Sorumlu Temsilci</label><input class="form-input" [(ngModel)]="draft.assignedTo" /></div>
        </div>
        <div class="form-group" style="margin-top:12px;"><label class="form-label">Konu &amp; Açıklama</label><input class="form-input" [(ngModel)]="draft.subject" /></div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="showModal.set(false)">İptal</button>
          <button type="button" class="btn btn-primary" (click)="save()">Kaydı Aç</button>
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
      .tab-pills { display: inline-flex; padding: 4px; border-radius: 999px; background: var(--bg-card); border: 1px solid var(--border-color); flex-wrap: wrap; align-self: flex-start; }
      .tab-pill { padding: 7px 14px; border-radius: 999px; font-size: 0.8rem; color: var(--text-secondary); font-weight: 500; }
      .tab-pill.active { background: var(--bg-hover); color: var(--text-primary); font-weight: 600; }
      .table-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; overflow: hidden; }
      .table-responsive { overflow-x: auto; }
      .doc-no { font-weight: 700; color: var(--primary-400); font-size: 0.78rem; }
      .strong-txt { color: var(--text-primary); font-weight: 600; font-size: 0.85rem; }
      .muted-txt { color: var(--text-muted); font-size: 0.74rem; }
      .pill-chip { display: inline-block; margin-top: 3px; padding: 2px 9px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); font-size: 0.72rem; color: var(--text-primary); }
      .prog-track { height: 6px; border-radius: 999px; background: var(--bg-elevated); margin-top: 5px; width: 100px; overflow: hidden; }
      .prog-fill { height: 100%; border-radius: 999px; }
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
export class CustomerTicketsComponent implements OnInit {
    private srv = inject(CustomerTicketsService);
    private toast = inject(ToastService);

    tickets = signal<CustomerTicket[]>([]);
    filter = signal<'ALL' | TicketStatus>('ALL');
    priorityFilter = signal<'ALL' | TicketPriority>('ALL');
    search = signal('');
    showModal = signal(false);

    draft = {
        customerName: '',
        category: 'Kargo Hasarı' as CustomerTicket['category'],
        subject: '',
        priority: 'High' as TicketPriority,
        assignedTo: 'Seda Arslan'
    };

    readonly filtered = computed(() => {
        const f = this.filter();
        const pf = this.priorityFilter();
        const q = this.search().trim().toLowerCase();
        return this.tickets().filter(t =>
            (f === 'ALL' || t.status === f) &&
            (pf === 'ALL' || t.priority === pf) &&
            (!q || t.ticketNo.toLowerCase().includes(q) || t.customerName.toLowerCase().includes(q) || t.subject.toLowerCase().includes(q) || t.assignedTo.toLowerCase().includes(q))
        );
    });
    readonly openCount = computed(() => this.tickets().filter(t => t.status !== 'Resolved').length);
    readonly urgentOpenCount = computed(() => this.tickets().filter(t => t.status !== 'Resolved' && (t.priority === 'Urgent' || t.priority === 'High')).length);
    readonly slaRiskCount = computed(() => this.tickets().filter(t => t.status !== 'Resolved' && t.elapsedHours >= t.slaHours * 0.75).length);
    readonly resolvedCount = computed(() => this.tickets().filter(t => t.status === 'Resolved').length);
    readonly slaCompliancePct = computed(() => {
        const total = this.tickets().length;
        if (!total) return 100;
        const ok = this.tickets().filter(t => t.elapsedHours <= t.slaHours).length;
        return Math.round((ok / total) * 100);
    });
    readonly avgHours = computed(() => {
        const list = this.tickets();
        if (!list.length) return 0;
        return Number((list.reduce((s, t) => s + t.elapsedHours, 0) / list.length).toFixed(1));
    });

    ngOnInit(): void {
        this.srv.getAll().subscribe(rows => this.tickets.set(rows));
    }

    slaPct(t: CustomerTicket): number {
        return t.slaHours > 0 ? Math.min(100, Math.round((t.elapsedHours / t.slaHours) * 100)) : 100;
    }

    advance(t: CustomerTicket, status: TicketStatus): void {
        this.srv.updateStatus(t.id, status).subscribe(updated => {
            if (!updated) return;
            this.tickets.update(list => list.map(x => x.id === t.id ? updated : x));
            this.toast.success('Talep Güncellendi', `${t.ticketNo} → ${this.statusLabel(status)}`);
        });
    }

    save(): void {
        if (!this.draft.customerName.trim() || !this.draft.subject.trim()) {
            this.toast.warning('Eksik Bilgi', 'Müşteri adı ve talep konusunu girin.');
            return;
        }
        const slaHours = this.draft.priority === 'Urgent' ? 4 : this.draft.priority === 'High' ? 12 : 24;
        this.srv.create({
            ...this.draft,
            customerName: this.draft.customerName.trim(),
            subject: this.draft.subject.trim(),
            slaHours
        }).subscribe(created => {
            this.tickets.update(list => [created, ...list]);
            this.showModal.set(false);
            this.toast.success('Destek Kaydı Açıldı', `${created.ticketNo} (${slaHours} saat SLA)`);
        });
    }

    exportCsv(): void {
        const headers = ['Talep No', 'Tarih', 'Müşteri', 'Kategori', 'Konu', 'Öncelik', 'Geçen (saat)', 'SLA Hedef (saat)', 'Sorumlu', 'Durum'];
        const rows = this.filtered().map(t => [
            t.ticketNo, t.createdDate, t.customerName, t.category, t.subject,
            this.priorityLabel(t.priority), t.elapsedHours, t.slaHours, t.assignedTo, this.statusLabel(t.status)
        ]);
        const csv = '\uFEFF' + [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
        const blob = new Blob([sanitizeCsvDocument(csv)], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `musteri-destek-sla-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        this.toast.success('CSV İndirildi', 'Müşteri destek & SLA kayıtları dışa aktarıldı.');
    }

    copyReply(t: CustomerTicket): void {
        const text = `Sayın ${t.customerName},\n${t.ticketNo} nolu "${t.category}" talebiniz (${t.subject}) ekibimiz (${t.assignedTo}) tarafından işleme alınmıştır. Güncel durum: ${this.statusLabel(t.status)}. En geç ${t.slaHours} saat içinde çözüm bilgisi paylaşılacaktır.`;
        navigator.clipboard?.writeText(text).then(() =>
            this.toast.success('Yanıt Kopyalandı', 'Müşteri bilgilendirme şablonu panoya kopyalandı.')
        );
    }

    nextStatus(s: TicketStatus): TicketStatus | null {
        switch (s) {
            case 'Open': return 'Investigating';
            case 'Investigating': return 'Resolved';
            case 'WaitingCustomer': return 'Resolved';
            default: return null;
        }
    }

    nextLabel(next: TicketStatus): string {
        return next === 'Investigating' ? 'İncelemeye Al' : 'Çözüldü Kapat';
    }

    priorityLabel(p: TicketPriority): string {
        return p === 'Urgent' ? 'Acil' : p === 'High' ? 'Yüksek' : 'Normal';
    }

    priorityBadge(p: TicketPriority): string {
        return p === 'Urgent' ? 'badge-danger' : p === 'High' ? 'badge-warning' : 'badge-info';
    }

    statusLabel(s: TicketStatus): string {
        switch (s) {
            case 'Open': return 'Açık';
            case 'Investigating': return 'İnceleniyor';
            case 'WaitingCustomer': return 'Müşteri Bekliyor';
            default: return 'Çözüldü';
        }
    }

    statusBadge(s: TicketStatus): string {
        switch (s) {
            case 'Resolved': return 'badge-success';
            case 'Investigating': return 'badge-primary';
            case 'WaitingCustomer': return 'badge-warning';
            default: return 'badge-danger';
        }
    }
}
