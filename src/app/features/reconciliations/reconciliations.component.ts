import { sanitizeCsvDocument } from '../../core/security/security.util';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ReconciliationService } from '../../core/services/reconciliation.service';
import { ToastService } from '../../core/services/toast.service';
import { CariReconciliation, ReconciliationStatus, ReconciliationType } from '../../core/models/reconciliation.model';

@Component({
    selector: 'app-reconciliations',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">e-Mutabakat &amp; BA/BS<span class="curly">{{ '{' }}{{ filtered().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">Cari bakiye, BA (alış) ve BS (satış) mutabakat mektupları, itiraz ve onay takibi</p>
        </div>
        <div class="erp-actions">
          @if (countBy('Draft') > 0) {
          <button type="button" class="btn btn-secondary" (click)="bulkSendDrafts()">
            <span class="material-icons-outlined">send</span>
            <span>Taslakları Gönder ({{ countBy('Draft') }})</span>
          </button>
          }
          <button type="button" class="btn btn-secondary" (click)="exportCsv()">
            <span class="material-icons-outlined">download</span>
            <span>BA/BS CSV</span>
          </button>
          <button type="button" class="btn btn-primary" (click)="openCreate()">
            <span class="material-icons-outlined">add</span>
            <span>Yeni Mutabakat</span>
          </button>
        </div>
      </div>

      <!-- KPI Strip -->
      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-green)">
          <span class="kpi-lbl">Mutabık Olunan</span>
          <strong class="kpi-num">{{ countBy('Confirmed') }}</strong>
          <small>Onaylanmış dönem kaydı</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-cyan)">
          <span class="kpi-lbl">Yanıt Bekleyen (Gönderildi)</span>
          <strong class="kpi-num">{{ countBy('Sent') }}</strong>
          <small>E-posta / WhatsApp iletildi</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-red)">
          <span class="kpi-lbl">İtiraz / Fark Var</span>
          <strong class="kpi-num">{{ countBy('Disputed') }}</strong>
          <small>Ekstre karşılaştırması gerekli</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-purple)">
          <span class="kpi-lbl">Toplam Mutabakat Hacmi</span>
          <strong class="kpi-num">₺{{ totalVolume().toLocaleString('tr-TR') }}</strong>
          <small>{{ items().length }} toplam cari</small>
        </div>
      </div>

      <!-- Filter Bar -->
      <div class="filter-bar">
        <div class="search-wrap">
          <span class="material-icons-outlined">search</span>
          <input type="text" placeholder="Cari adı, VKN/TCKN veya dönem (2026-12) ara..." [ngModel]="search()" (ngModelChange)="search.set($event)" />
        </div>
        <div class="pill-filters">
          @for (t of typeOptions; track t.key) {
          <button type="button" class="filter-pill" [class.active]="typeFilter() === t.key" (click)="typeFilter.set(t.key)">
            {{ t.label }}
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
                <th>Dönem &amp; Tür</th>
                <th>Cari Unvan / VKN</th>
                <th>İletişim</th>
                <th>Belge Adedi</th>
                <th>Tutar</th>
                <th>Durum</th>
                <th style="text-align:right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              @for (r of filtered(); track r.id) {
              <tr>
                <td>
                  <div class="doc-no">{{ r.period }}</div>
                  <span class="type-chip" [attr.data-type]="r.type">{{ typeLabel(r.type) }}</span>
                </td>
                <td>
                  <div class="strong-txt">{{ r.cariName }}</div>
                  <div class="muted-txt">VKN: {{ r.taxNumber }}</div>
                </td>
                <td>
                  <div class="strong-txt">{{ r.contactEmail }}</div>
                  <div class="muted-txt">{{ r.contactPhone }}</div>
                </td>
                <td>{{ r.documentCount }} belge</td>
                <td class="strong-txt" style="color: var(--primary-400)">₺{{ r.amount.toLocaleString('tr-TR') }}</td>
                <td>
                  <span class="badge" [ngClass]="statusClass(r.status)">{{ statusLabel(r.status) }}</span>
                  @if (r.disputeNote) {
                  <div class="dispute-note">{{ r.disputeNote }}</div>
                  }
                </td>
                <td style="text-align:right">
                  <div class="row-actions">
                    <button type="button" class="act-btn" title="Mutabakat Mektubu Önizle / Kopyala" (click)="previewLetter.set(r)">
                      <span class="material-icons-outlined">description</span>
                    </button>
                    @if (r.status === 'Draft') {
                    <button type="button" class="act-btn act-btn--lime" title="Gönderildi İşaretle" (click)="updateStatus(r, 'Sent')">
                      <span class="material-icons-outlined">send</span>
                    </button>
                    }
                    @if (r.status !== 'Confirmed') {
                    <button type="button" class="act-btn" title="Mutabık Onayla" (click)="updateStatus(r, 'Confirmed')">
                      <span class="material-icons-outlined">check_circle</span>
                    </button>
                    <button type="button" class="act-btn" title="İtiraz / Fark Notu Gir" (click)="openDispute(r)">
                      <span class="material-icons-outlined">report_problem</span>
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

      <!-- Letter Preview Modal -->
      @if (previewLetter(); as rec) {
      <div class="overlay" (click)="previewLetter.set(null)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <div>
            <h3>Resmi Mutabakat Metni</h3>
            <p class="muted-txt">{{ rec.cariName }} · {{ rec.period }} ({{ typeLabel(rec.type) }})</p>
          </div>
          <button type="button" class="act-btn" (click)="previewLetter.set(null)">
            <span class="material-icons-outlined">close</span>
          </button>
        </div>
        <pre class="letter-box">{{ buildLetterText(rec) }}</pre>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="previewLetter.set(null)">Kapat</button>
          <button type="button" class="btn btn-primary" (click)="copyLetter(rec)">
            <span class="material-icons-outlined">content_copy</span>
            <span>Panoya Kopyala (E-Posta / WhatsApp)</span>
          </button>
        </div>
      </div>
      }

      <!-- Dispute Modal -->
      @if (disputeTarget(); as disp) {
      <div class="overlay" (click)="disputeTarget.set(null)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <h3>İtiraz / Bakiye Farkı Kaydet — {{ disp.cariName }}</h3>
          <button type="button" class="act-btn" (click)="disputeTarget.set(null)">
            <span class="material-icons-outlined">close</span>
          </button>
        </div>
        <div class="form-group">
          <label class="form-label">Fark / İtiraz Açıklaması</label>
          <input class="form-input" [(ngModel)]="disputeNoteInput" placeholder="Örn: 2 nolu fatura karşı tarafta işlenmemiş (₺14.500 fark)" />
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="disputeTarget.set(null)">İptal</button>
          <button type="button" class="btn btn-primary" (click)="saveDispute(disp)">İtirazı Kaydet</button>
        </div>
      </div>
      }

      <!-- Create Modal -->
      @if (showCreate()) {
      <div class="overlay" (click)="showCreate.set(false)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <h3>Yeni Mutabakat Kaydı</h3>
          <button type="button" class="act-btn" (click)="showCreate.set(false)">
            <span class="material-icons-outlined">close</span>
          </button>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Dönem (YYYY-AA)</label>
            <input type="month" class="form-input" [(ngModel)]="draft.period" />
          </div>
          <div class="form-group">
            <label class="form-label">Mutabakat Türü</label>
            <select class="form-input" [(ngModel)]="draft.type">
              <option value="Balance">Cari Bakiye Mutabakatı</option>
              <option value="BS">Form BS (Satış Bildirimi)</option>
              <option value="BA">Form BA (Alış Bildirimi)</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Cari Unvan</label>
            <input class="form-input" [(ngModel)]="draft.cariName" placeholder="Firma adı" />
          </div>
          <div class="form-group">
            <label class="form-label">VKN / TCKN</label>
            <input class="form-input" [(ngModel)]="draft.taxNumber" placeholder="10 haneli VKN" />
          </div>
          <div class="form-group">
            <label class="form-label">E-Posta</label>
            <input type="email" class="form-input" [(ngModel)]="draft.contactEmail" placeholder="muhasebe@firma.com" />
          </div>
          <div class="form-group">
            <label class="form-label">Telefon</label>
            <input class="form-input" [(ngModel)]="draft.contactPhone" placeholder="+90 5..." />
          </div>
          <div class="form-group">
            <label class="form-label">Belge Adedi</label>
            <input type="number" min="1" class="form-input" [(ngModel)]="draft.documentCount" />
          </div>
          <div class="form-group">
            <label class="form-label">Mutabakat Tutarı (₺)</label>
            <input type="number" min="0" class="form-input" [(ngModel)]="draft.amount" />
          </div>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="showCreate.set(false)">İptal</button>
          <button type="button" class="btn btn-primary" (click)="save()">Kaydet</button>
        </div>
      </div>
      }
    </div>
    `,
    styles: [`
      .erp-page { max-width: var(--content-max-width); margin: 0 auto; display: flex; flex-direction: column; gap: 18px; }
      .erp-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px; }
      .erp-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
      .erp-title { font-size: 1.9rem; font-weight: 700; letter-spacing: -0.03em; }
      .curly { font-family: 'Space Grotesk', sans-serif; font-size: 0.78rem; color: var(--text-muted); vertical-align: super; margin-left: 4px; }
      .erp-sub { font-size: 0.84rem; color: var(--text-muted); margin-top: 2px; }
      .kpi-strip { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
      .kpi-box { background: var(--bg-card); border: 1px solid var(--border-color); border-top: 3px solid var(--accent); border-radius: 20px; padding: 16px 18px; display: flex; flex-direction: column; gap: 4px; }
      .kpi-lbl { font-size: 0.76rem; color: var(--text-muted); }
      .kpi-num { font-size: 1.48rem; font-weight: 700; color: var(--text-primary); }
      .kpi-box small { font-size: 0.72rem; color: var(--text-secondary); }
      .filter-bar { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; }
      .search-wrap { display: flex; align-items: center; gap: 8px; padding: 9px 14px; border-radius: 999px; background: var(--bg-card); border: 1px solid var(--border-color); min-width: 240px; flex: 1; max-width: 400px; }
      .search-wrap input { flex: 1; color: var(--text-primary); font-size: 0.84rem; }
      .search-wrap .material-icons-outlined { font-size: 18px; color: var(--text-muted); }
      .pill-filters { display: flex; gap: 6px; flex-wrap: wrap; }
      .filter-pill { padding: 7px 14px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-secondary); font-size: 0.78rem; font-weight: 500; }
      .filter-pill.active { background: var(--cat-lime); color: #0b0f17; border-color: var(--cat-lime); font-weight: 600; }
      .table-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; overflow: hidden; }
      .table-responsive { overflow-x: auto; }
      .doc-no { font-weight: 700; color: var(--text-primary); font-size: 0.83rem; margin-bottom: 4px; }
      .type-chip { display: inline-block; padding: 2px 9px; border-radius: 999px; font-size: 0.7rem; font-weight: 600; color: #fff; }
      .type-chip[data-type="BS"] { background: var(--cat-blue); }
      .type-chip[data-type="BA"] { background: var(--cat-orange); }
      .type-chip[data-type="Balance"] { background: var(--cat-purple); }
      .strong-txt { color: var(--text-primary); font-weight: 600; font-size: 0.85rem; }
      .muted-txt { color: var(--text-muted); font-size: 0.74rem; }
      .dispute-note { margin-top: 4px; font-size: 0.72rem; color: var(--danger); max-width: 220px; }
      .row-actions { display: inline-flex; gap: 6px; }
      .act-btn { width: 32px; height: 32px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-secondary); display: inline-flex; align-items: center; justify-content: center; }
      .act-btn--lime { background: var(--cat-lime); color: #0b0f17; border-color: var(--cat-lime); }
      .act-btn .material-icons-outlined { font-size: 16px; }
      .erp-modal { width: 620px; max-width: 94vw; border-radius: 26px; padding: 24px; }
      .modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
      .letter-box { white-space: pre-wrap; font-family: inherit; font-size: 0.85rem; line-height: 1.65; background: var(--bg-elevated); border: 1px solid var(--border-color); border-radius: 16px; padding: 16px; color: var(--text-primary); }
      .form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
      .modal-foot { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
      @media (max-width: 900px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } .form-grid { grid-template-columns: 1fr; } }
    `]
})
export class ReconciliationsComponent implements OnInit {
    private recService = inject(ReconciliationService);
    private toast = inject(ToastService);

    items = signal<CariReconciliation[]>([]);
    search = signal('');
    typeFilter = signal<'All' | ReconciliationType>('All');
    previewLetter = signal<CariReconciliation | null>(null);
    disputeTarget = signal<CariReconciliation | null>(null);
    disputeNoteInput = '';
    showCreate = signal(false);

    readonly typeOptions: { key: 'All' | ReconciliationType; label: string }[] = [
        { key: 'All', label: 'Tümü' },
        { key: 'Balance', label: 'Cari Bakiye' },
        { key: 'BS', label: 'Form BS' },
        { key: 'BA', label: 'Form BA' }
    ];

    draft = this.emptyDraft();

    readonly filtered = computed(() => {
        const q = this.search().toLowerCase().trim();
        const t = this.typeFilter();
        return this.items().filter(r => {
            if (t !== 'All' && r.type !== t) return false;
            if (!q) return true;
            return (
                r.cariName.toLowerCase().includes(q) ||
                r.taxNumber.includes(q) ||
                r.period.includes(q)
            );
        });
    });

    readonly totalVolume = computed(() => this.items().reduce((s, r) => s + r.amount, 0));

    ngOnInit(): void {
        this.recService.getAll().subscribe(list => this.items.set(list));
    }

    countBy(status: ReconciliationStatus): number {
        return this.items().filter(r => r.status === status).length;
    }

    openCreate(): void {
        this.draft = this.emptyDraft();
        this.showCreate.set(true);
    }

    save(): void {
        if (!this.draft.cariName.trim() || this.draft.amount <= 0) {
            this.toast.warning('Eksik Bilgi', 'Cari adı ve tutar girin.');
            return;
        }
        this.recService.create({
            ...this.draft,
            cariName: this.draft.cariName.trim(),
            status: 'Draft'
        }).subscribe(created => {
            this.items.update(list => [created, ...list]);
            this.showCreate.set(false);
            this.toast.success('Mutabakat Oluşturuldu', `${created.cariName} listeye eklendi.`);
        });
    }

    updateStatus(r: CariReconciliation, status: ReconciliationStatus): void {
        this.recService.updateStatus(r.id, status).subscribe(updated => {
            if (updated) {
                this.items.update(list => list.map(x => x.id === r.id ? updated : x));
                this.toast.success('Durum Güncellendi', `${r.cariName} → ${this.statusLabel(status)}`);
            }
        });
    }

    openDispute(r: CariReconciliation): void {
        this.disputeNoteInput = r.disputeNote || '';
        this.disputeTarget.set(r);
    }

    saveDispute(r: CariReconciliation): void {
        const note = this.disputeNoteInput.trim() || 'Cari ekstre farkı bildirildi.';
        this.recService.updateStatus(r.id, 'Disputed', note).subscribe(updated => {
            if (updated) {
                this.items.update(list => list.map(x => x.id === r.id ? updated : x));
                this.disputeTarget.set(null);
                this.toast.warning('İtiraz Kaydedildi', `${r.cariName} için fark notu işlendi.`);
            }
        });
    }

    bulkSendDrafts(): void {
        const drafts = this.items().filter(r => r.status === 'Draft');
        if (!drafts.length) return;
        for (const r of drafts) {
            this.recService.updateStatus(r.id, 'Sent').subscribe(updated => {
                if (updated) this.items.update(list => list.map(x => x.id === r.id ? updated : x));
            });
        }
        this.toast.success('Toplu Gönderim', `${drafts.length} mutabakat taslağı gönderildi olarak işaretlendi.`);
    }

    exportCsv(): void {
        const header = 'Donem;Tur;CariUnvan;VKN;Eposta;BelgeAdedi;Tutar;Durum;ItirazNotu';
        const lines = this.filtered().map(r =>
            `${r.period};${this.typeLabel(r.type)};${r.cariName};${r.taxNumber};${r.contactEmail};${r.documentCount};${r.amount};${this.statusLabel(r.status)};${r.disputeNote || ''}`
        );
        const blob = new Blob([sanitizeCsvDocument([header, ...lines].join('\n'))], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `multifo-mutabakat-babs-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        this.toast.success('CSV İndirildi', `${this.filtered().length} mutabakat kaydı dışa aktarıldı.`);
    }

    buildLetterText(r: CariReconciliation): string {
        return `Sayın ${r.cariName} (VKN: ${r.taxNumber}),\n\n${r.period} dönemi itibarıyla kayıtlarımıza göre ${this.typeLabel(r.type)} kapsamında:\n• Toplam Belge Adedi: ${r.documentCount} adet\n• Toplam Tutar: ₺${r.amount.toLocaleString('tr-TR')}\n\nKayıtlarınızla mutabık olup olmadığınızı, mutabık değilseniz hesap ekstrenizi paylaşarak bildirmenizi rica ederiz.\n\nSaygılarımızla,\nMultifo Muhasebe & Finans Birimi`;
    }

    copyLetter(r: CariReconciliation): void {
        const text = this.buildLetterText(r);
        navigator.clipboard?.writeText(text).then(() => {
            this.toast.success('Kopyalandı', 'Mutabakat metni panoya kopyalandı.');
        }).catch(() => {
            this.toast.info('Hazır', 'Metni seçip kopyalayabilirsiniz.');
        });
    }

    typeLabel(t: ReconciliationType): string {
        return t === 'BA' ? 'Form BA (Alış)' : t === 'BS' ? 'Form BS (Satış)' : 'Cari Bakiye';
    }

    statusLabel(s: ReconciliationStatus): string {
        return s === 'Confirmed' ? 'Mutabık' : s === 'Sent' ? 'Gönderildi' : s === 'Disputed' ? 'İtiraz Var' : 'Taslak';
    }

    statusClass(s: ReconciliationStatus): string {
        return s === 'Confirmed' ? 'badge-success' : s === 'Sent' ? 'badge-info' : s === 'Disputed' ? 'badge-danger' : 'badge-warning';
    }

    private emptyDraft() {
        const now = new Date();
        const period = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        return {
            period,
            type: 'Balance' as ReconciliationType,
            cariName: '',
            taxNumber: '',
            contactEmail: '',
            contactPhone: '',
            documentCount: 1,
            amount: 0,
            currency: 'TRY' as const
        };
    }
}
