import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  AccountingCostingService,
  AdvancedInvoiceLine,
  GIB_EXEMPT_CODES,
  InvoiceTaxScenario
} from '../../core/services/accounting-costing.service';
import { SectorPainkillersService } from '../../core/services/sector-painkillers.service';
import { ToastService } from '../../core/services/toast.service';
import { escapeHtml } from '../../core/security/security.util';

@Component({
  selector: 'app-advanced-invoice-calc',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Gelişmiş Fatura Vergi &amp; Kademeli İskonto Motoru</h1>
          <p class="erp-sub">GİB UBL-TR 7 adımlı hesap sırası: 3 kademeli satır iskontosu · Genel dip iskonto · ÖTV→KDV matrahı · İstisna (301–350) · İhraç Kayıtlı · Özel Matrah</p>
        </div>
        <div class="erp-actions">
          <button type="button" class="btn btn-secondary" (click)="printSummary()">
            <span class="material-icons-outlined">print</span>
            <span>A4 Vergi Dökümü</span>
          </button>
          <button type="button" class="btn btn-primary" (click)="bridgeToEFatura()">
            <span class="material-icons-outlined">receipt_long</span>
            <span>e-Fatura Taslağına Aktar</span>
          </button>
        </div>
      </div>

      <!-- GİB Scenario & Invoice-Level Controls -->
      <section class="ctrl-card">
        <div class="form-grid">
          <label><span>Müşteri / Alıcı</span><input type="text" [(ngModel)]="customer" /></label>
          <label>
            <span>GİB Ticari İşlem Grubu (Senaryo)</span>
            <select [ngModel]="scenario()" (ngModelChange)="scenario.set($event)">
              <option value="STANDARD">Standart Satış (ÖTV + KDV)</option>
              <option value="ISTISNA">KDV İstisna Faturası (GİB 301–350 · %0 KDV)</option>
              <option value="IHRAC_KAYITLI">İhraç Kayıtlı Satış (KDVK 11/1-c · Tecil-Terkin)</option>
              <option value="OZEL_MATRAH">Özel Matrah (2. El — Yalnızca Kâr Farkı KDV)</option>
              <option value="TEVKIFAT">Kısmi Tevkifatlı Satış (2 No'lu KDV)</option>
            </select>
          </label>
          @if (scenario() === 'ISTISNA') {
            <label>
              <span>GİB İstisna Kodu</span>
              <select [ngModel]="exemptCode()" (ngModelChange)="exemptCode.set($event)">
                @for (c of exemptCodes; track c.code) { <option [value]="c.code">{{ c.label }}</option> }
              </select>
            </label>
          }
          @if (scenario() === 'TEVKIFAT') {
            <label>
              <span>Tevkifat Oranı (x/10)</span>
              <input type="number" [ngModel]="tevkifatNum()" (ngModelChange)="tevkifatNum.set(+$event || 5)" min="1" max="9" />
            </label>
          }
          <label><span>Genel Dip İskonto (%)</span><input type="number" [ngModel]="generalDiscountPct()" (ngModelChange)="generalDiscountPct.set(+$event || 0)" min="0" max="60" /></label>
          <label><span>Fatura İçi Navlun / Masraf (₺)</span><input type="number" [ngModel]="freightTl()" (ngModelChange)="freightTl.set(+$event || 0)" min="0" /></label>
        </div>

        <div class="toggles-row">
          <label class="chk-pill">
            <input type="checkbox" [ngModel]="applyAccom()" (ngModelChange)="applyAccom.set($event)" />
            <span>Konaklama Vergisi (%2) Ekle</span>
          </label>
          <label class="chk-pill">
            <input type="checkbox" [ngModel]="applyOiv()" (ngModelChange)="applyOiv.set($event)" />
            <span>ÖİV (%10 Özel İletişim Vergisi) Ekle</span>
          </label>
          <button type="button" class="mini-add" (click)="addLine()">+ Satır Ekle</button>
          <button type="button" class="mini-add" (click)="addFreeGoodsLine()">+ Mal Fazlası / Promosyon Satırı</button>
        </div>
      </section>

      <!-- Multi-Line Cascading Discount Table -->
      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Ürün / Hizmet</th>
                <th>Adet</th>
                <th>Birim Fiyat</th>
                @if (scenario() === 'OZEL_MATRAH') { <th>Alış Maliyeti</th> }
                <th>İsk.1 (%)</th>
                <th>İsk.2 (%)</th>
                <th>İsk.3 (%)</th>
                <th>ÖTV (%)</th>
                <th>KDV (%)</th>
                <th>Mal Fazlası</th>
                <th>Sil</th>
              </tr>
            </thead>
            <tbody>
              @for (l of lines(); track l.id; let idx = $index) {
                <tr [class.free-row]="l.isFreeGoods">
                  <td><input class="in-txt" [ngModel]="l.name" (ngModelChange)="patchLine(idx, { name: $event })" /></td>
                  <td><input class="in-num" type="number" [ngModel]="l.qty" (ngModelChange)="patchLine(idx, { qty: +$event || 0 })" /></td>
                  <td><input class="in-num" type="number" [ngModel]="l.unitPrice" (ngModelChange)="patchLine(idx, { unitPrice: +$event || 0 })" /></td>
                  @if (scenario() === 'OZEL_MATRAH') {
                    <td><input class="in-num" type="number" [ngModel]="l.buyCostForSpecialBase ?? 0" (ngModelChange)="patchLine(idx, { buyCostForSpecialBase: +$event || 0 })" /></td>
                  }
                  <td><input class="in-sm" type="number" [ngModel]="l.d1" (ngModelChange)="patchLine(idx, { d1: +$event || 0 })" /></td>
                  <td><input class="in-sm" type="number" [ngModel]="l.d2" (ngModelChange)="patchLine(idx, { d2: +$event || 0 })" /></td>
                  <td><input class="in-sm" type="number" [ngModel]="l.d3" (ngModelChange)="patchLine(idx, { d3: +$event || 0 })" /></td>
                  <td><input class="in-sm" type="number" [ngModel]="l.otvPct" (ngModelChange)="patchLine(idx, { otvPct: +$event || 0 })" /></td>
                  <td><input class="in-sm" type="number" [ngModel]="l.vatPct" (ngModelChange)="patchLine(idx, { vatPct: +$event || 0 })" /></td>
                  <td><input type="checkbox" [ngModel]="l.isFreeGoods" (ngModelChange)="patchLine(idx, { isFreeGoods: $event })" /></td>
                  <td><button type="button" class="del-btn" (click)="removeLine(idx)">×</button></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <!-- 7-Step Tax Summary -->
      <section class="summary-card">
        <div class="sum-grid">
          <div class="sum-box"><span>1. Brüt Toplam</span><strong>₺{{ result().grossTotal.toLocaleString('tr-TR') }}</strong></div>
          <div class="sum-box"><span>2. Zincir Satır + Genel İskonto</span><strong style="color:#fca5a5">-₺{{ (result().lineDiscountTotal + result().generalDiscountTotal).toLocaleString('tr-TR') }}</strong></div>
          <div class="sum-box"><span>3. Net Mal + Dağıtılan Navlun</span><strong>₺{{ result().netMerchandiseTotal.toLocaleString('tr-TR') }}</strong></div>
          <div class="sum-box"><span>4. ÖTV (KDV Matrahına Dahil)</span><strong style="color:#fcd34d">₺{{ result().otvTotal.toLocaleString('tr-TR') }}</strong></div>
          <div class="sum-box"><span>5. KDV Matrahı / Hesaplanan KDV</span><strong>₺{{ result().vatBaseTotal.toLocaleString('tr-TR') }} → ₺{{ result().calculatedVatTotal.toLocaleString('tr-TR') }}</strong></div>
          @if (result().deferredVatTotal > 0) {
            <div class="sum-box warn"><span>Tecil Edilecek KDV (Tahsil Edilmez)</span><strong>-₺{{ result().deferredVatTotal.toLocaleString('tr-TR') }}</strong></div>
          }
          @if (result().withheldVatTotal > 0) {
            <div class="sum-box warn"><span>Alıcı 2 No'lu KDV Tevkifatı</span><strong>-₺{{ result().withheldVatTotal.toLocaleString('tr-TR') }}</strong></div>
          }
          @if (result().accommodationTax > 0 || result().oivTax > 0) {
            <div class="sum-box"><span>Konaklama (%2) + ÖİV (%10)</span><strong>₺{{ (result().accommodationTax + result().oivTax).toLocaleString('tr-TR') }}</strong></div>
          }
          <div class="sum-box lime"><span>MÜŞTERİDEN TAHSİL EDİLECEK TOPLAM</span><strong>₺{{ result().grandPayableTotal.toLocaleString('tr-TR') }}</strong></div>
        </div>
        <div class="legal-note">
          <span class="material-icons-outlined">gavel</span>
          <span>{{ result().legalNote }}</span>
        </div>
      </section>
    </div>
  `,
  styles: [`
    .erp-page { display: flex; flex-direction: column; gap: 18px; }
    .erp-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 14px; flex-wrap: wrap; }
    .erp-title { margin: 0 0 4px; font-size: 1.45rem; font-weight: 800; }
    .erp-sub { margin: 0; font-size: 0.85rem; color: var(--text-secondary); }
    .erp-actions { display: flex; gap: 8px; flex-wrap: wrap; }
    .ctrl-card, .summary-card { padding: 18px 20px; border-radius: 18px; background: var(--bg-card); border: 1px solid var(--border-color); display: flex; flex-direction: column; gap: 14px; }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(195px, 1fr)); gap: 12px; }
    .form-grid label { display: flex; flex-direction: column; gap: 5px; }
    .form-grid span { font-size: 0.73rem; font-weight: 700; color: var(--text-secondary); }
    .form-grid input, .form-grid select { padding: 9px 11px; border-radius: 10px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-primary); font-size: 0.84rem; font-weight: 600; }
    .toggles-row { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
    .chk-pill { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); font-size: 0.78rem; font-weight: 600; cursor: pointer; }
    .mini-add { padding: 7px 12px; border-radius: 9px; background: rgba(185,255,102,0.14); border: 1px solid rgba(185,255,102,0.4); color: #B9FF66; font-size: 0.76rem; font-weight: 800; cursor: pointer; }
    .table-card { border-radius: 18px; background: var(--bg-card); border: 1px solid var(--border-color); overflow: hidden; }
    .table-responsive { overflow-x: auto; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 0.82rem; }
    .data-table th { text-align: left; padding: 10px 10px; font-size: 0.72rem; color: var(--text-secondary); border-bottom: 1px solid var(--border-color); }
    .data-table td { padding: 8px 10px; border-bottom: 1px solid var(--border-color); }
    .free-row { background: rgba(69,155,190,0.08); }
    .in-txt { width: 200px; padding: 6px 8px; border-radius: 8px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-primary); font-size: 0.82rem; }
    .in-num { width: 88px; padding: 6px 8px; border-radius: 8px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-primary); font-size: 0.82rem; }
    .in-sm { width: 58px; padding: 6px 7px; border-radius: 8px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-primary); font-size: 0.82rem; }
    .del-btn { background: transparent; border: none; color: #f87171; font-size: 1.1rem; font-weight: 800; cursor: pointer; }
    .sum-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 10px; }
    .sum-box { padding: 12px 14px; border-radius: 12px; background: var(--bg-elevated); border: 1px solid var(--border-color); }
    .sum-box span { display: block; font-size: 0.72rem; color: var(--text-secondary); margin-bottom: 4px; }
    .sum-box strong { font-size: 1.04rem; font-weight: 800; }
    .sum-box.warn { border-color: rgba(245,158,11,0.4); background: rgba(245,158,11,0.08); }
    .sum-box.warn strong { color: #fcd34d; }
    .sum-box.lime { border-color: rgba(185,255,102,0.5); background: rgba(185,255,102,0.1); }
    .sum-box.lime strong { color: #B9FF66; font-size: 1.22rem; }
    .legal-note { display: flex; align-items: center; gap: 8px; padding: 11px 14px; border-radius: 12px; background: rgba(69,155,190,0.1); border: 1px solid rgba(69,155,190,0.3); font-size: 0.82rem; color: #bae6fd; }
    .legal-note .material-icons-outlined { font-size: 18px; }
  `]
})
export class AdvancedInvoiceCalcComponent {
  private engine = inject(AccountingCostingService);
  private pk = inject(SectorPainkillersService);
  private toast = inject(ToastService);
  private router = inject(Router);

  readonly exemptCodes = GIB_EXEMPT_CODES;
  customer = 'Ege Endüstri & İhracat A.Ş.';
  readonly scenario = signal<InvoiceTaxScenario>('STANDARD');
  readonly exemptCode = signal('301');
  readonly tevkifatNum = signal(5);
  readonly generalDiscountPct = signal(3);
  readonly freightTl = signal(2400);
  readonly applyAccom = signal(false);
  readonly applyOiv = signal(false);

  readonly lines = signal<AdvancedInvoiceLine[]>([
    { id: 'ln-1', name: 'Endüstriyel Kompresör Ünitesi (ÖTV Tabi)', qty: 4, unitPrice: 28000, buyCostForSpecialBase: 21000, d1: 10, d2: 5, d3: 0, otvPct: 6.7, vatPct: 20, isFreeGoods: false },
    { id: 'ln-2', name: 'Yedek Filtre Bakım Kiti', qty: 20, unitPrice: 950, buyCostForSpecialBase: 640, d1: 15, d2: 5, d3: 2, otvPct: 0, vatPct: 20, isFreeGoods: false },
    { id: 'ln-3', name: 'Promosyon Bakım Yağı (Mal Fazlası)', qty: 2, unitPrice: 450, buyCostForSpecialBase: 0, d1: 0, d2: 0, d3: 0, otvPct: 0, vatPct: 20, isFreeGoods: true }
  ]);

  readonly result = computed(() =>
    this.engine.calculateAdvancedInvoice(this.lines(), {
      generalDiscountPct: this.generalDiscountPct(),
      freightExpenseTl: this.freightTl(),
      scenario: this.scenario(),
      exemptCode: this.exemptCode(),
      tevkifatNumerator: this.tevkifatNum(),
      applyAccommodation2Pct: this.applyAccom(),
      applyOiv10Pct: this.applyOiv()
    })
  );

  patchLine(idx: number, patch: Partial<AdvancedInvoiceLine>): void {
    this.lines.update(list => list.map((item, i) => i === idx ? { ...item, ...patch } : item));
  }

  addLine(): void {
    this.lines.update(list => [
      ...list,
      { id: `ln-${Date.now()}`, name: 'Yeni Ürün / Hizmet', qty: 1, unitPrice: 5000, buyCostForSpecialBase: 3500, d1: 10, d2: 0, d3: 0, otvPct: 0, vatPct: 20, isFreeGoods: false }
    ]);
  }

  addFreeGoodsLine(): void {
    this.lines.update(list => [
      ...list,
      { id: `ln-${Date.now()}`, name: 'Bedelsiz Mal Fazlası', qty: 1, unitPrice: 0, d1: 0, d2: 0, d3: 0, otvPct: 0, vatPct: 20, isFreeGoods: true }
    ]);
  }

  removeLine(idx: number): void {
    if (this.lines().length > 1) {
      this.lines.update(list => list.filter((_, i) => i !== idx));
    }
  }

  bridgeToEFatura(): void {
    const r = this.result();
    this.pk.queueErpBridgeDraft({
      sourceSector: `Gelişmiş Fatura (${this.scenario()})`,
      target: 'efatura',
      customer: this.customer || 'Kurumsal Müşteri',
      description: r.legalNote,
      amount: r.netMerchandiseTotal
    });
    this.toast.success('e-Fatura Taslağı Aktarıldı', `Net ₺${r.netMerchandiseTotal.toLocaleString('tr-TR')} → Tahsilat ₺${r.grandPayableTotal.toLocaleString('tr-TR')}`);
    this.router.navigate(['/invoices/efatura']);
  }

  printSummary(): void {
    const r = this.result();
    const win = window.open('', '_blank', 'noopener,noreferrer,width=720,height=600');
    if (!win) return;
    win.opener = null;
    win.document.write(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>GİB Vergi Dökümü</title></head><body style="font-family:Inter,Arial,sans-serif;padding:28px;">
      <h2>Multifo — Gelişmiş Fatura Vergi &amp; İskonto Özeti</h2>
      <p><strong>Alıcı:</strong> ${escapeHtml(this.customer)} · <strong>Senaryo:</strong> ${escapeHtml(this.scenario())}</p>
      <table style="width:100%;border-collapse:collapse;margin-top:14px;">
        <tr><td style="padding:8px;border-bottom:1px solid #ddd;">Brüt Toplam</td><td style="padding:8px;border-bottom:1px solid #ddd;font-weight:700;">₺${r.grossTotal.toLocaleString('tr-TR')}</td></tr>
        <tr><td style="padding:8px;border-bottom:1px solid #ddd;">Toplam İskontolar (Zincir + Dip)</td><td style="padding:8px;border-bottom:1px solid #ddd;">-₺${(r.lineDiscountTotal + r.generalDiscountTotal).toLocaleString('tr-TR')}</td></tr>
        <tr><td style="padding:8px;border-bottom:1px solid #ddd;">ÖTV (KDV Matrahına Dahil)</td><td style="padding:8px;border-bottom:1px solid #ddd;">₺${r.otvTotal.toLocaleString('tr-TR')}</td></tr>
        <tr><td style="padding:8px;border-bottom:1px solid #ddd;">Hesaplanan KDV</td><td style="padding:8px;border-bottom:1px solid #ddd;">₺${r.calculatedVatTotal.toLocaleString('tr-TR')}</td></tr>
        <tr><td style="padding:10px;background:#f1f5f9;font-weight:800;">GENEL TAHSİLAT TOPLAMI</td><td style="padding:10px;background:#f1f5f9;font-weight:800;">₺${r.grandPayableTotal.toLocaleString('tr-TR')}</td></tr>
      </table>
      <p style="margin-top:16px;font-size:12px;color:#475569;">${escapeHtml(r.legalNote)}</p>
    </body></html>`);
    win.document.close();
    setTimeout(() => win.print(), 250);
  }
}
