import { sanitizeCsvDocument } from '../../core/security/security.util';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
    PosSettlementBatch,
    PosSettlementService,
    PosSettlementStatus,
    calculatePosNet
} from '../../core/services/pos-settlement.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
    selector: 'app-pos-settlement',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">POS Valör &amp; Banka Komisyon Takibi<span class="curly">{{ '{' }}{{ batches().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">Kredi kartı blokaj günleri, taksit komisyon kesintileri ve bugün hesaba geçecek net POS tutarları</p>
        </div>
        <div class="erp-actions">
          @if (dueTodayCount() > 0) {
          <button type="button" class="btn btn-secondary" (click)="bulkSettleDueToday()">
            <span class="material-icons-outlined">done_all</span>
            <span>Bugün Valörlüleri İşle ({{ dueTodayCount() }})</span>
          </button>
          }
          <button type="button" class="btn btn-secondary" (click)="exportCsv()">
            <span class="material-icons-outlined">download</span>
            <span>CSV Dışa Aktar</span>
          </button>
          <button type="button" class="btn btn-primary" (click)="showModal.set(true)">
            <span class="material-icons-outlined">add</span>
            <span>Yeni POS Gün Sonu</span>
          </button>
        </div>
      </div>

      <!-- KPI Strip -->
      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-lime)">
          <span class="kpi-lbl">Bugün Hesaba Geçecek</span>
          <strong class="kpi-num" style="color: var(--primary-400)">₺{{ dueTodayNet().toLocaleString('tr-TR', { minimumFractionDigits: 2 }) }}</strong>
          <small>{{ dueTodayCount() }} gün sonu partisi</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-orange)">
          <span class="kpi-lbl">Blokajda Bekleyen (Net)</span>
          <strong class="kpi-num">₺{{ blockedNet().toLocaleString('tr-TR', { minimumFractionDigits: 2 }) }}</strong>
          <small>İleri valörlü taksitli çekimler</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-green)">
          <span class="kpi-lbl">Hesaba Geçen Toplam</span>
          <strong class="kpi-num">₺{{ settledNet().toLocaleString('tr-TR', { minimumFractionDigits: 2 }) }}</strong>
          <small>Banka ile mutabık</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-red)">
          <span class="kpi-lbl">Toplam Banka Komisyonu</span>
          <strong class="kpi-num">₺{{ totalCommission().toLocaleString('tr-TR', { minimumFractionDigits: 2 }) }}</strong>
          <small>Ort. kesinti oranı: %{{ avgCommissionRate() }}</small>
        </div>
      </div>

      <!-- Filter Bar -->
      <div class="filter-strip">
        <div class="tab-pills">
          <button type="button" class="tab-pill" [class.active]="statusFilter() === 'ALL'" (click)="statusFilter.set('ALL')">Tümü</button>
          <button type="button" class="tab-pill" [class.active]="statusFilter() === 'DueToday'" (click)="statusFilter.set('DueToday')">Bugün Valörlü ({{ dueTodayCount() }})</button>
          <button type="button" class="tab-pill" [class.active]="statusFilter() === 'Blocked'" (click)="statusFilter.set('Blocked')">Blokajda</button>
          <button type="button" class="tab-pill" [class.active]="statusFilter() === 'Settled'" (click)="statusFilter.set('Settled')">Hesaba Geçti</button>
        </div>
        <div class="filter-right">
          <input type="text" class="form-input search-input" placeholder="Parti, terminal veya not ara..." [ngModel]="search()" (ngModelChange)="search.set($event)" />
          <select class="form-input bank-select" [ngModel]="bankFilter()" (ngModelChange)="bankFilter.set($event)">
            <option value="">Tüm Bankalar</option>
            @for (bank of banks(); track bank) {
              <option [value]="bank">{{ bank }}</option>
            }
          </select>
        </div>
      </div>

      <!-- Bank Commission Breakdown -->
      @if (bankSummary().length > 0) {
      <div class="bank-strip">
        @for (bs of bankSummary(); track bs.bank) {
        <div class="bank-chip">
          <span class="strong-txt">{{ bs.bank }}</span>
          <span class="muted-txt">Net: ₺{{ bs.net.toLocaleString('tr-TR', { maximumFractionDigits: 0 }) }} · Ort. Komisyon: %{{ bs.avgRate }}</span>
        </div>
        }
      </div>
      }

      <!-- Table -->
      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Parti No</th>
                <th>Banka &amp; Terminal</th>
                <th>İşlem / Valör Tarihi</th>
                <th>Taksit</th>
                <th>Brüt Tutar</th>
                <th>Komisyon</th>
                <th>Net Geçecek</th>
                <th>Durum</th>
                <th style="text-align:right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              @for (row of filtered(); track row.id) {
              <tr>
                <td class="doc-no">{{ row.batchNo }}</td>
                <td>
                  <div class="strong-txt">{{ row.bankName }}</div>
                  <div class="muted-txt">{{ row.terminalNo }}{{ row.notes ? ' · ' + row.notes : '' }}</div>
                </td>
                <td>
                  <div class="strong-txt">{{ row.valueDate }}</div>
                  <div class="muted-txt">İşlem: {{ row.txDate }}</div>
                </td>
                <td><span class="pill-chip">{{ row.installments === 1 ? 'Tek Çekim' : row.installments + ' Taksit' }}</span></td>
                <td>₺{{ row.grossAmount.toLocaleString('tr-TR', { minimumFractionDigits: 2 }) }}</td>
                <td class="muted-txt">
                  %{{ row.commissionRate }} · ₺{{ row.commissionAmount.toLocaleString('tr-TR', { minimumFractionDigits: 2 }) }}
                </td>
                <td class="strong-txt" style="color: var(--primary-400)">₺{{ row.netAmount.toLocaleString('tr-TR', { minimumFractionDigits: 2 }) }}</td>
                <td><span class="badge" [ngClass]="statusBadge(row.status)">{{ statusLabel(row.status) }}</span></td>
                <td style="text-align:right">
                  @if (row.status !== 'Settled') {
                  <button type="button" class="btn btn-primary btn-sm" (click)="settle(row)">
                    Hesaba Geçti
                  </button>
                  } @else {
                  <span class="muted-txt">Mutabık</span>
                  }
                </td>
              </tr>
              } @empty {
              <tr>
                <td colspan="9" class="muted-txt" style="text-align:center; padding: 24px;">Filtreye uygun POS gün sonu kaydı bulunmuyor.</td>
              </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <!-- New POS Batch Modal -->
      @if (showModal()) {
      <div class="overlay" (click)="showModal.set(false)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <h3>Yeni POS Gün Sonu Kaydı</h3>
          <button type="button" class="act-btn" (click)="showModal.set(false)"><span class="material-icons-outlined">close</span></button>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Banka</label>
            <select class="form-input" [(ngModel)]="draft.bankName">
              <option value="Garanti BBVA">Garanti BBVA</option>
              <option value="İş Bankası">İş Bankası</option>
              <option value="Akbank">Akbank</option>
              <option value="Yapı Kredi">Yapı Kredi</option>
              <option value="QNB Finansbank">QNB Finansbank</option>
              <option value="Ziraat Bankası">Ziraat Bankası</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">Terminal No</label><input class="form-input" [(ngModel)]="draft.terminalNo" placeholder="GBB-00142" /></div>
          <div class="form-group"><label class="form-label">İşlem Tarihi</label><input type="date" class="form-input" [(ngModel)]="draft.txDate" /></div>
          <div class="form-group"><label class="form-label">Valör (Hesaba Geçiş) Tarihi</label><input type="date" class="form-input" [(ngModel)]="draft.valueDate" /></div>
          <div class="form-group">
            <label class="form-label">Taksit Sayısı</label>
            <select class="form-input" [(ngModel)]="draft.installments" (ngModelChange)="applyDefaultCommission($event)">
              <option [ngValue]="1">Tek Çekim</option>
              <option [ngValue]="2">2 Taksit</option>
              <option [ngValue]="3">3 Taksit</option>
              <option [ngValue]="6">6 Taksit</option>
              <option [ngValue]="9">9 Taksit</option>
              <option [ngValue]="12">12 Taksit</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">Brüt POS Cirosu (₺)</label><input type="number" min="1" step="0.01" class="form-input" [(ngModel)]="draft.grossAmount" /></div>
          <div class="form-group"><label class="form-label">Banka Komisyon Oranı (%)</label><input type="number" min="0" max="50" step="0.05" class="form-input" [(ngModel)]="draft.commissionRate" /></div>
          <div class="form-group"><label class="form-label">Not</label><input class="form-input" [(ngModel)]="draft.notes" placeholder="Mağaza / Sanal POS" /></div>
        </div>
        <div class="preview-strip">
          <span>Komisyon Kesintisi: <strong>₺{{ draftPreview().commissionAmount.toLocaleString('tr-TR', { minimumFractionDigits: 2 }) }}</strong></span>
          <span>Net Hesaba Geçecek: <strong style="color: var(--primary-400)">₺{{ draftPreview().netAmount.toLocaleString('tr-TR', { minimumFractionDigits: 2 }) }}</strong></span>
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
      .erp-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
      .kpi-strip { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
      .kpi-box { background: var(--bg-card); border: 1px solid var(--border-color); border-top: 3px solid var(--accent); border-radius: 20px; padding: 16px 18px; display: flex; flex-direction: column; gap: 4px; }
      .kpi-lbl { font-size: 0.76rem; color: var(--text-muted); }
      .kpi-num { font-size: 1.42rem; font-weight: 700; color: var(--text-primary); }
      .kpi-box small { font-size: 0.72rem; color: var(--text-secondary); }
      .filter-strip { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; }
      .filter-right { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
      .search-input { width: 220px; border-radius: 999px; }
      .bank-strip { display: flex; gap: 10px; flex-wrap: wrap; }
      .bank-chip { display: flex; flex-direction: column; gap: 2px; padding: 10px 14px; border-radius: 16px; background: var(--bg-card); border: 1px solid var(--border-color); }
      .tab-pills { display: inline-flex; padding: 4px; border-radius: 999px; background: var(--bg-card); border: 1px solid var(--border-color); flex-wrap: wrap; }
      .tab-pill { padding: 7px 14px; border-radius: 999px; font-size: 0.8rem; color: var(--text-secondary); font-weight: 500; }
      .tab-pill.active { background: var(--bg-hover); color: var(--text-primary); font-weight: 600; }
      .bank-select { width: auto; min-width: 190px; border-radius: 999px; }
      .table-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; overflow: hidden; }
      .table-responsive { overflow-x: auto; }
      .doc-no { font-weight: 700; color: var(--primary-400); font-size: 0.83rem; }
      .strong-txt { color: var(--text-primary); font-weight: 600; font-size: 0.85rem; }
      .muted-txt { color: var(--text-muted); font-size: 0.74rem; }
      .pill-chip { padding: 3px 10px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); font-size: 0.76rem; color: var(--text-primary); }
      .act-btn { width: 32px; height: 32px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-secondary); display: inline-flex; align-items: center; justify-content: center; }
      .erp-modal { width: 620px; max-width: 94vw; border-radius: 26px; padding: 24px; }
      .modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
      .form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
      .preview-strip { margin-top: 14px; padding: 12px 14px; border-radius: 14px; background: var(--bg-elevated); border: 1px solid rgba(var(--primary-rgb), 0.3); display: flex; justify-content: space-between; flex-wrap: wrap; gap: 10px; font-size: 0.82rem; color: var(--text-secondary); }
      .preview-strip strong { color: var(--text-primary); }
      .modal-foot { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
      @media (max-width: 900px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } .form-grid { grid-template-columns: 1fr; } }
    `]
})
export class PosSettlementComponent implements OnInit {
    private srv = inject(PosSettlementService);
    private toast = inject(ToastService);

    batches = signal<PosSettlementBatch[]>([]);
    statusFilter = signal<'ALL' | PosSettlementStatus>('ALL');
    bankFilter = signal('');
    search = signal('');
    showModal = signal(false);

    draft = {
        bankName: 'Garanti BBVA',
        terminalNo: 'GBB-00142',
        txDate: new Date().toISOString().split('T')[0],
        valueDate: new Date(Date.now() + 86400000).toISOString().split('T')[0],
        installments: 1,
        grossAmount: 25000,
        commissionRate: 1.85,
        notes: ''
    };

    readonly banks = computed(() => Array.from(new Set(this.batches().map(b => b.bankName))).sort());
    readonly bankSummary = computed(() => {
        const map = new Map<string, { gross: number; comm: number; net: number }>();
        for (const b of this.batches()) {
            const cur = map.get(b.bankName) ?? { gross: 0, comm: 0, net: 0 };
            cur.gross += b.grossAmount;
            cur.comm += b.commissionAmount;
            cur.net += b.netAmount;
            map.set(b.bankName, cur);
        }
        return Array.from(map.entries()).map(([bank, v]) => ({
            bank,
            net: v.net,
            avgRate: v.gross > 0 ? ((v.comm / v.gross) * 100).toFixed(2) : '0.00'
        }));
    });
    readonly filtered = computed(() => {
        const st = this.statusFilter();
        const bank = this.bankFilter();
        const q = this.search().trim().toLowerCase();
        return this.batches().filter(b =>
            (st === 'ALL' || b.status === st) &&
            (!bank || b.bankName === bank) &&
            (!q || b.batchNo.toLowerCase().includes(q) || b.bankName.toLowerCase().includes(q) || b.terminalNo.toLowerCase().includes(q) || (b.notes || '').toLowerCase().includes(q))
        );
    });
    readonly dueTodayCount = computed(() => this.batches().filter(b => b.status === 'DueToday').length);
    readonly dueTodayNet = computed(() => this.batches().filter(b => b.status === 'DueToday').reduce((s, b) => s + b.netAmount, 0));
    readonly blockedNet = computed(() => this.batches().filter(b => b.status === 'Blocked').reduce((s, b) => s + b.netAmount, 0));
    readonly settledNet = computed(() => this.batches().filter(b => b.status === 'Settled').reduce((s, b) => s + b.netAmount, 0));
    readonly totalCommission = computed(() => this.batches().reduce((s, b) => s + b.commissionAmount, 0));
    readonly avgCommissionRate = computed(() => {
        const gross = this.batches().reduce((s, b) => s + b.grossAmount, 0);
        return gross > 0 ? ((this.totalCommission() / gross) * 100).toFixed(2) : '0.00';
    });

    ngOnInit(): void {
        this.srv.getAll().subscribe(rows => this.batches.set(rows));
    }

    draftPreview() {
        return calculatePosNet(this.draft.grossAmount, this.draft.commissionRate);
    }

    applyDefaultCommission(installments: number): void {
        const rates: Record<number, number> = { 1: 1.85, 2: 3.1, 3: 4.2, 6: 7.9, 9: 11.5, 12: 14.8 };
        if (rates[installments] != null) this.draft.commissionRate = rates[installments];
    }

    save(): void {
        if (!this.draft.bankName || this.draft.grossAmount <= 0 || !this.draft.valueDate) {
            this.toast.warning('Eksik Bilgi', 'Banka, brüt tutar ve valör tarihini girin.');
            return;
        }
        this.srv.create({ ...this.draft, terminalNo: this.draft.terminalNo.trim() || 'POS-01' }).subscribe(created => {
            this.batches.update(list => [created, ...list]);
            this.showModal.set(false);
            this.toast.success('POS Gün Sonu Eklendi', `${created.batchNo} · Net ₺${created.netAmount.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}`);
        });
    }

    bulkSettleDueToday(): void {
        const targets = this.batches().filter(b => b.status === 'DueToday');
        if (!targets.length) return;
        let done = 0;
        let netSum = 0;
        targets.forEach(row => {
            netSum += row.netAmount;
            this.srv.markSettled(row.id).subscribe(updated => {
                if (updated) {
                    this.batches.update(list => list.map(x => x.id === row.id ? updated : x));
                }
                done++;
                if (done === targets.length) {
                    this.toast.success('Valör Toplu Mutabık', `${targets.length} parti (₺${netSum.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}) hesaba işlendi.`);
                }
            });
        });
    }

    settle(row: PosSettlementBatch): void {
        this.srv.markSettled(row.id).subscribe(updated => {
            if (!updated) return;
            this.batches.update(list => list.map(x => x.id === row.id ? updated : x));
            this.toast.success('Hesaba Geçti', `${row.batchNo} (${row.bankName}) banka hesabına işlendi.`);
        });
    }

    exportCsv(): void {
        const header = 'PartiNo;Banka;Terminal;IslemTarihi;ValorTarihi;Taksit;Brut;KomisyonOran;KomisyonTutar;Net;Durum';
        const lines = this.filtered().map(r =>
            `${r.batchNo};${r.bankName};${r.terminalNo};${r.txDate};${r.valueDate};${r.installments};${r.grossAmount};${r.commissionRate};${r.commissionAmount};${r.netAmount};${this.statusLabel(r.status)}`
        );
        const blob = new Blob([sanitizeCsvDocument([header, ...lines].join('\n'))], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `stoknet-pos-valor-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        this.toast.success('CSV İndirildi', `${this.filtered().length} POS partisi dışa aktarıldı.`);
    }

    statusLabel(s: PosSettlementStatus): string {
        return s === 'Settled' ? 'Hesaba Geçti' : s === 'DueToday' ? 'Bugün Valörlü' : 'Blokajda';
    }

    statusBadge(s: PosSettlementStatus): string {
        return s === 'Settled' ? 'badge-success' : s === 'DueToday' ? 'badge-primary' : 'badge-warning';
    }
}
