import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ProductionBatch, ProductionService } from '../../core/services/production.service';
import { WarehouseService } from '../../core/services/warehouse.service';
import { Warehouse } from '../../core/models/warehouse.model';
import { ToastService } from '../../core/services/toast.service';
import { BomIngredient, ProductionBom, WorkOrder, WorkOrderStatus } from '../../core/models/production.model';

@Component({
    selector: 'app-production',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Üretim &amp; Reçete (BOM)<span class="curly">{{ '{' }}{{ workOrders().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">Ürün reçeteleri, hammadde fire/maliyet hesabı ve KOBİ üretim iş emri takibi</p>
        </div>
        <div class="erp-actions">
          <div class="tab-pills">
            <button type="button" class="tab-pill" [class.active]="activeTab() === 'orders'" (click)="activeTab.set('orders')">
              İş Emirleri ({{ workOrders().length }})
            </button>
            <button type="button" class="tab-pill" [class.active]="activeTab() === 'boms'" (click)="activeTab.set('boms')">
              Ürün Reçeteleri ({{ boms().length }})
            </button>
          </div>
          <button type="button" class="btn btn-primary" (click)="activeTab() === 'boms' ? openBomModal() : openOrderModal()">
            <span class="material-icons-outlined">add</span>
            <span>{{ activeTab() === 'boms' ? 'Yeni Reçete (BOM)' : 'Yeni İş Emri' }}</span>
          </button>
        </div>
      </div>

      <!-- KPI Strip -->
      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-blue)">
          <span class="kpi-lbl">Aktif Reçete (BOM)</span>
          <strong class="kpi-num">{{ boms().length }}</strong>
          <small>Tanımlı mamul ürün</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-orange)">
          <span class="kpi-lbl">Üretimde / Devam Eden</span>
          <strong class="kpi-num">{{ inProgressCount() }}</strong>
          <small>Atölyede aktif iş emri</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-green)">
          <span class="kpi-lbl">Tamamlanan Parti</span>
          <strong class="kpi-num">{{ completedCount() }}</strong>
          <small>Depoya mamul girişi hazır</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-purple)">
          <span class="kpi-lbl">Planlanan Üretim Maliyeti</span>
          <strong class="kpi-num">₺{{ totalPlannedCost().toLocaleString('tr-TR') }}</strong>
          <small>Fire dahil hammadde maliyeti</small>
        </div>
      </div>

      <!-- WORK ORDERS TAB -->
      @if (activeTab() === 'orders') {
      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>İş Emri No</th>
                <th>Mamul Ürün &amp; Reçete</th>
                <th>İlerleme</th>
                <th>Hat / Sorumlu</th>
                <th>Plan Tarihi</th>
                <th>Tahmini Maliyet</th>
                <th>Durum</th>
                <th style="text-align:right">Aksiyon</th>
              </tr>
            </thead>
            <tbody>
              @for (wo of workOrders(); track wo.id) {
              <tr>
                <td class="doc-no">{{ wo.orderNo }}</td>
                <td>
                  <div class="strong-txt">{{ wo.productName }}</div>
                  <div class="muted-txt">Reçete: {{ wo.bomCode }}</div>
                </td>
                <td>
                  <div class="strong-txt">{{ wo.completedQty }} / {{ wo.plannedQty }} {{ wo.unit }}</div>
                  <div class="prog-track">
                    <div class="prog-fill" [style.width.%]="progressPct(wo)"></div>
                  </div>
                </td>
                <td>
                  <div class="strong-txt">{{ wo.warehouseName }}</div>
                  <div class="muted-txt">{{ wo.assignedTo }}</div>
                </td>
                <td class="muted-txt">{{ wo.plannedDate }}</td>
                <td class="strong-txt" style="color: var(--primary-400)">₺{{ wo.estimatedTotalCost.toLocaleString('tr-TR') }}</td>
                <td><span class="badge" [ngClass]="woBadge(wo.status)">{{ woLabel(wo.status) }}</span></td>
                <td style="text-align:right">
                  <div class="row-actions">
                    @if (wo.status === 'Planned') {
                    <button type="button" class="act-btn act-btn--lime" title="Üretime Başlat" (click)="advance(wo, 'InProgress')">
                      <span class="material-icons-outlined">play_arrow</span>
                    </button>
                    }
                    @if (wo.status === 'InProgress') {
                    <button type="button" class="act-btn" title="Kalite Kontrole Al" (click)="advance(wo, 'QualityCheck')">
                      <span class="material-icons-outlined">verified_user</span>
                    </button>
                    }
                    @if (wo.status === 'QualityCheck' || (isDemo() && wo.status === 'InProgress')) {
                    @if (!isDemo()) {
                      <input class="form-input batch-qty-input" type="number" aria-label="Parti miktarı" min="0.001" step="0.001"
                        [max]="wo.plannedQty - wo.completedQty" [(ngModel)]="batchQuantities[wo.id]"
                        [placeholder]="(wo.plannedQty - wo.completedQty).toString()" />
                      <details class="waste-details">
                        <summary>Fiilî fire</summary>
                        <div class="waste-pop">
                          <small class="muted-txt">Boş alanlarda reçetedeki fire oranı uygulanır.</small>
                          @for (material of workOrderMaterials(wo); track material.sku) {
                            <label class="waste-field">{{ material.materialName }} ({{ material.unit }})
                              <input class="form-input" type="number" min="0" step="0.001"
                                [(ngModel)]="batchWaste[wo.id + ':' + material.productId]" />
                            </label>
                          }
                        </div>
                      </details>
                    }
                    <button type="button" class="act-btn act-btn--lime" title="Mamul girişini kaydet" [disabled]="postingBatch()" (click)="advance(wo, 'Completed')">
                      <span class="material-icons-outlined">check</span>
                    </button>
                    }
                    @if (!isDemo() && wo.completedQty > 0) {
                      <button type="button" class="btn btn-secondary btn-sm" (click)="openBatchHistory(wo)">Parti geçmişi</button>
                    }
                  </div>
                </td>
              </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
      @if (historyOrder(); as order) {
        <section class="table-card sub-panel" aria-label="Parti geçmişi">
          <div class="sub-panel-head">
            <div>
              <h3>{{ order.orderNo }} · Parti geçmişi</h3>
              <p class="muted-txt">{{ order.productName }} · Tamamlanan {{ order.completedQty }} / {{ order.plannedQty }} {{ order.unit }}</p>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" (click)="historyOrder.set(null)">Kapat</button>
          </div>
          @if (batchHistory(); as rows) {
            <div class="batch-list">
              @for (batch of rows; track batch.id) {
                <div class="batch-item">
                  <div class="batch-item-head">
                    <strong class="strong-txt">{{ batch.quantity | number:'1.0-3' }} {{ order.unit }}</strong>
                    <span class="muted-txt">{{ batch.createdAtUtc | date:'short' }}</span>
                  </div>
                  <ul class="batch-waste-list">
                    @for (entry of batch.actualWaste | keyvalue; track entry.key) {
                      <li><span>{{ materialLabel(order, entry.key) }}</span><strong>{{ entry.value | number:'1.0-3' }}</strong></li>
                    } @empty { <li class="muted-txt">Reçetedeki fire oranları uygulandı.</li> }
                  </ul>
                </div>
              } @empty { <p class="muted-txt">Bu iş emri için ayrı parti kaydı bulunmuyor.</p> }
            </div>
          } @else { <p role="status" class="muted-txt">Partiler yükleniyor…</p> }
        </section>
      }
      }

      <!-- BOM RECIPES TAB -->
      @if (activeTab() === 'boms') {
      <div class="bom-grid">
        @for (bom of boms(); track bom.id) {
        <div class="bom-card">
          <div class="bom-head">
            <div>
              <span class="bom-code">{{ bom.code }}</span>
              <h3>{{ bom.productName }}</h3>
              <p class="muted-txt">Tahmini süre: {{ bom.estimatedMinutes }} dk / {{ bom.outputUnit }}</p>
            </div>
            <div class="bom-cost">
              <small>Birim Maliyet</small>
              <strong>₺{{ bom.unitProductionCost.toLocaleString('tr-TR', { minimumFractionDigits: 2 }) }}</strong>
            </div>
          </div>

          <div class="bom-ing-list">
            @for (ing of bom.ingredients; track ing.sku) {
            <div class="bom-ing-row">
              <span><strong>{{ ing.materialName }}</strong> <small>({{ ing.sku }})</small></span>
              <span>{{ ing.quantityPerUnit }} {{ ing.unit }} · Fire %{{ ing.wastePercent }}</span>
            </div>
            }
          </div>

          <div class="bom-foot">
            <span class="muted-txt">{{ bom.ingredients.length }} hammadde bileşeni</span>
            <button type="button" class="btn btn-primary btn-sm" (click)="openOrderModal(bom.id)">
              <span class="material-icons-outlined">precision_manufacturing</span>
              <span>İş Emri Aç</span>
            </button>
          </div>
        </div>
        }
      </div>
      }

      <!-- New Work Order Modal -->
      @if (showOrderModal()) {
      <div class="overlay" (click)="showOrderModal.set(false)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <h3>Yeni Üretim İş Emri</h3>
          <button type="button" class="act-btn" (click)="showOrderModal.set(false)">
            <span class="material-icons-outlined">close</span>
          </button>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Ürün Reçetesi (BOM)</label>
            <select class="form-input" [(ngModel)]="woDraft.bomId">
              @for (b of boms(); track b.id) {
              <option [value]="b.id">{{ b.code }} — {{ b.productName }}</option>
              }
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Planlanan Adet</label>
            <input type="number" min="1" class="form-input" [(ngModel)]="woDraft.plannedQty" />
          </div>
          <div class="form-group">
            <label class="form-label">Üretim Hattı / Depo</label>
            @if (isDemo()) {
              <input class="form-input" [(ngModel)]="woDraft.warehouseName" />
            } @else {
              <select class="form-input" [(ngModel)]="woDraft.warehouseId">
                <option value="">Depo seçin</option>
                @for (warehouse of warehouses(); track warehouse.id) {
                  <option [value]="warehouse.id">{{ warehouse.name }}</option>
                }
              </select>
            }
          </div>
          <div class="form-group">
            <label class="form-label">Sorumlu Operatör</label>
            <input class="form-input" [(ngModel)]="woDraft.assignedTo" placeholder="Ad Soyad" />
          </div>
          <div class="form-group">
            <label class="form-label">Planlanan Tarih</label>
            <input type="date" class="form-input" [(ngModel)]="woDraft.plannedDate" />
          </div>
          <div class="form-group">
            <label class="form-label">Not</label>
            <input class="form-input" [(ngModel)]="woDraft.notes" placeholder="Opsiyonel parti notu" />
          </div>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="showOrderModal.set(false)">İptal</button>
          <button type="button" class="btn btn-primary" (click)="saveWorkOrder()">İş Emrini Oluştur</button>
        </div>
      </div>
      }

      <!-- New BOM Modal -->
      @if (showBomModal()) {
      <div class="overlay" (click)="showBomModal.set(false)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <h3>Yeni Ürün Reçetesi (BOM)</h3>
          <button type="button" class="act-btn" (click)="showBomModal.set(false)">
            <span class="material-icons-outlined">close</span>
          </button>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Reçete Kodu</label>
            <input class="form-input" [(ngModel)]="bomDraft.code" placeholder="RCT-003" />
          </div>
          <div class="form-group">
            <label class="form-label">{{ isDemo() ? 'Mamul ürün adı' : 'Mamul stok kodu' }}</label>
            <input class="form-input" [(ngModel)]="bomDraft.productName" />
          </div>
          <div class="form-group">
            <label class="form-label">Çıktı Birimi</label>
            <input class="form-input" [(ngModel)]="bomDraft.outputUnit" placeholder="Adet / Set" />
          </div>
          <div class="form-group">
            <label class="form-label">Tahmini Süre (dk)</label>
            <input type="number" min="1" class="form-input" [(ngModel)]="bomDraft.estimatedMinutes" />
          </div>
        </div>
        <div class="items-box">
          <div class="items-head">
            <span>Hammadde Bileşenleri (Fire % dahil)</span>
            <button type="button" class="btn btn-secondary btn-sm" (click)="addBomIngredient()">+ Hammadde</button>
          </div>
          @for (ing of bomDraft.ingredients; track $index) {
          <div class="ing-edit-row">
            @if (isDemo()) {
              <input class="form-input" [(ngModel)]="ing.materialName" placeholder="Hammadde adı" />
            } @else {
              <input class="form-input" [(ngModel)]="ing.sku" placeholder="Hammadde stok kodu" />
            }
            <input class="form-input" type="number" min="0.1" step="0.1" [(ngModel)]="ing.quantityPerUnit" placeholder="Miktar" />
            <input class="form-input" type="number" min="0" [(ngModel)]="ing.unitCost" placeholder="Birim ₺" />
            <input class="form-input" type="number" min="0" max="50" [(ngModel)]="ing.wastePercent" placeholder="Fire %" />
          </div>
          }
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="showBomModal.set(false)">İptal</button>
          <button type="button" class="btn btn-primary" (click)="saveBom()">Reçeteyi Kaydet</button>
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
      .prog-track { height: 6px; border-radius: 999px; background: var(--bg-elevated); margin-top: 5px; width: 110px; overflow: hidden; }
      .prog-fill { height: 100%; border-radius: 999px; background: var(--cat-lime); }
      .row-actions { display: inline-flex; gap: 6px; align-items: center; flex-wrap: wrap; justify-content: flex-end; }
      .batch-qty-input { width: 92px; padding: 5px 8px; font-size: 0.78rem; border-radius: 10px; }
      .waste-details { position: relative; text-align: left; }
      .waste-details summary { cursor: pointer; padding: 5px 10px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); font-size: 0.75rem; font-weight: 600; color: var(--text-secondary); list-style: none; }
      .waste-pop { margin-top: 6px; padding: 12px; border-radius: 14px; background: var(--bg-elevated); border: 1px solid var(--border-color); display: flex; flex-direction: column; gap: 8px; min-width: 220px; }
      .waste-field { display: flex; flex-direction: column; gap: 4px; font-size: 0.74rem; color: var(--text-secondary); }
      .sub-panel { padding: 20px; display: flex; flex-direction: column; gap: 14px; }
      .sub-panel-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; }
      .sub-panel-head h3 { font-size: 1.05rem; font-weight: 700; color: var(--text-primary); }
      .batch-list { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px; }
      .batch-item { background: var(--bg-elevated); border: 1px solid var(--border-color); border-radius: 16px; padding: 14px; display: flex; flex-direction: column; gap: 8px; }
      .batch-item-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
      .batch-waste-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; font-size: 0.78rem; color: var(--text-secondary); }
      .batch-waste-list li { display: flex; justify-content: space-between; gap: 8px; }
      .act-btn { width: 32px; height: 32px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-secondary); display: inline-flex; align-items: center; justify-content: center; }
      .act-btn--lime { background: var(--cat-lime); color: #0b0f17; border-color: var(--cat-lime); }
      .act-btn .material-icons-outlined { font-size: 16px; }
      .bom-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(360px, 1fr)); gap: 16px; }
      .bom-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; padding: 20px; display: flex; flex-direction: column; gap: 14px; }
      .bom-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
      .bom-code { display: inline-block; padding: 2px 9px; border-radius: 999px; background: rgba(185,255,102,0.14); color: var(--primary-400); font-size: 0.72rem; font-weight: 700; margin-bottom: 4px; }
      .bom-head h3 { font-size: 1.05rem; font-weight: 700; }
      .bom-cost { text-align: right; flex-shrink: 0; }
      .bom-cost small { display: block; font-size: 0.7rem; color: var(--text-muted); }
      .bom-cost strong { font-size: 1.15rem; color: var(--primary-400); }
      .bom-ing-list { display: flex; flex-direction: column; gap: 6px; background: var(--bg-elevated); border-radius: 16px; padding: 12px; }
      .bom-ing-row { display: flex; justify-content: space-between; gap: 8px; font-size: 0.78rem; color: var(--text-secondary); }
      .bom-ing-row strong { color: var(--text-primary); font-weight: 500; }
      .bom-ing-row small { color: var(--text-muted); }
      .bom-foot { display: flex; justify-content: space-between; align-items: center; padding-top: 4px; }
      .erp-modal { width: 640px; max-width: 94vw; border-radius: 26px; padding: 24px; }
      .modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
      .form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
      .items-box { margin-top: 14px; padding: 14px; border-radius: 16px; background: var(--bg-elevated); display: flex; flex-direction: column; gap: 8px; }
      .items-head { display: flex; justify-content: space-between; align-items: center; font-size: 0.82rem; font-weight: 600; }
      .ing-edit-row { display: grid; grid-template-columns: 2fr 80px 90px 75px; gap: 8px; }
      .modal-foot { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
      @media (max-width: 900px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } .form-grid, .ing-edit-row { grid-template-columns: 1fr; } }
    `]
})
export class ProductionComponent implements OnInit {
    private productionService = inject(ProductionService);
    private toast = inject(ToastService);
    readonly isDemo = this.productionService.isDemo;
    private warehouseService = inject(WarehouseService);
    batchQuantities: Record<string, number | null> = {};
    batchWaste: Record<string, number | null> = {};
    historyOrder = signal<WorkOrder | null>(null);
    batchHistory = signal<ProductionBatch[] | null>(null);

    openBatchHistory(order: WorkOrder): void {
        this.historyOrder.set(order);
        this.batchHistory.set(null);
        this.productionService.getBatches(order.id).subscribe({
            next: rows => {
                if (this.historyOrder() === order) this.batchHistory.set(rows);
            },
            error: () => {
                if (this.historyOrder() === order) this.historyOrder.set(null);
                this.toast.error('Parti geçmişi', 'Parti kayıtları yüklenemedi.');
            }
        });
    }

    materialLabel(order: WorkOrder, productId: string): string {
        const material = this.workOrderMaterials(order).find(row => row.productId === productId);
        return material ? `${material.materialName} (${material.unit})` : productId;
    }
    postingBatch = signal(false);
    private batchKeys = new Map<string, string>();
    warehouses = signal<Warehouse[]>([]);

    activeTab = signal<'orders' | 'boms'>(this.isDemo() ? 'orders' : 'boms');
    boms = signal<ProductionBom[]>([]);
    workOrders = signal<WorkOrder[]>([]);
    showOrderModal = signal(false);
    showBomModal = signal(false);

    woDraft = {
        bomId: '',
        plannedQty: 25,
        warehouseName: 'Üretim Hattı A',
        warehouseId: '',
        assignedTo: this.isDemo() ? 'Emre Yılmaz' : '',
        plannedDate: new Date().toISOString().split('T')[0],
        notes: ''
    };

    bomDraft: {
        code: string;
        productName: string;
        outputUnit: string;
        estimatedMinutes: number;
        ingredients: BomIngredient[];
    } = this.emptyBomDraft();

    readonly inProgressCount = computed(() => this.workOrders().filter(w => w.status === 'InProgress' || w.status === 'QualityCheck').length);
    readonly completedCount = computed(() => this.workOrders().filter(w => w.status === 'Completed').length);
    readonly totalPlannedCost = computed(() => this.workOrders().reduce((s, w) => s + w.estimatedTotalCost, 0));

    ngOnInit(): void {
        this.productionService.getBoms().subscribe({
            next: list => {
                this.boms.set(list);
                if (list.length > 0 && !this.woDraft.bomId) this.woDraft.bomId = list[0].id;
            },
            error: () => this.toast.error('Üretim reçeteleri', 'Reçeteler yüklenemedi.')
        });
        this.productionService.getWorkOrders().subscribe({
            next: list => this.workOrders.set(list),
            error: () => this.toast.error('Üretim', 'İş emirleri yüklenemedi.')
        });
        if (!this.isDemo()) this.warehouseService.getAll().subscribe({
            next: rows => this.warehouses.set(rows),
            error: () => this.toast.error('Üretim', 'Depolar yüklenemedi.')
        });
    }

    openOrderModal(bomId?: string): void {
        this.woDraft.bomId = bomId || this.boms()[0]?.id || '';
        this.showOrderModal.set(true);
    }

    openBomModal(): void {
        this.bomDraft = this.emptyBomDraft();
        this.showBomModal.set(true);
    }

    addBomIngredient(): void {
        this.bomDraft.ingredients.push({
            sku: `HM-${Math.floor(100 + Math.random() * 899)}`,
            materialName: '',
            quantityPerUnit: 1,
            unit: 'Adet',
            unitCost: 0,
            wastePercent: 2
        });
    }

    saveWorkOrder(): void {
        const bom = this.boms().find(b => b.id === this.woDraft.bomId);
        const warehouse = this.isDemo() ? this.woDraft.warehouseName : this.woDraft.warehouseId;
        if (!bom || this.woDraft.plannedQty <= 0 || !warehouse) {
            this.toast.warning('Eksik Bilgi', 'Reçete, depo ve üretim miktarı girin.');
            return;
        }
        this.productionService.createWorkOrder(
            bom,
            this.woDraft.plannedQty,
            warehouse,
            this.woDraft.assignedTo,
            this.woDraft.plannedDate,
            this.woDraft.notes
        ).subscribe({ next: created => {
            this.workOrders.update(list => [created, ...list]);
            this.showOrderModal.set(false);
            this.activeTab.set('orders');
            this.toast.success('İş Emri Açıldı', `${created.orderNo} üretim planına eklendi.`);
        }, error: err => this.toast.error('İş emri kaydedilemedi', typeof err.error === 'string' ? err.error : 'İş emri alanlarını kontrol edin.') });
    }

    saveBom(): void {
        const valid = this.bomDraft.ingredients.filter(i => (this.isDemo() ? i.materialName : i.sku).trim() && i.quantityPerUnit > 0);
        if (!this.bomDraft.code.trim() || !this.bomDraft.productName.trim() ||
            valid.length === 0 || (!this.isDemo() && valid.length !== this.bomDraft.ingredients.length)) {
            this.toast.warning('Eksik Reçete', 'Reçete kodunu, mamulü ve hammadde satırlarını doldurun.');
            return;
        }
        this.productionService.createBom({
            code: this.bomDraft.code.trim().toUpperCase(),
            productName: this.bomDraft.productName.trim(),
            outputProductCode: this.bomDraft.productName.trim(),
            outputUnit: this.bomDraft.outputUnit.trim() || 'Adet',
            estimatedMinutes: this.bomDraft.estimatedMinutes || 15,
            ingredients: valid,
            isActive: true
        }).subscribe({
            next: created => {
                this.boms.update(list => [created, ...list]);
                this.showBomModal.set(false);
                this.toast.success('Reçete Oluşturuldu', `${created.code} — Birim maliyet: ₺${created.unitProductionCost}`);
            },
            error: err => this.toast.error('Reçete kaydedilemedi', typeof err.error === 'string' ? err.error : 'Stok kodlarını ve miktarları kontrol edin.')
        });
    }

    workOrderMaterials(wo: WorkOrder): BomIngredient[] {
        return this.boms().find(bom => bom.id === wo.bomId)?.ingredients.filter(material => material.productId) ?? [];
    }

    advance(wo: WorkOrder, status: WorkOrderStatus): void {
        let batch: { quantity: number; requestId: string; actualWaste: Record<string, number> } | undefined;
        let key: string | undefined;
        if (status === 'Completed' && !this.isDemo()) {
            if (this.postingBatch()) return;
            const quantity = this.batchQuantities[wo.id] ?? Number((wo.plannedQty - wo.completedQty).toFixed(3));
            if (quantity <= 0 || quantity > Number((wo.plannedQty - wo.completedQty).toFixed(3))) {
                this.toast.error('Parti miktarı', 'Kalan üretim miktarı içinde bir değer girin.');
                return;
            }
            const actualWaste: Record<string, number> = {};
            for (const material of this.workOrderMaterials(wo)) {
                const amount = this.batchWaste[wo.id + ':' + material.productId];
                if (amount != null) actualWaste[material.productId!] = amount;
            }
            key = JSON.stringify([wo.id, quantity, actualWaste]);
            const requestId = this.batchKeys.get(key) ?? crypto.randomUUID();
            this.batchKeys.set(key, requestId);
            batch = { quantity, requestId, actualWaste };
            this.postingBatch.set(true);
        }
        this.productionService.updateWorkOrderStatus(wo.id, status, batch).subscribe({ next: updated => {
            if (key) {
                this.batchKeys.delete(key);
                delete this.batchQuantities[wo.id];
                for (const material of this.workOrderMaterials(wo)) delete this.batchWaste[wo.id + ':' + material.productId];
                this.postingBatch.set(false);
            }
            if (!updated) return;
            this.workOrders.update(list => list.map(x => x.id === wo.id ? updated : x));
            if (batch && this.historyOrder()?.id === wo.id) this.openBatchHistory(updated);
            this.toast.success('Üretim Güncellendi', `${wo.orderNo} → ${this.woLabel(updated.status)}`);
        }, error: err => {
            if (key) this.postingBatch.set(false);
            this.toast.error('Üretim güncellenemedi', typeof err.error === 'string' ? err.error : 'İş emri durumunu kontrol edin.');
        } });
    }

    progressPct(wo: WorkOrder): number {
        return wo.plannedQty > 0 ? Math.min(100, Math.round((wo.completedQty / wo.plannedQty) * 100)) : 0;
    }

    woLabel(s: WorkOrderStatus): string {
        switch (s) {
            case 'Planned': return 'Planlandı';
            case 'InProgress': return 'Üretimde';
            case 'QualityCheck': return 'Kalite Kontrol';
            case 'Completed': return 'Tamamlandı';
            case 'Cancelled': return 'İptal';
        }
    }

    woBadge(s: WorkOrderStatus): string {
        switch (s) {
            case 'Completed': return 'badge-success';
            case 'InProgress': return 'badge-primary';
            case 'QualityCheck': return 'badge-info';
            case 'Planned': return 'badge-warning';
            default: return 'badge-danger';
        }
    }

    private emptyBomDraft() {
        return {
            code: `RCT-${Math.floor(100 + Math.random() * 899)}`,
            productName: '',
            outputUnit: 'Adet',
            estimatedMinutes: 30,
            ingredients: [{ sku: 'HM-101', materialName: '', quantityPerUnit: 1, unit: 'Adet', unitCost: 0, wastePercent: 2 }]
        };
    }
}
