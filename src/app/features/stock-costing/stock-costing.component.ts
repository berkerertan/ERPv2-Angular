import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AccountingCostingService } from '../../core/services/accounting-costing.service';
import { ToastService } from '../../core/services/toast.service';
import { buildSafeCsv } from '../../core/security/security.util';

@Component({
  selector: 'app-stock-costing',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Stok Maliyetlendirme Servisi (COST)<span class="curly">{{ '{' }}{{ summary().steps.length }}{{ '}' }}</span></h1>
          <p class="erp-sub">Logo COST &amp; DİA uyumlu kronolojik FIFO · Hareketli Ağırlıklı Ortalama · Dönemsel Ortalama ve 621 SMM / Vergi Farkı Analizi</p>
        </div>
        <div class="erp-actions">
          <button type="button" class="btn btn-secondary" (click)="exportCsv()">
            <span class="material-icons-outlined">download</span>
            <span>Maliyet Raporu CSV</span>
          </button>
          <button type="button" class="btn btn-primary" (click)="runCostServiceToast()">
            <span class="material-icons-outlined">play_arrow</span>
            <span>Maliyetlendirme Servisini Çalıştır</span>
          </button>
        </div>
      </div>

      @if (summary().hasNegativeStock) {
        <div class="neg-banner">
          <span class="material-icons-outlined">warning_amber</span>
          <strong>Negatif Envanter Uyarısı (DİA/Logo Kuralı):</strong> Bazı çıkış hareketlerinde stok eksiye düştü; geçmiş tarihli eksik alış faturası veya devir girişi ekleyin.
        </div>
      }

      <!-- 3 Costing Methods Side-by-Side Comparison -->
      <div class="compare-grid">
        <div class="method-card" style="--accent: #B9FF66">
          <div class="m-top">
            <span class="m-badge">VUK &amp; Enflasyon Önerilen</span>
            <h3>FIFO (İlk Giren İlk Çıkar)</h3>
          </div>
          <div class="m-row"><span>621 Satılan Mal Maliyeti (SMM)</span><strong>₺{{ summary().fifoCogs.toLocaleString('tr-TR') }}</strong></div>
          <div class="m-row"><span>153 Dönem Sonu Stok Değeri</span><strong style="color:#B9FF66">₺{{ summary().fifoEndingInventory.toLocaleString('tr-TR') }}</strong></div>
          <div class="m-row"><span>Brüt Satış Kârı</span><strong>₺{{ summary().fifoGrossProfit.toLocaleString('tr-TR') }}</strong></div>
        </div>

        <div class="method-card" style="--accent: #459bbe">
          <div class="m-top">
            <span class="m-badge info">KOBİ Standart (Eldekilerin Ort.)</span>
            <h3>Hareketli Ağırlıklı Ortalama</h3>
          </div>
          <div class="m-row"><span>621 Satılan Mal Maliyeti (SMM)</span><strong>₺{{ summary().mwaCogs.toLocaleString('tr-TR') }}</strong></div>
          <div class="m-row"><span>153 Dönem Sonu Stok Değeri</span><strong style="color:#7dd3fc">₺{{ summary().mwaEndingInventory.toLocaleString('tr-TR') }}</strong></div>
          <div class="m-row"><span>Brüt Satış Kârı</span><strong>₺{{ summary().mwaGrossProfit.toLocaleString('tr-TR') }}</strong></div>
        </div>

        <div class="method-card" style="--accent: #a855f7">
          <div class="m-top">
            <span class="m-badge purple">Girişlerin Ortalaması</span>
            <h3>Dönemsel Ağırlıklı Ortalama</h3>
          </div>
          <div class="m-row"><span>Dönem Birim Ortalaması</span><strong>₺{{ summary().periodAvgUnitCost.toLocaleString('tr-TR') }}</strong></div>
          <div class="m-row"><span>621 Satılan Mal Maliyeti (SMM)</span><strong>₺{{ summary().periodAvgCogs.toLocaleString('tr-TR') }}</strong></div>
          <div class="m-row"><span>153 Dönem Sonu Stok Değeri</span><strong style="color:#d8b4fe">₺{{ summary().periodAvgEndingInventory.toLocaleString('tr-TR') }}</strong></div>
        </div>
      </div>

      <!-- Tax & Margin Insight Strip -->
      <div class="tax-strip">
        <span class="material-icons-outlined">auto_awesome</span>
        <div>
          <strong>Mali Müşavir / Vergi Kıyaslama Analizi:</strong>
          Toplam Satış Hasılatı <strong>₺{{ summary().totalRevenue.toLocaleString('tr-TR') }}</strong> · Kalan Stok: <strong>{{ summary().endingQty }} Adet</strong>.
          FIFO ile Hareketli Ortalama arasında <strong>₺{{ Math.abs(summary().fifoGrossProfit - summary().mwaGrossProfit).toLocaleString('tr-TR') }}</strong> brüt kâr ve
          <strong>₺{{ Math.abs(summary().taxDiffFifoVsMwa).toLocaleString('tr-TR') }}</strong> (%25 Kurumlar Vergisi) matrah farkı oluştu!
        </div>
      </div>

      <!-- Add Movement (Supports Backdated Entry!) -->
      <section class="create-card">
        <h2><span class="material-icons-outlined">add_circle</span> Yeni veya Geçmiş Tarihli Stok Hareketi Ekle (Anında Yeniden Hesaplar)</h2>
        <div class="form-grid">
          <label><span>Tarih (Geçmiş Tarihli Olabilir)</span><input type="date" [(ngModel)]="newDate" /></label>
          <label>
            <span>Hareket Türü</span>
            <select [(ngModel)]="newType">
              <option value="IN">Alış / Giriş (IN)</option>
              <option value="OUT">Satış / Çıkış (OUT)</option>
            </select>
          </label>
          <label><span>Miktar (Adet/Top)</span><input type="number" [(ngModel)]="newQty" min="1" /></label>
          <label>
            <span>{{ newType === 'IN' ? 'Birim Alış Maliyeti (₺)' : 'Birim Satış Fiyatı (₺)' }}</span>
            <input type="number" [(ngModel)]="newPrice" min="1" />
          </label>
          <label><span>Açıklama / Fatura Notu</span><input type="text" [(ngModel)]="newNote" placeholder="Örn: Ek parti alış / zamlı giriş" /></label>
        </div>
        <div style="display:flex; justify-content:flex-end;">
          <button type="button" class="btn-lime" (click)="addMovement()">+ Hareketi Ekle &amp; COST Hesapla</button>
        </div>
      </section>

      <!-- Chronological Costing Audit Table -->
      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Tarih &amp; Belge</th>
                <th>Tür &amp; Açıklama</th>
                <th>Miktar</th>
                <th>FIFO Birim / SMM</th>
                <th>Hareketli Ort. Birim / SMM</th>
                <th>Kalan Stok</th>
                <th style="text-align:right">Sil</th>
              </tr>
            </thead>
            <tbody>
              @for (s of summary().steps; track s.movement.id) {
                <tr [class.neg-row]="s.negativeWarning">
                  <td>
                    <div class="strong-txt">{{ s.movement.date }}</div>
                    <div class="muted-txt">{{ s.movement.docNo }}</div>
                  </td>
                  <td>
                    <span class="type-pill" [class.out]="s.movement.type === 'OUT'">{{ s.movement.type === 'IN' ? 'GİRİŞ' : 'ÇIKIŞ' }}</span>
                    <span style="margin-left:8px">{{ s.movement.note }}</span>
                  </td>
                  <td class="strong-txt">{{ s.movement.type === 'IN' ? '+' : '-' }}{{ s.movement.qty }}</td>
                  <td>
                    <div>Birim: <strong>₺{{ s.fifoUnitCost.toLocaleString('tr-TR') }}</strong></div>
                    @if (s.movement.type === 'OUT') { <div class="muted-txt" style="color:#B9FF66">621 SMM: ₺{{ s.fifoCogs.toLocaleString('tr-TR') }}</div> }
                  </td>
                  <td>
                    <div>Birim: <strong>₺{{ s.mwaUnitCost.toLocaleString('tr-TR') }}</strong></div>
                    @if (s.movement.type === 'OUT') { <div class="muted-txt" style="color:#7dd3fc">621 SMM: ₺{{ s.mwaCogs.toLocaleString('tr-TR') }}</div> }
                  </td>
                  <td class="strong-txt" [style.color]="s.endingQty < 0 ? '#f87171' : ''">{{ s.endingQty }}</td>
                  <td style="text-align:right">
                    <button type="button" class="del-btn" (click)="remove(s.movement.id)" title="Hareketi Sil">
                      <span class="material-icons-outlined">delete_outline</span>
                    </button>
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
    .neg-banner { display: flex; align-items: center; gap: 10px; padding: 12px 16px; border-radius: 14px; background: rgba(239,68,68,0.14); border: 1px solid rgba(239,68,68,0.4); color: #fecaca; font-size: 0.84rem; }
    .compare-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(270px, 1fr)); gap: 14px; }
    .method-card { padding: 18px; border-radius: 18px; background: var(--bg-card); border: 1px solid var(--border-color); border-top: 3px solid var(--accent, #B9FF66); display: flex; flex-direction: column; gap: 10px; }
    .m-top h3 { margin: 6px 0 0; font-size: 1rem; font-weight: 800; }
    .m-badge { display: inline-block; padding: 3px 9px; border-radius: 999px; font-size: 0.7rem; font-weight: 800; background: rgba(185,255,102,0.15); color: #B9FF66; }
    .m-badge.info { background: rgba(69,155,190,0.16); color: #7dd3fc; }
    .m-badge.purple { background: rgba(168,85,247,0.18); color: #d8b4fe; }
    .m-row { display: flex; justify-content: space-between; align-items: center; font-size: 0.84rem; padding-top: 6px; border-top: 1px solid var(--border-color); }
    .m-row span { color: var(--text-secondary); }
    .tax-strip { display: flex; align-items: flex-start; gap: 10px; padding: 13px 16px; border-radius: 14px; background: rgba(185,255,102,0.08); border: 1px solid rgba(185,255,102,0.3); font-size: 0.84rem; line-height: 1.5; }
    .tax-strip .material-icons-outlined { color: #B9FF66; font-size: 20px; margin-top: 1px; }
    .create-card { padding: 18px 20px; border-radius: 18px; background: var(--bg-card); border: 1px solid var(--border-color); display: flex; flex-direction: column; gap: 12px; }
    .create-card h2 { margin: 0; font-size: 0.98rem; display: inline-flex; align-items: center; gap: 8px; }
    .create-card .material-icons-outlined { color: #B9FF66; font-size: 20px; }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)); gap: 10px; }
    .form-grid label { display: flex; flex-direction: column; gap: 4px; }
    .form-grid span { font-size: 0.73rem; font-weight: 700; color: var(--text-secondary); }
    .form-grid input, .form-grid select { padding: 9px 10px; border-radius: 10px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-primary); font-size: 0.84rem; font-weight: 600; }
    .btn-lime { padding: 9px 16px; border-radius: 11px; background: #B9FF66; color: #0b0f17; border: none; font-weight: 800; font-size: 0.82rem; cursor: pointer; }
    .table-card { border-radius: 18px; background: var(--bg-card); border: 1px solid var(--border-color); overflow: hidden; }
    .table-responsive { overflow-x: auto; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 0.84rem; }
    .data-table th { text-align: left; padding: 11px 14px; font-size: 0.73rem; color: var(--text-secondary); border-bottom: 1px solid var(--border-color); }
    .data-table td { padding: 11px 14px; border-bottom: 1px solid var(--border-color); vertical-align: middle; }
    .neg-row { background: rgba(239,68,68,0.08); }
    .strong-txt { font-weight: 700; }
    .muted-txt { font-size: 0.74rem; color: var(--text-secondary); }
    .type-pill { padding: 3px 8px; border-radius: 6px; font-size: 0.7rem; font-weight: 800; background: rgba(34,197,94,0.16); color: #86efac; }
    .type-pill.out { background: rgba(245,158,11,0.18); color: #fcd34d; }
    .del-btn { background: transparent; border: none; color: var(--text-secondary); cursor: pointer; padding: 4px; }
    .del-btn:hover { color: #f87171; }
  `]
})
export class StockCostingComponent {
  readonly Math = Math;
  private costing = inject(AccountingCostingService);
  private toast = inject(ToastService);

  readonly summary = computed(() => this.costing.runCostingEngine());

  newDate = '2026-12-15';
  newType: 'IN' | 'OUT' = 'IN';
  newQty = 60;
  newPrice = 2950;
  newNote = 'Yeni parti alım (zamlı kur)';

  addMovement(): void {
    this.costing.addCostingMovement({
      date: this.newDate || '2026-12-15',
      docNo: `${this.newType === 'IN' ? 'ALS' : 'SAT'}-2026-${Math.floor(600 + Math.random() * 350)}`,
      type: this.newType,
      qty: Math.max(1, Number(this.newQty) || 10),
      unitCost: this.newType === 'IN' ? Math.max(1, Number(this.newPrice) || 2500) : undefined,
      unitSalePrice: this.newType === 'OUT' ? Math.max(1, Number(this.newPrice) || 3400) : undefined,
      note: this.newNote.trim() || (this.newType === 'IN' ? 'Alış girişi' : 'Satış çıkışı')
    });
    this.toast.success('COST Motoru Güncellendi', 'Tüm FIFO, Hareketli ve Dönemsel Ortalama maliyetler kronolojik yeniden hesaplandı.');
  }

  remove(id: string): void {
    this.costing.removeCostingMovement(id);
    this.toast.info('Hareket Silindi', 'Maliyet zinciri otomatik güncellendi.');
  }

  runCostServiceToast(): void {
    const s = this.summary();
    this.toast.success('Maliyetlendirme Tamamlandı', `FIFO SMM: ₺${s.fifoCogs.toLocaleString('tr-TR')} · Hareketli Ort. SMM: ₺${s.mwaCogs.toLocaleString('tr-TR')}`);
  }

  exportCsv(): void {
    const s = this.summary();
    const csv = buildSafeCsv(
      ['Tarih', 'Belge', 'Tür', 'Miktar', 'FIFO Birim', 'FIFO 621 SMM', 'Hareketli Ort. Birim', 'Hareketli Ort. SMM', 'Kalan Stok'],
      s.steps.map(st => [
        st.movement.date, st.movement.docNo, st.movement.type, st.movement.qty,
        st.fifoUnitCost, st.fifoCogs, st.mwaUnitCost, st.mwaCogs, st.endingQty
      ])
    );
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'multifo-stok-maliyet-fifo-ortalama.csv';
    a.click();
    URL.revokeObjectURL(url);
    this.toast.success('Maliyet Raporu İndirildi', 'FIFO & Ortalama kıyaslama CSV dosyası hazır.');
  }
}
