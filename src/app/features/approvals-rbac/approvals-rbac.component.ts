import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApprovalsRbacService } from '../../core/services/approvals-rbac.service';
import { ToastService } from '../../core/services/toast.service';
import { ApprovalRequest, ApprovalStatus, RolePermissionRow } from '../../core/models/approvals-rbac.model';

@Component({
    selector: 'app-approvals-rbac',
    standalone: true,
    imports: [CommonModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Onay Akışları &amp; Yetki Matrisi<span class="curly">{{ '{' }}{{ pendingCount() }}{{ '}' }}</span></h1>
          <p class="erp-sub">Limit aşımı, satın alma, masraf ve riskli cari onay kuyruğu + rol bazlı RBAC yetki matrisi</p>
        </div>
        <div class="tab-pills">
          <button type="button" class="tab-pill" [class.active]="tab() === 'approvals'" (click)="tab.set('approvals')">
            Onay Kuyruğu ({{ pendingCount() }})
          </button>
          <button type="button" class="tab-pill" [class.active]="tab() === 'rbac'" (click)="tab.set('rbac')">
            Yetki Matrisi (RBAC)
          </button>
        </div>
      </div>

      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-orange)">
          <span class="kpi-lbl">Bekleyen Onay</span>
          <strong class="kpi-num">{{ pendingCount() }}</strong>
          <small>Yönetici kararı bekliyor</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-lime)">
          <span class="kpi-lbl">Bekleyen Onay Hacmi</span>
          <strong class="kpi-num" style="color:var(--primary-400)">₺{{ pendingTotal().toLocaleString('tr-TR') }}</strong>
          <small>Kural eşiği üzerindeki tutar</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-green)">
          <span class="kpi-lbl">Onaylanan</span>
          <strong class="kpi-num">{{ approvedCount() }}</strong>
          <small>İşleme alındı</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-purple)">
          <span class="kpi-lbl">Tanımlı Rol</span>
          <strong class="kpi-num">{{ rbac().length }}</strong>
          <small>Modül bazlı yetki kontrolü</small>
        </div>
      </div>

      @if (tab() === 'approvals') {
      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Talep No</th>
                <th>Modül &amp; Konu</th>
                <th>Tetikleyen Kural</th>
                <th>Talep Eden</th>
                <th>Tutar</th>
                <th>Durum</th>
                <th style="text-align:right">Karar</th>
              </tr>
            </thead>
            <tbody>
              @for (a of approvals(); track a.id) {
              <tr>
                <td class="doc-no">{{ a.requestNo }}</td>
                <td>
                  <div class="strong-txt">{{ a.title }}</div>
                  <div class="muted-txt">{{ a.module }} · {{ a.createdAt }}</div>
                </td>
                <td class="muted-txt">{{ a.ruleReason }}</td>
                <td>{{ a.requestedBy }}</td>
                <td class="strong-txt" style="color:var(--primary-400)">₺{{ a.amount.toLocaleString('tr-TR') }}</td>
                <td><span class="badge" [ngClass]="a.status === 'Approved' ? 'badge-success' : a.status === 'Rejected' ? 'badge-danger' : 'badge-warning'">{{ statusLabel(a.status) }}</span></td>
                <td style="text-align:right">
                  @if (a.status === 'Pending') {
                  <div class="row-actions">
                    <button type="button" class="act-btn act-btn--lime" title="Onayla" (click)="decide(a, 'Approved')">
                      <span class="material-icons-outlined">check</span>
                    </button>
                    <button type="button" class="act-btn act-btn--danger" title="Reddet" (click)="decide(a, 'Rejected')">
                      <span class="material-icons-outlined">close</span>
                    </button>
                  </div>
                  } @else {
                  <span class="muted-txt">Tamamlandı</span>
                  }
                </td>
              </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
      }

      @if (tab() === 'rbac') {
      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Rol</th>
                <th>Kapsam</th>
                <th style="text-align:center">Görüntüle</th>
                <th style="text-align:center">Ekle / Düzenle</th>
                <th style="text-align:center">Onayla</th>
                <th style="text-align:center">Sil</th>
              </tr>
            </thead>
            <tbody>
              @for (row of rbac(); track row.role; let i = $index) {
              <tr>
                <td class="strong-txt">{{ row.role }}</td>
                <td class="muted-txt">{{ row.module }}</td>
                <td style="text-align:center"><button type="button" class="perm-pill" [class.on]="row.canView" (click)="togglePerm(i, 'canView')">{{ row.canView ? 'Açık' : 'Kapalı' }}</button></td>
                <td style="text-align:center"><button type="button" class="perm-pill" [class.on]="row.canCreate" (click)="togglePerm(i, 'canCreate')">{{ row.canCreate ? 'Açık' : 'Kapalı' }}</button></td>
                <td style="text-align:center"><button type="button" class="perm-pill" [class.on]="row.canApprove" (click)="togglePerm(i, 'canApprove')">{{ row.canApprove ? 'Açık' : 'Kapalı' }}</button></td>
                <td style="text-align:center"><button type="button" class="perm-pill" [class.on]="row.canDelete" (click)="togglePerm(i, 'canDelete')">{{ row.canDelete ? 'Açık' : 'Kapalı' }}</button></td>
              </tr>
              }
            </tbody>
          </table>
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
      .tab-pills { display: inline-flex; padding: 4px; border-radius: 999px; background: var(--bg-card); border: 1px solid var(--border-color); }
      .tab-pill { padding: 7px 14px; border-radius: 999px; font-size: 0.8rem; color: var(--text-secondary); font-weight: 500; }
      .tab-pill.active { background: var(--bg-hover); color: var(--text-primary); font-weight: 600; }
      .kpi-strip { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
      .kpi-box { background: var(--bg-card); border: 1px solid var(--border-color); border-top: 3px solid var(--accent); border-radius: 20px; padding: 16px 18px; display: flex; flex-direction: column; gap: 4px; }
      .kpi-lbl { font-size: 0.76rem; color: var(--text-muted); }
      .kpi-num { font-size: 1.48rem; font-weight: 700; color: var(--text-primary); }
      .kpi-box small { font-size: 0.72rem; color: var(--text-secondary); }
      .table-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; overflow: hidden; }
      .table-responsive { overflow-x: auto; }
      .doc-no { font-weight: 700; color: var(--primary-400); }
      .strong-txt { color: var(--text-primary); font-weight: 600; }
      .muted-txt { color: var(--text-muted); font-size: 0.75rem; }
      .row-actions { display: inline-flex; gap: 6px; }
      .act-btn { width: 32px; height: 32px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-secondary); display: inline-flex; align-items: center; justify-content: center; }
      .act-btn--lime { background: var(--cat-lime); color: #0b0f17; border-color: var(--cat-lime); }
      .act-btn--danger:hover { background: var(--danger-bg); color: var(--danger); }
      .act-btn .material-icons-outlined { font-size: 16px; }
      .perm-pill { padding: 4px 12px; border-radius: 999px; font-size: 0.74rem; font-weight: 600; background: var(--bg-elevated); color: var(--text-muted); border: 1px solid var(--border-color); }
      .perm-pill.on { background: var(--cat-lime); color: #0b0f17; border-color: var(--cat-lime); }
      @media (max-width: 900px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } }
    `]
})
export class ApprovalsRbacComponent implements OnInit {
    private srv = inject(ApprovalsRbacService);
    private toast = inject(ToastService);

    tab = signal<'approvals' | 'rbac'>('approvals');
    approvals = signal<ApprovalRequest[]>([]);
    rbac = signal<RolePermissionRow[]>([]);

    readonly pendingCount = computed(() => this.approvals().filter(a => a.status === 'Pending').length);
    readonly approvedCount = computed(() => this.approvals().filter(a => a.status === 'Approved').length);
    readonly pendingTotal = computed(() => this.approvals().filter(a => a.status === 'Pending').reduce((s, a) => s + a.amount, 0));

    ngOnInit(): void {
        this.srv.getApprovals().subscribe(list => this.approvals.set(list));
        this.srv.getRbacMatrix().subscribe(rows => this.rbac.set(rows));
    }

    decide(a: ApprovalRequest, status: ApprovalStatus): void {
        this.srv.decide(a.id, status).subscribe(updated => {
            if (updated) {
                this.approvals.update(list => list.map(x => x.id === a.id ? updated : x));
                this.toast.success('Karar Kaydedildi', `${a.requestNo} → ${this.statusLabel(status)}`);
            }
        });
    }

    togglePerm(index: number, key: 'canView' | 'canCreate' | 'canApprove' | 'canDelete'): void {
        const next = this.rbac().map((r, i) => i === index ? { ...r, [key]: !r[key] } : r);
        this.rbac.set(next);
        this.srv.saveRbac(next).subscribe(() => {
            this.toast.info('Yetki Güncellendi', `${next[index].role} yetkisi kaydedildi.`);
        });
    }

    statusLabel(s: ApprovalStatus): string {
        return s === 'Approved' ? 'Onaylandı' : s === 'Rejected' ? 'Reddedildi' : 'Bekliyor';
    }
}
