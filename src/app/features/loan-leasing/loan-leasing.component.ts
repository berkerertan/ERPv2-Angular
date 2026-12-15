import { sanitizeCsvDocument } from '../../core/security/security.util';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
    FacilityKind,
    LoanFacility,
    LoanLeasingService,
    calculateAnnuityPayment,
    loanSummaryMetrics
} from '../../core/services/loan-leasing.service';
import { ToastService } from '../../core/services/toast.service';

interface AmortizationRow {
    installmentNo: number;
    paid: boolean;
    payment: number;
    principalPart: number;
    interestPart: number;
    remainingPrincipal: number;
}

@Component({
    selector: 'app-loan-leasing',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Banka Kredi &amp; Leasing Takibi<span class="curly">{{ '{' }}{{ loans().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">Ticari kredi taksit planları, finansal kiralama (leasing) ödemeleri, faiz yükü ve amortisman tablosu</p>
        </div>
        <div class="erp-actions">
          <button type="button" class="btn btn-secondary" (click)="exportCsv()">
            <span class="material-icons-outlined">download</span>
            <span>CSV Dışa Aktar</span>
          </button>
          <button type="button" class="btn btn-primary" (click)="showModal.set(true)">
            <span class="material-icons-outlined">add</span>
            <span>Yeni Kredi / Leasing</span>
          </button>
        </div>
      </div>

      <!-- KPI Strip -->
      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-red)">
          <span class="kpi-lbl">Toplam Kalan Ödeme Yükü</span>
          <strong class="kpi-num">₺{{ totalRemainingPayable().toLocaleString('tr-TR', { maximumFractionDigits: 0 }) }}</strong>
          <small>Anapara + kalan faiz toplamı</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-orange)">
          <span class="kpi-lbl">Aylık Toplam Taksit</span>
          <strong class="kpi-num" style="color: var(--primary-400)">₺{{ monthlyBurden().toLocaleString('tr-TR', { maximumFractionDigits: 0 }) }}</strong>
          <small>Aktif kredilerin aylık nakit çıkışı</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-purple)">
          <span class="kpi-lbl">Toplam Faiz Maliyeti</span>
          <strong class="kpi-num">₺{{ totalInterest().toLocaleString('tr-TR', { maximumFractionDigits: 0 }) }}</strong>
          <small>Tüm vade boyunca finansman gideri</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-green)">
          <span class="kpi-lbl">Aktif Kredi / Leasing</span>
          <strong class="kpi-num">{{ activeCount() }}</strong>
          <small>Devam eden geri ödeme planı</small>
        </div>
      </div>

      <!-- Filter Strip -->
      <div class="filter-strip">
        <div class="tab-pills">
          <button type="button" class="tab-pill" [class.active]="kindFilter() === 'ALL'" (click)="kindFilter.set('ALL')">Tümü ({{ loans().length }})</button>
          <button type="button" class="tab-pill" [class.active]="kindFilter() === 'CommercialLoan'" (click)="kindFilter.set('CommercialLoan')">Ticari Kredi</button>
          <button type="button" class="tab-pill" [class.active]="kindFilter() === 'Leasing'" (click)="kindFilter.set('Leasing')">Leasing</button>
          <button type="button" class="tab-pill" [class.active]="kindFilter() === 'CreditLine'" (click)="kindFilter.set('CreditLine')">Rotatif</button>
        </div>
        <input type="text" class="form-input search-input" placeholder="Kod, banka veya kredi adı ara..." [ngModel]="search()" (ngModelChange)="search.set($event)" />
      </div>

      <!-- Table -->
      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Kod &amp; Banka</th>
                <th>Tür</th>
                <th>Anapara / Faiz</th>
                <th>Taksit İlerlemesi</th>
                <th>Aylık Taksit</th>
                <th>Kalan Toplam</th>
                <th>Sonraki Vade</th>
                <th style="text-align:right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              @for (item of filteredRows(); track item.loan.id) {
              <tr>
                <td>
                  <div class="doc-no">{{ item.loan.code }} · {{ item.loan.bankName }}</div>
                  <div class="strong-txt">{{ item.loan.title }}</div>
                  @if (item.loan.notes) { <div class="muted-txt">{{ item.loan.notes }}</div> }
                </td>
                <td><span class="pill-chip">{{ kindLabel(item.loan.kind) }}</span></td>
                <td>
                  <div class="strong-txt">₺{{ item.loan.principalAmount.toLocaleString('tr-TR') }}</div>
                  <div class="muted-txt">Aylık %{{ item.loan.monthlyInterestRatePct }}</div>
                </td>
                <td>
                  <div class="strong-txt">{{ item.loan.paidInstallments }} / {{ item.loan.totalInstallments }} taksit (%{{ item.m.progressPct }})</div>
                  <div class="prog-track"><div class="prog-fill" [style.width.%]="item.m.progressPct"></div></div>
                </td>
                <td class="strong-txt" style="color: var(--primary-400)">₺{{ item.loan.monthlyInstallment.toLocaleString('tr-TR', { minimumFractionDigits: 2 }) }}</td>
                <td class="strong-txt">₺{{ item.m.remainingTotalPayable.toLocaleString('tr-TR', { maximumFractionDigits: 0 }) }}</td>
                <td class="muted-txt">{{ item.m.remainingInstallments > 0 ? item.loan.nextDueDate : 'Kapandı' }}</td>
                <td style="text-align:right">
                  <div class="row-actions">
                    <button type="button" class="btn btn-secondary btn-sm" (click)="scheduleTarget.set(item.loan)">Plan</button>
                    @if (item.m.remainingInstallments > 0) {
                      <button type="button" class="btn btn-primary btn-sm" (click)="payInstallment(item.loan)">
                        Taksit Öde
                      </button>
                    } @else {
                      <span class="badge badge-success">Tamamlandı</span>
                    }
                  </div>
                </td>
              </tr>
              } @empty {
              <tr><td colspan="8" class="muted-txt" style="text-align:center; padding:24px;">Filtreye uyan kredi/leasing planı bulunamadı.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <!-- Amortization Schedule Modal -->
      @if (scheduleTarget(); as st) {
      <div class="overlay" (click)="scheduleTarget.set(null)"></div>
      <div class="modal erp-modal" style="width:740px">
        <div class="modal-head">
          <h3>Amortisman &amp; Ödeme Planı — {{ st.code }} ({{ st.bankName }})</h3>
          <button type="button" class="act-btn" (click)="scheduleTarget.set(null)"><span class="material-icons-outlined">close</span></button>
        </div>
        <p class="muted-txt" style="margin-bottom:12px">{{ st.title }} · Anapara ₺{{ st.principalAmount.toLocaleString('tr-TR') }} · Aylık %{{ st.monthlyInterestRatePct }} · {{ st.totalInstallments }} Ay</p>
        <div class="sched-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>Taksit</th>
                <th>Taksit Tutarı</th>
                <th>Anapara</th>
                <th>Faiz</th>
                <th>Kalan Anapara</th>
                <th>Durum</th>
              </tr>
            </thead>
            <tbody>
              @for (row of buildAmortizationSchedule(st); track row.installmentNo) {
              <tr>
                <td class="strong-txt">#{{ row.installmentNo }}</td>
                <td class="strong-txt">₺{{ row.payment.toLocaleString('tr-TR', { minimumFractionDigits: 2 }) }}</td>
                <td>₺{{ row.principalPart.toLocaleString('tr-TR', { minimumFractionDigits: 2 }) }}</td>
                <td class="muted-txt">₺{{ row.interestPart.toLocaleString('tr-TR', { minimumFractionDigits: 2 }) }}</td>
                <td>₺{{ row.remainingPrincipal.toLocaleString('tr-TR', { minimumFractionDigits: 2 }) }}</td>
                <td><span class="badge" [ngClass]="row.paid ? 'badge-success' : 'badge-warning'">{{ row.paid ? 'Ödendi' : 'Bekliyor' }}</span></td>
              </tr>
              }
            </tbody>
          </table>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="scheduleTarget.set(null)">Kapat</button>
        </div>
      </div>
      }

      <!-- New Loan Modal -->
      @if (showModal()) {
      <div class="overlay" (click)="showModal.set(false)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <h3>Yeni Kredi / Leasing Planı</h3>
          <button type="button" class="act-btn" (click)="showModal.set(false)"><span class="material-icons-outlined">close</span></button>
        </div>
        <div class="form-grid">
          <div class="form-group"><label class="form-label">Banka / Kurum</label><input class="form-input" [(ngModel)]="draft.bankName" placeholder="Garanti BBVA" /></div>
          <div class="form-group">
            <label class="form-label">Finansman Türü</label>
            <select class="form-input" [(ngModel)]="draft.kind">
              <option value="CommercialLoan">Ticari Kredi</option>
              <option value="Leasing">Finansal Kiralama (Leasing)</option>
              <option value="CreditLine">Rotatif / Spot Kredi</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">Kredi / Ekipman Adı</label><input class="form-input" [(ngModel)]="draft.title" /></div>
          <div class="form-group"><label class="form-label">Anapara Tutarı (₺)</label><input type="number" min="1000" class="form-input" [(ngModel)]="draft.principalAmount" /></div>
          <div class="form-group"><label class="form-label">Aylık Faiz Oranı (%)</label><input type="number" step="0.05" min="0" class="form-input" [(ngModel)]="draft.monthlyInterestRatePct" /></div>
          <div class="form-group"><label class="form-label">Toplam Vade (Ay)</label><input type="number" min="1" max="120" class="form-input" [(ngModel)]="draft.totalInstallments" /></div>
          <div class="form-group"><label class="form-label">Ödenen Taksit Sayısı</label><input type="number" min="0" class="form-input" [(ngModel)]="draft.paidInstallments" /></div>
          <div class="form-group"><label class="form-label">Sonraki Taksit Tarihi</label><input type="date" class="form-input" [(ngModel)]="draft.nextDueDate" /></div>
        </div>
        <div class="preview-strip">
          <span>Hesaplanan Aylık Taksit: <strong style="color: var(--primary-400)">₺{{ draftMonthlyPayment().toLocaleString('tr-TR', { minimumFractionDigits: 2 }) }}</strong></span>
          <span>Toplam Geri Ödeme: <strong>₺{{ (draftMonthlyPayment() * draft.totalInstallments).toLocaleString('tr-TR', { maximumFractionDigits: 0 }) }}</strong></span>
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
      .erp-actions { display: flex; gap: 10px; flex-wrap: wrap; }
      .kpi-strip { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
      .kpi-box { background: var(--bg-card); border: 1px solid var(--border-color); border-top: 3px solid var(--accent); border-radius: 20px; padding: 16px 18px; display: flex; flex-direction: column; gap: 4px; }
      .kpi-lbl { font-size: 0.76rem; color: var(--text-muted); }
      .kpi-num { font-size: 1.42rem; font-weight: 700; color: var(--text-primary); }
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
      .pill-chip { padding: 3px 10px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); font-size: 0.76rem; color: var(--text-primary); }
      .prog-track { height: 6px; border-radius: 999px; background: var(--bg-elevated); margin-top: 5px; width: 120px; overflow: hidden; }
      .prog-fill { height: 100%; border-radius: 999px; background: var(--cat-lime); }
      .row-actions { display: inline-flex; gap: 6px; align-items: center; justify-content: flex-end; }
      .act-btn { width: 32px; height: 32px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-secondary); display: inline-flex; align-items: center; justify-content: center; }
      .erp-modal { width: 620px; max-width: 94vw; border-radius: 26px; padding: 24px; }
      .sched-scroll { max-height: 380px; overflow-y: auto; border: 1px solid var(--border-color); border-radius: 16px; }
      .modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
      .form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
      .preview-strip { margin-top: 14px; padding: 12px 14px; border-radius: 14px; background: var(--bg-elevated); border: 1px solid rgba(var(--primary-rgb), 0.3); display: flex; justify-content: space-between; flex-wrap: wrap; gap: 10px; font-size: 0.82rem; color: var(--text-secondary); }
      .modal-foot { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
      @media (max-width: 900px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } .form-grid { grid-template-columns: 1fr; } }
    `]
})
export class LoanLeasingComponent implements OnInit {
    private srv = inject(LoanLeasingService);
    private toast = inject(ToastService);

    loans = signal<LoanFacility[]>([]);
    kindFilter = signal<'ALL' | FacilityKind>('ALL');
    search = signal('');
    showModal = signal(false);
    scheduleTarget = signal<LoanFacility | null>(null);

    draft = {
        bankName: 'Garanti BBVA',
        title: '',
        kind: 'CommercialLoan' as FacilityKind,
        principalAmount: 500000,
        monthlyInterestRatePct: 2.95,
        totalInstallments: 24,
        paidInstallments: 0,
        nextDueDate: new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0],
        notes: ''
    };

    readonly rows = computed(() => this.loans().map(loan => ({ loan, m: loanSummaryMetrics(loan) })));
    readonly filteredRows = computed(() => {
        const kf = this.kindFilter();
        const q = this.search().trim().toLowerCase();
        return this.rows().filter(x =>
            (kf === 'ALL' || x.loan.kind === kf) &&
            (!q || x.loan.code.toLowerCase().includes(q) || x.loan.bankName.toLowerCase().includes(q) || x.loan.title.toLowerCase().includes(q))
        );
    });
    readonly totalRemainingPayable = computed(() => this.rows().reduce((s, x) => s + x.m.remainingTotalPayable, 0));
    readonly monthlyBurden = computed(() => this.rows().filter(x => x.m.remainingInstallments > 0).reduce((s, x) => s + x.loan.monthlyInstallment, 0));
    readonly totalInterest = computed(() => this.rows().reduce((s, x) => s + x.m.totalInterestCost, 0));
    readonly activeCount = computed(() => this.rows().filter(x => x.m.remainingInstallments > 0).length);

    ngOnInit(): void {
        this.srv.getAll().subscribe(list => this.loans.set(list));
    }

    buildAmortizationSchedule(loan: LoanFacility): AmortizationRow[] {
        const rate = loan.monthlyInterestRatePct / 100;
        let balance = loan.principalAmount;
        const rows: AmortizationRow[] = [];
        for (let i = 1; i <= loan.totalInstallments; i++) {
            const interestPart = Number((balance * rate).toFixed(2));
            const principalPart = Number(Math.min(balance, Math.max(0, loan.monthlyInstallment - interestPart)).toFixed(2));
            balance = Number(Math.max(0, balance - principalPart).toFixed(2));
            rows.push({
                installmentNo: i,
                paid: i <= loan.paidInstallments,
                payment: loan.monthlyInstallment,
                principalPart,
                interestPart,
                remainingPrincipal: balance
            });
        }
        return rows;
    }

    draftMonthlyPayment(): number {
        return calculateAnnuityPayment(this.draft.principalAmount, this.draft.monthlyInterestRatePct, this.draft.totalInstallments);
    }

    payInstallment(loan: LoanFacility): void {
        this.srv.payNextInstallment(loan.id).subscribe(updated => {
            if (!updated) return;
            this.loans.update(list => list.map(x => x.id === loan.id ? updated : x));
            this.toast.success('Taksit Ödendi', `${loan.code} · ${updated.paidInstallments}/${updated.totalInstallments} taksit işlendi.`);
        });
    }

    save(): void {
        if (!this.draft.bankName.trim() || !this.draft.title.trim() || this.draft.principalAmount <= 0) {
            this.toast.warning('Eksik Bilgi', 'Banka, başlık ve anapara tutarını girin.');
            return;
        }
        this.srv.create({
            ...this.draft,
            bankName: this.draft.bankName.trim(),
            title: this.draft.title.trim()
        }).subscribe(created => {
            this.loans.update(list => [created, ...list]);
            this.showModal.set(false);
            this.draft.title = '';
            this.toast.success('Kredi Kaydedildi', `${created.code} · Aylık ₺${created.monthlyInstallment.toLocaleString('tr-TR')}`);
        });
    }

    exportCsv(): void {
        const headers = ['Kod', 'Banka', 'Başlık', 'Tür', 'Anapara (₺)', 'Aylık Faiz (%)', 'Ödenen', 'Toplam Taksit', 'Aylık Taksit (₺)', 'Kalan Ödeme (₺)', 'Sonraki Vade'];
        const rows = this.filteredRows().map(x => [
            x.loan.code, x.loan.bankName, x.loan.title, this.kindLabel(x.loan.kind),
            x.loan.principalAmount, x.loan.monthlyInterestRatePct, x.loan.paidInstallments, x.loan.totalInstallments,
            x.loan.monthlyInstallment, x.m.remainingTotalPayable, x.loan.nextDueDate
        ]);
        const csv = '\uFEFF' + [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
        const blob = new Blob([sanitizeCsvDocument(csv)], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `kredi-leasing-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        this.toast.success('CSV İndirildi', 'Kredi ve leasing ödeme tablosu dışa aktarıldı.');
    }

    kindLabel(k: FacilityKind): string {
        return k === 'Leasing' ? 'Leasing' : k === 'CreditLine' ? 'Rotatif Kredi' : 'Ticari Kredi';
    }
}
