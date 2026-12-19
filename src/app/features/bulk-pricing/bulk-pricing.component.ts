import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CompetitorErpService } from '../../core/services/competitor-erp.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-bulk-pricing',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Toplu Fiyat, Kur &amp; Zam Güncelleme Sihirbazı<span class="curly">{{ '{' }}{{ filtered().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">Kategori bazlı % zam, USD/EUR kur güncelleme, hedef marj sabitleme, psikolojik yuvarlama (.90 / .99) ve tek tık Geri Al</p>
        </div>
        <div class="erp-actions">
          @if (canUndo()) {
            <button type="button" class="btn btn-secondary" (click)="undo()">
              <span class="material-icons-outlined">undo</span>
              <span>Son Güncellemeyi Geri Al</span>
            </button>
          }
          <button type="button" class="btn btn-primary" (click)="applyAll()">
            <span class="material-icons-outlined">done_all</span>
            <span>{{ filtered().length }} Ürüne Uygula</span>
          </button>
        </div>
      </div>

      <!-- Control Card -->
      <section class="ctrl-card">
        <div class="form-grid">
          <label>
            <span>Hedef Kategori</span>
            <select [ngModel]="category()" (ngModelChange)="category.set($event)">
              @for (c of categories; track c) { <option [value]="c">{{ c }}</option> }
            </select>
          </label>
          <label>
            <span>Güncelleme Kuralı</span>
            <select [ngModel]="mode()" (ngModelChange)="mode.set($event)">
              <option value="percent">Yüzdesel Zam / İndirim (%)</option>
              <option value="fixed">Sabit Tutar Ekle / Çıkar (₺)</option>
              <option value="fx">Kur Çarpanı (Örn: 1.08 = +%8)</option>
              <option value="margin">Maliyet Üzeri Hedef Marj (%)</option>
            </select>
          </label>
          <label>
            <span>Değer ({{ modeLabel() }})</span>
            <input type="number" [ngModel]="value()" (ngModelChange)="value.set(+$event || 0)" [step]="mode() === 'fx' ? 0.01 : 1" />
          </label>
          <label>
            <span>Psikolojik Yuvarlama</span>
            <select [ngModel]="rounding()" (ngModelChange)="rounding.set($event)">
              <option value="none">Yuvarlama Yok</option>
              <option value="90">Sonu ,90 Olsun (Örn: 149,90)</option>
              <option value="99">Sonu ,99 Olsun (Örn: 149,99)</option>
              <option value="5">En Yakın 5 ₺'ye Yuvarla</option>
              <option value="10">En Yakın 10 ₺'ye Yuvarla</option>
            </select>
          </label>
        </div>
      </section>

      <!-- Live Preview Table -->
      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>SKU &amp; Ürün</th>
                <th>Kategori / Marka</th>
                <th>Maliyet</th>
                <th>Mevcut Fiyat</th>
                <th>Yeni Fiyat (Önizleme)</th>
                <th>Yeni Marj</th>
              </tr>
            </thead>
            <tbody>
              @for (p of previewRows(); track p.item.id) {
                <tr>
                  <td>
                    <div class="strong-txt">{{ p.item.name }}</div>
                    <div class="muted-txt">{{ p.item.sku }} · KDV %{{ p.item.vatRate }}</div>
                  </td>
                  <td><span class="cat-chip">{{ p.item.category }}</span> <span class="muted-txt">{{ p.item.brand }}</span></td>
                  <td class="muted-txt">₺{{ p.item.cost.toLocaleString('tr-TR') }}</td>
                  <td>₺{{ p.item.salePrice.toLocaleString('tr-TR') }}</td>
                  <td>
                    <strong style="color: #B9FF66">₺{{ p.nextPrice.toLocaleString('tr-TR') }}</strong>
                    <span class="diff-tag" [class.neg]="p.diff < 0">{{ p.diff >= 0 ? '+' : '' }}₺{{ p.diff.toLocaleString('tr-TR') }}</span>
                  </td>
                  <td>
                    <span class="margin-pill" [class.low]="p.newMargin < 15">%{{ p.newMargin }}</span>
                  </td>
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
    .curly { color: #B9FF66; margin-left: 6px; }
    .erp-sub { margin: 0; font-size: 0.86rem; color: var(--text-secondary); }
    .erp-actions { display: flex; gap: 8px; flex-wrap: wrap; }
    .ctrl-card { padding: 18px 20px; border-radius: 18px; background: var(--bg-card); border: 1.5px solid rgba(185,255,102,0.28); }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; }
    .form-grid label { display: flex; flex-direction: column; gap: 5px; }
    .form-grid span { font-size: 0.74rem; font-weight: 700; color: var(--text-secondary); }
    .form-grid input, .form-grid select { padding: 9px 11px; border-radius: 10px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-primary); font-size: 0.86rem; font-weight: 700; }
    .table-card { border-radius: 18px; background: var(--bg-card); border: 1px solid var(--border-color); overflow: hidden; }
    .table-responsive { overflow-x: auto; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 0.85rem; }
    .data-table th { text-align: left; padding: 12px 14px; font-size: 0.74rem; color: var(--text-secondary); border-bottom: 1px solid var(--border-color); }
    .data-table td { padding: 12px 14px; border-bottom: 1px solid var(--border-color); vertical-align: middle; }
    .strong-txt { font-weight: 700; }
    .muted-txt { font-size: 0.75rem; color: var(--text-secondary); }
    .cat-chip { padding: 2px 8px; border-radius: 6px; background: rgba(69,155,190,0.16); color: #7dd3fc; font-size: 0.72rem; font-weight: 700; }
    .diff-tag { margin-left: 6px; font-size: 0.72rem; color: #86efac; font-weight: 700; }
    .diff-tag.neg { color: #f87171; }
    .margin-pill { padding: 3px 9px; border-radius: 999px; background: rgba(185,255,102,0.16); color: #B9FF66; font-weight: 800; font-size: 0.75rem; }
    .margin-pill.low { background: rgba(239,68,68,0.18); color: #fca5a5; }
  `]
})
export class BulkPricingComponent {
  private erp = inject(CompetitorErpService);
  private toast = inject(ToastService);

  readonly categories = ['Tümü', 'Hırdavat', 'Boya', 'Elektronik', 'Yedek Parça', 'Gıda', 'Tekstil'];
  readonly category = signal('Tümü');
  readonly mode = signal<'percent' | 'fixed' | 'fx' | 'margin'>('percent');
  readonly value = signal(12);
  readonly rounding = signal<'none' | '90' | '99' | '5' | '10'>('90');

  readonly canUndo = computed(() => this.erp.state().lastBulkBackup !== null);

  readonly filtered = computed(() => {
    const cat = this.category();
    return this.erp.state().bulkProducts.filter(p => cat === 'Tümü' || p.category === cat);
  });

  readonly modeLabel = computed(() => {
    const m = this.mode();
    return m === 'percent' ? '%' : m === 'fixed' ? '₺' : m === 'fx' ? 'Çarpan' : 'Hedef Marj %';
  });

  readonly previewRows = computed(() =>
    this.filtered().map(item => {
      const nextPrice = this.erp.previewBulkPrice(item, this.mode(), this.value(), this.rounding());
      const diff = Math.round((nextPrice - item.salePrice) * 100) / 100;
      const newMargin = Math.round(((nextPrice - item.cost) / Math.max(1, nextPrice)) * 100);
      return { item, nextPrice, diff, newMargin };
    })
  );

  applyAll(): void {
    const count = this.erp.applyBulkPriceChange(this.category(), this.mode(), this.value(), this.rounding());
    this.toast.success('Toplu Fiyat Güncellendi', `${count} ürünün satış fiyatı canlı olarak güncellendi (Geri Al aktif).`);
  }

  undo(): void {
    if (this.erp.undoLastBulkChange()) {
      this.toast.info('Fiyatlar Geri Alındı', 'Son toplu fiyat güncellemesi önceki haline döndürüldü.');
    }
  }
}
