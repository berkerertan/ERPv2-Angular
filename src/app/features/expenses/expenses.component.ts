import { sanitizeCsvDocument } from '../../core/security/security.util';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ExpenseService } from '../../core/services/expense.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmService } from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { ExpenseRecord, ExpenseRecurrence, ExpenseStatus } from '../../core/models/expense.model';

@Component({
    selector: 'app-expenses',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Masraf &amp; Gider Yönetimi<span class="curly">{{ '{' }}{{ filtered().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">Masraf merkezleri, tekrarlayan sabit giderler, KDV takibi ve ödeme onay akışı</p>
        </div>
        <div class="erp-actions">
          @if (draftPendingCount() > 0) {
          <button type="button" class="btn btn-secondary" (click)="approveAllPending()">
            <span class="material-icons-outlined">done_all</span>
            <span>Bekleyenleri Onayla ({{ draftPendingCount() }})</span>
          </button>
          }
          <button type="button" class="btn btn-secondary" (click)="exportCsv()">
            <span class="material-icons-outlined">download</span>
            <span>CSV</span>
          </button>
          <button type="button" class="btn btn-primary" (click)="openCreate()">
            <span class="material-icons-outlined">add</span>
            <span>Yeni Masraf Gir</span>
          </button>
        </div>
      </div>

      <!-- KPI Strip -->
      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-purple)">
          <span class="kpi-lbl">Toplam Brüt Gider</span>
          <strong class="kpi-num">₺{{ totalGross().toLocaleString('tr-TR') }}</strong>
          <small>İndirilecek KDV: ₺{{ totalVat().toLocaleString('tr-TR', { maximumFractionDigits: 0 }) }} · {{ expenses().length }} kayıt</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-orange)">
          <span class="kpi-lbl">Onay / Ödeme Bekleyen</span>
          <strong class="kpi-num">₺{{ pendingTotal().toLocaleString('tr-TR') }}</strong>
          <small>{{ pendingCount() }} adet işlem bekliyor</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-cyan)">
          <span class="kpi-lbl">Aylık Sabit Giderler</span>
          <strong class="kpi-num">₺{{ recurringTotal().toLocaleString('tr-TR') }}</strong>
          <small>Tekrarlayan kira/yazılım/fatura</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-green)">
          <span class="kpi-lbl">Ödenen Toplam</span>
          <strong class="kpi-num">₺{{ paidTotal().toLocaleString('tr-TR') }}</strong>
          <small>Kasa / Banka çıkışı tamam</small>
        </div>
      </div>

      <!-- Cost Center Breakdown -->
      <section class="cc-panel">
        <div class="cc-head">
          <h3>Masraf Merkezi Kırılımı</h3>
          <span class="muted-txt">Departman &amp; operasyon dağılımı</span>
        </div>
        <div class="cc-bars">
          @for (cc of costCenterBreakdown(); track cc.name) {
          <div class="cc-item">
            <div class="cc-row">
              <span>{{ cc.name }}</span>
              <strong>₺{{ cc.total.toLocaleString('tr-TR') }} <small>(%{{ cc.pct }})</small></strong>
            </div>
            <div class="cc-track">
              <div class="cc-fill" [style.width.%]="cc.pct" [style.background]="cc.color"></div>
            </div>
          </div>
          }
        </div>
      </section>

      <!-- Filters -->
      <div class="filter-bar">
        <div class="search-wrap">
          <span class="material-icons-outlined">search</span>
          <input type="text" placeholder="Masraf adı, tedarikçi, fiş no ara..." [ngModel]="search()" (ngModelChange)="search.set($event)" />
        </div>
        <div class="pill-filters">
          <select class="form-input status-select" [ngModel]="statusFilter()" (ngModelChange)="statusFilter.set($event)">
            <option value="All">Tüm Durumlar</option>
            <option value="Pending">Bekliyor</option>
            <option value="Approved">Onaylı</option>
            <option value="Paid">Ödendi</option>
          </select>
          @for (cc of costCenters; track cc) {
          <button type="button" class="filter-pill" [class.active]="selectedCenter() === cc" (click)="selectedCenter.set(cc)">
            {{ cc }}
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
                <th>Masraf No</th>
                <th>Açıklama &amp; Kategori</th>
                <th>Masraf Merkezi</th>
                <th>Tarih / Tekrar</th>
                <th>Net + KDV</th>
                <th>Brüt Tutar</th>
                <th>Durum</th>
                <th style="text-align:right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              @if (filtered().length === 0) {
              <tr><td colspan="8" class="empty-cell">Masraf kaydı bulunamadı.</td></tr>
              } @else {
              @for (e of filtered(); track e.id) {
              <tr>
                <td>
                  <div class="doc-no">{{ e.expenseNo }}</div>
                  <div class="muted-txt">{{ e.receiptNo || e.paymentMethod }}</div>
                </td>
                <td>
                  <div class="strong-txt">{{ e.title }}</div>
                  <div class="muted-txt">{{ e.category }} · {{ e.vendorName }}</div>
                </td>
                <td><span class="cc-badge">{{ e.costCenter }}</span></td>
                <td>
                  <div class="strong-txt">{{ e.expenseDate }}</div>
                  <div class="muted-txt">{{ recLabel(e.recurrence) }}</div>
                </td>
                <td class="muted-txt">₺{{ e.amountNet.toLocaleString('tr-TR') }} (+%{{ e.vatRate }})</td>
                <td class="strong-txt" style="color: var(--primary-400)">₺{{ e.amountGross.toLocaleString('tr-TR') }}</td>
                <td><span class="badge" [ngClass]="statusClass(e.status)">{{ statusLabel(e.status) }}</span></td>
                <td style="text-align:right">
                  <div class="row-actions">
                    @if (e.status === 'Pending') {
                    <button type="button" class="act-btn" title="Onayla" (click)="setStatus(e, 'Approved')">
                      <span class="material-icons-outlined">thumb_up_off_alt</span>
                    </button>
                    }
                    @if (e.status === 'Pending' || e.status === 'Approved') {
                    <button type="button" class="act-btn act-btn--lime" title="Ödendi İşaretle" (click)="setStatus(e, 'Paid')">
                      <span class="material-icons-outlined">payments</span>
                    </button>
                    }
                    <button type="button" class="act-btn act-btn--danger" title="Sil" (click)="remove(e)">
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

      <!-- Create Modal -->
      @if (showCreate()) {
      <div class="overlay" (click)="showCreate.set(false)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <h3>Yeni Masraf Kaydı</h3>
          <button type="button" class="act-btn" (click)="showCreate.set(false)">
            <span class="material-icons-outlined">close</span>
          </button>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Masraf Başlığı</label>
            <input class="form-input" [(ngModel)]="draft.title" placeholder="Örn: Ankara Şube Elektrik" />
          </div>
          <div class="form-group">
            <label class="form-label">Tedarikçi / Kurum</label>
            <input class="form-input" [(ngModel)]="draft.vendorName" placeholder="Örn: CK Elektrik" />
          </div>
          <div class="form-group">
            <label class="form-label">Kategori</label>
            <select class="form-input" [(ngModel)]="draft.category">
              @for (c of categories; track c) { <option [value]="c">{{ c }}</option> }
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Masraf Merkezi</label>
            <select class="form-input" [(ngModel)]="draft.costCenter">
              @for (cc of costCenters.slice(1); track cc) { <option [value]="cc">{{ cc }}</option> }
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Net Tutar (₺)</label>
            <input type="number" min="0" class="form-input" [(ngModel)]="draft.amountNet" />
          </div>
          <div class="form-group">
            <label class="form-label">KDV Oranı (%)</label>
            <select class="form-input" [(ngModel)]="draft.vatRate">
              <option [ngValue]="0">%0</option>
              <option [ngValue]="1">%1</option>
              <option [ngValue]="10">%10</option>
              <option [ngValue]="20">%20</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Tekrarlama</label>
            <select class="form-input" [(ngModel)]="draft.recurrence">
              <option value="OneTime">Tek Seferlik</option>
              <option value="Monthly">Her Ay (Sabit)</option>
              <option value="Quarterly">3 Aylık</option>
              <option value="Yearly">Yıllık</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Ödeme Kanalı</label>
            <select class="form-input" [(ngModel)]="draft.paymentMethod">
              <option value="Banka">Banka</option>
              <option value="Kasa">Kasa</option>
              <option value="Kredi Kartı">Kredi Kartı</option>
            </select>
          </div>
        </div>
        <div class="gross-preview">
          <span>KDV Dahil Brüt Tutar:</span>
          <strong>₺{{ (draft.amountNet * (1 + draft.vatRate / 100)).toLocaleString('tr-TR', { maximumFractionDigits: 2 }) }}</strong>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="showCreate.set(false)">İptal</button>
          <button type="button" class="btn btn-primary" (click)="save()">Masrafı Kaydet</button>
        </div>
      </div>
      }
    </div>
    `,
    styles: [`
      .erp-page { max-width: var(--content-max-width); margin: 0 auto; display: flex; flex-direction: column; gap: 18px; }
      .erp-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px; }
      .erp-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
      .status-select { width: auto; min-width: 135px; padding: 6px 12px; font-size: 0.78rem; border-radius: 999px; }
      .erp-title { font-size: 1.9rem; font-weight: 700; letter-spacing: -0.03em; }
      .curly { font-family: 'Space Grotesk', sans-serif; font-size: 0.78rem; color: var(--text-muted); vertical-align: super; margin-left: 4px; }
      .erp-sub { font-size: 0.84rem; color: var(--text-muted); margin-top: 2px; }
      .kpi-strip { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
      .kpi-box { background: var(--bg-card); border: 1px solid var(--border-color); border-top: 3px solid var(--accent); border-radius: 20px; padding: 16px 18px; display: flex; flex-direction: column; gap: 4px; }
      .kpi-lbl { font-size: 0.76rem; color: var(--text-muted); }
      .kpi-num { font-size: 1.48rem; font-weight: 700; color: var(--text-primary); }
      .kpi-box small { font-size: 0.72rem; color: var(--text-secondary); }
      .cc-panel { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 22px; padding: 18px 20px; }
      .cc-head { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 14px; }
      .cc-head h3 { font-size: 1rem; font-weight: 600; }
      .cc-bars { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; }
      .cc-row { display: flex; justify-content: space-between; font-size: 0.78rem; margin-bottom: 6px; color: var(--text-secondary); }
      .cc-row strong { color: var(--text-primary); }
      .cc-row small { color: var(--text-muted); font-weight: 400; }
      .cc-track { height: 8px; border-radius: 999px; background: var(--bg-elevated); overflow: hidden; }
      .cc-fill { height: 100%; border-radius: 999px; transition: width 300ms ease; }
      .filter-bar { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; }
      .search-wrap { display: flex; align-items: center; gap: 8px; padding: 9px 14px; border-radius: 999px; background: var(--bg-card); border: 1px solid var(--border-color); min-width: 240px; flex: 1; max-width: 380px; }
      .search-wrap input { flex: 1; color: var(--text-primary); font-size: 0.84rem; }
      .search-wrap .material-icons-outlined { font-size: 18px; color: var(--text-muted); }
      .pill-filters { display: flex; gap: 6px; flex-wrap: wrap; }
      .filter-pill { padding: 7px 13px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-secondary); font-size: 0.76rem; font-weight: 500; }
      .filter-pill.active { background: var(--cat-lime); color: #0b0f17; border-color: var(--cat-lime); font-weight: 600; }
      .table-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; overflow: hidden; }
      .table-responsive { overflow-x: auto; }
      .doc-no { font-weight: 700; color: var(--primary-400); font-size: 0.82rem; }
      .strong-txt { color: var(--text-primary); font-weight: 600; font-size: 0.85rem; }
      .muted-txt { color: var(--text-muted); font-size: 0.74rem; }
      .cc-badge { padding: 4px 10px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); font-size: 0.74rem; color: var(--text-primary); }
      .row-actions { display: inline-flex; gap: 6px; }
      .act-btn { width: 32px; height: 32px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-secondary); display: inline-flex; align-items: center; justify-content: center; }
      .act-btn--lime { background: var(--cat-lime); color: #0b0f17; border-color: var(--cat-lime); }
      .act-btn--danger:hover { background: var(--danger-bg); color: var(--danger); }
      .act-btn .material-icons-outlined { font-size: 16px; }
      .empty-cell { text-align: center; padding: 36px !important; color: var(--text-muted); }
      .erp-modal { width: 620px; max-width: 94vw; border-radius: 26px; padding: 24px; }
      .modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
      .form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
      .gross-preview { margin-top: 14px; padding: 12px 16px; border-radius: 14px; background: var(--bg-elevated); display: flex; justify-content: space-between; align-items: center; font-size: 0.86rem; }
      .gross-preview strong { color: var(--primary-400); font-size: 1.15rem; }
      .modal-foot { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
      @media (max-width: 900px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } .form-grid { grid-template-columns: 1fr; } }
    `]
})
export class ExpensesComponent implements OnInit {
    private expenseService = inject(ExpenseService);
    private toast = inject(ToastService);
    private confirm = inject(ConfirmService);

    expenses = signal<ExpenseRecord[]>([]);
    search = signal('');
    selectedCenter = signal('Tümü');
    statusFilter = signal<'All' | ExpenseStatus>('All');
    showCreate = signal(false);

    readonly costCenters = ['Tümü', 'Depo & Lojistik', 'Merkez Ofis', 'Satış & Pazarlama', 'BT & Yazılım', 'Üretim'];
    readonly categories = ['Kira', 'Elektrik & Su', 'Yakıt & Araç', 'Kargo & Nakliye', 'Personel', 'Yazılım & Bulut', 'Bakım & Onarım', 'Diğer'];

    draft = this.emptyDraft();

    readonly filtered = computed(() => {
        const q = this.search().toLowerCase().trim();
        const cc = this.selectedCenter();
        const st = this.statusFilter();
        return this.expenses().filter(e => {
            if (cc !== 'Tümü' && e.costCenter !== cc) return false;
            if (st !== 'All' && e.status !== st) return false;
            if (!q) return true;
            return (
                e.title.toLowerCase().includes(q) ||
                e.vendorName.toLowerCase().includes(q) ||
                e.expenseNo.toLowerCase().includes(q) ||
                e.category.toLowerCase().includes(q)
            );
        });
    });

    readonly totalGross = computed(() => this.expenses().reduce((s, e) => s + e.amountGross, 0));
    readonly totalVat = computed(() => this.expenses().reduce((s, e) => s + Math.max(0, e.amountGross - e.amountNet), 0));
    readonly draftPendingCount = computed(() => this.expenses().filter(e => e.status === 'Pending').length);
    readonly pendingCount = computed(() => this.expenses().filter(e => e.status === 'Pending' || e.status === 'Approved').length);
    readonly pendingTotal = computed(() => this.expenses().filter(e => e.status === 'Pending' || e.status === 'Approved').reduce((s, e) => s + e.amountGross, 0));
    readonly recurringTotal = computed(() => this.expenses().filter(e => e.recurrence === 'Monthly').reduce((s, e) => s + e.amountGross, 0));
    readonly paidTotal = computed(() => this.expenses().filter(e => e.status === 'Paid').reduce((s, e) => s + e.amountGross, 0));

    readonly costCenterBreakdown = computed(() => {
        const colors = ['var(--cat-blue)', 'var(--cat-orange)', 'var(--cat-purple)', 'var(--cat-cyan)', 'var(--cat-green)'];
        const total = Math.max(this.totalGross(), 1);
        const map = new Map<string, number>();
        for (const e of this.expenses()) {
            map.set(e.costCenter, (map.get(e.costCenter) || 0) + e.amountGross);
        }
        return Array.from(map.entries())
            .sort((a, b) => b[1] - a[1])
            .map(([name, val], idx) => ({
                name,
                total: Math.round(val),
                pct: Math.round((val / total) * 100),
                color: colors[idx % colors.length]
            }));
    });

    ngOnInit(): void {
        this.expenseService.getAll().subscribe(list => this.expenses.set(list));
    }

    openCreate(): void {
        this.draft = this.emptyDraft();
        this.showCreate.set(true);
    }

    save(): void {
        if (!this.draft.title.trim() || this.draft.amountNet <= 0) {
            this.toast.warning('Eksik Bilgi', 'Masraf başlığı ve geçerli bir tutar girin.');
            return;
        }
        this.expenseService.create({
            ...this.draft,
            title: this.draft.title.trim(),
            vendorName: this.draft.vendorName.trim() || 'Genel Tedarikçi',
            status: 'Pending'
        }).subscribe(created => {
            this.expenses.update(list => [created, ...list]);
            this.showCreate.set(false);
            this.toast.success('Masraf Eklendi', `${created.expenseNo} onay kuyruğuna alındı.`);
        });
    }

    setStatus(e: ExpenseRecord, status: ExpenseStatus): void {
        this.expenseService.updateStatus(e.id, status).subscribe(() => {
            this.expenses.update(list => list.map(x => x.id === e.id ? { ...x, status } : x));
            this.toast.success('Durum Güncellendi', `${e.expenseNo} → ${this.statusLabel(status)}`);
        });
    }

    approveAllPending(): void {
        const pending = this.expenses().filter(e => e.status === 'Pending');
        if (!pending.length) return;
        for (const e of pending) {
            this.expenseService.updateStatus(e.id, 'Approved').subscribe(() => {
                this.expenses.update(list => list.map(x => x.id === e.id ? { ...x, status: 'Approved' } : x));
            });
        }
        this.toast.success('Toplu Onay', `${pending.length} masraf kaydı onaylandı.`);
    }

    exportCsv(): void {
        const header = 'MasrafNo;Baslik;Kategori;MasrafMerkezi;Tedarikci;Tarih;Net;KDVOran;Brut;Durum';
        const lines = this.filtered().map(e =>
            `${e.expenseNo};${e.title};${e.category};${e.costCenter};${e.vendorName};${e.expenseDate};${e.amountNet};${e.vatRate};${e.amountGross};${this.statusLabel(e.status)}`
        );
        const blob = new Blob([sanitizeCsvDocument([header, ...lines].join('\n'))], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `multifo-masraflar-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        this.toast.success('CSV İndirildi', `${this.filtered().length} masraf kaydı dışa aktarıldı.`);
    }

    async remove(e: ExpenseRecord): Promise<void> {
        const ok = await this.confirm.confirm({
            title: 'Masrafı Sil',
            message: `${e.title} kaydını silmek istiyor musunuz?`,
            confirmText: 'Sil',
            type: 'danger'
        });
        if (!ok) return;
        this.expenseService.delete(e.id).subscribe(() => {
            this.expenses.update(list => list.filter(x => x.id !== e.id));
            this.toast.info('Silindi', `${e.expenseNo} silindi.`);
        });
    }

    recLabel(r: ExpenseRecurrence): string {
        return r === 'Monthly' ? 'Her Ay' : r === 'Quarterly' ? '3 Aylık' : r === 'Yearly' ? 'Yıllık' : 'Tek Seferlik';
    }

    statusLabel(s: ExpenseStatus): string {
        return s === 'Paid' ? 'Ödendi' : s === 'Approved' ? 'Onaylı' : s === 'Rejected' ? 'Red' : 'Bekliyor';
    }

    statusClass(s: ExpenseStatus): string {
        return s === 'Paid' ? 'badge-success' : s === 'Approved' ? 'badge-primary' : s === 'Rejected' ? 'badge-danger' : 'badge-warning';
    }

    private emptyDraft() {
        return {
            title: '',
            category: 'Kira',
            costCenter: 'Merkez Ofis',
            vendorName: '',
            expenseDate: new Date().toISOString().split('T')[0],
            amountNet: 0,
            vatRate: 20,
            recurrence: 'OneTime' as ExpenseRecurrence,
            paymentMethod: 'Banka' as 'Banka' | 'Kasa' | 'Kredi Kartı'
        };
    }
}
