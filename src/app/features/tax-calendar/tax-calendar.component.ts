import { sanitizeCsvDocument } from '../../core/security/security.util';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
    TaxCalendarEntry,
    TaxCalendarService,
    TaxFilingStatus,
    daysUntilDue
} from '../../core/services/tax-calendar.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
    selector: 'app-tax-calendar',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Vergi &amp; SGK Beyanname Takvimi<span class="curly">{{ '{' }}{{ entries().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">KDV-1, Muhtasar &amp; SGK, Geçici Vergi ve Damga Vergisi son gün takibi · mali müşavir iş akışı</p>
        </div>
        <div class="erp-actions">
          <button type="button" class="btn btn-secondary" (click)="exportCsv()">
            <span class="material-icons-outlined">download</span>
            <span>CSV Dışa Aktar</span>
          </button>
          <button type="button" class="btn btn-secondary" (click)="copyAdvisorChecklist()">
            <span class="material-icons-outlined">content_copy</span>
            <span>Mali Müşavir Özeti Kopyala</span>
          </button>
          <button type="button" class="btn btn-primary" (click)="showModal.set(true)">
            <span class="material-icons-outlined">add</span>
            <span>Yeni Yükümlülük</span>
          </button>
        </div>
      </div>

      <!-- KPI Strip -->
      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-red)">
          <span class="kpi-lbl">7 Gün İçinde Son Gün</span>
          <strong class="kpi-num" style="color: var(--danger)">{{ urgentCount() }}</strong>
          <small>Öncelikli beyanname / ödeme</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-orange)">
          <span class="kpi-lbl">Ödenecek Tahmini Vergi &amp; SGK</span>
          <strong class="kpi-num">₺{{ openLiability().toLocaleString('tr-TR') }}</strong>
          <small>Nakit akışına ayrılacak tutar</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-blue)">
          <span class="kpi-lbl">Mali Müşavirde / Tahakkukta</span>
          <strong class="kpi-num">{{ inProgressCount() }}</strong>
          <small>Takip edilen süreçler</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-green)">
          <span class="kpi-lbl">Ödenen Toplam</span>
          <strong class="kpi-num" style="color: var(--primary-400)">₺{{ paidTotal().toLocaleString('tr-TR') }}</strong>
          <small>Bu dönem tamamlanan</small>
        </div>
      </div>

      <!-- Filter Strip -->
      <div class="filter-strip">
        <div class="tab-pills">
          <button type="button" class="tab-pill" [class.active]="authorityFilter() === 'ALL'" (click)="authorityFilter.set('ALL')">Tüm Kurumlar</button>
          <button type="button" class="tab-pill" [class.active]="authorityFilter() === 'GİB'" (click)="authorityFilter.set('GİB')">GİB</button>
          <button type="button" class="tab-pill" [class.active]="authorityFilter() === 'SGK'" (click)="authorityFilter.set('SGK')">SGK</button>
          <button type="button" class="tab-pill" [class.active]="authorityFilter() === 'Belediye'" (click)="authorityFilter.set('Belediye')">Belediye</button>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          <button type="button" class="tab-pill" [class.active]="openOnly()" (click)="openOnly.set(!openOnly())">
            {{ openOnly() ? '✓ Sadece Açık' : 'Sadece Açık' }}
          </button>
          <input type="text" class="form-input search-input" placeholder="Kod, beyanname veya sorumlu ara..." [ngModel]="search()" (ngModelChange)="search.set($event)" />
        </div>
      </div>

      <!-- Table -->
      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Kod &amp; Beyanname</th>
                <th>Kurum</th>
                <th>Son Gün / Kalan</th>
                <th>Tahmini Tutar</th>
                <th>Sorumlu</th>
                <th>Durum</th>
                <th style="text-align:right">Sonraki Adım</th>
              </tr>
            </thead>
            <tbody>
              @for (item of filtered(); track item.entry.id) {
              <tr>
                <td>
                  <div class="doc-no">{{ item.entry.code }}</div>
                  <div class="strong-txt">{{ item.entry.title }}</div>
                  @if (item.entry.notes) { <div class="muted-txt">{{ item.entry.notes }}</div> }
                </td>
                <td><span class="pill-chip">{{ item.entry.authority }}</span></td>
                <td>
                  <div class="strong-txt">{{ item.entry.dueDate }}</div>
                  <div class="muted-txt" [style.color]="item.entry.status !== 'Paid' && item.days <= 5 ? 'var(--danger)' : ''">
                    @if (item.entry.status === 'Paid') { Tamamlandı }
                    @else if (item.days < 0) { {{ -item.days }} gün gecikti }
                    @else if (item.days === 0) { Bugün son gün! }
                    @else { {{ item.days }} gün kaldı }
                  </div>
                </td>
                <td class="strong-txt">
                  @if (item.entry.estimatedAmount > 0) {
                    ₺{{ item.entry.estimatedAmount.toLocaleString('tr-TR') }}
                  } @else { <span class="muted-txt">Bilgi bildirimi</span> }
                </td>
                <td class="muted-txt">{{ item.entry.responsible }}</td>
                <td><span class="badge" [ngClass]="statusBadge(item.entry.status)">{{ statusLabel(item.entry.status) }}</span></td>
                <td style="text-align:right">
                  @if (nextStatus(item.entry.status); as next) {
                    <button type="button" class="btn btn-sm" [ngClass]="next === 'Paid' ? 'btn-primary' : 'btn-secondary'" (click)="setStatus(item.entry, next)">
                      {{ nextActionLabel(next) }}
                    </button>
                  } @else {
                    <span class="muted-txt">Kapatıldı</span>
                  }
                </td>
              </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <!-- New Entry Modal -->
      @if (showModal()) {
      <div class="overlay" (click)="showModal.set(false)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <h3>Yeni Vergi / SGK Yükümlülüğü</h3>
          <button type="button" class="act-btn" (click)="showModal.set(false)"><span class="material-icons-outlined">close</span></button>
        </div>
        <div class="form-grid">
          <div class="form-group"><label class="form-label">Kod</label><input class="form-input" [(ngModel)]="draft.code" placeholder="GECICI-V" /></div>
          <div class="form-group">
            <label class="form-label">Kurum</label>
            <select class="form-input" [(ngModel)]="draft.authority">
              <option value="GİB">GİB</option>
              <option value="SGK">SGK</option>
              <option value="Belediye">Belediye</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">Beyanname / Ödeme Adı</label><input class="form-input" [(ngModel)]="draft.title" /></div>
          <div class="form-group"><label class="form-label">Son Tarih</label><input type="date" class="form-input" [(ngModel)]="draft.dueDate" /></div>
          <div class="form-group"><label class="form-label">Tahmini Tutar (₺)</label><input type="number" min="0" class="form-input" [(ngModel)]="draft.estimatedAmount" /></div>
          <div class="form-group"><label class="form-label">Sorumlu</label><input class="form-input" [(ngModel)]="draft.responsible" /></div>
        </div>
        <div class="form-group" style="margin-top:12px;"><label class="form-label">Not</label><input class="form-input" [(ngModel)]="draft.notes" /></div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="showModal.set(false)">İptal</button>
          <button type="button" class="btn btn-primary" (click)="save()">Kaydet</button>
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
      .tab-pill { padding: 7px 14px; border-radius: 999px; font-size: 0.8rem; color: var(--text-secondary); font-weight: 500; background: var(--bg-card); border: 1px solid var(--border-color); }
      .tab-pills .tab-pill { border: none; background: transparent; }
      .tab-pill.active { background: var(--cat-lime); color: #0b0f17; font-weight: 600; border-color: var(--cat-lime); }
      .search-input { width: 250px; max-width: 100%; border-radius: 999px; }
      .table-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; overflow: hidden; }
      .table-responsive { overflow-x: auto; }
      .doc-no { font-weight: 700; color: var(--primary-400); font-size: 0.78rem; }
      .strong-txt { color: var(--text-primary); font-weight: 600; font-size: 0.85rem; }
      .muted-txt { color: var(--text-muted); font-size: 0.74rem; }
      .pill-chip { padding: 3px 10px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); font-size: 0.76rem; color: var(--text-primary); }
      .act-btn { width: 32px; height: 32px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-secondary); display: inline-flex; align-items: center; justify-content: center; }
      .erp-modal { width: 600px; max-width: 94vw; border-radius: 26px; padding: 24px; }
      .modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
      .form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
      .modal-foot { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
      @media (max-width: 900px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } .form-grid { grid-template-columns: 1fr; } }
    `]
})
export class TaxCalendarComponent implements OnInit {
    private srv = inject(TaxCalendarService);
    private toast = inject(ToastService);

    entries = signal<TaxCalendarEntry[]>([]);
    authorityFilter = signal<'ALL' | TaxCalendarEntry['authority']>('ALL');
    openOnly = signal(false);
    search = signal('');
    showModal = signal(false);

    draft = {
        code: 'KDV-2',
        title: '',
        authority: 'GİB' as TaxCalendarEntry['authority'],
        dueDate: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
        estimatedAmount: 15000,
        responsible: 'SMMM Ofisi',
        notes: ''
    };

    readonly sorted = computed(() =>
        this.entries()
            .map(entry => ({ entry, days: daysUntilDue(entry.dueDate) }))
            .sort((a, b) => a.days - b.days)
    );
    readonly filtered = computed(() => {
        const auth = this.authorityFilter();
        const open = this.openOnly();
        const q = this.search().trim().toLowerCase();
        return this.sorted().filter(x =>
            (auth === 'ALL' || x.entry.authority === auth) &&
            (!open || x.entry.status !== 'Paid') &&
            (!q || x.entry.code.toLowerCase().includes(q) || x.entry.title.toLowerCase().includes(q) || x.entry.responsible.toLowerCase().includes(q))
        );
    });
    readonly urgentCount = computed(() => this.sorted().filter(x => x.entry.status !== 'Paid' && x.days <= 7).length);
    readonly openLiability = computed(() => this.entries().filter(e => e.status !== 'Paid').reduce((s, e) => s + e.estimatedAmount, 0));
    readonly inProgressCount = computed(() => this.entries().filter(e => e.status === 'SentToAdvisor' || e.status === 'Filed').length);
    readonly paidTotal = computed(() => this.entries().filter(e => e.status === 'Paid').reduce((s, e) => s + e.estimatedAmount, 0));

    ngOnInit(): void {
        this.srv.getAll().subscribe(rows => this.entries.set(rows));
    }

    setStatus(entry: TaxCalendarEntry, status: TaxFilingStatus): void {
        this.srv.advanceStatus(entry.id, status).subscribe(updated => {
            if (!updated) return;
            this.entries.update(list => list.map(x => x.id === entry.id ? updated : x));
            this.toast.success('Takvim Güncellendi', `${entry.code} → ${this.statusLabel(status)}`);
        });
    }

    save(): void {
        if (!this.draft.code.trim() || !this.draft.title.trim() || !this.draft.dueDate) {
            this.toast.warning('Eksik Bilgi', 'Kod, başlık ve son tarihi girin.');
            return;
        }
        this.srv.create({
            ...this.draft,
            code: this.draft.code.trim().toUpperCase(),
            title: this.draft.title.trim()
        }).subscribe(created => {
            this.entries.update(list => [created, ...list]);
            this.showModal.set(false);
            this.toast.success('Takvime Eklendi', `${created.code} — ${created.title}`);
        });
    }

    exportCsv(): void {
        const headers = ['Kod', 'Beyanname', 'Kurum', 'Son Tarih', 'Kalan Gün', 'Tahmini Tutar (₺)', 'Sorumlu', 'Durum'];
        const rows = this.filtered().map(x => [
            x.entry.code, x.entry.title, x.entry.authority, x.entry.dueDate, x.days,
            x.entry.estimatedAmount, x.entry.responsible, this.statusLabel(x.entry.status)
        ]);
        const csv = '\uFEFF' + [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
        const blob = new Blob([sanitizeCsvDocument(csv)], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `vergi-sgk-takvimi-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        this.toast.success('CSV İndirildi', 'Vergi ve SGK beyanname takvimi dışa aktarıldı.');
    }

    copyAdvisorChecklist(): void {
        const lines = [
            'MULTIFO MALİ MÜŞAVİR VERGİ & SGK TAKİP LİSTESİ',
            ...this.sorted().map(x =>
                `• [${this.statusLabel(x.entry.status)}] ${x.entry.code} (${x.entry.dueDate}) — ${x.entry.title}${x.entry.estimatedAmount > 0 ? ' | ₺' + x.entry.estimatedAmount.toLocaleString('tr-TR') : ''}`
            ),
            `Açık Vergi & SGK Toplamı: ₺${this.openLiability().toLocaleString('tr-TR')}`
        ];
        navigator.clipboard?.writeText(lines.join('\n')).then(() =>
            this.toast.success('Kopyalandı', 'Mali müşavir vergi takip özeti panoya kopyalandı.')
        );
    }

    nextStatus(s: TaxFilingStatus): TaxFilingStatus | null {
        switch (s) {
            case 'Pending': return 'SentToAdvisor';
            case 'SentToAdvisor': return 'Filed';
            case 'Filed': return 'Paid';
            default: return null;
        }
    }

    nextActionLabel(next: TaxFilingStatus): string {
        return next === 'SentToAdvisor' ? 'SMMM Gönder' : next === 'Filed' ? 'Tahakkuk Alındı' : 'Ödendi İşaretle';
    }

    statusLabel(s: TaxFilingStatus): string {
        switch (s) {
            case 'Pending': return 'Bekliyor';
            case 'SentToAdvisor': return 'SMMM İletildi';
            case 'Filed': return 'Tahakkuk Alındı';
            default: return 'Ödendi';
        }
    }

    statusBadge(s: TaxFilingStatus): string {
        switch (s) {
            case 'Paid': return 'badge-success';
            case 'Filed': return 'badge-info';
            case 'SentToAdvisor': return 'badge-primary';
            default: return 'badge-warning';
        }
    }
}
