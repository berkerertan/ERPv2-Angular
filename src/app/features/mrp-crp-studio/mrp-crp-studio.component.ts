import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { MULTI_LEVEL_BOM, MrpPivotPortalService } from '../../core/services/mrp-pivot-portal.service';
import { ToastService } from '../../core/services/toast.service';
import { buildSafeCsv } from '../../core/security/security.util';

@Component({
  selector: 'app-mrp-crp-studio',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Çok Seviyeli BOM, Kapasite (CRP) &amp; GÜG Maliyet Stüdyosu</h1>
          <p class="erp-sub">3 seviyeli ürün ağacı patlatma (Mamul → Yarı Mamul → Hammadde) · Tezgâh darboğaz radarı · Standart vs. Fiilî GÜG sapma analizi</p>
        </div>
        <div class="erp-actions">
          <button type="button" class="btn btn-secondary" (click)="exportMrpCsv()">
            <span class="material-icons-outlined">download</span>
            <span>MRP İhtiyaç CSV</span>
          </button>
          <a routerLink="/purchase-orders" class="btn btn-primary">
            <span class="material-icons-outlined">shopping_cart</span>
            <span>Eksikleri Satın Almaya Aktar ({{ bom().shortageCount }})</span>
          </a>
        </div>
      </div>

      <!-- Order Simulation Controls -->
      <section class="ctrl-card">
        <div class="form-grid">
          <label>
            <span>Üretilecek Ana Mamul</span>
            <input type="text" value="Endüstriyel CNC Kontrol Panosu (MAM-PANO-01)" readonly />
          </label>
          <label>
            <span>Sipariş Üretim Adedi</span>
            <input type="number" [ngModel]="orderQty()" (ngModelChange)="orderQty.set(+$event || 1)" min="1" max="150" />
          </label>
          <label>
            <span>Fiilî Hammadde Fire / Fiyat Sapması (%)</span>
            <input type="number" [ngModel]="matVarPct()" (ngModelChange)="matVarPct.set(+$event || 0)" min="-15" max="40" />
          </label>
          <label>
            <span>Fiilî İşçilik Süre Sapması (%)</span>
            <input type="number" [ngModel]="labVarPct()" (ngModelChange)="labVarPct.set(+$event || 0)" min="-15" max="40" />
          </label>
        </div>

        <div class="kpi-strip">
          <div class="kpi-box" style="--accent: #459bbe">
            <span class="kpi-lbl">Standart Toplam Üretim Maliyeti</span>
            <strong class="kpi-num">₺{{ crp().stdTotalCost.toLocaleString('tr-TR') }}</strong>
            <small>Birim: ₺{{ Math.round(crp().stdTotalCost / Math.max(1, orderQty())).toLocaleString('tr-TR') }} · GÜG: ₺{{ crp().totalOverheadTl.toLocaleString('tr-TR') }}</small>
          </div>
          <div class="kpi-box" style="--accent: #f59e0b">
            <span class="kpi-lbl">Fiilî Üretim Maliyeti (Sapma Dahil)</span>
            <strong class="kpi-num">₺{{ crp().actualTotalCost.toLocaleString('tr-TR') }}</strong>
            <small>Sapma: {{ crp().varianceTl >= 0 ? '+' : '' }}₺{{ crp().varianceTl.toLocaleString('tr-TR') }}</small>
          </div>
          <div class="kpi-box" [style.--accent]="crp().bottleneckCount > 0 ? '#ef4444' : '#B9FF66'">
            <span class="kpi-lbl">CRP İş Merkezi Darboğazı</span>
            <strong class="kpi-num" [style.color]="crp().bottleneckCount > 0 ? '#fca5a5' : '#B9FF66'">
              {{ crp().bottleneckCount > 0 ? crp().bottleneckCount + ' İstasyon > %100!' : 'Kapasite Uygun ✓' }}
            </strong>
            <small>4 tezgâh / montaj hattı analizi</small>
          </div>
          <div class="kpi-box" style="--accent: #B9FF66">
            <span class="kpi-lbl">Satın Alınacak Eksik Hammadde</span>
            <strong class="kpi-num">{{ bom().shortageCount }} / {{ bom().exploded.length }} Kalem</strong>
            <small>Net MRP hammadde açığı</small>
          </div>
        </div>
      </section>

      <div class="split-2">
        <!-- LEFT: CRP Work Center Capacity Bars -->
        <section class="panel-card">
          <h2><span class="material-icons-outlined">speed</span> İş Merkezi Kapasite Planlama (CRP) &amp; GÜG Dağıtımı</h2>
          <div class="crp-list">
            @for (c of crp().centers; track c.center.id) {
              <div class="crp-row" [class.bottleneck]="c.isBottleneck">
                <div class="crp-top">
                  <strong>{{ c.center.name }}</strong>
                  <span class="load-pill" [class.over]="c.isBottleneck">
                    %{{ c.loadPct }} ({{ c.totalHours }} / {{ c.center.weeklyCapHours }} Saat)
                  </span>
                </div>
                <div class="bar-bg">
                  <div class="bar-fill" [class.over]="c.isBottleneck" [style.width.%]="Math.min(100, c.loadPct)"></div>
                </div>
                <div class="crp-meta">
                  <span>Mevcut: {{ c.center.existingLoadHours }}s + Bu Sipariş: {{ c.orderHours }}s</span>
                  <span>Dağıtılan GÜG: <strong>₺{{ c.allocatedOverheadTl.toLocaleString('tr-TR') }}</strong></span>
                </div>
              </div>
            }
          </div>
        </section>

        <!-- RIGHT: 3-Level BOM Hierarchy Preview -->
        <section class="panel-card">
          <h2><span class="material-icons-outlined">account_tree</span> 3 Seviyeli Ürün Ağacı (BOM) Yapısı</h2>
          <div class="tree-list">
            @for (n of bomTree; track n.id) {
              <div class="tree-node" [style.margin-left.px]="n.level * 20">
                <span class="lvl-tag" [attr.data-lvl]="n.level">L{{ n.level }}</span>
                <strong>{{ n.name }}</strong>
                <span class="muted-txt">({{ n.qtyPerParent }} {{ n.unit }})</span>
              </div>
            }
          </div>
        </section>
      </div>

      <!-- Exploded Raw Materials MRP Table -->
      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Hammadde SKU &amp; Adı</th>
                <th>Brüt İhtiyaç ({{ orderQty() }} Mamul)</th>
                <th>Depo Stoğu</th>
                <th>Net Satın Alma (MRP)</th>
                <th>Toplam Malzeme Maliyeti</th>
              </tr>
            </thead>
            <tbody>
              @for (row of bom().exploded; track row.node.id) {
                <tr>
                  <td><strong>{{ row.node.name }}</strong> <div class="muted-txt">{{ row.node.sku }} · ₺{{ row.node.unitCost }}/{{ row.node.unit }}</div></td>
                  <td>{{ row.grossRequired }} {{ row.node.unit }}</td>
                  <td>{{ row.stockOnHand }} {{ row.node.unit }}</td>
                  <td>
                    @if (row.netToBuy > 0) {
                      <span class="short-badge">ACİL AL: {{ row.netToBuy }} {{ row.node.unit }}</span>
                    } @else {
                      <span class="ok-badge">Stok Yeterli ✓</span>
                    }
                  </td>
                  <td class="strong-txt" style="color:var(--accent-text)">₺{{ row.totalCost.toLocaleString('tr-TR') }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .erp-page { display: flex; flex-direction: column; gap: 18px; }
    .erp-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 14px; flex-wrap: wrap; }
    .erp-title { margin: 0 0 4px; font-size: 1.45rem; font-weight: 800; }
    .erp-sub { margin: 0; font-size: 0.85rem; color: var(--text-secondary); }
    .erp-actions { display: flex; gap: 8px; flex-wrap: wrap; }
    .ctrl-card, .panel-card { padding: 18px 20px; border-radius: 18px; background: var(--bg-card); border: 1px solid var(--border-color); display: flex; flex-direction: column; gap: 14px; }
    .panel-card h2 { margin: 0; font-size: 1.02rem; display: inline-flex; align-items: center; gap: 8px; }
    .panel-card .material-icons-outlined { color: var(--accent-text); font-size: 20px; }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(195px, 1fr)); gap: 12px; }
    .form-grid label { display: flex; flex-direction: column; gap: 5px; }
    .form-grid span { font-size: 0.73rem; font-weight: 700; color: var(--text-secondary); }
    .form-grid input { padding: 9px 11px; border-radius: 10px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-primary); font-size: 0.85rem; font-weight: 700; }
    .kpi-strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; }
    .kpi-box { padding: 13px 15px; border-radius: 14px; background: var(--bg-elevated); border: 1px solid var(--border-color); border-left: 3px solid var(--accent, #B9FF66); }
    .kpi-lbl { display: block; font-size: 0.72rem; color: var(--text-secondary); margin-bottom: 4px; }
    .kpi-num { display: block; font-size: 1.2rem; font-weight: 800; }
    .kpi-box small { font-size: 0.72rem; color: var(--text-secondary); }
    .split-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(380px, 1fr)); gap: 18px; }
    .crp-list { display: flex; flex-direction: column; gap: 12px; }
    .crp-row { padding: 12px 14px; border-radius: 14px; background: var(--bg-elevated); border: 1px solid var(--border-color); }
    .crp-row.bottleneck { border-color: rgba(239,68,68,0.5); background: rgba(239,68,68,0.08); }
    .crp-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; font-size: 0.86rem; }
    .load-pill { padding: 3px 9px; border-radius: 999px; font-size: 0.72rem; font-weight: 800; background: var(--tone-ok-bg); color: var(--accent-text); }
    .load-pill.over { background: var(--tone-danger-bg); color: var(--tone-danger-fg); }
    .bar-bg { height: 8px; border-radius: 999px; background: var(--border-color); overflow: hidden; margin-bottom: 6px; }
    .bar-fill { height: 100%; background: var(--primary-500); border-radius: 999px; }
    .bar-fill.over { background: #ef4444; }
    .crp-meta { display: flex; justify-content: space-between; font-size: 0.75rem; color: var(--text-secondary); }
    .tree-list { display: flex; flex-direction: column; gap: 6px; }
    .tree-node { display: flex; align-items: center; gap: 8px; padding: 7px 10px; border-radius: 10px; background: var(--bg-elevated); font-size: 0.82rem; }
    .lvl-tag { padding: 2px 6px; border-radius: 6px; font-size: 0.68rem; font-weight: 800; background: #B9FF66; color: #0b0f17; }
    .lvl-tag[data-lvl="1"] { background: var(--cat-cyan); color: #fff; }
    .lvl-tag[data-lvl="2"] { background: var(--tone-purple-bg); color: var(--tone-purple-fg); }
    .table-card { border-radius: 18px; background: var(--bg-card); border: 1px solid var(--border-color); overflow: hidden; }
    .table-responsive { overflow-x: auto; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 0.84rem; }
    .data-table th { text-align: left; padding: 11px 14px; font-size: 0.73rem; color: var(--text-secondary); border-bottom: 1px solid var(--border-color); }
    .data-table td { padding: 11px 14px; border-bottom: 1px solid var(--border-color); vertical-align: middle; }
    .strong-txt { font-weight: 700; }
    .muted-txt { font-size: 0.74rem; color: var(--text-secondary); }
    .short-badge { padding: 4px 10px; border-radius: 999px; background: var(--tone-danger-bg); color: var(--tone-danger-fg); font-size: 0.74rem; font-weight: 800; }
    .ok-badge { padding: 4px 10px; border-radius: 999px; background: var(--tone-ok-bg); color: var(--tone-ok-fg); font-size: 0.74rem; font-weight: 700; }
  `]
})
export class MrpCrpStudioComponent {
  readonly Math = Math;
  private svc = inject(MrpPivotPortalService);
  private toast = inject(ToastService);

  readonly bomTree = MULTI_LEVEL_BOM;
  readonly orderQty = signal(22);
  readonly matVarPct = signal(4);
  readonly labVarPct = signal(6);

  readonly bom = computed(() => this.svc.explodeMultiLevelBom(this.orderQty()));
  readonly crp = computed(() => this.svc.evaluateCrpAndOverhead(this.orderQty(), this.matVarPct(), this.labVarPct()));

  exportMrpCsv(): void {
    const csv = buildSafeCsv(
      ['SKU', 'Hammadde', 'Brüt İhtiyaç', 'Mevcut Stok', 'Net Satın Alma', 'Maliyet (₺)'],
      this.bom().exploded.map(r => [r.node.sku, r.node.name, r.grossRequired, r.stockOnHand, r.netToBuy, r.totalCost])
    );
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'multifo-mrp-bom-patlatma.csv';
    a.click();
    URL.revokeObjectURL(url);
    this.toast.success('MRP Raporu İndirildi', 'Çok seviyeli BOM ihtiyaç listesi CSV olarak hazır.');
  }
}
