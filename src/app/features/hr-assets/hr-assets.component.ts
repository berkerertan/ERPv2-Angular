import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EmployeeLeaveOverview, HrAssetsService } from '../../core/services/hr-assets.service';
import { Observable, finalize } from 'rxjs';
import { ToastService } from '../../core/services/toast.service';
import { AssetAssignment, AssetStatus, EmployeeRecord, EmployeeStatus } from '../../core/models/hr-assets.model';
import { BranchService } from '../../core/services/branch.service';
import { Branch } from '../../core/models/branch.model';
import { FixedAssetService } from '../../core/services/fixed-asset.service';
import { FixedAsset } from '../../core/models/fixed-asset.model';

@Component({
    selector: 'app-hr-assets',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">{{ isDemo() ? 'Personel, Avans ve Zimmet' : 'Personel ve Zimmet' }}</h1>
          <p class="erp-sub">{{ isDemo() ? 'Personel, avans ve zimmet kayıtları' : 'Şube bazında personel sicil kayıtları' }}</p>
        </div>
        <div class="erp-actions">
          <div class="tab-pills">
            <button type="button" class="tab-pill" [class.active]="tab() === 'employees'" (click)="tab.set('employees')">
              Personel ({{ employees().length }})
            </button>
            <button type="button" class="tab-pill" [class.active]="tab() === 'assets'" (click)="tab.set('assets')">
              Demirbaş &amp; Zimmet ({{ assets().length }})
            </button>
          </div>
          <button type="button" class="btn btn-primary" (click)="tab() === 'employees' ? openEmployee() : showAssetModal.set(true)">
            <span class="material-icons-outlined">add</span>
            <span>{{ tab() === 'employees' ? 'Yeni Personel' : 'Yeni Zimmet' }}</span>
          </button>
        </div>
      </div>

      <!-- KPI Strip -->
      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-blue)">
          <span class="kpi-lbl">Aktif Personel</span>
          <strong class="kpi-num">{{ activeEmployees() }}</strong>
          <small>Kayıtlı ekip üyesi</small>
        </div>
        @if (isDemo()) {
        <div class="kpi-box" style="--accent: var(--cat-purple)">
          <span class="kpi-lbl">Aylık Toplam Bordro</span>
          <strong class="kpi-num">₺{{ totalPayroll().toLocaleString('tr-TR') }}</strong>
          <small>Net maaş bütçesi</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-orange)">
          <span class="kpi-lbl">Bekleyen Avans Talebi</span>
          <strong class="kpi-num">₺{{ totalAdvances().toLocaleString('tr-TR') }}</strong>
          <small>Onay bekleyen ödemeler</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-green)">
          <span class="kpi-lbl">Aktif Zimmetli Demirbaş</span>
          <strong class="kpi-num">{{ assignedAssetsCount() }}</strong>
          <small>El terminali, araç, PC</small>
        </div>
        }
      </div>

      <!-- EMPLOYEES TAB -->
      @if (tab() === 'employees') {
      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Sicil No</th>
                <th>Ad Soyad &amp; Görev</th>
                <th>Departman</th>
                @if (isDemo()) {
                <th>Aylık Maaş</th>
                <th>Kalan İzin</th>
                <th>Bekleyen Avans</th>
                } @else { <th>Şube</th> }
                <th>Durum</th>
                <th style="text-align:right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              @for (e of employees(); track e.id) {
              <tr>
                <td class="doc-no">{{ e.employeeCode }}</td>
                <td>
                  <div class="strong-txt">{{ e.fullName }}</div>
                  <div class="muted-txt">{{ e.title }} · {{ e.phone }}</div>
                </td>
                <td><span class="pill-chip">{{ e.department }}</span></td>
                @if (isDemo()) {
                <td class="strong-txt">₺{{ e.monthlySalary.toLocaleString('tr-TR') }}</td>
                <td>{{ e.remainingLeaveDays }} gün</td>
                <td>
                  @if (e.pendingAdvance > 0) {
                  <span class="strong-txt" style="color: var(--warning)">₺{{ e.pendingAdvance.toLocaleString('tr-TR') }}</span>
                  } @else {
                  <span class="muted-txt">—</span>
                  }
                </td>
                } @else { <td>{{ e.branchName }}</td> }
                <td>
                  <span class="badge" [ngClass]="e.status === 'Active' ? 'badge-success' : 'badge-warning'">
                    {{ statusLabels[e.status] }}
                  </span>
                </td>
                <td style="text-align:right">
                  @if (!isDemo()) {
                    <select aria-label="Personel durumu" [ngModel]="e.status" (ngModelChange)="setStatus(e, $event)">
                      <option value="Active">Aktif</option><option value="OnLeave">İzinli</option><option value="Inactive">Pasif</option>
                    </select>
                    <button class="btn btn-secondary btn-sm" (click)="openLeave(e)">İzin kayıtları</button>
                    <button class="btn btn-secondary btn-sm" (click)="openEmployee(e)">Kartı düzenle</button>
                  } @else if (e.pendingAdvance > 0) {
                  <button type="button" class="btn btn-primary btn-sm" (click)="approveAdvance(e)">Avansı Öde</button>
                  } @else {
                  <span class="muted-txt">Güncel</span>
                  }
                </td>
              </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
      }

      @if (leaveEmployee(); as employee) {
        <section class="table-card" aria-label="Personel izin kayıtları">
          <h3>{{ employee.fullName }} · İzin kayıtları</h3>
          <button class="btn btn-secondary btn-sm" (click)="leaveEmployee.set(null)">Kapat</button>
          @if (leaveOverview(); as overview) {
            <p>Kalan izin {{ overview.balance | number:'1.0-2' }} gün</p>
            <div>
              <label>Hak ediş yılı <input type="number" [(ngModel)]="grantYear"></label>
              <label>Hak ediş günü <input type="number" min="0.01" step="0.01" [(ngModel)]="grantDays"></label>
              <button class="btn btn-secondary btn-sm" [disabled]="savingLeave() || !grantDays" (click)="saveLeave(employee, hrService.grantLeave(employee.id, grantYear, grantDays))">Hak ediş kaydet</button>
            </div>
            @if (employee.status !== 'Inactive') {
              <div>
                <label>Başlangıç <input type="date" [(ngModel)]="leaveStart"></label>
                <label>Bitiş <input type="date" [(ngModel)]="leaveEnd"></label>
                <label>Bakiyeden düşülecek gün <input type="number" min="0.01" step="0.01" [(ngModel)]="leaveDays"></label>
                <button class="btn btn-secondary btn-sm" [disabled]="savingLeave() || !leaveStart || !leaveEnd || !leaveDays" (click)="saveLeave(employee, hrService.requestLeave(employee.id, leaveStart, leaveEnd, leaveDays))">Talep oluştur</button>
              </div>
            }
            <ul>
              @for (entry of overview.entries; track entry.id) {
                <li>
                  {{ entry.grantYear || (entry.startDate + ' – ' + entry.endDate) }} · {{ entry.days }} gün · {{ leaveLabels[entry.status] }}
                  @if (entry.status === 'Pending') {
                    <button class="btn btn-secondary btn-sm" [disabled]="savingLeave()" (click)="saveLeave(employee, hrService.decideLeave(employee.id, entry.id, 'Approved'))">Onayla</button>
                    <button class="btn btn-secondary btn-sm" [disabled]="savingLeave()" (click)="saveLeave(employee, hrService.decideLeave(employee.id, entry.id, 'Rejected'))">Reddet</button>
                  }
                  @if (entry.status === 'Pending' || entry.status === 'Approved') {
                    <button class="btn btn-secondary btn-sm" [disabled]="savingLeave()" (click)="saveLeave(employee, hrService.decideLeave(employee.id, entry.id, 'Cancelled'))">İptal et</button>
                  }
                </li>
              } @empty { <li>İzin kaydı bulunmuyor.</li> }
            </ul>
          } @else { <p role="status">İzin kayıtları yükleniyor…</p> }
        </section>
      }
      <!-- ASSETS TAB -->
      @if (tab() === 'assets') {
      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Zimmet Kodu</th>
                <th>Demirbaş &amp; Seri No</th>
                <th>Kategori</th>
                <th>Zimmetli Kişi</th>
                <th>Teslim Tarihi</th>
                <th>Durum</th>
                <th style="text-align:right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              @for (a of assets(); track a.id) {
              <tr>
                <td class="doc-no">{{ a.assetCode }}</td>
                <td>
                  <div class="strong-txt">{{ a.assetName }}</div>
                  <div class="muted-txt">S/N: {{ a.serialNo }}</div>
                </td>
                <td><span class="pill-chip">{{ a.category }}</span></td>
                <td class="strong-txt">{{ a.assignedTo }}</td>
                <td class="muted-txt">{{ a.assignedDate }}
                  @if (a.returnedAtUtc) { <div>İade {{ a.returnedAtUtc | date:'shortDate' }}</div> }
                </td>
                <td><span class="badge" [ngClass]="assetBadge(a.status)">{{ assetLabel(a.status) }}</span></td>
                <td style="text-align:right">
                  <div class="row-actions">
                    <button type="button" class="act-btn" title="Zimmet Tutanağı Kopyala" (click)="copyReceipt(a)">
                      <span class="material-icons-outlined">content_copy</span>
                    </button>
                    @if (a.status === 'Assigned') {
                    <button type="button" class="act-btn act-btn--lime" title="İade Alındı İşaretle" (click)="setAssetStatus(a, 'Returned')">
                      <span class="material-icons-outlined">assignment_return</span>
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
      }

      <!-- New Employee Modal -->
      @if (showEmpModal()) {
      <div class="overlay" (click)="showEmpModal.set(false)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <h3>{{ editingEmployeeId() ? 'Personel kartını düzenle' : 'Yeni Personel Kartı' }}</h3>
          <button type="button" class="act-btn" (click)="showEmpModal.set(false)"><span class="material-icons-outlined">close</span></button>
        </div>
        <div class="form-grid">
          <div class="form-group"><label class="form-label">Ad Soyad</label><input class="form-input" [(ngModel)]="empDraft.fullName" /></div>
          <div class="form-group"><label class="form-label">Departman</label><input class="form-input" [(ngModel)]="empDraft.department" /></div>
          <div class="form-group"><label class="form-label">Ünvan</label><input class="form-input" [(ngModel)]="empDraft.title" /></div>
          <div class="form-group"><label class="form-label">Telefon</label><input class="form-input" [(ngModel)]="empDraft.phone" /></div>
          @if (!isDemo()) {
            <div class="form-group"><label class="form-label">Sicil No</label><input class="form-input" [(ngModel)]="empDraft.employeeCode" /></div>
            <label>Şube <select class="form-input" [(ngModel)]="empDraft.branchId">
              <option value="">Şube seçin</option>
              @for (branch of branches(); track branch.id) { <option [value]="branch.id">{{ branch.name }}</option> }
            </select></label>
          } @else {
          <div class="form-group"><label class="form-label">Aylık Maaş (₺)</label><input type="number" class="form-input" [(ngModel)]="empDraft.monthlySalary" /></div>
          <div class="form-group"><label class="form-label">Yıllık İzin (Gün)</label><input type="number" class="form-input" [(ngModel)]="empDraft.remainingLeaveDays" /></div>
          }
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="showEmpModal.set(false)">İptal</button>
          <button type="button" class="btn btn-primary" (click)="saveEmployee()">Kaydet</button>
        </div>
      </div>
      }

      <!-- New Asset Modal -->
      @if (showAssetModal()) {
      <div class="overlay" (click)="showAssetModal.set(false)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <h3>Yeni Demirbaş Zimmeti</h3>
          <button type="button" class="act-btn" (click)="showAssetModal.set(false)"><span class="material-icons-outlined">close</span></button>
        </div>
        <div class="form-grid">
          @if (isDemo()) {
          <div class="form-group"><label class="form-label">Demirbaş Adı</label><input class="form-input" [(ngModel)]="assetDraft.assetName" placeholder="Örn: Zebra Barkod Okuyucu" /></div>
          <div class="form-group">
            <label class="form-label">Kategori</label>
            <select class="form-input" [(ngModel)]="assetDraft.category">
              <option value="El Terminali">El Terminali</option>
              <option value="Bilgisayar">Bilgisayar</option>
              <option value="Araç">Araç</option>
              <option value="Telefon">Telefon</option>
              <option value="Ekipman">Ekipman</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">Zimmetlenen Personel</label><input class="form-input" [(ngModel)]="assetDraft.assignedTo" /></div>
          } @else {
            <label>Demirbaş <select class="form-input" [(ngModel)]="assetDraft.fixedAssetId">
              <option value="">Demirbaş seçin</option>
              @for (asset of availableAssets(); track asset.id) { <option [value]="asset.id">{{ asset.name }} · {{ asset.assetNo }}</option> }
            </select></label>
            <label>Personel <select class="form-input" [(ngModel)]="assetDraft.employeeId">
              <option value="">Personel seçin</option>
              @for (employee of activeEmployeeCards(); track employee.id) { <option [value]="employee.id">{{ employee.fullName }} · {{ employee.employeeCode }}</option> }
            </select></label>
          }
          <div class="form-group"><label class="form-label">Seri No</label><input class="form-input" [(ngModel)]="assetDraft.serialNo" /></div>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="showAssetModal.set(false)">İptal</button>
          <button type="button" class="btn btn-primary" (click)="saveAsset()">Zimmetle</button>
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
      .table-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; overflow: hidden; }
      .table-responsive { overflow-x: auto; }
      .doc-no { font-weight: 700; color: var(--primary-400); font-size: 0.83rem; }
      .strong-txt { color: var(--text-primary); font-weight: 600; font-size: 0.85rem; }
      .muted-txt { color: var(--text-muted); font-size: 0.74rem; }
      .pill-chip { padding: 3px 10px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); font-size: 0.76rem; color: var(--text-primary); }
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
export class HrAssetsComponent implements OnInit {
    protected hrService = inject(HrAssetsService);
    leaveEmployee = signal<EmployeeRecord | null>(null);
    leaveOverview = signal<EmployeeLeaveOverview | null>(null);
    savingLeave = signal(false);
    grantYear = new Date().getFullYear();
    grantDays = 0;
    leaveStart = '';
    leaveEnd = '';
    leaveDays = 0;
    readonly leaveLabels = { Granted: 'Hak ediş', Pending: 'Bekliyor', Approved: 'Onaylandı', Rejected: 'Reddedildi', Cancelled: 'İptal edildi' };

    openLeave(employee: EmployeeRecord): void {
        this.leaveEmployee.set(employee);
        this.leaveOverview.set(null);
        this.grantDays = 0;
        this.leaveStart = '';
        this.leaveEnd = '';
        this.leaveDays = 0;
        this.hrService.getLeave(employee.id).subscribe({
            next: overview => {
                if (this.leaveEmployee()?.id === employee.id) this.leaveOverview.set(overview);
            },
            error: () => {
                if (this.leaveEmployee()?.id === employee.id) this.leaveEmployee.set(null);
                this.toast.error('İzin kayıtları', 'İzin bilgileri yüklenemedi.');
            }
        });
    }

    saveLeave(employee: EmployeeRecord, request: Observable<unknown>): void {
        if (this.savingLeave()) return;
        this.savingLeave.set(true);
        request.pipe(finalize(() => this.savingLeave.set(false))).subscribe({
            next: () => { if (this.leaveEmployee()?.id === employee.id) this.openLeave(employee); },
            error: err => this.toast.error('İzin kaydedilemedi', typeof err.error === 'string' ? err.error : 'İzin bilgilerini kontrol edin.')
        });
    }
    private branchService = inject(BranchService);
    private fixedAssetService = inject(FixedAssetService);
    fixedAssets = signal<FixedAsset[]>([]);
    readonly availableAssets = computed(() => {
        const assigned = new Set(this.assets().filter(a => a.status === 'Assigned').map(a => a.fixedAssetId));
        return this.fixedAssets().filter(a => a.status === 'Active' && !assigned.has(a.id));
    });
    readonly activeEmployeeCards = computed(() => this.employees().filter(e => e.status === 'Active'));
    readonly isDemo = this.hrService.isDemo;
    branches = signal<Branch[]>([]);
    readonly statusLabels = { Active: 'Aktif', OnLeave: 'İzinli', Inactive: 'Pasif' };
    private toast = inject(ToastService);

    tab = signal<'employees' | 'assets'>('employees');
    employees = signal<EmployeeRecord[]>([]);
    assets = signal<AssetAssignment[]>([]);
    showEmpModal = signal(false);
    editingEmployeeId = signal<string | null>(null);
    showAssetModal = signal(false);

    empDraft = { employeeCode: '', branchId: '', fullName: '', department: '', title: '', phone: '', monthlySalary: 40000, remainingLeaveDays: 14, pendingAdvance: 0, status: 'Active' as const };

    openEmployee(employee?: EmployeeRecord): void {
        this.editingEmployeeId.set(employee?.id ?? null);
        this.empDraft = {
            employeeCode: employee?.employeeCode ?? '', branchId: employee?.branchId ?? '',
            fullName: employee?.fullName ?? '', department: employee?.department ?? '', title: employee?.title ?? '',
            phone: employee?.phone ?? '', monthlySalary: 40000, remainingLeaveDays: 14, pendingAdvance: 0, status: 'Active'
        };
        this.showEmpModal.set(true);
    }
    assetDraft = { fixedAssetId: '', employeeId: '', assetName: '', category: 'El Terminali' as AssetAssignment['category'], serialNo: '', assignedTo: '', assignedDate: new Date().toISOString().split('T')[0], status: 'Assigned' as const };

    readonly totalPayroll = computed(() => this.employees().reduce((s, e) => s + e.monthlySalary, 0));
    readonly totalAdvances = computed(() => this.employees().reduce((s, e) => s + e.pendingAdvance, 0));
    readonly assignedAssetsCount = computed(() => this.assets().filter(a => a.status === 'Assigned').length);
    readonly activeEmployees = computed(() => this.employees().filter(e => e.status === 'Active').length);

    ngOnInit(): void {
        this.hrService.getEmployees().subscribe({
            next: e => this.employees.set(e),
            error: () => this.toast.error('Personel', 'Sicil kayıtları yüklenemedi.')
        });
        this.hrService.getAssets().subscribe({
            next: a => this.assets.set(a),
            error: () => this.toast.error('Zimmet', 'Zimmet kayıtları yüklenemedi.')
        });
        if (this.isDemo()) return;
        this.fixedAssetService.getAll().subscribe({
            next: rows => this.fixedAssets.set(rows),
            error: () => this.toast.error('Zimmet', 'Demirbaş kartları yüklenemedi.')
        });
        this.branchService.getAll().subscribe({
            next: rows => this.branches.set(rows),
            error: () => this.toast.error('Personel', 'Şubeler yüklenemedi.')
        });
    }

    setStatus(employee: EmployeeRecord, status: EmployeeStatus): void {
        this.hrService.updateEmployeeStatus(employee.id, status).subscribe({
            next: updated => this.employees.update(list => list.map(row => row.id === updated.id ? updated : row)),
            error: () => this.toast.error('Personel', 'Durum güncellenemedi.')
        });
    }

    approveAdvance(e: EmployeeRecord): void {
        this.hrService.approveAdvance(e.id).subscribe(updated => {
            if (updated) {
                this.employees.update(list => list.map(x => x.id === e.id ? updated : x));
                this.toast.success('Avans Ödendi', `${e.fullName} için ₺${e.pendingAdvance.toLocaleString('tr-TR')} avans onaylandı.`);
            }
        });
    }

    saveEmployee(): void {
        if (!this.empDraft.fullName.trim()) {
            this.toast.warning('Eksik Bilgi', 'Personel adını girin.');
            return;
        }
        const id = this.editingEmployeeId();
        const payload = { ...this.empDraft, fullName: this.empDraft.fullName.trim() };
        const request = id ? this.hrService.updateEmployee(id, payload) : this.hrService.addEmployee(payload);
        request.subscribe({ next: created => {
            this.employees.update(list => id ? list.map(row => row.id === id ? created : row) : [created, ...list]);
            this.showEmpModal.set(false);
            this.toast.success('Personel kaydedildi', `${created.employeeCode} — ${created.fullName}`);
        }, error: err => this.toast.error('Personel kaydedilemedi', typeof err.error === 'string' ? err.error : 'Sicil bilgilerini kontrol edin.') });
    }

    saveAsset(): void {
        const valid = this.isDemo() ? this.assetDraft.assetName.trim() && this.assetDraft.assignedTo.trim()
            : this.assetDraft.fixedAssetId && this.assetDraft.employeeId;
        if (!valid) {
            this.toast.warning('Eksik Bilgi', 'Demirbaş ve personel bilgilerini girin.');
            return;
        }
        this.hrService.addAsset({ ...this.assetDraft }).subscribe({ next: created => {
            this.assets.update(list => [created, ...list]);
            this.showAssetModal.set(false);
            this.toast.success('Zimmet Oluşturuldu', `${created.assetCode} — ${created.assignedTo}`);
        }, error: err => this.toast.error('Zimmet kaydedilemedi', typeof err.error === 'string' ? err.error : 'Kartları kontrol edin.') });
    }

    setAssetStatus(a: AssetAssignment, status: AssetStatus): void {
        this.hrService.updateAssetStatus(a.id, status).subscribe({ next: updated => {
            if (updated) {
                this.assets.update(list => list.map(x => x.id === a.id ? updated : x));
                this.toast.info('Zimmet Güncellendi', `${a.assetCode} → ${this.assetLabel(status)}`);
            }
        }, error: err => this.toast.error('Zimmet güncellenemedi', typeof err.error === 'string' ? err.error : 'İşlem tamamlanamadı.') });
    }

    copyReceipt(a: AssetAssignment): void {
        const text = `ZİMMET TESLİM TUTANAĞI\nKod: ${a.assetCode}\nDemirbaş: ${a.assetName} (${a.category})\nSeri No: ${a.serialNo}\nTeslim Alan: ${a.assignedTo}\nTarih: ${a.assignedDate}\n\nYukarıda bilgileri yer alan demirbaşı çalışır ve eksiksiz olarak teslim aldım.`;
        navigator.clipboard?.writeText(text).then(() => this.toast.success('Kopyalandı', 'Zimmet tutanağı metni panoya kopyalandı.'));
    }

    assetLabel(s: AssetStatus): string {
        return s === 'Assigned' ? 'Zimmetli' : s === 'Returned' ? 'İade Alındı' : 'Bakımda';
    }

    assetBadge(s: AssetStatus): string {
        return s === 'Assigned' ? 'badge-primary' : s === 'Returned' ? 'badge-success' : 'badge-warning';
    }
}
