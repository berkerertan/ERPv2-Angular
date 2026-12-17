import { sanitizeCsvDocument } from '../../core/security/security.util';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
    PayoutStatus,
    SalesCommissionService,
    SalesRepQuota,
    computeCommission
} from '../../core/services/sales-commission.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
    selector: 'app-sales-commission',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Saha Satış (Plasiyer) &amp; Prim Takibi<span class="curly">{{ '{' }}{{ reps().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">Bölge kotaları, kademeli prim çarpanı (%100 / %120+) ve tahsilata bağlı net prim hakediş yönetimi</p>
        </div>
        <div class="erp-actions">
          @if (accruedCount() > 0) {
          <button type="button" class="btn btn-secondary" (click)="bulkApproveAccrued()">
            <span class="material-icons-outlined">done_all</span>
            <span>Tahakkukları Onayla ({{ accruedCount() }})</span>
          </button>
          }
          <button type="button" class="btn btn-secondary" (click)="exportCsv()">
            <span class="material-icons-outlined">download</span>
            <span>CSV Dışa Aktar</span>
          </button>
          <button type="button" class="btn btn-secondary" (click)="copyPayrollSummary()">
            <span class="material-icons-outlined">content_copy</span>
            <span>Prim Bordrosu Kopyala</span>
          </button>
          <button type="button" class="btn btn-primary" (click)="showModal.set(true)">
            <span class="material-icons-outlined">add</span>
            <span>Yeni Plasiyer</span>
          </button>
        </div>
      </div>

      <!-- KPI Strip -->
      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-blue)">
          <span class="kpi-lbl">Toplam Faturalanan Satış</span>
          <strong class="kpi-num">₺{{ totalBilled().toLocaleString('tr-TR') }}</strong>
          <small>Kota gerçekleşme: %{{ avgAttainment() }}</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-green)">
          <span class="kpi-lbl">Tahsil Edilen Satış</span>
          <strong class="kpi-num">₺{{ totalCollected().toLocaleString('tr-TR') }}</strong>
          <small>Prim hakedişine esas tutar</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-lime)">
          <span class="kpi-lbl">Hak Edilen Toplam Prim</span>
          <strong class="kpi-num" style="color: var(--primary-400)">₺{{ totalEarned().toLocaleString('tr-TR', { minimumFractionDigits: 2 }) }}</strong>
          <small>Tahsilatı tamamlanan satışlardan</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-orange)">
          <span class="kpi-lbl">Tahsilat Bekleyen Prim</span>
          <strong class="kpi-num">₺{{ totalPending().toLocaleString('tr-TR', { minimumFractionDigits: 2 }) }}</strong>
          <small>Müşteri ödemesi sonrası serbest kalır</small>
        </div>
      </div>

      <!-- Filter Strip -->
      <div class="filter-strip">
        <div class="tab-pills">
          <button type="button" class="tab-pill" [class.active]="statusFilter() === 'ALL'" (click)="statusFilter.set('ALL')">Tümü ({{ reps().length }})</button>
          <button type="button" class="tab-pill" [class.active]="statusFilter() === 'Accrued'" (click)="statusFilter.set('Accrued')">Tahakkuk Etti</button>
          <button type="button" class="tab-pill" [class.active]="statusFilter() === 'Approved'" (click)="statusFilter.set('Approved')">Onaylandı</button>
          <button type="button" class="tab-pill" [class.active]="statusFilter() === 'Paid'" (click)="statusFilter.set('Paid')">Ödendi</button>
        </div>
        <input type="text" class="form-input search-input" placeholder="Plasiyer, kod veya bölge ara..." [ngModel]="search()" (ngModelChange)="search.set($event)" />
      </div>

      <!-- Table -->
      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Plasiyer &amp; Bölge</th>
                <th>Aylık Kota</th>
                <th>Gerçekleşme</th>
                <th>Tahsil Edilen</th>
                <th>Kademe / Oran</th>
                <th>Hak Edilen Prim</th>
                <th>Durum</th>
                <th style="text-align:right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              @for (item of filteredRows(); track item.rep.id) {
              <tr>
                <td>
                  <div class="doc-no">{{ item.rep.repCode }} · {{ item.rep.period }}</div>
                  <div class="strong-txt">{{ item.rep.fullName }}</div>
                  <div class="muted-txt">{{ item.rep.region }} · {{ item.rep.activeClients }} aktif bayi</div>
                </td>
                <td>₺{{ item.rep.monthlyQuota.toLocaleString('tr-TR') }}</td>
                <td>
                  <div class="strong-txt">₺{{ item.rep.billedSales.toLocaleString('tr-TR') }} (%{{ item.calc.attainmentPct }})</div>
                  <div class="prog-track"><div class="prog-fill" [style.width.%]="min100(item.calc.attainmentPct)"></div></div>
                </td>
                <td class="strong-txt">₺{{ item.rep.collectedSales.toLocaleString('tr-TR') }}</td>
                <td>
                  <span class="pill-chip">%{{ item.calc.effectiveRatePct }}</span>
                  <div class="muted-txt" style="margin-top:3px;">{{ item.calc.tierLabel }}</div>
                </td>
                <td>
                  <div class="strong-txt" style="color: var(--primary-400)">₺{{ item.calc.earnedCommission.toLocaleString('tr-TR', { minimumFractionDigits: 2 }) }}</div>
                  @if (item.calc.pendingCollectionCommission > 0) {
                    <div class="muted-txt">+₺{{ item.calc.pendingCollectionCommission.toLocaleString('tr-TR', { minimumFractionDigits: 2 }) }} bekleyen</div>
                  }
                </td>
                <td><span class="badge" [ngClass]="statusBadge(item.rep.status)">{{ statusLabel(item.rep.status) }}</span></td>
                <td style="text-align:right">
                  <div class="row-actions">
                    @if (item.rep.collectedSales < item.rep.billedSales) {
                      <button type="button" class="btn btn-secondary btn-sm" (click)="openCollectModal(item.rep)">Tahsilat İşle</button>
                    }
                    @if (item.rep.status === 'Accrued') {
                      <button type="button" class="btn btn-secondary btn-sm" (click)="advance(item.rep, 'Approved')">Onayla</button>
                    } @else if (item.rep.status === 'Approved') {
                      <button type="button" class="btn btn-primary btn-sm" (click)="advance(item.rep, 'Paid')">Ödendi</button>
                    } @else {
                      <span class="muted-txt">Ödendi</span>
                    }
                  </div>
                </td>
              </tr>
              } @empty {
              <tr><td colspan="8" class="muted-txt" style="text-align:center; padding:24px;">Filtreye uyan plasiyer kaydı bulunamadı.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <!-- New Sales Rep Modal -->
      @if (showModal()) {
      <div class="overlay" (click)="showModal.set(false)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <h3>Yeni Plasiyer &amp; Kota Tanımı</h3>
          <button type="button" class="act-btn" (click)="showModal.set(false)"><span class="material-icons-outlined">close</span></button>
        </div>
        <div class="form-grid">
          <div class="form-group"><label class="form-label">Ad Soyad</label><input class="form-input" [(ngModel)]="draft.fullName" /></div>
          <div class="form-group"><label class="form-label">Bölge</label><input class="form-input" [(ngModel)]="draft.region" placeholder="Marmara / Ege" /></div>
          <div class="form-group"><label class="form-label">Dönem (YYYY-AA)</label><input class="form-input" [(ngModel)]="draft.period" /></div>
          <div class="form-group"><label class="form-label">Baz Prim Oranı (%)</label><input type="number" step="0.25" min="0.1" class="form-input" [(ngModel)]="draft.baseRatePct" /></div>
          <div class="form-group"><label class="form-label">Aylık Satış Kotası (₺)</label><input type="number" min="1000" class="form-input" [(ngModel)]="draft.monthlyQuota" /></div>
          <div class="form-group"><label class="form-label">Faturalanan Satış (₺)</label><input type="number" min="0" class="form-input" [(ngModel)]="draft.billedSales" /></div>
          <div class="form-group"><label class="form-label">Tahsil Edilen Satış (₺)</label><input type="number" min="0" class="form-input" [(ngModel)]="draft.collectedSales" /></div>
          <div class="form-group"><label class="form-label">Aktif Cari Sayısı</label><input type="number" min="0" class="form-input" [(ngModel)]="draft.activeClients" /></div>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="showModal.set(false)">İptal</button>
          <button type="button" class="btn btn-primary" (click)="save()">Kaydet</button>
        </div>
      </div>
      }

      <!-- Collection Modal -->
      @if (collectTarget(); as ct) {
      <div class="overlay" (click)="collectTarget.set(null)"></div>
      <div class="modal erp-modal" style="width:480px">
        <div class="modal-head">
          <h3>Müşteri Tahsilatı İşle — {{ ct.fullName }}</h3>
          <button type="button" class="act-btn" (click)="collectTarget.set(null)"><span class="material-icons-outlined">close</span></button>
        </div>
        <p class="muted-txt" style="margin-bottom:14px">
          Faturalanan: ₺{{ ct.billedSales.toLocaleString('tr-TR') }} · Tahsil Edilen: ₺{{ ct.collectedSales.toLocaleString('tr-TR') }} ·
          Açık Bakiye: ₺{{ (ct.billedSales - ct.collectedSales).toLocaleString('tr-TR') }}
        </p>
        <div class="form-group">
          <label class="form-label">Yeni Tahsilat Tutarı (₺)</label>
          <input type="number" min="1" class="form-input" [(ngModel)]="collectAmount" />
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="collectTarget.set(null)">İptal</button>
          <button type="button" class="btn btn-primary" (click)="saveCollection()">Tahsilatı İşle</button>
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
      .tab-pill { padding: 7px 14px; border-radius: 999px; font-size: 0.8rem; color: var(--text-secondary); font-weight: 500; }
      .tab-pill.active { background: var(--bg-hover); color: var(--text-primary); font-weight: 600; }
      .search-input { width: 250px; max-width: 100%; border-radius: 999px; }
      .table-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; overflow: hidden; }
      .table-responsive { overflow-x: auto; }
      .doc-no { font-weight: 700; color: var(--primary-400); font-size: 0.76rem; }
      .strong-txt { color: var(--text-primary); font-weight: 600; font-size: 0.85rem; }
      .muted-txt { color: var(--text-muted); font-size: 0.74rem; }
      .pill-chip { padding: 3px 10px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); font-size: 0.76rem; color: var(--text-primary); font-weight: 600; }
      .prog-track { height: 6px; border-radius: 999px; background: var(--bg-elevated); margin-top: 5px; width: 120px; overflow: hidden; }
      .prog-fill { height: 100%; border-radius: 999px; background: var(--cat-lime); }
      .row-actions { display: inline-flex; gap: 6px; align-items: center; flex-wrap: wrap; justify-content: flex-end; }
      .act-btn { width: 32px; height: 32px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-secondary); display: inline-flex; align-items: center; justify-content: center; }
      .erp-modal { width: 620px; max-width: 94vw; border-radius: 26px; padding: 24px; }
      .modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
      .form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
      .modal-foot { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
      @media (max-width: 900px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } .form-grid { grid-template-columns: 1fr; } }
    `]
})
export class SalesCommissionComponent implements OnInit {
    private srv = inject(SalesCommissionService);
    private toast = inject(ToastService);

    reps = signal<SalesRepQuota[]>([]);
    statusFilter = signal<'ALL' | PayoutStatus>('ALL');
    search = signal('');
    showModal = signal(false);
    collectTarget = signal<SalesRepQuota | null>(null);
    collectAmount = 50000;

    draft = {
        fullName: '',
        region: 'Marmara Bölgesi',
        period: new Date().toISOString().slice(0, 7),
        monthlyQuota: 750000,
        billedSales: 600000,
        collectedSales: 540000,
        baseRatePct: 2.0,
        activeClients: 18
    };

    readonly rows = computed(() => this.reps().map(rep => ({ rep, calc: computeCommission(rep) })));
    readonly filteredRows = computed(() => {
        const st = this.statusFilter();
        const q = this.search().trim().toLowerCase();
        return this.rows().filter(x =>
            (st === 'ALL' || x.rep.status === st) &&
            (!q || x.rep.fullName.toLowerCase().includes(q) || x.rep.repCode.toLowerCase().includes(q) || x.rep.region.toLowerCase().includes(q))
        );
    });
    readonly accruedCount = computed(() => this.reps().filter(r => r.status === 'Accrued').length);
    readonly totalBilled = computed(() => this.reps().reduce((s, r) => s + r.billedSales, 0));
    readonly totalCollected = computed(() => this.reps().reduce((s, r) => s + r.collectedSales, 0));
    readonly totalEarned = computed(() => this.rows().reduce((s, x) => s + x.calc.earnedCommission, 0));
    readonly totalPending = computed(() => this.rows().reduce((s, x) => s + x.calc.pendingCollectionCommission, 0));
    readonly avgAttainment = computed(() => {
        const quota = this.reps().reduce((s, r) => s + r.monthlyQuota, 0);
        return quota > 0 ? Math.round((this.totalBilled() / quota) * 100) : 0;
    });

    ngOnInit(): void {
        this.srv.getAll().subscribe(list => this.reps.set(list));
    }

    min100(pct: number): number {
        return Math.min(100, Math.max(0, pct));
    }

    openCollectModal(rep: SalesRepQuota): void {
        this.collectAmount = Math.max(1000, rep.billedSales - rep.collectedSales);
        this.collectTarget.set(rep);
    }

    saveCollection(): void {
        const target = this.collectTarget();
        if (!target || this.collectAmount <= 0) return;
        this.srv.recordCollection(target.id, this.collectAmount).subscribe(updated => {
            if (updated) {
                this.reps.update(list => list.map(r => r.id === target.id ? updated : r));
                this.collectTarget.set(null);
                const calc = computeCommission(updated);
                this.toast.success('Tahsilat İşlendi', `${target.fullName} yeni hak edilen prim: ₺${calc.earnedCommission.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}`);
            }
        });
    }

    bulkApproveAccrued(): void {
        const targets = this.reps().filter(r => r.status === 'Accrued');
        if (!targets.length) return;
        let done = 0;
        targets.forEach(rep => {
            this.srv.updateStatus(rep.id, 'Approved').subscribe(updated => {
                if (updated) {
                    this.reps.update(list => list.map(r => r.id === rep.id ? updated : r));
                }
                done++;
                if (done === targets.length) {
                    this.toast.success('Toplu Prim Onayı', `${targets.length} plasiyerin tahakkuku onaylandı.`);
                }
            });
        });
    }

    advance(rep: SalesRepQuota, status: PayoutStatus): void {
        this.srv.updateStatus(rep.id, status).subscribe(updated => {
            if (!updated) return;
            this.reps.update(list => list.map(r => r.id === rep.id ? updated : r));
            this.toast.success('Prim Durumu Güncellendi', `${rep.fullName} → ${this.statusLabel(status)}`);
        });
    }

    save(): void {
        if (!this.draft.fullName.trim() || this.draft.monthlyQuota <= 0) {
            this.toast.warning('Eksik Bilgi', 'Plasiyer adı ve aylık kotasını girin.');
            return;
        }
        this.srv.addRep({ ...this.draft, fullName: this.draft.fullName.trim() }).subscribe(created => {
            this.reps.update(list => [created, ...list]);
            this.showModal.set(false);
            this.draft.fullName = '';
            this.toast.success('Plasiyer Eklendi', `${created.repCode} — ${created.fullName}`);
        });
    }

    exportCsv(): void {
        const headers = ['Kod', 'Ad Soyad', 'Bölge', 'Dönem', 'Kota (₺)', 'Faturalanan (₺)', 'Tahsil Edilen (₺)', 'Gerçekleşme (%)', 'Oran (%)', 'Hak Edilen Prim (₺)', 'Durum'];
        const rows = this.filteredRows().map(x => [
            x.rep.repCode, x.rep.fullName, x.rep.region, x.rep.period, x.rep.monthlyQuota,
            x.rep.billedSales, x.rep.collectedSales, x.calc.attainmentPct, x.calc.effectiveRatePct,
            x.calc.earnedCommission, this.statusLabel(x.rep.status)
        ]);
        const csv = '\uFEFF' + [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
        const blob = new Blob([sanitizeCsvDocument(csv)], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `plasiyer-prim-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        this.toast.success('CSV İndirildi', 'Plasiyer prim bordrosu CSV olarak indirildi.');
    }

    copyPayrollSummary(): void {
        const lines = [
            'MULTIFO PLASİYER PRİM HAKEDİŞ BORDROSU',
            ...this.rows().map(x =>
                `• ${x.rep.repCode} ${x.rep.fullName} (${x.rep.region}): Kota %${x.calc.attainmentPct} | Oran %${x.calc.effectiveRatePct} | Hak Edilen: ₺${x.calc.earnedCommission.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} [${this.statusLabel(x.rep.status)}]`
            ),
            `Toplam Hak Edilen Prim: ₺${this.totalEarned().toLocaleString('tr-TR', { minimumFractionDigits: 2 })}`
        ];
        navigator.clipboard?.writeText(lines.join('\n')).then(() =>
            this.toast.success('Kopyalandı', 'Plasiyer prim bordrosu panoya kopyalandı.')
        );
    }

    statusLabel(s: PayoutStatus): string {
        return s === 'Paid' ? 'Ödendi' : s === 'Approved' ? 'Onaylandı' : 'Tahakkuk Etti';
    }

    statusBadge(s: PayoutStatus): string {
        return s === 'Paid' ? 'badge-success' : s === 'Approved' ? 'badge-info' : 'badge-warning';
    }
}
