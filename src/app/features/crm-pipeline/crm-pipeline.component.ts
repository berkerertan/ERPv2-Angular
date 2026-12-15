import { sanitizeCsvDocument } from '../../core/security/security.util';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CrmService } from '../../core/services/crm.service';
import { ToastService } from '../../core/services/toast.service';
import { CrmDeal, DealStage } from '../../core/models/crm.model';

@Component({
    selector: 'app-crm-pipeline',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">CRM &amp; Satış Hunisi<span class="curly">{{ '{' }}{{ filteredDeals().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">B2B fırsat yönetimi, ağırlıklı ciro tahmini ve aşamalı satış Kanban panosu · Kazanım oranı: %{{ winRatePct() }}</p>
        </div>
        <div class="erp-actions">
          <button type="button" class="btn btn-secondary" (click)="exportCsv()">
            <span class="material-icons-outlined">download</span>
            <span>CSV</span>
          </button>
          <button type="button" class="btn btn-primary" (click)="showModal.set(true)">
            <span class="material-icons-outlined">add</span>
            <span>Yeni Fırsat Ekle</span>
          </button>
        </div>
      </div>

      <!-- KPI Strip -->
      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-blue)">
          <span class="kpi-lbl">Toplam Huni Hacmi</span>
          <strong class="kpi-num">₺{{ totalPipeline().toLocaleString('tr-TR') }}</strong>
          <small>{{ filteredDeals().length }} filtrelenmiş fırsat</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-lime)">
          <span class="kpi-lbl">Ağırlıklı Ciro Tahmini</span>
          <strong class="kpi-num" style="color:var(--primary-400)">₺{{ weightedForecast().toLocaleString('tr-TR') }}</strong>
          <small>Olasılık (%) ağırlıklı beklenen</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-green)">
          <span class="kpi-lbl">Kazanılan Fırsatlar</span>
          <strong class="kpi-num">₺{{ wonTotal().toLocaleString('tr-TR') }}</strong>
          <small>{{ wonCount() }} satışa dönüştü (%{{ winRatePct() }})</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-purple)">
          <span class="kpi-lbl">Ortalama Kapanış Olasılığı</span>
          <strong class="kpi-num">%{{ avgProb() }}</strong>
          <small>Aktif fırsatlar ortalaması</small>
        </div>
      </div>

      <!-- Search & Filter Bar -->
      <div class="filter-bar">
        <div class="search-wrap">
          <span class="material-icons-outlined">search</span>
          <input type="text" placeholder="Fırsat adı, firma veya yetkili ara..." [ngModel]="search()" (ngModelChange)="search.set($event)" />
        </div>
        <div class="filter-selects">
          <select class="form-input f-sel" [ngModel]="ownerFilter()" (ngModelChange)="ownerFilter.set($event)">
            <option value="">Tüm Temsilciler</option>
            @for (o of owners(); track o) { <option [value]="o">{{ o }}</option> }
          </select>
          <select class="form-input f-sel" [ngModel]="sourceFilter()" (ngModelChange)="sourceFilter.set($event)">
            <option value="">Tüm Kaynaklar</option>
            <option value="Saha Satış">Saha Satış</option>
            <option value="Web Sitesi">Web Sitesi</option>
            <option value="Referans">Referans</option>
            <option value="Pazaryeri">Pazaryeri</option>
            <option value="Fuar">Fuar</option>
          </select>
        </div>
      </div>

      <!-- 5-Stage Kanban Board -->
      <div class="kanban-board">
        @for (col of columns; track col.stage) {
        <div class="kanban-col">
          <div class="kanban-col-head" [style.border-top-color]="col.color">
            <div class="col-title-row">
              <span class="col-dot" [style.background]="col.color"></span>
              <h3>{{ col.label }}</h3>
              <span class="col-count">{{ dealsByStage(col.stage).length }}</span>
            </div>
            <div class="col-sum">₺{{ stageSum(col.stage).toLocaleString('tr-TR') }}</div>
          </div>

          <div class="kanban-cards">
            @for (d of dealsByStage(col.stage); track d.id) {
            <div class="deal-card">
              <div class="deal-top">
                <span class="deal-code">{{ d.dealCode }}</span>
                <span class="deal-prob">%{{ d.probability }}</span>
              </div>
              <h4 class="deal-title">{{ d.title }}</h4>
              <div class="deal-company">{{ d.companyName }}</div>
              <div class="deal-val">₺{{ d.value.toLocaleString('tr-TR') }}</div>
              @if (d.nextAction) {
              <div class="deal-next">{{ d.nextAction }}</div>
              }
              <div class="deal-foot">
                <span class="deal-owner">{{ d.ownerName }}</span>
                <div class="deal-btns">
                  @if (prevStageOf(d.stage); as prv) {
                  <button type="button" class="move-btn move-btn--back" title="Önceki Aşamaya Al" (click)="move(d, prv)">
                    <span class="material-icons-outlined">arrow_back</span>
                  </button>
                  }
                  @if (nextStageOf(d.stage); as nxt) {
                  <button type="button" class="move-btn" (click)="move(d, nxt)">
                    <span>İlerlet</span>
                    <span class="material-icons-outlined">arrow_forward</span>
                  </button>
                  }
                </div>
              </div>
            </div>
            }
          </div>
        </div>
        }
      </div>

      <!-- Create Deal Modal -->
      @if (showModal()) {
      <div class="overlay" (click)="showModal.set(false)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <h3>Yeni Satış Fırsatı</h3>
          <button type="button" class="act-btn" (click)="showModal.set(false)">
            <span class="material-icons-outlined">close</span>
          </button>
        </div>
        <div class="form-grid">
          <div class="form-group"><label class="form-label">Fırsat Başlığı</label><input class="form-input" [(ngModel)]="draft.title" placeholder="Örn: Yıllık Hırdavat Tedariki" /></div>
          <div class="form-group"><label class="form-label">Firma / Cari</label><input class="form-input" [(ngModel)]="draft.companyName" /></div>
          <div class="form-group"><label class="form-label">Yetkili Kişi</label><input class="form-input" [(ngModel)]="draft.contactPerson" /></div>
          <div class="form-group"><label class="form-label">Telefon</label><input class="form-input" [(ngModel)]="draft.phone" /></div>
          <div class="form-group"><label class="form-label">Tahmini Tutar (₺)</label><input type="number" class="form-input" [(ngModel)]="draft.value" /></div>
          <div class="form-group"><label class="form-label">Kapanış Tarihi</label><input type="date" class="form-input" [(ngModel)]="draft.expectedCloseDate" /></div>
          <div class="form-group"><label class="form-label">Satış Temsilcisi</label><input class="form-input" [(ngModel)]="draft.ownerName" /></div>
          <div class="form-group">
            <label class="form-label">Kaynak</label>
            <select class="form-input" [(ngModel)]="draft.source">
              <option value="Saha Satış">Saha Satış</option>
              <option value="Web Sitesi">Web Sitesi</option>
              <option value="Referans">Referans</option>
              <option value="Pazaryeri">Pazaryeri</option>
              <option value="Fuar">Fuar</option>
            </select>
          </div>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="showModal.set(false)">İptal</button>
          <button type="button" class="btn btn-primary" (click)="save()">Fırsatı Kaydet</button>
        </div>
      </div>
      }
    </div>
    `,
    styles: [`
      .erp-page { max-width: var(--content-max-width); margin: 0 auto; display: flex; flex-direction: column; gap: 18px; }
      .erp-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px; }
      .erp-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
      .filter-bar { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; }
      .search-wrap { display: flex; align-items: center; gap: 8px; padding: 8px 14px; border-radius: 999px; background: var(--bg-card); border: 1px solid var(--border-color); min-width: 240px; flex: 1; max-width: 380px; }
      .search-wrap input { flex: 1; color: var(--text-primary); font-size: 0.84rem; background: transparent; border: none; outline: none; }
      .search-wrap .material-icons-outlined { font-size: 18px; color: var(--text-muted); }
      .filter-selects { display: flex; gap: 8px; flex-wrap: wrap; }
      .f-sel { width: auto; min-width: 150px; border-radius: 999px; padding: 7px 12px; font-size: 0.8rem; }
      .deal-btns { display: inline-flex; gap: 4px; align-items: center; }
      .move-btn--back { background: var(--bg-card); color: var(--text-secondary); border: 1px solid var(--border-color); padding: 4px 6px; }
      .erp-title { font-size: 1.9rem; font-weight: 700; letter-spacing: -0.03em; }
      .curly { font-family: 'Space Grotesk', sans-serif; font-size: 0.78rem; color: var(--text-muted); vertical-align: super; margin-left: 4px; }
      .erp-sub { font-size: 0.84rem; color: var(--text-muted); margin-top: 2px; }
      .kpi-strip { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
      .kpi-box { background: var(--bg-card); border: 1px solid var(--border-color); border-top: 3px solid var(--accent); border-radius: 20px; padding: 16px 18px; display: flex; flex-direction: column; gap: 4px; }
      .kpi-lbl { font-size: 0.76rem; color: var(--text-muted); }
      .kpi-num { font-size: 1.48rem; font-weight: 700; color: var(--text-primary); }
      .kpi-box small { font-size: 0.72rem; color: var(--text-secondary); }
      .kanban-board { display: grid; grid-template-columns: repeat(5, minmax(230px, 1fr)); gap: 12px; overflow-x: auto; padding-bottom: 6px; }
      .kanban-col { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 22px; display: flex; flex-direction: column; min-height: 420px; overflow: hidden; }
      .kanban-col-head { padding: 14px 14px 10px; border-top: 3px solid var(--cat-blue); border-bottom: 1px solid var(--border-color); }
      .col-title-row { display: flex; align-items: center; gap: 7px; }
      .col-dot { width: 8px; height: 8px; border-radius: 50%; }
      .col-title-row h3 { font-size: 0.86rem; font-weight: 700; flex: 1; }
      .col-count { padding: 1px 8px; border-radius: 999px; background: var(--bg-elevated); font-size: 0.72rem; color: var(--text-secondary); }
      .col-sum { font-size: 0.76rem; font-weight: 600; color: var(--primary-400); margin-top: 4px; }
      .kanban-cards { padding: 10px; display: flex; flex-direction: column; gap: 10px; flex: 1; }
      .deal-card { background: var(--bg-elevated); border: 1px solid var(--border-color); border-radius: 16px; padding: 12px; display: flex; flex-direction: column; gap: 6px; transition: transform 160ms; }
      .deal-card:hover { transform: translateY(-2px); border-color: var(--border-light); }
      .deal-top { display: flex; justify-content: space-between; font-size: 0.7rem; }
      .deal-code { color: var(--text-muted); font-weight: 600; }
      .deal-prob { padding: 1px 7px; border-radius: 999px; background: rgba(185,255,102,0.14); color: var(--primary-400); font-weight: 700; }
      .deal-title { font-size: 0.85rem; font-weight: 700; color: var(--text-primary); line-height: 1.3; }
      .deal-company { font-size: 0.74rem; color: var(--text-secondary); }
      .deal-val { font-size: 1rem; font-weight: 700; color: var(--primary-400); margin-top: 2px; }
      .deal-next { font-size: 0.72rem; color: var(--text-muted); background: var(--bg-card); padding: 6px 8px; border-radius: 10px; }
      .deal-foot { display: flex; justify-content: space-between; align-items: center; margin-top: 4px; padding-top: 6px; border-top: 1px solid var(--border-color); }
      .deal-owner { font-size: 0.72rem; color: var(--text-muted); }
      .move-btn { display: inline-flex; align-items: center; gap: 3px; padding: 4px 9px; border-radius: 999px; background: var(--cat-lime); color: #0b0f17; font-size: 0.7rem; font-weight: 700; }
      .move-btn .material-icons-outlined { font-size: 13px; }
      .act-btn { width: 32px; height: 32px; border-radius: 999px; background: var(--bg-elevated); color: var(--text-secondary); display: inline-flex; align-items: center; justify-content: center; }
      .erp-modal { width: 620px; max-width: 94vw; border-radius: 26px; padding: 24px; }
      .modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
      .form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
      .modal-foot { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
      @media (max-width: 900px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } .form-grid { grid-template-columns: 1fr; } }
    `]
})
export class CrmPipelineComponent implements OnInit {
    private crm = inject(CrmService);
    private toast = inject(ToastService);

    deals = signal<CrmDeal[]>([]);
    search = signal('');
    ownerFilter = signal('');
    sourceFilter = signal('');
    showModal = signal(false);

    readonly columns: { stage: DealStage; label: string; color: string }[] = [
        { stage: 'Lead', label: 'Yeni Aday', color: 'var(--cat-cyan)' },
        { stage: 'Contacted', label: 'İletişimde', color: 'var(--cat-blue)' },
        { stage: 'Proposal', label: 'Teklif Verildi', color: 'var(--cat-purple)' },
        { stage: 'Negotiation', label: 'Pazarlık', color: 'var(--cat-orange)' },
        { stage: 'Won', label: 'Kazanıldı', color: 'var(--cat-green)' }
    ];

    draft = {
        title: '',
        companyName: '',
        contactPerson: '',
        phone: '',
        value: 50000,
        ownerName: 'Mert Demir',
        expectedCloseDate: new Date().toISOString().split('T')[0],
        source: 'Saha Satış' as CrmDeal['source']
    };

    readonly owners = computed(() => Array.from(new Set(this.deals().map(d => d.ownerName))).sort());
    readonly filteredDeals = computed(() => {
        const q = this.search().toLowerCase().trim();
        const owner = this.ownerFilter();
        const src = this.sourceFilter();
        return this.deals().filter(d => {
            if (owner && d.ownerName !== owner) return false;
            if (src && d.source !== src) return false;
            if (!q) return true;
            return d.title.toLowerCase().includes(q) || d.companyName.toLowerCase().includes(q) || d.contactPerson.toLowerCase().includes(q) || d.dealCode.toLowerCase().includes(q);
        });
    });

    readonly totalPipeline = computed(() => this.filteredDeals().reduce((s, d) => s + d.value, 0));
    readonly weightedForecast = computed(() => Math.round(this.filteredDeals().reduce((s, d) => s + (d.value * d.probability / 100), 0)));
    readonly wonTotal = computed(() => this.filteredDeals().filter(d => d.stage === 'Won').reduce((s, d) => s + d.value, 0));
    readonly wonCount = computed(() => this.filteredDeals().filter(d => d.stage === 'Won').length);
    readonly winRatePct = computed(() => {
        const list = this.filteredDeals();
        return list.length ? Math.round((this.wonCount() / list.length) * 100) : 0;
    });
    readonly avgProb = computed(() => {
        const list = this.filteredDeals();
        return list.length ? Math.round(list.reduce((s, d) => s + d.probability, 0) / list.length) : 0;
    });

    ngOnInit(): void {
        this.crm.getAll().subscribe(list => this.deals.set(list));
    }

    dealsByStage(stage: DealStage): CrmDeal[] {
        return this.filteredDeals().filter(d => d.stage === stage);
    }

    stageSum(stage: DealStage): number {
        return this.dealsByStage(stage).reduce((s, d) => s + d.value, 0);
    }

    prevStageOf(stage: DealStage): DealStage | null {
        const order: DealStage[] = ['Lead', 'Contacted', 'Proposal', 'Negotiation', 'Won'];
        const idx = order.indexOf(stage);
        return idx > 0 ? order[idx - 1] : null;
    }

    nextStageOf(stage: DealStage): DealStage | null {
        const order: DealStage[] = ['Lead', 'Contacted', 'Proposal', 'Negotiation', 'Won'];
        const idx = order.indexOf(stage);
        return idx >= 0 && idx < order.length - 1 ? order[idx + 1] : null;
    }

    exportCsv(): void {
        const header = 'Kod;Baslik;Firma;Yetkili;Asama;Tutar;Olasilik;Temsilci;Kaynak;Kapanis';
        const lines = this.filteredDeals().map(d =>
            `${d.dealCode};${d.title};${d.companyName};${d.contactPerson};${d.stage};${d.value};${d.probability};${d.ownerName};${d.source};${d.expectedCloseDate}`
        );
        const blob = new Blob([sanitizeCsvDocument([header, ...lines].join('\n'))], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `stoknet-crm-firsatlar-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        this.toast.success('CRM CSV İndirildi', `${this.filteredDeals().length} fırsat dışa aktarıldı.`);
    }

    move(d: CrmDeal, next: DealStage): void {
        this.crm.moveStage(d.id, next).subscribe(updated => {
            if (updated) {
                this.deals.update(list => list.map(x => x.id === d.id ? updated : x));
                this.toast.success('Fırsat İlerletildi', `${d.companyName} → ${this.columns.find(c => c.stage === next)?.label}`);
            }
        });
    }

    save(): void {
        if (!this.draft.title.trim() || !this.draft.companyName.trim()) {
            this.toast.warning('Eksik Bilgi', 'Fırsat başlığı ve firma adını girin.');
            return;
        }
        this.crm.create({
            ...this.draft,
            title: this.draft.title.trim(),
            companyName: this.draft.companyName.trim(),
            stage: 'Lead',
            probability: 20,
            nextAction: 'İlk görüşme planlanacak'
        }).subscribe(created => {
            this.deals.update(list => [created, ...list]);
            this.showModal.set(false);
            this.toast.success('Fırsat Eklendi', `${created.dealCode} satış hunisine eklendi.`);
        });
    }
}
