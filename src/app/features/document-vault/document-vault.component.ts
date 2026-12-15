import { sanitizeCsvDocument } from '../../core/security/security.util';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
    DocValidityStatus,
    DocumentVaultService,
    VaultDocument,
    evaluateDocValidity
} from '../../core/services/document-vault.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
    selector: 'app-document-vault',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Dijital Evrak &amp; Belge Kasası (DMS)<span class="curly">{{ '{' }}{{ docs().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">İmza sirküleri, vergi levhası, kira kontratları, İSG ve sigorta poliçeleri için geçerlilik ve yenileme takibi</p>
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          @if (expiredCount() > 0) {
          <button type="button" class="btn btn-secondary" (click)="bulkRenewExpired()">
            <span class="material-icons-outlined">autorenew</span>
            <span>Süresi Dolanları Yenile ({{ expiredCount() }})</span>
          </button>
          }
          <button type="button" class="btn btn-secondary" (click)="exportCsv()">
            <span class="material-icons-outlined">download</span>
            <span>CSV Dışa Aktar</span>
          </button>
          <button type="button" class="btn btn-primary" (click)="showModal.set(true)">
            <span class="material-icons-outlined">add</span>
            <span>Yeni Belge Ekle</span>
          </button>
        </div>
      </div>

      <!-- KPI Strip -->
      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-red)">
          <span class="kpi-lbl">Süresi Dolan Evrak</span>
          <strong class="kpi-num" style="color: var(--danger)">{{ expiredCount() }}</strong>
          <small>Acil yenileme gerekli</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-orange)">
          <span class="kpi-lbl">30 Gün İçinde Dolacak</span>
          <strong class="kpi-num">{{ expiringSoonCount() }}</strong>
          <small>Yenileme sürecini başlatın</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-green)">
          <span class="kpi-lbl">Geçerli Kurumsal Evrak</span>
          <strong class="kpi-num" style="color: var(--primary-400)">{{ validCount() }}</strong>
          <small>Denetime ve ihaleye hazır</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-blue)">
          <span class="kpi-lbl">Toplam Arşiv Kaydı</span>
          <strong class="kpi-num">{{ docs().length }}</strong>
          <small>Merkezi dijital evrak kasası</small>
        </div>
      </div>

      <!-- Filter Strip -->
      <div class="filter-strip">
        <div class="tab-pills">
          <button type="button" class="tab-pill" [class.active]="filter() === 'ALL'" (click)="filter.set('ALL')">Tümü</button>
          <button type="button" class="tab-pill" [class.active]="filter() === 'Expired'" (click)="filter.set('Expired')">Süresi Dolan ({{ expiredCount() }})</button>
          <button type="button" class="tab-pill" [class.active]="filter() === 'ExpiringSoon'" (click)="filter.set('ExpiringSoon')">Yaklaşan ({{ expiringSoonCount() }})</button>
          <button type="button" class="tab-pill" [class.active]="filter() === 'Valid'" (click)="filter.set('Valid')">Geçerli</button>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          <select class="form-input" style="width:auto; min-width:170px; border-radius:999px;" [ngModel]="categoryFilter()" (ngModelChange)="categoryFilter.set($event)">
            <option value="">Tüm Kategoriler</option>
            @for (cat of categories(); track cat) {
              <option [value]="cat">{{ cat }}</option>
            }
          </select>
          <input class="form-input search-input" type="text" placeholder="Evrak adı, kurum veya kategori ara..." [ngModel]="query()" (ngModelChange)="query.set($event)" />
        </div>
      </div>

      <!-- Table -->
      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Belge No &amp; Adı</th>
                <th>Kategori</th>
                <th>Düzenleyen Kurum</th>
                <th>Geçerlilik Bitiş</th>
                <th>Sorumlu / Dosya</th>
                <th>Durum</th>
                <th style="text-align:right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              @for (item of filtered(); track item.doc.id) {
              <tr>
                <td>
                  <div class="doc-no">{{ item.doc.docNo }}</div>
                  <div class="strong-txt">{{ item.doc.title }}</div>
                  @if (item.doc.notes) { <div class="muted-txt">{{ item.doc.notes }}</div> }
                </td>
                <td><span class="pill-chip">{{ item.doc.category }}</span></td>
                <td class="strong-txt">{{ item.doc.issuer }}</td>
                <td>
                  <div class="strong-txt">{{ item.doc.expiryDate }}</div>
                  <div class="muted-txt" [style.color]="item.val.status !== 'Valid' ? 'var(--danger)' : ''">
                    @if (item.val.daysLeft < 0) { {{ -item.val.daysLeft }} gün geçti }
                    @else { {{ item.val.daysLeft }} gün kaldı }
                  </div>
                </td>
                <td>
                  <div class="strong-txt">{{ item.doc.ownerName }}</div>
                  <div class="muted-txt" style="font-family:monospace;">{{ item.doc.fileRef }}</div>
                </td>
                <td><span class="badge" [ngClass]="statusBadge(item.val.status)">{{ statusLabel(item.val.status) }}</span></td>
                <td style="text-align:right">
                  <button type="button" class="btn btn-sm" [ngClass]="item.val.status === 'Valid' ? 'btn-secondary' : 'btn-primary'" (click)="renew(item.doc)">
                    +1 Yıl Yenile
                  </button>
                </td>
              </tr>
              } @empty {
              <tr><td colspan="7" class="muted-txt" style="text-align:center; padding:24px;">Filtreye uygun evrak bulunmuyor.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <!-- New Document Modal -->
      @if (showModal()) {
      <div class="overlay" (click)="showModal.set(false)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <h3>Yeni Kurumsal Evrak Kaydı</h3>
          <button type="button" class="act-btn" (click)="showModal.set(false)"><span class="material-icons-outlined">close</span></button>
        </div>
        <div class="form-grid">
          <div class="form-group"><label class="form-label">Evrak Adı</label><input class="form-input" [(ngModel)]="draft.title" /></div>
          <div class="form-group">
            <label class="form-label">Kategori</label>
            <select class="form-input" [(ngModel)]="draft.category">
              <option value="Resmi Kurum">Resmi Kurum</option>
              <option value="Sözleşme & Kira">Sözleşme &amp; Kira</option>
              <option value="İSG & Kalite">İSG &amp; Kalite</option>
              <option value="Sigorta & Poliçe">Sigorta &amp; Poliçe</option>
              <option value="Banka & Teminat">Banka &amp; Teminat</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">Düzenleyen Kurum</label><input class="form-input" [(ngModel)]="draft.issuer" /></div>
          <div class="form-group"><label class="form-label">Sorumlu Birim</label><input class="form-input" [(ngModel)]="draft.ownerName" /></div>
          <div class="form-group"><label class="form-label">Düzenlenme Tarihi</label><input type="date" class="form-input" [(ngModel)]="draft.issueDate" /></div>
          <div class="form-group"><label class="form-label">Geçerlilik Bitiş Tarihi</label><input type="date" class="form-input" [(ngModel)]="draft.expiryDate" /></div>
          <div class="form-group"><label class="form-label">Dosya Referansı</label><input class="form-input" [(ngModel)]="draft.fileRef" placeholder="belge-2026.pdf" /></div>
          <div class="form-group"><label class="form-label">Not</label><input class="form-input" [(ngModel)]="draft.notes" /></div>
        </div>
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
      .doc-no { font-weight: 700; color: var(--primary-400); font-size: 0.78rem; }
      .strong-txt { color: var(--text-primary); font-weight: 600; font-size: 0.85rem; }
      .muted-txt { color: var(--text-muted); font-size: 0.74rem; }
      .pill-chip { padding: 3px 10px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); font-size: 0.76rem; color: var(--text-primary); }
      .act-btn { width: 32px; height: 32px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-secondary); display: inline-flex; align-items: center; justify-content: center; }
      .erp-modal { width: 620px; max-width: 94vw; border-radius: 26px; padding: 24px; }
      .modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
      .form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
      .modal-foot { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
      @media (max-width: 900px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } .form-grid { grid-template-columns: 1fr; } }
    `]
})
export class DocumentVaultComponent implements OnInit {
    private srv = inject(DocumentVaultService);
    private toast = inject(ToastService);

    docs = signal<VaultDocument[]>([]);
    filter = signal<'ALL' | DocValidityStatus>('ALL');
    categoryFilter = signal('');
    query = signal('');
    showModal = signal(false);

    draft = {
        title: '',
        category: 'Resmi Kurum' as VaultDocument['category'],
        issuer: '',
        issueDate: new Date().toISOString().split('T')[0],
        expiryDate: new Date(Date.now() + 365 * 86400000).toISOString().split('T')[0],
        ownerName: 'Yönetim',
        fileRef: 'evrak.pdf',
        notes: ''
    };

    readonly categories = computed(() => Array.from(new Set(this.docs().map(d => d.category))).sort());
    readonly evaluated = computed(() =>
        this.docs().map(doc => ({ doc, val: evaluateDocValidity(doc.expiryDate) }))
            .sort((a, b) => a.val.daysLeft - b.val.daysLeft)
    );
    readonly filtered = computed(() => {
        const f = this.filter();
        const cat = this.categoryFilter();
        const q = this.query().toLowerCase().trim();
        return this.evaluated().filter(x =>
            (f === 'ALL' || x.val.status === f) &&
            (!cat || x.doc.category === cat) &&
            (!q || x.doc.title.toLowerCase().includes(q) || x.doc.issuer.toLowerCase().includes(q) || x.doc.category.toLowerCase().includes(q))
        );
    });
    readonly expiredCount = computed(() => this.evaluated().filter(x => x.val.status === 'Expired').length);
    readonly expiringSoonCount = computed(() => this.evaluated().filter(x => x.val.status === 'ExpiringSoon').length);
    readonly validCount = computed(() => this.evaluated().filter(x => x.val.status === 'Valid').length);

    ngOnInit(): void {
        this.srv.getAll().subscribe(list => this.docs.set(list));
    }

    bulkRenewExpired(): void {
        const targets = this.evaluated().filter(x => x.val.status === 'Expired').map(x => x.doc);
        if (!targets.length) return;
        let done = 0;
        targets.forEach(doc => {
            this.srv.renewOneYear(doc.id).subscribe(updated => {
                if (updated) {
                    this.docs.update(list => list.map(x => x.id === doc.id ? updated : x));
                }
                done++;
                if (done === targets.length) {
                    this.toast.success('Toplu Yenileme Tamamlandı', `${targets.length} süresi dolan belge +1 yıl uzatıldı.`);
                }
            });
        });
    }

    exportCsv(): void {
        const headers = ['Belge No', 'Ad', 'Kategori', 'Kurum', 'Düzenlenme', 'Geçerlilik Bitiş', 'Kalan Gün', 'Sorumlu', 'Dosya', 'Durum'];
        const rows = this.filtered().map(x => [
            x.doc.docNo, x.doc.title, x.doc.category, x.doc.issuer, x.doc.issueDate, x.doc.expiryDate,
            x.val.daysLeft, x.doc.ownerName, x.doc.fileRef, this.statusLabel(x.val.status)
        ]);
        const csv = '\uFEFF' + [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
        const blob = new Blob([sanitizeCsvDocument(csv)], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `evrak-kasasi-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        this.toast.success('CSV İndirildi', 'Kurumsal evrak listesi dışa aktarıldı.');
    }

    renew(doc: VaultDocument): void {
        this.srv.renewOneYear(doc.id).subscribe(updated => {
            if (!updated) return;
            this.docs.update(list => list.map(x => x.id === doc.id ? updated : x));
            this.toast.success('Belge Yenilendi', `${doc.docNo} yeni geçerlilik tarihi: ${updated.expiryDate}`);
        });
    }

    save(): void {
        if (!this.draft.title.trim() || !this.draft.expiryDate) {
            this.toast.warning('Eksik Bilgi', 'Evrak adı ve geçerlilik bitiş tarihini girin.');
            return;
        }
        this.srv.create({
            ...this.draft,
            title: this.draft.title.trim(),
            issuer: this.draft.issuer.trim() || 'Belirtilmedi'
        }).subscribe(created => {
            this.docs.update(list => [created, ...list]);
            this.showModal.set(false);
            this.toast.success('Evrak Arşivlendi', `${created.docNo} — ${created.title}`);
        });
    }

    statusLabel(s: DocValidityStatus): string {
        return s === 'Valid' ? 'Geçerli' : s === 'ExpiringSoon' ? 'Yakında Doluyor' : 'Süresi Doldu';
    }

    statusBadge(s: DocValidityStatus): string {
        return s === 'Valid' ? 'badge-success' : s === 'ExpiringSoon' ? 'badge-warning' : 'badge-danger';
    }
}
