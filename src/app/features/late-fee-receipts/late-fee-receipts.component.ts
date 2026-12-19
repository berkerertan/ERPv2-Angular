import { Component, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  EnterpriseErpWave2Service,
  OfficialReceiptRecord,
  OverdueLateFeeItem
} from '../../core/services/enterprise-erp-wave2.service';
import { SectorPainkillersService } from '../../core/services/sector-painkillers.service';
import { ToastService } from '../../core/services/toast.service';
import { escapeHtml } from '../../core/security/security.util';

@Component({
  selector: 'app-late-fee-receipts',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Gecikme Vade Farkı &amp; Resmi Tahsilat Makbuzu</h1>
          <p class="erp-sub">Vadesi geçen alacaklara otomatik vade farkı faturası kesin · İmzalı A4 Tahsilat &amp; Tediye Makbuzu basın</p>
        </div>
      </div>

      <div class="split-2">
        <!-- LEFT: Vade Farkı Faturası -->
        <section class="panel-card">
          <div class="panel-head">
            <div>
              <h2><span class="material-icons-outlined">schedule</span> Vadesi Geçen Faturalar — Vade Farkı Motoru</h2>
              <p>Gecikme günü × aylık vade farkı oranıyla KDV dahil vade farkı faturası üretip tek tık e-Fatura’ya aktarır.</p>
            </div>
            <span class="kpi-pill">Toplam Hak: ₺{{ totalOpenLateFee().toLocaleString('tr-TR') }}</span>
          </div>

          <div class="list-stack">
            @for (o of overdueItems(); track o.id) {
              @let calc = wave2.computeLateFee(o);
              <div class="item-row" [class.done]="o.invoiced">
                <div>
                  <strong>{{ o.customer }}</strong>
                  <div class="muted-txt">
                    {{ o.invoiceNo }} · Vade: {{ o.dueDate }} (<strong>{{ o.overdueDays }} gün gecikti</strong>) · Ana Para: ₺{{ o.principalAmount.toLocaleString('tr-TR') }}
                  </div>
                </div>
                <div class="item-right">
                  <div class="fee-val">₺{{ calc.totalFee.toLocaleString('tr-TR') }} <small>(%{{ o.monthlyRatePct }}/ay)</small></div>
                  @if (o.invoiced) {
                    <span class="badge-ok">Faturalandı ✓</span>
                  } @else {
                    <button type="button" class="mini-lime" (click)="invoiceLateFee(o)">Vade Farkı e-Fatura</button>
                  }
                </div>
              </div>
            }
          </div>
        </section>

        <!-- RIGHT: Resmi Tahsilat / Tediye Makbuzu -->
        <section class="panel-card">
          <div class="panel-head">
            <div>
              <h2><span class="material-icons-outlined">receipt</span> Resmi Tahsilat &amp; Tediye Makbuzu</h2>
              <p>Nakit, POS, Havale veya Çek tahsilatları için seri numaralı ve imzalı A4 resmi makbuz oluşturun.</p>
            </div>
          </div>

          <div class="form-grid">
            <label>
              <span>Makbuz Tipi</span>
              <select [(ngModel)]="receiptType">
                <option value="Tahsilat Makbuzu">Tahsilat Makbuzu (Gelen)</option>
                <option value="Tediye Makbuzu">Tediye Makbuzu (Ödenen)</option>
              </select>
            </label>
            <label>
              <span>Ödeme Aracı</span>
              <select [(ngModel)]="method">
                <option value="Nakit">Nakit</option>
                <option value="Banka Havale/FAST">Banka Havale / FAST</option>
                <option value="Kredi Kartı (POS)">Kredi Kartı (POS)</option>
                <option value="Müşteri Çeki">Müşteri Çeki</option>
              </select>
            </label>
            <label><span>Cari / Kişi Adı</span><input type="text" [(ngModel)]="cariName" placeholder="Örn: Yıldız İnşaat Ltd." /></label>
            <label><span>Tutar (₺)</span><input type="number" [(ngModel)]="amount" min="1" /></label>
          </div>
          <div style="display:flex; gap:8px; align-items:center;">
            <input type="text" class="desc-in" [(ngModel)]="description" placeholder="Açıklama (Fatura / cari kapama notu)" />
            <button type="button" class="btn-lime" (click)="addReceipt()">+ Makbuz Kes</button>
          </div>

          <div class="list-stack">
            @for (r of receipts(); track r.id) {
              <div class="item-row">
                <div>
                  <strong>{{ r.receiptNo }} · {{ r.cariName }}</strong>
                  <div class="muted-txt">{{ r.type }} · {{ r.method }} · {{ r.date }} · {{ r.description }}</div>
                </div>
                <div class="item-right">
                  <div class="fee-val" [style.color]="r.type.startsWith('Tediye') ? '#fca5a5' : '#B9FF66'">
                    ₺{{ r.amount.toLocaleString('tr-TR') }}
                  </div>
                  <button type="button" class="mini-btn" (click)="printReceipt(r)">
                    <span class="material-icons-outlined">print</span> A4 Yazdır
                  </button>
                </div>
              </div>
            }
          </div>
        </section>
      </div>
    </div>
  `,
  styles: [`
    .erp-page { display: flex; flex-direction: column; gap: 18px; }
    .erp-title { margin: 0 0 4px; font-size: 1.45rem; font-weight: 800; }
    .erp-sub { margin: 0; font-size: 0.86rem; color: var(--text-secondary); }
    .split-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(420px, 1fr)); gap: 18px; align-items: start; }
    .panel-card { padding: 20px; border-radius: 18px; background: var(--bg-card); border: 1px solid var(--border-color); display: flex; flex-direction: column; gap: 14px; }
    .panel-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; }
    .panel-head h2 { margin: 0 0 4px; font-size: 1.03rem; display: inline-flex; align-items: center; gap: 8px; }
    .panel-head .material-icons-outlined { color: #B9FF66; font-size: 20px; }
    .panel-head p { margin: 0; font-size: 0.8rem; color: var(--text-secondary); }
    .kpi-pill { padding: 4px 10px; border-radius: 999px; background: rgba(245,158,11,0.16); color: #fcd34d; font-size: 0.74rem; font-weight: 700; white-space: nowrap; }
    .form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }
    .form-grid label { display: flex; flex-direction: column; gap: 4px; }
    .form-grid span { font-size: 0.73rem; font-weight: 700; color: var(--text-secondary); }
    .form-grid input, .form-grid select, .desc-in { padding: 9px 10px; border-radius: 10px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-primary); font-size: 0.83rem; font-weight: 600; }
    .desc-in { flex: 1; }
    .btn-lime { padding: 9px 15px; border-radius: 10px; background: #B9FF66; color: #0b0f17; border: none; font-weight: 800; font-size: 0.82rem; cursor: pointer; white-space: nowrap; }
    .list-stack { display: flex; flex-direction: column; gap: 10px; }
    .item-row { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 12px 14px; border-radius: 14px; background: var(--bg-elevated); border: 1px solid var(--border-color); }
    .item-row.done { opacity: 0.68; }
    .muted-txt { font-size: 0.75rem; color: var(--text-secondary); margin-top: 2px; }
    .item-right { text-align: right; display: flex; flex-direction: column; align-items: flex-end; gap: 6px; }
    .fee-val { font-weight: 800; font-size: 0.9rem; color: #B9FF66; }
    .fee-val small { font-size: 0.72rem; color: var(--text-secondary); font-weight: 600; }
    .mini-lime { padding: 5px 10px; border-radius: 8px; background: #B9FF66; color: #0b0f17; border: none; font-weight: 800; font-size: 0.74rem; cursor: pointer; }
    .mini-btn { display: inline-flex; align-items: center; gap: 4px; padding: 5px 10px; border-radius: 8px; background: var(--bg-card); border: 1px solid var(--border-color); color: var(--text-primary); font-size: 0.74rem; font-weight: 700; cursor: pointer; }
    .mini-btn .material-icons-outlined { font-size: 14px; }
    .badge-ok { font-size: 0.72rem; padding: 3px 8px; border-radius: 999px; background: rgba(34,197,94,0.16); color: #86efac; font-weight: 700; }
  `]
})
export class LateFeeReceiptsComponent {
  public wave2 = inject(EnterpriseErpWave2Service);
  private pk = inject(SectorPainkillersService);
  private toast = inject(ToastService);
  private router = inject(Router);

  readonly overdueItems = computed(() => this.wave2.state().overdueItems);
  readonly receipts = computed(() => this.wave2.state().receipts);

  readonly totalOpenLateFee = computed(() =>
    Math.round(this.overdueItems().filter(o => !o.invoiced).reduce((s, o) => s + this.wave2.computeLateFee(o).totalFee, 0))
  );

  receiptType: 'Tahsilat Makbuzu' | 'Tediye Makbuzu' = 'Tahsilat Makbuzu';
  method: OfficialReceiptRecord['method'] = 'Nakit';
  cariName = '';
  amount = 22500;
  description = 'Cari hesap tahsilatı';

  invoiceLateFee(o: OverdueLateFeeItem): void {
    const calc = this.wave2.computeLateFee(o);
    this.wave2.markLateFeeInvoiced(o.id);
    this.pk.queueErpBridgeDraft({
      sourceSector: 'Vade Farkı Motoru',
      target: 'efatura',
      customer: o.customer,
      description: `${o.invoiceNo} Gecikme Vade Farkı (${o.overdueDays} gün · %${o.monthlyRatePct}/ay)`,
      amount: calc.interestNet
    });
    this.toast.success('Vade Farkı Taslağı Hazır', `₺${calc.totalFee.toLocaleString('tr-TR')} e-Fatura ekranına aktarılıyor.`);
    this.router.navigate(['/invoices/efatura']);
  }

  addReceipt(): void {
    const rec = this.wave2.createReceipt({
      type: this.receiptType,
      cariName: this.cariName.trim() || 'Müşteri Cari Ltd.',
      method: this.method,
      amount: Math.max(1, Number(this.amount) || 1000),
      description: this.description.trim() || 'Cari hesap işlemi'
    });
    this.cariName = '';
    this.toast.success(`${rec.type} Kesildi`, `${rec.receiptNo} kaydedildi ve yazdırmaya hazır.`);
  }

  printReceipt(r: OfficialReceiptRecord): void {
    const win = window.open('', '_blank', 'noopener,noreferrer,width=680,height=520');
    if (!win) return;
    win.opener = null;
    win.document.write(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>${escapeHtml(r.receiptNo)}</title></head><body style="font-family:Inter,Arial,sans-serif;padding:28px;">
      <div style="border:2px solid #0f172a;padding:22px;border-radius:10px;">
        <div style="display:flex;justify-content:space-between;border-bottom:1px solid #cbd5e1;padding-bottom:10px;margin-bottom:14px;">
          <div><strong style="font-size:18px;">Multifo ERP — ${escapeHtml(r.type.toUpperCase())}</strong></div>
          <div><strong>No:</strong> ${escapeHtml(r.receiptNo)} · <strong>Tarih:</strong> ${escapeHtml(r.date)}</div>
        </div>
        <p><strong>Sayın / Cari:</strong> ${escapeHtml(r.cariName)}</p>
        <p><strong>Ödeme Şekli:</strong> ${escapeHtml(r.method)}</p>
        <p><strong>Açıklama:</strong> ${escapeHtml(r.description)}</p>
        <p style="font-size:20px;font-weight:800;margin-top:16px;">TUTAR: ₺${r.amount.toLocaleString('tr-TR')}</p>
        <div style="display:flex;justify-content:space-between;margin-top:40px;font-size:13px;">
          <div>Teslim Eden İmza<br><br>_____________________</div>
          <div>Teslim Alan Kaşe / İmza<br><br>_____________________</div>
        </div>
      </div>
    </body></html>`);
    win.document.close();
    setTimeout(() => win.print(), 250);
  }
}
