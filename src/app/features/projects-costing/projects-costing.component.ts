import { sanitizeCsvDocument } from '../../core/security/security.util';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ProjectCostingService } from '../../core/services/project-costing.service';
import { ToastService } from '../../core/services/toast.service';
import { ErpProject, ProjectStatus } from '../../core/models/project-costing.model';

@Component({
    selector: 'app-projects-costing',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Proje &amp; İş Maliyeti<span class="curly">{{ '{' }}{{ projects().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">Taahhüt ve müşteri projelerinde malzeme, işçilik, masraf girişi, net kâr ve marj takibi</p>
        </div>
        <div class="erp-actions">
          <button type="button" class="btn btn-secondary" (click)="exportCsv()">
            <span class="material-icons-outlined">download</span>
            <span>CSV Dışa Aktar</span>
          </button>
          <button type="button" class="btn btn-primary" (click)="showModal.set(true)">
            <span class="material-icons-outlined">add</span>
            <span>Yeni Proje Aç</span>
          </button>
        </div>
      </div>

      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-blue)">
          <span class="kpi-lbl">Toplam Sözleşme Bedeli</span>
          <strong class="kpi-num">₺{{ totalContract().toLocaleString('tr-TR') }}</strong>
          <small>{{ projects().length }} kayıtlı proje</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-orange)">
          <span class="kpi-lbl">Toplam Proje Maliyeti</span>
          <strong class="kpi-num">₺{{ totalCost().toLocaleString('tr-TR') }}</strong>
          <small>Malzeme + işçilik/masraf</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-lime)">
          <span class="kpi-lbl">Toplam Net Proje Kârı</span>
          <strong class="kpi-num" style="color:var(--primary-400)">₺{{ totalProfit().toLocaleString('tr-TR') }}</strong>
          <small>Ortalama marj: %{{ avgMargin() }}</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-green)">
          <span class="kpi-lbl">Tamamlanan Projeler</span>
          <strong class="kpi-num">{{ completedCount() }}</strong>
          <small>Teslim ve kârlılık kapandı</small>
        </div>
      </div>

      <div class="filter-bar">
        <div class="search-box">
          <span class="material-icons-outlined">search</span>
          <input type="text" placeholder="Proje kodu, adı, müşteri veya sorumlu ara..."
                 [ngModel]="search()" (ngModelChange)="search.set($event)" />
        </div>
        <div class="pill-filters">
          <button type="button" class="filter-pill" [class.active]="statusFilter() === 'ALL'" (click)="statusFilter.set('ALL')">Tümü</button>
          <button type="button" class="filter-pill" [class.active]="statusFilter() === 'Active'" (click)="statusFilter.set('Active')">Aktif</button>
          <button type="button" class="filter-pill" [class.active]="statusFilter() === 'Completed'" (click)="statusFilter.set('Completed')">Tamamlanan</button>
          <button type="button" class="filter-pill" [class.active]="statusFilter() === 'OnHold'" (click)="statusFilter.set('OnHold')">Beklemede</button>
        </div>
      </div>

      <div class="proj-grid">
        @for (p of filteredProjects(); track p.id) {
        <div class="proj-card">
          <div class="proj-top">
            <div>
              <span class="code-pill">{{ p.projectCode }}</span>
              <h3>{{ p.name }}</h3>
              <p class="muted-txt">{{ p.customerName }} · Sorumlu: {{ p.managerName }}</p>
            </div>
            <span class="badge" [ngClass]="statusBadge(p.status)">{{ statusLabel(p.status) }}</span>
          </div>

          <div class="cost-grid">
            <div><small>Sözleşme</small><strong>₺{{ p.contractValue.toLocaleString('tr-TR') }}</strong></div>
            <div><small>Maliyet</small><strong>₺{{ (p.materialCost + p.laborAndExpenseCost).toLocaleString('tr-TR') }}</strong></div>
            <div><small>Net Kâr</small><strong [style.color]="profitOf(p) >= 0 ? 'var(--primary-400)' : 'var(--danger)'">₺{{ profitOf(p).toLocaleString('tr-TR') }}</strong></div>
            <div><small>Marj</small><strong [style.color]="marginOf(p) >= 15 ? 'var(--primary-400)' : 'var(--cat-orange)'">%{{ marginOf(p) }}</strong></div>
          </div>

          <div class="prog-wrap">
            <div class="prog-row">
              <span>İlerleme ({{ p.startDate }} → {{ p.dueDate }})</span>
              <strong>%{{ p.progressPct }}</strong>
            </div>
            <div class="prog-track">
              <div class="prog-fill" [style.width.%]="p.progressPct"></div>
            </div>
          </div>

          <div class="proj-foot">
            <span class="muted-txt">Malzeme: ₺{{ p.materialCost.toLocaleString('tr-TR') }} · İşçilik: ₺{{ p.laborAndExpenseCost.toLocaleString('tr-TR') }}</span>
            <div class="foot-btns">
              <button type="button" class="btn btn-secondary btn-sm" (click)="openCostModal(p)">Maliyet İşle</button>
              @if (p.progressPct < 100) {
              <button type="button" class="btn btn-primary btn-sm" (click)="bumpProgress(p)">+%15 İlerlet</button>
              }
            </div>
          </div>
        </div>
        } @empty {
        <div class="empty-card">Filtreye uyan proje kartı bulunamadı.</div>
        }
      </div>

      @if (showModal()) {
      <div class="overlay" (click)="showModal.set(false)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <h3>Yeni Proje &amp; Maliyet Kartı</h3>
          <button type="button" class="act-btn" (click)="showModal.set(false)"><span class="material-icons-outlined">close</span></button>
        </div>
        <div class="form-grid">
          <div class="form-group"><label class="form-label">Proje Adı</label><input class="form-input" [(ngModel)]="draft.name" /></div>
          <div class="form-group"><label class="form-label">Müşteri / Cari</label><input class="form-input" [(ngModel)]="draft.customerName" /></div>
          <div class="form-group"><label class="form-label">Proje Sorumlusu</label><input class="form-input" [(ngModel)]="draft.managerName" /></div>
          <div class="form-group"><label class="form-label">Teslim Tarihi</label><input type="date" class="form-input" [(ngModel)]="draft.dueDate" /></div>
          <div class="form-group"><label class="form-label">Sözleşme Bedeli (₺)</label><input type="number" class="form-input" [(ngModel)]="draft.contractValue" /></div>
          <div class="form-group"><label class="form-label">Tahmini Malzeme (₺)</label><input type="number" class="form-input" [(ngModel)]="draft.materialCost" /></div>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="showModal.set(false)">İptal</button>
          <button type="button" class="btn btn-primary" (click)="save()">Projeyi Aç</button>
        </div>
      </div>
      }

      @if (costTarget(); as ct) {
      <div class="overlay" (click)="costTarget.set(null)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <h3>Maliyet / Masraf İşle — {{ ct.projectCode }}</h3>
          <button type="button" class="act-btn" (click)="costTarget.set(null)"><span class="material-icons-outlined">close</span></button>
        </div>
        <p class="muted-txt" style="margin-bottom:14px">{{ ct.name }} · Mevcut kâr: ₺{{ profitOf(ct).toLocaleString('tr-TR') }} (%{{ marginOf(ct) }})</p>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Ek Malzeme Maliyeti (₺)</label>
            <input type="number" class="form-input" [(ngModel)]="costDraft.material" min="0" />
          </div>
          <div class="form-group">
            <label class="form-label">Ek İşçilik / Taşeron / Masraf (₺)</label>
            <input type="number" class="form-input" [(ngModel)]="costDraft.labor" min="0" />
          </div>
        </div>
        <div class="preview-strip">
          <span>Güncel Tahmini Net Kâr:</span>
          <strong>₺{{ (profitOf(ct) - costDraft.material - costDraft.labor).toLocaleString('tr-TR') }}</strong>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="costTarget.set(null)">İptal</button>
          <button type="button" class="btn btn-primary" (click)="saveCost()">Maliyeti Kaydet</button>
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
      .proj-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(360px, 1fr)); gap: 16px; }
      .proj-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; padding: 20px; display: flex; flex-direction: column; gap: 14px; }
      .proj-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; }
      .code-pill { display: inline-block; padding: 2px 9px; border-radius: 999px; background: rgba(185,255,102,0.14); color: var(--primary-400); font-size: 0.72rem; font-weight: 700; margin-bottom: 5px; }
      .proj-top h3 { font-size: 1.04rem; font-weight: 700; }
      .cost-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; background: var(--bg-elevated); padding: 12px; border-radius: 14px; }
      .cost-grid small { display: block; font-size: 0.68rem; color: var(--text-muted); }
      .cost-grid strong { font-size: 0.92rem; color: var(--text-primary); }
      .prog-row { display: flex; justify-content: space-between; font-size: 0.75rem; color: var(--text-secondary); margin-bottom: 6px; }
      .prog-track { height: 8px; border-radius: 999px; background: var(--bg-elevated); overflow: hidden; }
      .prog-fill { height: 100%; border-radius: 999px; background: var(--cat-lime); transition: width 260ms ease; }
      .proj-foot { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
      .foot-btns { display: flex; gap: 8px; }
      .empty-card { grid-column: 1 / -1; padding: 28px; text-align: center; background: var(--bg-card); border: 1px dashed var(--border-color); border-radius: 20px; color: var(--text-muted); font-size: 0.85rem; }
      .preview-strip { margin-top: 14px; padding: 12px 14px; border-radius: 14px; background: var(--bg-elevated); display: flex; justify-content: space-between; align-items: center; font-size: 0.84rem; }
      .preview-strip strong { color: var(--primary-400); font-size: 1rem; }
      .muted-txt { color: var(--text-muted); font-size: 0.74rem; }
      .act-btn { width: 32px; height: 32px; border-radius: 999px; background: var(--bg-elevated); color: var(--text-secondary); display: inline-flex; align-items: center; justify-content: center; }
      .erp-modal { width: 580px; max-width: 94vw; border-radius: 26px; padding: 24px; }
      .modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
      .form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
      .modal-foot { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
      @media (max-width: 900px) { .kpi-strip, .cost-grid { grid-template-columns: repeat(2, 1fr); } .form-grid { grid-template-columns: 1fr; } }
    `]
})
export class ProjectsCostingComponent implements OnInit {
    private projService = inject(ProjectCostingService);
    private toast = inject(ToastService);

    projects = signal<ErpProject[]>([]);
    search = signal('');
    statusFilter = signal<'ALL' | ProjectStatus>('ALL');
    showModal = signal(false);
    costTarget = signal<ErpProject | null>(null);
    costDraft = { material: 0, labor: 0 };

    draft = {
        name: '',
        customerName: '',
        managerName: 'Emre Yılmaz',
        startDate: new Date().toISOString().split('T')[0],
        dueDate: '2027-02-28',
        contractValue: 250000,
        materialCost: 120000,
        laborAndExpenseCost: 35000,
        progressPct: 10,
        status: 'Active' as ProjectStatus
    };

    readonly filteredProjects = computed(() => {
        const q = this.search().trim().toLowerCase();
        const st = this.statusFilter();
        return this.projects().filter(p =>
            (st === 'ALL' || p.status === st) &&
            (!q || p.projectCode.toLowerCase().includes(q) || p.name.toLowerCase().includes(q) || p.customerName.toLowerCase().includes(q) || p.managerName.toLowerCase().includes(q))
        );
    });

    readonly totalContract = computed(() => this.projects().reduce((s, p) => s + p.contractValue, 0));
    readonly totalCost = computed(() => this.projects().reduce((s, p) => s + p.materialCost + p.laborAndExpenseCost, 0));
    readonly totalProfit = computed(() => this.totalContract() - this.totalCost());
    readonly avgMargin = computed(() => this.totalContract() > 0 ? Math.round((this.totalProfit() / this.totalContract()) * 100) : 0);
    readonly completedCount = computed(() => this.projects().filter(p => p.status === 'Completed').length);

    ngOnInit(): void {
        this.projService.getAll().subscribe(list => this.projects.set(list));
    }

    profitOf(p: ErpProject): number {
        return p.contractValue - p.materialCost - p.laborAndExpenseCost;
    }

    marginOf(p: ErpProject): number {
        return p.contractValue > 0 ? Math.round((this.profitOf(p) / p.contractValue) * 100) : 0;
    }

    openCostModal(p: ErpProject): void {
        this.costDraft = { material: 0, labor: 0 };
        this.costTarget.set(p);
    }

    saveCost(): void {
        const target = this.costTarget();
        if (!target) return;
        const m = Number(this.costDraft.material) || 0;
        const l = Number(this.costDraft.labor) || 0;
        if (m <= 0 && l <= 0) {
            this.toast.warning('Geçersiz Tutar', 'Malzeme veya işçilik tutarı 0\'dan büyük olmalıdır.');
            return;
        }
        this.projService.addCost(target.id, m, l).subscribe(updated => {
            if (updated) {
                this.projects.update(list => list.map(x => x.id === target.id ? updated : x));
                this.costTarget.set(null);
                this.toast.success('Maliyet İşlendi', `${target.projectCode} yeni kâr marjı: %${this.marginOf(updated)}`);
            }
        });
    }

    bumpProgress(p: ErpProject): void {
        const next = Math.min(100, p.progressPct + 15);
        this.projService.updateProgress(p.id, next).subscribe(updated => {
            if (updated) {
                this.projects.update(list => list.map(x => x.id === p.id ? updated : x));
                this.toast.success('İlerleme Kaydedildi', `${p.projectCode} → %${updated.progressPct}`);
            }
        });
    }

    save(): void {
        if (!this.draft.name.trim() || !this.draft.customerName.trim()) {
            this.toast.warning('Eksik Bilgi', 'Proje ve müşteri adını girin.');
            return;
        }
        this.projService.create({ ...this.draft, name: this.draft.name.trim() }).subscribe(created => {
            this.projects.update(list => [created, ...list]);
            this.showModal.set(false);
            this.draft.name = '';
            this.draft.customerName = '';
            this.toast.success('Proje Açıldı', `${created.projectCode} maliyet takibine alındı.`);
        });
    }

    exportCsv(): void {
        const headers = ['Kod', 'Proje Adı', 'Müşteri', 'Sorumlu', 'Sözleşme (₺)', 'Malzeme (₺)', 'İşçilik (₺)', 'Net Kâr (₺)', 'Marj (%)', 'İlerleme (%)', 'Durum'];
        const rows = this.filteredProjects().map(p => [
            p.projectCode, p.name, p.customerName, p.managerName, p.contractValue, p.materialCost, p.laborAndExpenseCost,
            this.profitOf(p), this.marginOf(p), p.progressPct, this.statusLabel(p.status)
        ]);
        const csv = '\uFEFF' + [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
        const blob = new Blob([sanitizeCsvDocument(csv)], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `proje-maliyetleri-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        this.toast.success('CSV İndirildi', 'Proje kârlılık tablosu dışa aktarıldı.');
    }

    statusLabel(s: ProjectStatus): string {
        return s === 'Completed' ? 'Tamamlandı' : s === 'Active' ? 'Aktif' : s === 'OnHold' ? 'Beklemede' : 'Planlandı';
    }

    statusBadge(s: ProjectStatus): string {
        return s === 'Completed' ? 'badge-success' : s === 'Active' ? 'badge-primary' : 'badge-warning';
    }
}
