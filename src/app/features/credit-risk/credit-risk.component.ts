import { sanitizeCsvDocument } from '../../core/security/security.util';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
    CariCreditProfile,
    CreditPolicyAction,
    CreditRiskService,
    computeCreditRisk
} from '../../core/services/credit-risk.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
    selector: 'app-credit-risk',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Çek / Senet Risk &amp; Cari İstihbarat Skoru<span class="curly">{{ '{' }}{{ profiles().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">Açık hesap + vadeli çek maruziyeti, teminat mektubu dengesi ve otomatik AAA–D cari satış politikası</p>
        </div>
        <button type="button" class="btn btn-secondary" (click)="exportCsv()">
          <span class="material-icons-outlined">download</span>
          <span>Risk Raporu CSV</span>
        </button>
      </div>

      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-blue)">
          <span class="kpi-lbl">Toplam Risk Maruziyeti</span>
          <strong class="kpi-num">₺{{ totalExposure().toLocaleString('tr-TR') }}</strong>
          <small>Açık bakiye + portföy çek toplamı</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-green)">
          <span class="kpi-lbl">Toplam Teminat Karşılığı</span>
          <strong class="kpi-num" style="color: var(--primary-400)">₺{{ totalCollateral().toLocaleString('tr-TR') }}</strong>
          <small>Teminat mektubu / ipotek güvencesi</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-orange)">
          <span class="kpi-lbl">Yönetici Onaylı Cari</span>
          <strong class="kpi-num">{{ approvalCount() }}</strong>
          <small>Limit %90 üstü veya gecikmeli</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-red)">
          <span class="kpi-lbl">Satışa Bloke Cari</span>
          <strong class="kpi-num" style="color: var(--danger)">{{ blockedCount() }}</strong>
          <small>Karşılıksız çek veya manuel bloke</small>
        </div>
      </div>

      <div class="filter-strip">
        <div class="tab-pills">
          <button type="button" class="tab-pill" [class.active]="policyFilter() === 'ALL'" (click)="policyFilter.set('ALL')">Tümü ({{ profiles().length }})</button>
          <button type="button" class="tab-pill" [class.active]="policyFilter() === 'Open'" (click)="policyFilter.set('Open')">Satışa Açık</button>
          <button type="button" class="tab-pill" [class.active]="policyFilter() === 'ManagerApproval'" (click)="policyFilter.set('ManagerApproval')">Yönetici Onaylı</button>
          <button type="button" class="tab-pill" [class.active]="policyFilter() === 'Blocked'" (click)="policyFilter.set('Blocked')">Bloke</button>
        </div>
        <input type="text" class="form-input search-input" placeholder="Cari kodu veya firma adı ara..." [ngModel]="search()" (ngModelChange)="search.set($event)" />
      </div>

      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Cari Hesap</th>
                <th>Kredi Limiti</th>
                <th>Maruziyet (Bakiye + Çek)</th>
                <th>Teminat</th>
                <th>Gecikme / Karşılıksız</th>
                <th>Risk Skoru</th>
                <th>Satış Politikası</th>
                <th style="text-align:right">Aksiyon</th>
              </tr>
            </thead>
            <tbody>
              @for (item of filteredRows(); track item.p.id) {
              <tr>
                <td>
                  <div class="doc-no">{{ item.p.cariCode }}</div>
                  <div class="strong-txt">{{ item.p.companyName }}</div>
                </td>
                <td class="strong-txt">₺{{ item.p.creditLimit.toLocaleString('tr-TR') }}</td>
                <td>
                  <div class="strong-txt">₺{{ item.r.totalExposure.toLocaleString('tr-TR') }} (%{{ item.r.utilizationPct }})</div>
                  <div class="muted-txt">Çek: ₺{{ item.p.openChecksAmount.toLocaleString('tr-TR') }}</div>
                </td>
                <td class="muted-txt">{{ item.p.collateralAmount > 0 ? '₺' + item.p.collateralAmount.toLocaleString('tr-TR') : 'Teminatsız' }}</td>
                <td>
                  <div class="strong-txt" [style.color]="item.p.overdueDays > 0 ? 'var(--danger)' : ''">{{ item.p.overdueDays }} gün gecikme</div>
                  <div class="muted-txt">{{ item.p.bouncedChecksCount }} karşılıksız çek</div>
                </td>
                <td>
                  <span class="badge" [ngClass]="item.r.score >= 70 ? 'badge-success' : item.r.score >= 50 ? 'badge-warning' : 'badge-danger'">
                    {{ item.r.grade }} · {{ item.r.score }}/100
                  </span>
                </td>
                <td><span class="badge" [ngClass]="policyBadge(item.r.policy)">{{ policyLabel(item.r.policy) }}</span></td>
                <td style="text-align:right">
                  <div class="row-actions">
                    <button type="button" class="btn btn-secondary btn-sm" (click)="openLimitModal(item.p)">Limit Gir</button>
                    <button type="button" class="btn btn-secondary btn-sm" (click)="raiseLimit(item.p)">+₺50K</button>
                    <button type="button" class="btn btn-sm" [ngClass]="item.p.manuallyBlocked ? 'btn-primary' : 'btn-secondary'" (click)="toggleBlock(item.p)">
                      {{ item.p.manuallyBlocked ? 'Bloke Kaldır' : 'Bloke Et' }}
                    </button>
                  </div>
                </td>
              </tr>
              } @empty {
              <tr><td colspan="8" class="muted-txt" style="text-align:center; padding:24px;">Filtreye uyan cari risk profili bulunamadı.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      @if (limitTarget(); as lt) {
      <div class="overlay" (click)="limitTarget.set(null)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <h3>Kredi Limiti Güncelle — {{ lt.companyName }}</h3>
          <button type="button" class="act-btn" (click)="limitTarget.set(null)"><span class="material-icons-outlined">close</span></button>
        </div>
        <p class="muted-txt" style="margin-bottom:12px">Mevcut Limit: ₺{{ lt.creditLimit.toLocaleString('tr-TR') }} · Açık Maruziyet: ₺{{ (lt.openBalance + lt.openChecksAmount).toLocaleString('tr-TR') }}</p>
        <div class="form-group">
          <label class="form-label">Yeni Kredi Limiti (₺)</label>
          <input type="number" min="0" step="10000" class="form-input" [(ngModel)]="customLimit" />
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="limitTarget.set(null)">İptal</button>
          <button type="button" class="btn btn-primary" (click)="saveCustomLimit()">Limiti Kaydet</button>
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
      .search-input { width: 250px; max-width: 100%; border-radius: 999px; }
      .table-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; overflow: hidden; }
      .table-responsive { overflow-x: auto; }
      .doc-no { font-weight: 700; color: var(--primary-400); font-size: 0.78rem; }
      .strong-txt { color: var(--text-primary); font-weight: 600; font-size: 0.85rem; }
      .muted-txt { color: var(--text-muted); font-size: 0.74rem; }
      .row-actions { display: inline-flex; gap: 6px; align-items: center; }
      .act-btn { width: 32px; height: 32px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-secondary); display: inline-flex; align-items: center; justify-content: center; }
      .erp-modal { width: 480px; max-width: 94vw; border-radius: 26px; padding: 24px; }
      .modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; }
      .modal-foot { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
      @media (max-width: 900px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } }
    `]
})
export class CreditRiskComponent implements OnInit {
    private srv = inject(CreditRiskService);
    private toast = inject(ToastService);

    profiles = signal<CariCreditProfile[]>([]);
    policyFilter = signal<'ALL' | CreditPolicyAction>('ALL');
    search = signal('');
    limitTarget = signal<CariCreditProfile | null>(null);
    customLimit = 250000;

    readonly rows = computed(() => this.profiles().map(p => ({ p, r: computeCreditRisk(p) })).sort((a, b) => a.r.score - b.r.score));
    readonly filteredRows = computed(() => {
        const pf = this.policyFilter();
        const q = this.search().trim().toLowerCase();
        return this.rows().filter(x =>
            (pf === 'ALL' || x.r.policy === pf) &&
            (!q || x.p.cariCode.toLowerCase().includes(q) || x.p.companyName.toLowerCase().includes(q))
        );
    });
    readonly totalExposure = computed(() => this.rows().reduce((s, x) => s + x.r.totalExposure, 0));
    readonly totalCollateral = computed(() => this.profiles().reduce((s, p) => s + p.collateralAmount, 0));
    readonly approvalCount = computed(() => this.rows().filter(x => x.r.policy === 'ManagerApproval').length);
    readonly blockedCount = computed(() => this.rows().filter(x => x.r.policy === 'Blocked').length);

    ngOnInit(): void {
        this.srv.getAll().subscribe(list => this.profiles.set(list));
    }

    openLimitModal(p: CariCreditProfile): void {
        this.customLimit = p.creditLimit;
        this.limitTarget.set(p);
    }

    saveCustomLimit(): void {
        const target = this.limitTarget();
        if (!target || this.customLimit < 0) return;
        this.srv.updateLimit(target.id, Number(this.customLimit)).subscribe(updated => {
            if (!updated) return;
            this.profiles.update(list => list.map(x => x.id === target.id ? updated : x));
            this.limitTarget.set(null);
            this.toast.success('Limit Güncellendi', `${target.companyName} yeni limiti: ₺${updated.creditLimit.toLocaleString('tr-TR')}`);
        });
    }

    toggleBlock(p: CariCreditProfile): void {
        this.srv.toggleBlock(p.id).subscribe(updated => {
            if (!updated) return;
            this.profiles.update(list => list.map(x => x.id === p.id ? updated : x));
            this.toast.info('Risk Politikası', `${p.companyName} → ${updated.manuallyBlocked ? 'Satışa Bloke Edildi' : 'Manuel Bloke Kaldırıldı'}`);
        });
    }

    raiseLimit(p: CariCreditProfile): void {
        this.srv.updateLimit(p.id, p.creditLimit + 50000).subscribe(updated => {
            if (!updated) return;
            this.profiles.update(list => list.map(x => x.id === p.id ? updated : x));
            this.toast.success('Limit Güncellendi', `${p.companyName} yeni limiti: ₺${updated.creditLimit.toLocaleString('tr-TR')}`);
        });
    }

    exportCsv(): void {
        const headers = ['Cari Kodu', 'Firma', 'Kredi Limiti (₺)', 'Maruziyet (₺)', 'Kullanım (%)', 'Teminat (₺)', 'Gecikme (Gün)', 'Karşılıksız Çek', 'Not', 'Skor', 'Politika'];
        const rows = this.filteredRows().map(x => [
            x.p.cariCode, x.p.companyName, x.p.creditLimit, x.r.totalExposure, x.r.utilizationPct,
            x.p.collateralAmount, x.p.overdueDays, x.p.bouncedChecksCount, x.r.grade, x.r.score, this.policyLabel(x.r.policy)
        ]);
        const csv = '\uFEFF' + [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
        const blob = new Blob([sanitizeCsvDocument(csv)], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `cari-risk-skoru-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        this.toast.success('CSV İndirildi', 'Cari istihbarat & risk raporu indirildi.');
    }

    policyLabel(p: CreditPolicyAction): string {
        return p === 'Open' ? 'Satışa Açık' : p === 'ManagerApproval' ? 'Yönetici Onaylı' : 'Satışa Bloke';
    }

    policyBadge(p: CreditPolicyAction): string {
        return p === 'Open' ? 'badge-success' : p === 'ManagerApproval' ? 'badge-warning' : 'badge-danger';
    }
}
