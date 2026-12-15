import { sanitizeCsvDocument } from '../../core/security/security.util';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApprovalsRbacService } from '../../core/services/approvals-rbac.service';
import { ToastService } from '../../core/services/toast.service';
import { ApprovalRequest, ApprovalStatus, RolePermissionRow } from '../../core/models/approvals-rbac.model';

@Component({
    selector: 'app-approvals-rbac',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Onay Akışları &amp; Yetki Matrisi<span class="curly">{{ '{' }}{{ pendingCount() }}{{ '}' }}</span></h1>
          <p class="erp-sub">Limit aşımı, satın alma, masraf ve riskli cari onay kuyruğu + rol bazlı RBAC yetki matrisi</p>
        </div>
        <div class="erp-actions">
          <div class="tab-pills">
            <button type="button" class="tab-pill" [class.active]="tab() === 'approvals'" (click)="tab.set('approvals')">
              Onay Kuyruğu ({{ pendingCount() }})
            </button>
            <button type="button" class="tab-pill" [class.active]="tab() === 'rbac'" (click)="tab.set('rbac')">
              Yetki Matrisi (RBAC)
            </button>
          </div>
          @if (tab() === 'approvals' && pendingCount() > 0) {
          <button type="button" class="btn btn-primary" (click)="bulkApproveAll()">
            <span class="material-icons-outlined">done_all</span>
            <span>Tümünü Onayla ({{ pendingCount() }})</span>
          </button>
          }
          @if (tab() === 'rbac') {
          <button type="button" class="btn btn-primary" (click)="showRoleModal.set(true)">
            <span class="material-icons-outlined">add</span>
            <span>Yeni Rol Ekle</span>
          </button>
          }
          <button type="button" class="btn btn-secondary" (click)="exportCsv()">
            <span class="material-icons-outlined">download</span>
            <span>CSV Dışa Aktar</span>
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
      <div class="filter-bar">
        <div class="search-box">
          <span class="material-icons-outlined">search</span>
          <input type="text" placeholder="Talep no, konu, modül veya talep eden ara..."
                 [ngModel]="search()" (ngModelChange)="search.set($event)" />
        </div>
        <div class="pill-filters">
          <button type="button" class="filter-pill" [class.active]="statusFilter() === 'ALL'" (click)="statusFilter.set('ALL')">Tümü</button>
          <button type="button" class="filter-pill" [class.active]="statusFilter() === 'Pending'" (click)="statusFilter.set('Pending')">Bekleyen</button>
          <button type="button" class="filter-pill" [class.active]="statusFilter() === 'Approved'" (click)="statusFilter.set('Approved')">Onaylanan</button>
          <button type="button" class="filter-pill" [class.active]="statusFilter() === 'Rejected'" (click)="statusFilter.set('Rejected')">Reddedilen</button>
        </div>
      </div>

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
              @for (a of filteredApprovals(); track a.id) {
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
              } @empty {
              <tr><td colspan="7" style="text-align:center; padding:28px" class="muted-txt">Filtreye uyan onay talebi bulunamadı.</td></tr>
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

      @if (showRoleModal()) {
      <div class="overlay" (click)="showRoleModal.set(false)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <h3>Yeni RBAC Rolü Tanımla</h3>
          <button type="button" class="act-btn" (click)="showRoleModal.set(false)"><span class="material-icons-outlined">close</span></button>
        </div>
        <div class="form-grid">
          <div class="form-group"><label class="form-label">Rol Adı</label><input class="form-input" [(ngModel)]="roleDraft.role" placeholder="Örn: Bölge Müdürü" /></div>
          <div class="form-group"><label class="form-label">Yetki Kapsamı</label><input class="form-input" [(ngModel)]="roleDraft.module" placeholder="Satış, CRM, İrsaliye" /></div>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="showRoleModal.set(false)">İptal</button>
          <button type="button" class="btn btn-primary" (click)="addRole()">Rolü Ekle</button>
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
      .tab-pills { display: inline-flex; padding: 4px; border-radius: 999px; background: var(--bg-card); border: 1px solid var(--border-color); }
      .tab-pill { padding: 7px 14px; border-radius: 999px; font-size: 0.8rem; color: var(--text-secondary); font-weight: 500; }
      .tab-pill.active { background: var(--bg-hover); color: var(--text-primary); font-weight: 600; }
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
      .erp-modal { width: 520px; max-width: 94vw; border-radius: 26px; padding: 24px; }
      .modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
      .form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
      .modal-foot { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
      @media (max-width: 900px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } .form-grid { grid-template-columns: 1fr; } }
    `]
})
export class ApprovalsRbacComponent implements OnInit {
    private srv = inject(ApprovalsRbacService);
    private toast = inject(ToastService);

    tab = signal<'approvals' | 'rbac'>('approvals');
    approvals = signal<ApprovalRequest[]>([]);
    rbac = signal<RolePermissionRow[]>([]);
    search = signal('');
    statusFilter = signal<'ALL' | ApprovalStatus>('ALL');
    showRoleModal = signal(false);
    roleDraft = { role: '', module: 'Satış & Finans' };

    readonly filteredApprovals = computed(() => {
        const q = this.search().trim().toLowerCase();
        const st = this.statusFilter();
        return this.approvals().filter(a =>
            (st === 'ALL' || a.status === st) &&
            (!q || a.requestNo.toLowerCase().includes(q) || a.title.toLowerCase().includes(q) || a.module.toLowerCase().includes(q) || a.requestedBy.toLowerCase().includes(q))
        );
    });

    readonly pendingCount = computed(() => this.approvals().filter(a => a.status === 'Pending').length);
    readonly approvedCount = computed(() => this.approvals().filter(a => a.status === 'Approved').length);
    readonly pendingTotal = computed(() => this.approvals().filter(a => a.status === 'Pending').reduce((s, a) => s + a.amount, 0));

    ngOnInit(): void {
        this.srv.getApprovals().subscribe(list => this.approvals.set(list));
        this.srv.getRbacMatrix().subscribe(rows => this.rbac.set(rows));
    }

    bulkApproveAll(): void {
        const targets = this.approvals().filter(a => a.status === 'Pending');
        if (!targets.length) return;
        let done = 0;
        targets.forEach(a => {
            this.srv.decide(a.id, 'Approved').subscribe(updated => {
                if (updated) {
                    this.approvals.update(list => list.map(x => x.id === a.id ? updated : x));
                }
                done++;
                if (done === targets.length) {
                    this.toast.success('Toplu Onay Tamamlandı', `${targets.length} bekleyen talep onaylandı.`);
                }
            });
        });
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

    addRole(): void {
        if (!this.roleDraft.role.trim()) {
            this.toast.warning('Eksik Bilgi', 'Rol adını girin.');
            return;
        }
        const next: RolePermissionRow[] = [
            ...this.rbac(),
            { role: this.roleDraft.role.trim(), module: this.roleDraft.module.trim() || 'Genel', canView: true, canCreate: true, canApprove: false, canDelete: false }
        ];
        this.rbac.set(next);
        this.srv.saveRbac(next).subscribe(() => {
            this.showRoleModal.set(false);
            this.roleDraft.role = '';
            this.toast.success('Rol Eklendi', 'Yeni RBAC rolü yetki matrisine kaydedildi.');
        });
    }

    exportCsv(): void {
        let csv = '';
        let filename = '';
        if (this.tab() === 'approvals') {
            const headers = ['Talep No', 'Modül', 'Konu', 'Kural', 'Talep Eden', 'Tutar (₺)', 'Tarih', 'Durum'];
            const rows = this.filteredApprovals().map(a => [a.requestNo, a.module, a.title, a.ruleReason, a.requestedBy, a.amount, a.createdAt, this.statusLabel(a.status)]);
            csv = '\uFEFF' + [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
            filename = `onay-kuyrugu-${new Date().toISOString().split('T')[0]}.csv`;
        } else {
            const headers = ['Rol', 'Kapsam', 'Görüntüle', 'Ekle/Düzenle', 'Onayla', 'Sil'];
            const rows = this.rbac().map(r => [r.role, r.module, r.canView ? 'Açık' : 'Kapalı', r.canCreate ? 'Açık' : 'Kapalı', r.canApprove ? 'Açık' : 'Kapalı', r.canDelete ? 'Açık' : 'Kapalı']);
            csv = '\uFEFF' + [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
            filename = `rbac-yetki-matrisi-${new Date().toISOString().split('T')[0]}.csv`;
        }
        const blob = new Blob([sanitizeCsvDocument(csv)], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
        this.toast.success('CSV İndirildi', `${filename} oluşturuldu.`);
    }

    statusLabel(s: ApprovalStatus): string {
        return s === 'Approved' ? 'Onaylandı' : s === 'Rejected' ? 'Reddedildi' : 'Bekliyor';
    }
}
