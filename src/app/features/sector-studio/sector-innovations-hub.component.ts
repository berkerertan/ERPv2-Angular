import { Component, Input, OnChanges, SimpleChanges, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import {
  BusinessSectorId,
  InnovativeTool,
  TOOL_CATEGORY_META,
  ToolCategory,
  ToolExecutionResult
} from '../../core/services/sector-innovations.models';
import { SectorInnovationsService } from '../../core/services/sector-innovations.service';
import { ToastService } from '../../core/services/toast.service';
import { buildSafeCsv, escapeHtml } from '../../core/security/security.util';

@Component({
  selector: 'app-sector-innovations-hub',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  template: `
    <section class="inno-hub">
      <!-- Top Filter & Summary Bar -->
      <div class="inno-toolbar">
        <div class="inno-cats">
          <button type="button" class="cat-pill" [class.active]="selectedCategory() === 'all'" (click)="selectedCategory.set('all')">
            <span class="material-icons-outlined">apps</span>
            Tümü ({{ sectorTools().length }})
          </button>
          <button type="button" class="cat-pill" [class.active]="selectedCategory() === 'fav'" (click)="selectedCategory.set('fav')">
            <span class="material-icons-outlined">star</span>
            Favoriler ({{ favoriteCountInSector() }})
          </button>
          @for (cat of categoryKeys; track cat) {
            <button type="button" class="cat-pill" [class.active]="selectedCategory() === cat" (click)="selectedCategory.set(cat)">
              <span class="material-icons-outlined">{{ categoryMeta[cat].icon }}</span>
              {{ categoryMeta[cat].label }}
            </button>
          }
        </div>
        <div class="inno-search">
          <span class="material-icons-outlined">search</span>
          <input
            type="text"
            [ngModel]="searchQuery()"
            (ngModelChange)="searchQuery.set($event)"
            placeholder="Bu sektörün 10 aracında ara..." />
        </div>
      </div>

      <!-- Main Split Workbench -->
      <div class="inno-split">
        <!-- Left: 10 Tool Selector Cards -->
        <div class="inno-list">
          @for (tool of filteredTools(); track tool.id) {
            <div
              class="inno-card"
              [class.active]="activeTool()?.id === tool.id"
              (click)="selectTool(tool)">
              <div class="inno-card-top">
                <span class="inno-order">{{ tool.order < 10 ? '0' + tool.order : tool.order }}</span>
                <span class="inno-icon">
                  <span class="material-icons-outlined">{{ tool.icon }}</span>
                </span>
                <div class="inno-card-meta">
                  <span class="inno-badge">{{ tool.badge }}</span>
                  <button
                    type="button"
                    class="fav-btn"
                    [class.is-fav]="innovations.isFavorite(tool.id)"
                    [title]="innovations.isFavorite(tool.id) ? 'Favoriden Çıkar' : 'Favoriye Ekle'"
                    (click)="$event.stopPropagation(); toggleFav(tool)">
                    <span class="material-icons-outlined">{{ innovations.isFavorite(tool.id) ? 'star' : 'star_border' }}</span>
                  </button>
                </div>
              </div>
              <h3>{{ tool.title }}</h3>
              <p>{{ tool.shortDesc }}</p>
            </div>
          } @empty {
            <div class="inno-empty">
              <span class="material-icons-outlined">filter_list_off</span>
              <p>Filtreye uygun araç bulunamadı.</p>
            </div>
          }
        </div>

        <!-- Right: Active Interactive Mini-App -->
        @if (activeTool(); as tool) {
          <div class="inno-workbench">
            <div class="wb-head">
              <div class="wb-head-left">
                <div class="wb-icon-box">
                  <span class="material-icons-outlined">{{ tool.icon }}</span>
                </div>
                <div>
                  <div class="wb-pills">
                    <span class="wb-pill wb-pill--lime">Araç #{{ tool.order < 10 ? '0' + tool.order : tool.order }} / 10</span>
                    <span class="wb-pill">{{ tool.badge }}</span>
                    <span class="wb-pill">{{ categoryMeta[tool.category].label }}</span>
                  </div>
                  <h2>{{ tool.title }}</h2>
                  <p>{{ tool.shortDesc }}</p>
                </div>
              </div>
              <button type="button" class="mini-reset-btn" (click)="resetToolDefaults(tool)" title="Varsayılan değerlere dön">
                <span class="material-icons-outlined">restart_alt</span>
                Sıfırla
              </button>
            </div>

            <!-- Interactive Parameters -->
            <div class="wb-fields">
              @for (field of tool.fields; track field.key) {
                <label class="wb-field">
                  <span>{{ field.label }}</span>
                  @if (field.type === 'select') {
                    <select
                      [ngModel]="fieldValues()[field.key]"
                      (ngModelChange)="updateField(field.key, $event)">
                      @for (opt of field.options ?? []; track opt.value) {
                        <option [value]="opt.value">{{ opt.label }}</option>
                      }
                    </select>
                  } @else if (field.type === 'number') {
                    <input
                      type="number"
                      [attr.min]="field.min"
                      [attr.max]="field.max"
                      [attr.step]="field.step || 1"
                      [ngModel]="fieldValues()[field.key]"
                      (ngModelChange)="updateField(field.key, $event)" />
                  } @else {
                    <input
                      type="text"
                      [ngModel]="fieldValues()[field.key]"
                      (ngModelChange)="updateField(field.key, $event)" />
                  }
                </label>
              }
            </div>

            <!-- Live Computed Result -->
            @if (liveResult(); as res) {
              <div class="wb-kpis">
                @for (kpi of res.kpis; track kpi.label) {
                  <div class="wb-kpi" [attr.data-tone]="kpi.tone || 'neutral'">
                    <span>{{ kpi.label }}</span>
                    <strong>{{ kpi.value }}</strong>
                  </div>
                }
              </div>

              <div class="wb-insight" [attr.data-tone]="res.insightTone">
                <span class="material-icons-outlined">
                  {{ res.insightTone === 'danger' ? 'warning_amber' : res.insightTone === 'warn' ? 'bolt' : 'auto_awesome' }}
                </span>
                <div>
                  <strong>Akıllı Öneri & Analiz</strong>
                  <p>{{ res.insight }}</p>
                </div>
              </div>

              @if (res.whatsappMessage) {
                <div class="wb-wa-preview">
                  <div class="wb-wa-head">
                    <span><span class="material-icons-outlined">chat</span> Hazır Müşteri / WhatsApp Mesajı</span>
                    <button type="button" class="wb-copy-btn" (click)="copyWhatsApp(res.whatsappMessage!)">
                      <span class="material-icons-outlined">content_copy</span>
                      Mesajı Kopyala
                    </button>
                  </div>
                  <p>{{ res.whatsappMessage }}</p>
                </div>
              }

              <!-- Real Action Bar -->
              <div class="wb-actions">
                <button type="button" class="btn-wb-lime" (click)="saveRun(tool, res)">
                  <span class="material-icons-outlined">check_circle</span>
                  Kaydet & İşlem Günlüğüne İşle
                </button>
                @if (res.printTitle && res.printLines) {
                  <button type="button" class="btn-wb-outline" (click)="printSlip(res.printTitle!, res.printLines!)">
                    <span class="material-icons-outlined">print</span>
                    A4 / Termal Çıktı Yazdır
                  </button>
                }
                <button type="button" class="btn-wb-outline" (click)="exportCsv(tool, res)">
                  <span class="material-icons-outlined">download</span>
                  Excel / CSV İndir
                </button>
                @if (res.bridge) {
                  <a class="btn-wb-bridge" [routerLink]="[res.bridge.route]" [queryParams]="res.bridge.queryParams || null">
                    <span class="material-icons-outlined">{{ res.bridge.icon }}</span>
                    {{ res.bridge.label }}
                  </a>
                }
              </div>
            }

            <!-- Recent Runs Strip -->
            @if (sectorRecentRuns().length > 0) {
              <div class="wb-history">
                <div class="wb-hist-head">
                  <span class="material-icons-outlined">history</span>
                  <strong>Bu Sektörde Son Kaydedilen Analizler</strong>
                </div>
                <div class="wb-hist-list">
                  @for (run of sectorRecentRuns(); track run.id) {
                    <div class="wb-hist-item">
                      <span><strong>{{ run.toolTitle }}</strong> · {{ run.summary }}</span>
                      <em>{{ run.ranAt }}</em>
                    </div>
                  }
                </div>
              </div>
            }
          </div>
        }
      </div>
    </section>
  `,
  styles: [`
    .inno-hub { display: flex; flex-direction: column; gap: 18px; }
    .inno-toolbar {
      display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
      padding: 12px 14px; border-radius: 16px; background: var(--bg-card);
      border: 1px solid var(--border-color);
    }
    .inno-cats { display: flex; gap: 8px; flex-wrap: wrap; }
    .cat-pill {
      display: inline-flex; align-items: center; gap: 6px; padding: 7px 12px; border-radius: 999px;
      background: var(--bg-elevated); border: 1px solid var(--border-color);
      color: var(--text-secondary); font-size: 0.78rem; font-weight: 700; cursor: pointer;
      transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
    }
    .cat-pill .material-icons-outlined { font-size: 15px; }
    .cat-pill.active, .cat-pill:hover {
      background: color-mix(in srgb, var(--primary-500) 14%, var(--bg-card));
      border-color: var(--primary-500);
      color: var(--accent-text);
    }
    .inno-search {
      display: flex; align-items: center; gap: 8px; padding: 7px 12px; border-radius: 12px;
      background: var(--bg-input); border: 1px solid var(--border-light); min-width: 240px;
    }
    .inno-search .material-icons-outlined { font-size: 17px; color: var(--text-muted); }
    .inno-search input { background: transparent; border: none; color: var(--text-primary); font-size: 0.82rem; outline: none; width: 100%; }
    .inno-search input::placeholder { color: var(--text-muted); }

    .inno-split { display: grid; grid-template-columns: minmax(320px, 430px) 1fr; gap: 18px; align-items: start; }
    @media (max-width: 1024px) { .inno-split { grid-template-columns: 1fr; } }

    .inno-list { display: grid; grid-template-columns: 1fr; gap: 10px; max-height: 760px; overflow-y: auto; padding-right: 4px; }
    .inno-card {
      padding: 14px; border-radius: 16px; background: var(--bg-card);
      border: 1px solid var(--border-color); cursor: pointer;
      transition: border-color 0.15s ease, transform 0.15s ease, background 0.15s ease, box-shadow 0.15s ease;
    }
    .inno-card:hover {
      border-color: color-mix(in srgb, var(--primary-500) 55%, var(--border-color));
      background: color-mix(in srgb, var(--primary-500) 5%, var(--bg-card));
      transform: translateY(-1px);
    }
    .inno-card.active {
      border-color: var(--primary-500);
      background: color-mix(in srgb, var(--primary-500) 11%, var(--bg-card));
      box-shadow: 0 0 0 1px color-mix(in srgb, var(--primary-500) 28%, transparent), var(--shadow-md);
    }
    .inno-card-top { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
    .inno-order {
      font-size: 0.7rem; font-weight: 800; color: #0b0f17; background: #B9FF66;
      padding: 2px 7px; border-radius: 6px; letter-spacing: 0.03em;
    }
    .inno-icon {
      width: 28px; height: 28px; border-radius: 8px; display: grid; place-items: center;
      background: var(--bg-elevated); color: var(--text-primary);
    }
    .inno-icon .material-icons-outlined { font-size: 16px; }
    .inno-card-meta { margin-left: auto; display: flex; align-items: center; gap: 6px; }
    .inno-badge {
      font-size: 0.68rem; font-weight: 700; padding: 3px 8px; border-radius: 999px;
      background: var(--tone-info-bg); color: var(--tone-info-fg);
    }
    .fav-btn {
      background: transparent; border: none; color: var(--text-muted); cursor: pointer; padding: 2px; display: grid; place-items: center;
    }
    .fav-btn.is-fav, .fav-btn:hover { color: var(--tone-warn-fg); }
    .fav-btn .material-icons-outlined { font-size: 18px; }
    .inno-card h3 { margin: 0 0 4px; font-size: 0.9rem; font-weight: 700; color: var(--text-primary); line-height: 1.3; }
    .inno-card p { margin: 0; font-size: 0.77rem; color: var(--text-secondary); line-height: 1.4; }

    .inno-workbench {
      padding: 22px; border-radius: 20px; background: var(--bg-card);
      border: 1.5px solid color-mix(in srgb, var(--primary-500) 40%, var(--border-color));
      display: flex; flex-direction: column; gap: 18px;
      position: sticky; top: 84px;
    }
    .wb-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
    .wb-head-left { display: flex; gap: 14px; align-items: flex-start; }
    .wb-icon-box {
      width: 46px; height: 46px; border-radius: 14px; flex-shrink: 0;
      background: color-mix(in srgb, var(--primary-500) 14%, var(--bg-card));
      border: 1px solid color-mix(in srgb, var(--primary-500) 45%, var(--border-color));
      display: grid; place-items: center; color: var(--accent-text);
    }
    .wb-icon-box .material-icons-outlined { font-size: 24px; }
    .wb-pills { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 6px; }
    .wb-pill {
      font-size: 0.7rem; font-weight: 700; padding: 3px 9px; border-radius: 999px;
      background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-secondary);
    }
    .wb-pill--lime { background: #B9FF66; border-color: #B9FF66; color: #0b0f17; }
    .wb-head h2 { margin: 0 0 4px; font-size: 1.18rem; font-weight: 800; color: var(--text-primary); }
    .wb-head p { margin: 0; font-size: 0.84rem; color: var(--text-secondary); }
    .mini-reset-btn {
      display: inline-flex; align-items: center; gap: 5px; padding: 7px 11px; border-radius: 10px;
      background: var(--bg-elevated); border: 1px solid var(--border-light);
      color: var(--text-secondary); font-size: 0.76rem; font-weight: 600; cursor: pointer; flex-shrink: 0;
    }
    .mini-reset-btn:hover { border-color: var(--primary-500); color: var(--accent-text); }
    .mini-reset-btn .material-icons-outlined { font-size: 15px; }

    .wb-fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 12px; }
    .wb-field { display: flex; flex-direction: column; gap: 6px; }
    .wb-field span { font-size: 0.76rem; font-weight: 700; color: var(--text-secondary); }
    .wb-field input, .wb-field select {
      padding: 10px 12px; border-radius: 12px; background: var(--bg-input);
      border: 1px solid var(--border-light); color: var(--text-primary);
      font-size: 0.88rem; font-weight: 600; outline: none;
    }
    .wb-field input:focus, .wb-field select:focus { border-color: var(--primary-500); }

    .wb-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 10px; }
    .wb-kpi {
      padding: 13px 14px; border-radius: 14px; background: var(--bg-elevated);
      border: 1px solid var(--border-color);
    }
    .wb-kpi span { display: block; font-size: 0.73rem; color: var(--text-secondary); margin-bottom: 4px; }
    .wb-kpi strong { font-size: 1.08rem; font-weight: 800; color: var(--text-primary); }
    .wb-kpi[data-tone="lime"] {
      border-color: color-mix(in srgb, var(--primary-500) 45%, var(--border-color));
      background: color-mix(in srgb, var(--primary-500) 11%, var(--bg-card));
    }
    .wb-kpi[data-tone="lime"] strong { color: var(--accent-text); }
    .wb-kpi[data-tone="danger"] {
      border-color: color-mix(in srgb, var(--tone-danger-fg) 42%, var(--border-color));
      background: var(--tone-danger-bg);
    }
    .wb-kpi[data-tone="danger"] strong { color: var(--tone-danger-fg); }
    .wb-kpi[data-tone="warn"] {
      border-color: var(--tone-warn-border);
      background: var(--tone-warn-bg);
    }
    .wb-kpi[data-tone="warn"] strong { color: var(--tone-warn-fg); }
    .wb-kpi[data-tone="info"] {
      border-color: color-mix(in srgb, var(--tone-info-fg) 42%, var(--border-color));
      background: var(--tone-info-bg);
    }
    .wb-kpi[data-tone="info"] strong { color: var(--tone-info-fg); }

    .wb-insight {
      display: flex; gap: 12px; align-items: flex-start; padding: 14px 16px; border-radius: 14px;
      background: color-mix(in srgb, var(--primary-500) 10%, var(--bg-card));
      border: 1px solid color-mix(in srgb, var(--primary-500) 35%, var(--border-color));
    }
    .wb-insight[data-tone="danger"] {
      background: var(--tone-danger-bg);
      border-color: color-mix(in srgb, var(--tone-danger-fg) 40%, var(--border-color));
    }
    .wb-insight[data-tone="warn"] {
      background: var(--tone-warn-bg);
      border-color: var(--tone-warn-border);
    }
    .wb-insight[data-tone="info"] {
      background: var(--tone-info-bg);
      border-color: color-mix(in srgb, var(--tone-info-fg) 40%, var(--border-color));
    }
    .wb-insight .material-icons-outlined { font-size: 20px; color: var(--accent-text); margin-top: 2px; }
    .wb-insight[data-tone="danger"] .material-icons-outlined { color: var(--tone-danger-fg); }
    .wb-insight[data-tone="warn"] .material-icons-outlined { color: var(--tone-warn-fg); }
    .wb-insight[data-tone="info"] .material-icons-outlined { color: var(--tone-info-fg); }
    .wb-insight strong { display: block; font-size: 0.82rem; margin-bottom: 3px; color: var(--text-primary); }
    .wb-insight p { margin: 0; font-size: 0.84rem; color: var(--text-primary); line-height: 1.45; }

    .wb-wa-preview {
      padding: 13px 15px; border-radius: 14px; background: var(--tone-ok-bg);
      border: 1px solid color-mix(in srgb, var(--tone-ok-fg) 35%, var(--border-color));
    }
    .wb-wa-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 6px; font-size: 0.78rem; font-weight: 700; color: var(--tone-ok-fg); }
    .wb-wa-head > span { display: inline-flex; align-items: center; gap: 6px; }
    .wb-wa-head .material-icons-outlined { font-size: 16px; }
    .wb-wa-preview p { margin: 0; font-size: 0.82rem; color: var(--text-primary); line-height: 1.45; }
    .wb-copy-btn {
      display: inline-flex; align-items: center; gap: 5px; padding: 5px 10px; border-radius: 8px;
      background: var(--bg-card); border: 1px solid color-mix(in srgb, var(--tone-ok-fg) 45%, var(--border-color));
      color: var(--tone-ok-fg); font-size: 0.74rem; font-weight: 700; cursor: pointer;
    }

    .wb-actions { display: flex; gap: 10px; flex-wrap: wrap; }
    .btn-wb-lime, .btn-wb-outline, .btn-wb-bridge {
      display: inline-flex; align-items: center; gap: 6px; padding: 10px 15px; border-radius: 12px;
      font-size: 0.82rem; font-weight: 700; cursor: pointer; text-decoration: none;
    }
    .btn-wb-lime { background: #B9FF66; color: #0b0f17; border: none; }
    .btn-wb-outline { background: var(--bg-elevated); color: var(--text-primary); border: 1px solid var(--border-light); }
    .btn-wb-outline:hover { border-color: var(--primary-500); color: var(--accent-text); }
    .btn-wb-bridge {
      background: var(--tone-info-bg); color: var(--tone-info-fg);
      border: 1px solid color-mix(in srgb, var(--tone-info-fg) 42%, var(--border-color));
    }
    .btn-wb-bridge:hover { filter: brightness(0.95); }
    .wb-actions .material-icons-outlined { font-size: 17px; }

    .wb-history { padding-top: 12px; border-top: 1px solid var(--border-color); }
    .wb-hist-head { display: flex; align-items: center; gap: 6px; font-size: 0.78rem; color: var(--text-secondary); margin-bottom: 8px; }
    .wb-hist-head .material-icons-outlined { font-size: 16px; }
    .wb-hist-list { display: flex; flex-direction: column; gap: 6px; }
    .wb-hist-item {
      display: flex; justify-content: space-between; gap: 10px; font-size: 0.78rem;
      padding: 7px 10px; border-radius: 10px; background: var(--bg-elevated);
      color: var(--text-primary);
    }
    .wb-hist-item em { font-style: normal; color: var(--text-muted); flex-shrink: 0; }

    .inno-empty { text-align: center; padding: 28px; color: var(--text-secondary); }
    .inno-empty .material-icons-outlined { font-size: 32px; margin-bottom: 6px; }
  `]
})
export class SectorInnovationsHubComponent implements OnChanges {
  @Input({ required: true }) sectorId!: BusinessSectorId;

  public innovations = inject(SectorInnovationsService);
  private toast = inject(ToastService);

  readonly categoryMeta = TOOL_CATEGORY_META;
  readonly categoryKeys: ToolCategory[] = ['ai-tahmin', 'kar-maliyet', 'musteri-qr', 'otomasyon-belge'];

  readonly currentSector = signal<BusinessSectorId>('bakkal-market');
  readonly selectedCategory = signal<'all' | 'fav' | ToolCategory>('all');
  readonly searchQuery = signal('');
  readonly activeToolId = signal<string>('');
  readonly fieldValues = signal<Record<string, number | string>>({});

  readonly sectorTools = computed(() =>
    this.innovations.getToolsForSector(this.currentSector())
  );

  readonly favoriteCountInSector = computed(() =>
    this.sectorTools().filter(t => this.innovations.isFavorite(t.id)).length
  );

  readonly filteredTools = computed(() => {
    const cat = this.selectedCategory();
    const q = this.searchQuery().trim().toLowerCase();
    return this.sectorTools().filter(t => {
      if (cat === 'fav' && !this.innovations.isFavorite(t.id)) return false;
      if (cat !== 'all' && cat !== 'fav' && t.category !== cat) return false;
      if (q && !(`${t.title} ${t.shortDesc} ${t.badge}`).toLowerCase().includes(q)) return false;
      return true;
    });
  });

  readonly activeTool = computed<InnovativeTool | null>(() => {
    const tools = this.sectorTools();
    if (tools.length === 0) return null;
    return tools.find(t => t.id === this.activeToolId()) ?? tools[0];
  });

  readonly liveResult = computed<ToolExecutionResult | null>(() => {
    const tool = this.activeTool();
    if (!tool) return null;
    return tool.evaluate(this.fieldValues());
  });

  readonly sectorRecentRuns = computed(() =>
    this.innovations.recentRuns().filter(r => r.sectorId === this.currentSector()).slice(0, 4)
  );

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['sectorId'] && this.sectorId) {
      this.currentSector.set(this.sectorId);
      this.selectedCategory.set('all');
      this.searchQuery.set('');
      const first = this.innovations.getToolsForSector(this.sectorId)[0];
      if (first) this.selectTool(first);
    }
  }

  selectTool(tool: InnovativeTool): void {
    this.activeToolId.set(tool.id);
    this.fieldValues.set(this.innovations.getDefaultValues(tool));
  }

  resetToolDefaults(tool: InnovativeTool): void {
    this.fieldValues.set(this.innovations.getDefaultValues(tool));
    this.toast.info('Parametreler Sıfırlandı', `${tool.title} varsayılan değerlere döndü.`);
  }

  updateField(key: string, value: number | string): void {
    this.fieldValues.update(curr => ({ ...curr, [key]: value }));
  }

  toggleFav(tool: InnovativeTool): void {
    this.innovations.toggleFavorite(tool.id);
  }

  saveRun(tool: InnovativeTool, result: ToolExecutionResult): void {
    this.innovations.recordRun(tool, result);
    this.toast.success('Analiz Kaydedildi', `${tool.title} işlem günlüğüne işlendi.`);
  }

  copyWhatsApp(message: string): void {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(message).then(
        () => this.toast.success('WhatsApp Mesajı Kopyalandı', 'Müşteriye doğrudan yapıştırıp gönderebilirsiniz.'),
        () => this.toast.info('Mesaj Hazır', message)
      );
    } else {
      this.toast.info('Mesaj Hazır', message);
    }
  }

  printSlip(title: string, lines: { label: string; value: string }[]): void {
    const win = window.open('', '_blank', 'noopener,noreferrer,width=720,height=640');
    if (!win) {
      this.toast.warning('Açılır Pencere Engellendi', 'Yazdırma penceresine tarayıcı izni verin.');
      return;
    }
    win.opener = null;
    const rowsHtml = lines
      .map(l => `<tr><th style="text-align:left;padding:10px;border-bottom:1px solid #e2e8f0;color:#475569;">${escapeHtml(l.label)}</th><td style="padding:10px;border-bottom:1px solid #e2e8f0;font-weight:700;">${escapeHtml(l.value)}</td></tr>`)
      .join('');
    win.document.write(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title></head><body style="font-family:Inter,Arial,sans-serif;padding:28px;color:#0f172a;">
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #0f172a;padding-bottom:12px;margin-bottom:18px;">
        <div><strong style="font-size:18px;">Multifo ERP</strong><div style="font-size:12px;color:#64748b;">${escapeHtml(title)}</div></div>
        <div style="font-size:12px;color:#64748b;">${escapeHtml(new Date().toLocaleString('tr-TR'))}</div>
      </div>
      <table style="width:100%;border-collapse:collapse;font-size:14px;">${rowsHtml}</table>
      <div style="margin-top:24px;font-size:11px;color:#64748b;">Multifo Akıllı Operasyon Stüdyosu tarafından üretilmiştir.</div>
    </body></html>`);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 250);
  }

  exportCsv(tool: InnovativeTool, result: ToolExecutionResult): void {
    const headers = ['Alan', 'Değer'];
    const rows: (string | number)[][] = [
      ['Araç', tool.title],
      ...result.kpis.map(k => [k.label, k.value]),
      ['Analiz', result.insight]
    ];
    const csv = buildSafeCsv(headers, rows);
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${tool.id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    this.toast.success('CSV İndirildi', `${tool.id}.csv Excel'de açılmaya hazır.`);
  }
}
