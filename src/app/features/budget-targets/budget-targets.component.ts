import { sanitizeCsvDocument } from '../../core/security/security.util';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BudgetTargetService } from '../../core/services/budget-target.service';
import { ToastService } from '../../core/services/toast.service';
import { BudgetKind, BudgetTarget } from '../../core/models/budget-target.model';

@Component({
    selector: 'app-budget-targets',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Bütçe &amp; Hedef Planlama<span class="curly">{{ '{' }}{{ items().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">Departman gelir hedefleri, gider bütçe limitleri, gerçekleşme oranı ve aşım uyarıları</p>
        </div>
        <div class="erp-actions">
          <button type="button" class="btn btn-secondary" (click)="exportCsv()">
            <span class="material-icons-outlined">download</span>
            <span>CSV</span>
          </button>
          <button type="button" class="btn btn-primary" (click)="showModal.set(true)">
            <span class="material-icons-outlined">add</span>
            <span>Yeni Bütçe / Hedef</span>
          </button>
        </div>
      </div>

      <!-- KPI Strip -->
      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-lime)">
          <span class="kpi-lbl">Toplam Gelir Hedefi</span>
          <strong class="kpi-num" style="color:var(--primary-400)">₺{{ revenuePlanned().toLocaleString('tr-TR') }}</strong>
          <small>Gerçekleşen: ₺{{ revenueActual().toLocaleString('tr-TR') }} (%{{ revenuePct() }})</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-purple)">
          <span class="kpi-lbl">Toplam Gider Bütçesi</span>
          <strong class="kpi-num">₺{{ expensePlanned().toLocaleString('tr-TR') }}</strong>
          <small>Harcanan: ₺{{ expenseActual().toLocaleString('tr-TR') }} (%{{ expensePct() }})</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-red)">
          <span class="kpi-lbl">Bütçe Aşımı Uyarısı</span>
          <strong class="kpi-num">{{ overrunCount() }}</strong>
          <small>Limiti aşan gider kalemi</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-green)">
          <span class="kpi-lbl">Net Tahmini Kâr Marjı</span>
          <strong class="kpi-num">₺{{ (revenueActual() - expenseActual()).toLocaleString('tr-TR') }}</strong>
          <small>Gerçekleşen gelir - gider</small>
        </div>
      </div>

      <!-- Filter Pills -->
      <div class="tab-pills">
        <button type="button" class="tab-pill" [class.active]="kindFilter() === 'ALL'" (click)="kindFilter.set('ALL')">Tümü ({{ items().length }})</button>
        <button type="button" class="tab-pill" [class.active]="kindFilter() === 'RevenueTarget'" (click)="kindFilter.set('RevenueTarget')">Gelir Hedefleri</button>
        <button type="button" class="tab-pill" [class.active]="kindFilter() === 'ExpenseBudget'" (click)="kindFilter.set('ExpenseBudget')">Gider Bütçeleri</button>
        <button type="button" class="tab-pill" [class.active]="kindFilter() === 'OVERRUN'" (click)="kindFilter.set('OVERRUN')">Bütçe Aşımı ({{ overrunCount() }})</button>
      </div>

      <!-- Budget & Target Cards -->
      <div class="budget-grid">
        @for (b of filteredItems(); track b.id) {
        <div class="budget-card" [class.overrun]="isOverrun(b)">
          <div class="budget-top">
            <div>
              <span class="kind-chip" [attr.data-kind]="b.kind">{{ b.kind === 'RevenueTarget' ? 'Gelir Hedefi' : 'Gider Bütçesi' }}</span>
              <h3>{{ b.title }}</h3>
              <p class="muted-txt">{{ b.department }} · {{ b.period }} · {{ b.ownerName }}</p>
            </div>
            <span class="pct-pill" [class.danger]="isOverrun(b)">%{{ pct(b) }}</span>
          </div>

          <div class="budget-nums">
            <div><small>Planlanan</small><strong>₺{{ b.plannedAmount.toLocaleString('tr-TR') }}</strong></div>
            <div><small>Gerçekleşen</small><strong style="color:var(--primary-400)">₺{{ b.actualAmount.toLocaleString('tr-TR') }}</strong></div>
            <div>
              <small>Sapma (Kalan)</small>
              <strong [style.color]="isOverrun(b) ? 'var(--danger)' : 'var(--text-primary)'">
                {{ variance(b) >= 0 ? '+' : '−' }}₺{{ Math.abs(variance(b)).toLocaleString('tr-TR') }}
              </strong>
            </div>
          </div>

          <div class="prog-track">
            <div class="prog-fill"
              [style.width.%]="Math.min(100, pct(b))"
              [style.background]="isOverrun(b) ? 'var(--cat-red)' : (b.kind === 'RevenueTarget' ? 'var(--cat-lime)' : 'var(--cat-cyan)')">
            </div>
          </div>

          <div class="budget-foot">
            <span class="muted-txt">{{ isOverrun(b) ? '⚠ Bütçe limiti aşıldı' : 'Plan dahilinde ilerliyor' }}</span>
            <div style="display:flex; gap:6px;">
              <button type="button" class="btn btn-secondary btn-sm" (click)="openEditActual(b)">Tutar Gir</button>
              <button type="button" class="btn btn-primary btn-sm" (click)="quickAddActual(b)">+₺10K</button>
            </div>
          </div>
        </div>
        }
      </div>

      @if (editingTarget(); as ed) {
      <div class="overlay" (click)="editingTarget.set(null)"></div>
      <div class="modal erp-modal" style="width:440px;">
        <div class="modal-head">
          <h3>Gerçekleşme Güncelle — {{ ed.title }}</h3>
          <button type="button" class="act-btn" (click)="editingTarget.set(null)"><span class="material-icons-outlined">close</span></button>
        </div>
        <div class="form-group">
          <label class="form-label">Güncel Gerçekleşen Tutar (₺)</label>
          <input type="number" min="0" class="form-input" [(ngModel)]="editActualValue" />
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="editingTarget.set(null)">İptal</button>
          <button type="button" class="btn btn-primary" (click)="saveEditActual(ed)">Güncelle</button>
        </div>
      </div>
      }

      @if (showModal()) {
      <div class="overlay" (click)="showModal.set(false)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <h3>Yeni Bütçe / Hedef Tanımla</h3>
          <button type="button" class="act-btn" (click)="showModal.set(false)"><span class="material-icons-outlined">close</span></button>
        </div>
        <div class="form-grid">
          <div class="form-group"><label class="form-label">Başlık</label><input class="form-input" [(ngModel)]="draft.title" placeholder="Örn: Q1 Satış Hedefi" /></div>
          <div class="form-group"><label class="form-label">Departman / Şube</label><input class="form-input" [(ngModel)]="draft.department" /></div>
          <div class="form-group">
            <label class="form-label">Tür</label>
            <select class="form-input" [(ngModel)]="draft.kind">
              <option value="RevenueTarget">Gelir Hedefi</option>
              <option value="ExpenseBudget">Gider Bütçesi</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">Dönem</label><input type="month" class="form-input" [(ngModel)]="draft.period" /></div>
          <div class="form-group"><label class="form-label">Planlanan Tutar (₺)</label><input type="number" class="form-input" [(ngModel)]="draft.plannedAmount" /></div>
          <div class="form-group"><label class="form-label">Sorumlu</label><input class="form-input" [(ngModel)]="draft.ownerName" /></div>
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
      .erp-actions { display: flex; gap: 10px; flex-wrap: wrap; }
      .tab-pills { display: inline-flex; padding: 4px; border-radius: 999px; background: var(--bg-card); border: 1px solid var(--border-color); flex-wrap: wrap; align-self: flex-start; }
      .tab-pill { padding: 7px 14px; border-radius: 999px; font-size: 0.8rem; color: var(--text-secondary); font-weight: 500; }
      .tab-pill.active { background: var(--bg-hover); color: var(--text-primary); font-weight: 600; }
      .erp-title { font-size: 1.9rem; font-weight: 700; letter-spacing: -0.03em; }
      .curly { font-family: 'Space Grotesk', sans-serif; font-size: 0.78rem; color: var(--text-muted); vertical-align: super; margin-left: 4px; }
      .erp-sub { font-size: 0.84rem; color: var(--text-muted); margin-top: 2px; }
      .kpi-strip { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
      .kpi-box { background: var(--bg-card); border: 1px solid var(--border-color); border-top: 3px solid var(--accent); border-radius: 20px; padding: 16px 18px; display: flex; flex-direction: column; gap: 4px; }
      .kpi-lbl { font-size: 0.76rem; color: var(--text-muted); }
      .kpi-num { font-size: 1.48rem; font-weight: 700; color: var(--text-primary); }
      .kpi-box small { font-size: 0.72rem; color: var(--text-secondary); }
      .budget-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(340px, 1fr)); gap: 16px; }
      .budget-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; padding: 20px; display: flex; flex-direction: column; gap: 14px; }
      .budget-card.overrun { border-color: rgba(197,80,80,0.55); }
      .budget-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
      .budget-top h3 { font-size: 1.02rem; font-weight: 700; margin-top: 4px; }
      .kind-chip { display: inline-block; padding: 2px 9px; border-radius: 999px; font-size: 0.7rem; font-weight: 600; color: #fff; }
      .kind-chip[data-kind="RevenueTarget"] { background: var(--cat-green); }
      .kind-chip[data-kind="ExpenseBudget"] { background: var(--cat-purple); }
      .pct-pill { padding: 4px 11px; border-radius: 999px; background: rgba(185,255,102,0.14); color: var(--primary-400); font-weight: 700; font-size: 0.84rem; }
      .pct-pill.danger { background: var(--danger-bg); color: var(--danger); }
      .budget-nums { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; background: var(--bg-elevated); padding: 12px; border-radius: 14px; }
      .budget-nums small { display: block; font-size: 0.7rem; color: var(--text-muted); }
      .budget-nums strong { font-size: 1.1rem; color: var(--text-primary); }
      .prog-track { height: 9px; border-radius: 999px; background: var(--bg-elevated); overflow: hidden; }
      .prog-fill { height: 100%; border-radius: 999px; transition: width 300ms ease; }
      .budget-foot { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
      .muted-txt { color: var(--text-muted); font-size: 0.75rem; }
      .act-btn { width: 32px; height: 32px; border-radius: 999px; background: var(--bg-elevated); color: var(--text-secondary); display: inline-flex; align-items: center; justify-content: center; }
      .erp-modal { width: 580px; max-width: 94vw; border-radius: 26px; padding: 24px; }
      .modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
      .form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
      .modal-foot { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
      @media (max-width: 900px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } .form-grid { grid-template-columns: 1fr; } }
    `]
})
export class BudgetTargetComponent implements OnInit {
    private budgetService = inject(BudgetTargetService);
    private toast = inject(ToastService);

    readonly Math = Math;
    items = signal<BudgetTarget[]>([]);
    kindFilter = signal<'ALL' | BudgetKind | 'OVERRUN'>('ALL');
    editingTarget = signal<BudgetTarget | null>(null);
    editActualValue = 0;
    showModal = signal(false);

    readonly filteredItems = computed(() => {
        const f = this.kindFilter();
        if (f === 'ALL') return this.items();
        if (f === 'OVERRUN') return this.items().filter(b => this.isOverrun(b));
        return this.items().filter(b => b.kind === f);
    });

    draft = {
        period: `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`,
        title: '',
        department: 'Satış & Saha',
        kind: 'RevenueTarget' as BudgetKind,
        plannedAmount: 100000,
        actualAmount: 0,
        ownerName: 'Yönetim'
    };

    readonly revenuePlanned = computed(() => this.items().filter(b => b.kind === 'RevenueTarget').reduce((s, b) => s + b.plannedAmount, 0));
    readonly revenueActual = computed(() => this.items().filter(b => b.kind === 'RevenueTarget').reduce((s, b) => s + b.actualAmount, 0));
    readonly revenuePct = computed(() => this.revenuePlanned() ? Math.round((this.revenueActual() / this.revenuePlanned()) * 100) : 0);
    readonly expensePlanned = computed(() => this.items().filter(b => b.kind === 'ExpenseBudget').reduce((s, b) => s + b.plannedAmount, 0));
    readonly expenseActual = computed(() => this.items().filter(b => b.kind === 'ExpenseBudget').reduce((s, b) => s + b.actualAmount, 0));
    readonly expensePct = computed(() => this.expensePlanned() ? Math.round((this.expenseActual() / this.expensePlanned()) * 100) : 0);
    readonly overrunCount = computed(() => this.items().filter(b => this.isOverrun(b)).length);

    ngOnInit(): void {
        this.budgetService.getAll().subscribe(list => this.items.set(list));
    }

    pct(b: BudgetTarget): number {
        return b.plannedAmount > 0 ? Math.round((b.actualAmount / b.plannedAmount) * 100) : 0;
    }

    isOverrun(b: BudgetTarget): boolean {
        return b.kind === 'ExpenseBudget' && b.actualAmount > b.plannedAmount;
    }

    variance(b: BudgetTarget): number {
        return b.kind === 'RevenueTarget' ? b.actualAmount - b.plannedAmount : b.plannedAmount - b.actualAmount;
    }

    openEditActual(b: BudgetTarget): void {
        this.editActualValue = b.actualAmount;
        this.editingTarget.set(b);
    }

    saveEditActual(b: BudgetTarget): void {
        const nextVal = Math.max(0, Number(this.editActualValue) || 0);
        this.budgetService.updateActual(b.id, nextVal).subscribe(updated => {
            if (updated) {
                this.items.update(list => list.map(x => x.id === b.id ? updated : x));
                this.editingTarget.set(null);
                this.toast.success('Gerçekleşme Güncellendi', `${b.title}: ₺${nextVal.toLocaleString('tr-TR')}`);
            }
        });
    }

    exportCsv(): void {
        const header = 'Donem;Baslik;Departman;Tur;Planlanan;Gerceklesen;GerceklesmePct;Sorumlu';
        const lines = this.filteredItems().map(b =>
            `${b.period};${b.title};${b.department};${b.kind};${b.plannedAmount};${b.actualAmount};${this.pct(b)};${b.ownerName}`
        );
        const blob = new Blob([sanitizeCsvDocument([header, ...lines].join('\n'))], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `stoknet-butce-hedef-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        this.toast.success('CSV İndirildi', `${this.filteredItems().length} bütçe kaydı dışa aktarıldı.`);
    }

    quickAddActual(b: BudgetTarget): void {
        const nextVal = b.actualAmount + 10000;
        this.budgetService.updateActual(b.id, nextVal).subscribe(updated => {
            if (updated) {
                this.items.update(list => list.map(x => x.id === b.id ? updated : x));
                this.toast.info('Gerçekleşme Güncellendi', `${b.title}: ₺${nextVal.toLocaleString('tr-TR')}`);
            }
        });
    }

    save(): void {
        if (!this.draft.title.trim() || this.draft.plannedAmount <= 0) {
            this.toast.warning('Eksik Bilgi', 'Başlık ve planlanan tutarı girin.');
            return;
        }
        this.budgetService.create({ ...this.draft, title: this.draft.title.trim() }).subscribe(created => {
            this.items.update(list => [created, ...list]);
            this.showModal.set(false);
            this.toast.success('Eklendi', `${created.title} planlamaya eklendi.`);
        });
    }
}
