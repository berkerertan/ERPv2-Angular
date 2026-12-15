import { sanitizeCsvDocument } from '../../core/security/security.util';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ContractService } from '../../core/services/contract.service';
import { ToastService } from '../../core/services/toast.service';
import { BillingCycle, ContractStatus, CustomerContract } from '../../core/models/contract.model';

@Component({
    selector: 'app-contracts',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Sözleşme &amp; Periyodik Fatura<span class="curly">{{ '{' }}{{ contracts().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">Bakım/hizmet sözleşmeleri, yenileme uyarıları ve tek tıkla düzenli dönem faturalandırma</p>
        </div>
        <div class="erp-actions">
          @if (activeCount() > 0) {
          <button type="button" class="btn btn-secondary" (click)="bulkInvoiceActive()">
            <span class="material-icons-outlined">done_all</span>
            <span>Toplu Dönem Faturası ({{ activeCount() }})</span>
          </button>
          }
          <button type="button" class="btn btn-secondary" (click)="exportCsv()">
            <span class="material-icons-outlined">download</span>
            <span>CSV Dışa Aktar</span>
          </button>
          <button type="button" class="btn btn-primary" (click)="showModal.set(true)">
            <span class="material-icons-outlined">add</span>
            <span>Yeni Sözleşme</span>
          </button>
        </div>
      </div>

      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-lime)">
          <span class="kpi-lbl">Aylık Yinelenen Gelir (MRR)</span>
          <strong class="kpi-num" style="color:var(--primary-400)">₺{{ mrr().toLocaleString('tr-TR') }}</strong>
          <small>Yıllık ARR: ₺{{ (mrr() * 12).toLocaleString('tr-TR') }}</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-green)">
          <span class="kpi-lbl">Aktif / Yenilenen</span>
          <strong class="kpi-num">{{ activeCount() }}</strong>
          <small>Düzenli faturalanan sözleşme</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-orange)">
          <span class="kpi-lbl">Yenileme Yaklaşan</span>
          <strong class="kpi-num">{{ expiringCount() }}</strong>
          <small>30 gün içinde bitiyor</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-red)">
          <span class="kpi-lbl">Süresi Dolmuş</span>
          <strong class="kpi-num">{{ expiredCount() }}</strong>
          <small>Tek tıkla +1 yıl yenilenebilir</small>
        </div>
      </div>

      <div class="filter-bar">
        <div class="search-box">
          <span class="material-icons-outlined">search</span>
          <input type="text" placeholder="Sözleşme no, başlık veya cari hesap ara..."
                 [ngModel]="search()" (ngModelChange)="search.set($event)" />
        </div>
        <div class="pill-filters">
          <button type="button" class="filter-pill" [class.active]="statusFilter() === 'ALL'" (click)="statusFilter.set('ALL')">Tümü</button>
          <button type="button" class="filter-pill" [class.active]="statusFilter() === 'Active'" (click)="statusFilter.set('Active')">Aktif</button>
          <button type="button" class="filter-pill" [class.active]="statusFilter() === 'ExpiringSoon'" (click)="statusFilter.set('ExpiringSoon')">Yenileme Yakın</button>
          <button type="button" class="filter-pill" [class.active]="statusFilter() === 'Expired'" (click)="statusFilter.set('Expired')">Süresi Doldu</button>
        </div>
      </div>

      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Sözleşme No</th>
                <th>Başlık &amp; Cari</th>
                <th>Periyot &amp; Tutar</th>
                <th>Başlangıç / Bitiş</th>
                <th>Son Fatura</th>
                <th>Durum</th>
                <th style="text-align:right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              @for (c of filteredContracts(); track c.id) {
              <tr>
                <td class="doc-no">{{ c.contractNo }}</td>
                <td>
                  <div class="strong-txt">{{ c.title }}</div>
                  <div class="muted-txt">{{ c.cariName }}</div>
                </td>
                <td>
                  <div class="strong-txt" style="color:var(--primary-400)">₺{{ c.amountPerPeriod.toLocaleString('tr-TR') }}</div>
                  <div class="muted-txt">{{ cycleLabel(c.billingCycle) }}</div>
                </td>
                <td>
                  <div class="muted-txt">{{ c.startDate }}</div>
                  <div class="strong-txt">{{ c.endDate }}</div>
                </td>
                <td class="muted-txt">{{ c.lastInvoicedDate || '—' }}</td>
                <td><span class="badge" [ngClass]="statusBadge(c.status)">{{ statusLabel(c.status) }}</span></td>
                <td style="text-align:right">
                  <div class="row-actions">
                    <button type="button" class="act-btn act-btn--lime" title="Dönem Faturası Kes" (click)="issueInvoice(c)">
                      <span class="material-icons-outlined">receipt_long</span>
                    </button>
                    <button type="button" class="act-btn" title="+1 Yıl Yenile" (click)="renew(c)">
                      <span class="material-icons-outlined">autorenew</span>
                    </button>
                  </div>
                </td>
              </tr>
              } @empty {
              <tr><td colspan="7" style="text-align:center; padding:28px" class="muted-txt">Filtreye uyan sözleşme bulunamadı.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      @if (showModal()) {
      <div class="overlay" (click)="showModal.set(false)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <h3>Yeni Müşteri Sözleşmesi</h3>
          <button type="button" class="act-btn" (click)="showModal.set(false)"><span class="material-icons-outlined">close</span></button>
        </div>
        <div class="form-grid">
          <div class="form-group"><label class="form-label">Sözleşme Başlığı</label><input class="form-input" [(ngModel)]="draft.title" placeholder="Örn: Yıllık Bakım Anlaşması" /></div>
          <div class="form-group"><label class="form-label">Cari Hesap</label><input class="form-input" [(ngModel)]="draft.cariName" /></div>
          <div class="form-group">
            <label class="form-label">Fatura Periyodu</label>
            <select class="form-input" [(ngModel)]="draft.billingCycle">
              <option value="Monthly">Aylık</option>
              <option value="Quarterly">3 Aylık</option>
              <option value="Yearly">Yıllık</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">Dönem Tutarı (₺)</label><input type="number" class="form-input" [(ngModel)]="draft.amountPerPeriod" /></div>
          <div class="form-group"><label class="form-label">Başlangıç</label><input type="date" class="form-input" [(ngModel)]="draft.startDate" /></div>
          <div class="form-group"><label class="form-label">Bitiş</label><input type="date" class="form-input" [(ngModel)]="draft.endDate" /></div>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="showModal.set(false)">İptal</button>
          <button type="button" class="btn btn-primary" (click)="save()">Sözleşmeyi Kaydet</button>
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
      .search-box { display: flex; align-items: center; gap: 8px; padding: 8px 14px; border-radius: 999px; background: var(--bg-card); border: 1px solid var(--border-color); min-width: 260px; flex: 1; max-width: 400px; }
      .search-box .material-icons-outlined { font-size: 18px; color: var(--text-muted); }
      .search-box input { background: transparent; border: none; color: var(--text-primary); width: 100%; font-size: 0.83rem; outline: none; }
      .pill-filters { display: flex; gap: 6px; flex-wrap: wrap; }
      .filter-pill { padding: 7px 14px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-secondary); font-size: 0.78rem; font-weight: 500; }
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
      .erp-modal { width: 580px; max-width: 94vw; border-radius: 26px; padding: 24px; }
      .modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
      .form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
      .modal-foot { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
      @media (max-width: 900px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } .form-grid { grid-template-columns: 1fr; } }
    `]
})
export class ContractsComponent implements OnInit {
    private contractService = inject(ContractService);
    private toast = inject(ToastService);

    contracts = signal<CustomerContract[]>([]);
    search = signal('');
    statusFilter = signal<'ALL' | 'Active' | 'ExpiringSoon' | 'Expired'>('ALL');
    showModal = signal(false);

    draft = {
        title: '',
        cariName: '',
        billingCycle: 'Monthly' as BillingCycle,
        amountPerPeriod: 15000,
        startDate: new Date().toISOString().split('T')[0],
        endDate: '2027-12-31',
        autoRenew: true
    };

    readonly filteredContracts = computed(() => {
        const q = this.search().trim().toLowerCase();
        const st = this.statusFilter();
        return this.contracts().filter(c => {
            const matchSt = st === 'ALL'
                || (st === 'Active' && (c.status === 'Active' || c.status === 'Renewed'))
                || c.status === st;
            const matchQ = !q || c.contractNo.toLowerCase().includes(q) || c.title.toLowerCase().includes(q) || c.cariName.toLowerCase().includes(q);
            return matchSt && matchQ;
        });
    });

    readonly mrr = computed(() => Math.round(
        this.contracts()
            .filter(c => c.status !== 'Expired')
            .reduce((s, c) => s + (c.billingCycle === 'Monthly' ? c.amountPerPeriod : c.billingCycle === 'Quarterly' ? c.amountPerPeriod / 3 : c.amountPerPeriod / 12), 0)
    ));
    readonly activeCount = computed(() => this.contracts().filter(c => c.status === 'Active' || c.status === 'Renewed').length);
    readonly expiringCount = computed(() => this.contracts().filter(c => c.status === 'ExpiringSoon').length);
    readonly expiredCount = computed(() => this.contracts().filter(c => c.status === 'Expired').length);

    ngOnInit(): void {
        this.contractService.getAll().subscribe(list => this.contracts.set(list));
    }

    bulkInvoiceActive(): void {
        const targets = this.contracts().filter(c => c.status === 'Active' || c.status === 'Renewed');
        if (!targets.length) return;
        let done = 0;
        let total = 0;
        targets.forEach(c => {
            total += c.amountPerPeriod;
            this.contractService.issuePeriodInvoice(c.id).subscribe(updated => {
                if (updated) {
                    this.contracts.update(list => list.map(x => x.id === c.id ? updated : x));
                }
                done++;
                if (done === targets.length) {
                    this.toast.success('Toplu Dönem Faturası Kesildi', `${targets.length} aktif sözleşme için toplam ₺${total.toLocaleString('tr-TR')} faturalandırıldı.`);
                }
            });
        });
    }

    issueInvoice(c: CustomerContract): void {
        this.contractService.issuePeriodInvoice(c.id).subscribe(updated => {
            if (updated) {
                this.contracts.update(list => list.map(x => x.id === c.id ? updated : x));
                this.toast.success('Dönem Faturası Kesildi', `${c.contractNo} için ₺${c.amountPerPeriod.toLocaleString('tr-TR')} fatura oluşturuldu.`);
            }
        });
    }

    renew(c: CustomerContract): void {
        this.contractService.renewOneYear(c.id).subscribe(updated => {
            if (updated) {
                this.contracts.update(list => list.map(x => x.id === c.id ? updated : x));
                this.toast.success('Sözleşme Yenilendi', `${c.contractNo} yeni bitiş: ${updated.endDate}`);
            }
        });
    }

    save(): void {
        if (!this.draft.title.trim() || !this.draft.cariName.trim()) {
            this.toast.warning('Eksik Bilgi', 'Sözleşme başlığı ve cari adını girin.');
            return;
        }
        this.contractService.create({ ...this.draft }).subscribe(created => {
            this.contracts.update(list => [created, ...list]);
            this.showModal.set(false);
            this.draft.title = '';
            this.draft.cariName = '';
            this.toast.success('Sözleşme Eklendi', `${created.contractNo} aktif edildi.`);
        });
    }

    exportCsv(): void {
        const headers = ['Sözleşme No', 'Başlık', 'Cari Hesap', 'Periyot', 'Tutar (₺)', 'Başlangıç', 'Bitiş', 'Son Fatura', 'Durum'];
        const rows = this.filteredContracts().map(c => [
            c.contractNo, c.title, c.cariName, this.cycleLabel(c.billingCycle), c.amountPerPeriod,
            c.startDate, c.endDate, c.lastInvoicedDate || '', this.statusLabel(c.status)
        ]);
        const csv = '\uFEFF' + [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
        const blob = new Blob([sanitizeCsvDocument(csv)], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `sozlesmeler-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        this.toast.success('CSV İndirildi', 'Sözleşme listesi dışa aktarıldı.');
    }

    cycleLabel(c: BillingCycle): string {
        return c === 'Monthly' ? 'Aylık' : c === 'Quarterly' ? '3 Aylık' : 'Yıllık';
    }

    statusLabel(s: ContractStatus): string {
        return s === 'Active' ? 'Aktif' : s === 'ExpiringSoon' ? 'Yenileme Yakın' : s === 'Renewed' ? 'Yenilendi' : 'Süresi Doldu';
    }

    statusBadge(s: ContractStatus): string {
        return s === 'Active' || s === 'Renewed' ? 'badge-success' : s === 'ExpiringSoon' ? 'badge-warning' : 'badge-danger';
    }
}
