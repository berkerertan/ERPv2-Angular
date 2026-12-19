import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  CheckBordroType,
  OfficialCheckBordro,
  PayrollBordroAssetService
} from '../../core/services/payroll-bordro-asset.service';
import { ToastService } from '../../core/services/toast.service';
import { escapeHtml } from '../../core/security/security.util';

@Component({
  selector: 'app-check-bordro',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Resmi Çek / Senet Bordro Merkezi &amp; Faktoring</h1>
          <p class="erp-sub">Logo/DİA 7 türlü resmi bordro zinciri (Giriş · Ciro · Banka Tahsil · Banka Teminat · Karşılıksız) + Ağırlıklı Ortalama Vade &amp; Kırdırma</p>
        </div>
      </div>

      <!-- KPI Strip -->
      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: #B9FF66">
          <span class="kpi-lbl">Portföydeki Müşteri Çekleri</span>
          <strong class="kpi-num">₺{{ portfolioTotal().toLocaleString('tr-TR') }}</strong>
          <small>Ağırlıklı Ort. Vade: {{ portfolioAvgDays() }} Gün</small>
        </div>
        <div class="kpi-box" style="--accent: #459bbe">
          <span class="kpi-lbl">Bankada Tahsil / Teminatta</span>
          <strong class="kpi-num">₺{{ inBankTotal().toLocaleString('tr-TR') }}</strong>
          <small>Kredi limiti ve tahsil havuzu</small>
        </div>
        <div class="kpi-box" style="--accent: #a855f7">
          <span class="kpi-lbl">Kesilen Resmi Bordro Sayısı</span>
          <strong class="kpi-num">{{ bordros().length }}</strong>
          <small>İmzalı A4 bordro arşivi</small>
        </div>
      </div>

      <!-- Issue Official Bordro Bar -->
      <section class="ctrl-card">
        <div class="ctrl-head">
          <h2><span class="material-icons-outlined">assignment</span> Seçili Çeklerle Resmi Bordro Düzenle ({{ selectedIds().length }} Seçili)</h2>
        </div>
        <div class="form-grid">
          <label>
            <span>Resmi Bordro Türü (7 Standart Tip)</span>
            <select [(ngModel)]="bordroType">
              <option value="02 Cariye Ciro Bordrosu">02 — Cariye Ciro Bordrosu (Tedarikçiye Devir)</option>
              <option value="03 Bankaya Tahsile Çıkış">03 — Bankaya Tahsile Çıkış Bordrosu</option>
              <option value="04 Bankaya Teminata Çıkış">04 — Bankaya Teminata Çıkış Bordrosu</option>
              <option value="06 Karşılıksız / Protesto İade">06 — Karşılıksız / Protesto İşlem Bordrosu</option>
              <option value="07 Şube Virman / Devir">07 — Şube Virman / Devir Bordrosu</option>
              <option value="01 Giriş Bordrosu">01 — Portföye Giriş Bordrosu</option>
              <option value="05 Kendi Çekimiz Çıkış">05 — Kendi Çekimiz Çıkış Bordrosu</option>
            </select>
          </label>
          <label>
            <span>Hedef Banka / Ciro Edilen Cari</span>
            <input type="text" [(ngModel)]="targetAccount" placeholder="Örn: Garanti BBVA Tahsil veya Bosch Türkiye" />
          </label>
          <div style="display:flex; align-items:flex-end;">
            <button type="button" class="btn-lime" [disabled]="selectedIds().length === 0" (click)="issueBordro()">
              <span class="material-icons-outlined">verified</span>
              Resmi Bordro Kes ({{ selectedIds().length }})
            </button>
          </div>
        </div>
      </section>

      <!-- Checks Table -->
      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th style="width:36px">Seç</th>
                <th>Seri No &amp; Banka</th>
                <th>Keşideci (Müşteri)</th>
                <th>Vade &amp; Kalan</th>
                <th>Tutar</th>
                <th>Statü &amp; Son Bordro</th>
              </tr>
            </thead>
            <tbody>
              @for (c of checks(); track c.id) {
                <tr>
                  <td><input type="checkbox" [checked]="isSelected(c.id)" (change)="toggleSelect(c.id)" aria-label="Çek seç" /></td>
                  <td>
                    <div class="strong-txt">{{ c.serialNo }}</div>
                    <div class="muted-txt">{{ c.bankName }}</div>
                  </td>
                  <td>{{ c.issuer }}</td>
                  <td>{{ c.dueDate }} <span class="muted-txt">({{ c.daysToMaturity }} gün)</span></td>
                  <td class="strong-txt" style="color:#B9FF66">₺{{ c.amount.toLocaleString('tr-TR') }}</td>
                  <td>
                    <span class="badge" [class.danger]="c.status.startsWith('Karşılıksız')" [class.info]="c.status.startsWith('Bankada')">{{ c.status }}</span>
                    @if (c.lastBordroNo) { <div class="muted-txt">{{ c.lastBordroNo }} · {{ c.counterpartyNote }}</div> }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <!-- Bottom Split: Factoring Calculator & Issued Bordros -->
      <div class="split-2">
        <section class="panel-card">
          <h2><span class="material-icons-outlined">calculate</span> Çek Kırdırma / Faktoring Net Maliyet Motoru</h2>
          <div class="form-grid">
            <label><span>Çek Nominal Tutarı (₺)</span><input type="number" [ngModel]="factNominal()" (ngModelChange)="factNominal.set(+$event || 0)" /></label>
            <label><span>Vadeye Kalan Gün</span><input type="number" [ngModel]="factDays()" (ngModelChange)="factDays.set(+$event || 1)" /></label>
            <label><span>Yıllık Faiz Oranı (%)</span><input type="number" [ngModel]="factRate()" (ngModelChange)="factRate.set(+$event || 0)" step="0.5" /></label>
            <label><span>Faktoring Komisyonu (%)</span><input type="number" [ngModel]="factComm()" (ngModelChange)="factComm.set(+$event || 0)" step="0.1" /></label>
          </div>
          <div class="fact-kpis">
            <div class="fk"><span>Faiz + Komisyon + %5 BSMV</span><strong style="color:#fca5a5">-₺{{ factoring().totalDeduction.toLocaleString('tr-TR') }} (%{{ factoring().effectiveCostPct }})</strong></div>
            <div class="fk lime"><span>Bugün Ele Geçecek Net Nakit</span><strong>₺{{ factoring().netCashReceived.toLocaleString('tr-TR') }}</strong></div>
          </div>
        </section>

        <section class="panel-card">
          <h2><span class="material-icons-outlined">history</span> Kesilen Resmi Bordrolar Arşivi</h2>
          <div class="bordro-list">
            @for (b of bordros(); track b.id) {
              <div class="b-row">
                <div>
                  <strong>{{ b.bordroNo }} · {{ b.type }}</strong>
                  <div class="muted-txt">{{ b.targetAccount }} · {{ b.checkCount }} çek · Ort. Vade {{ b.weightedAvgDays }} gün</div>
                </div>
                <div style="text-align:right; display:flex; align-items:center; gap:8px;">
                  <strong style="color:#B9FF66">₺{{ b.totalAmount.toLocaleString('tr-TR') }}</strong>
                  <button type="button" class="mini-btn" (click)="printBordro(b)">A4 Yazdır</button>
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
    .erp-sub { margin: 0; font-size: 0.85rem; color: var(--text-secondary); }
    .kpi-strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 12px; }
    .kpi-box { padding: 14px 16px; border-radius: 16px; background: var(--bg-card); border: 1px solid var(--border-color); border-left: 3px solid var(--accent, #B9FF66); }
    .kpi-lbl { display: block; font-size: 0.73rem; color: var(--text-secondary); margin-bottom: 4px; }
    .kpi-num { display: block; font-size: 1.24rem; font-weight: 800; }
    .kpi-box small { font-size: 0.72rem; color: var(--text-secondary); }
    .ctrl-card, .panel-card { padding: 18px 20px; border-radius: 18px; background: var(--bg-card); border: 1px solid var(--border-color); display: flex; flex-direction: column; gap: 14px; }
    .ctrl-card h2, .panel-card h2 { margin: 0; font-size: 1.02rem; display: inline-flex; align-items: center; gap: 8px; }
    .ctrl-card .material-icons-outlined, .panel-card .material-icons-outlined { color: #B9FF66; font-size: 20px; }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; }
    .form-grid label { display: flex; flex-direction: column; gap: 5px; }
    .form-grid span { font-size: 0.73rem; font-weight: 700; color: var(--text-secondary); }
    .form-grid input, .form-grid select { padding: 9px 11px; border-radius: 10px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-primary); font-size: 0.84rem; font-weight: 600; }
    .btn-lime { display: inline-flex; align-items: center; gap: 6px; padding: 10px 16px; border-radius: 11px; background: #B9FF66; color: #0b0f17; border: none; font-weight: 800; font-size: 0.82rem; cursor: pointer; }
    .btn-lime:disabled { opacity: 0.45; cursor: not-allowed; }
    .table-card { border-radius: 18px; background: var(--bg-card); border: 1px solid var(--border-color); overflow: hidden; }
    .table-responsive { overflow-x: auto; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 0.84rem; }
    .data-table th { text-align: left; padding: 11px 12px; font-size: 0.73rem; color: var(--text-secondary); border-bottom: 1px solid var(--border-color); }
    .data-table td { padding: 11px 12px; border-bottom: 1px solid var(--border-color); vertical-align: middle; }
    .strong-txt { font-weight: 700; }
    .muted-txt { font-size: 0.75rem; color: var(--text-secondary); }
    .badge { padding: 4px 10px; border-radius: 999px; font-size: 0.72rem; font-weight: 700; background: rgba(185,255,102,0.14); color: #B9FF66; }
    .badge.info { background: rgba(69,155,190,0.18); color: #7dd3fc; }
    .badge.danger { background: rgba(239,68,68,0.2); color: #fca5a5; }
    .split-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(380px, 1fr)); gap: 18px; }
    .fact-kpis { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .fk { padding: 12px; border-radius: 12px; background: var(--bg-elevated); border: 1px solid var(--border-color); }
    .fk span { display: block; font-size: 0.72rem; color: var(--text-secondary); margin-bottom: 4px; }
    .fk strong { font-size: 1.05rem; font-weight: 800; }
    .fk.lime { border-color: rgba(185,255,102,0.45); background: rgba(185,255,102,0.09); }
    .fk.lime strong { color: #B9FF66; }
    .bordro-list { display: flex; flex-direction: column; gap: 10px; }
    .b-row { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 11px 13px; border-radius: 13px; background: var(--bg-elevated); border: 1px solid var(--border-color); }
    .mini-btn { padding: 5px 10px; border-radius: 8px; background: var(--bg-card); border: 1px solid var(--border-color); color: var(--text-primary); font-size: 0.74rem; font-weight: 700; cursor: pointer; }
  `]
})
export class CheckBordroComponent {
  private svc = inject(PayrollBordroAssetService);
  private toast = inject(ToastService);

  readonly checks = computed(() => this.svc.state().checks);
  readonly bordros = computed(() => this.svc.state().bordros);
  readonly selectedIds = signal<string[]>(['chk-1', 'chk-2']);

  bordroType: CheckBordroType = '03 Bankaya Tahsile Çıkış';
  targetAccount = 'Garanti BBVA Tahsil Havuzu';

  readonly factNominal = signal(180000);
  readonly factDays = signal(60);
  readonly factRate = signal(52);
  readonly factComm = signal(1.5);

  readonly factoring = computed(() =>
    this.svc.calculateFactoringDiscount(this.factNominal(), this.factDays(), this.factRate(), this.factComm())
  );

  readonly portfolioTotal = computed(() =>
    this.checks().filter(c => c.status === 'Portföyde').reduce((s, c) => s + c.amount, 0)
  );
  readonly portfolioAvgDays = computed(() => {
    const p = this.checks().filter(c => c.status === 'Portföyde');
    const sum = p.reduce((s, c) => s + c.amount, 0);
    return sum > 0 ? Math.round(p.reduce((s, c) => s + c.amount * c.daysToMaturity, 0) / sum) : 0;
  });
  readonly inBankTotal = computed(() =>
    this.checks().filter(c => c.status.startsWith('Bankada')).reduce((s, c) => s + c.amount, 0)
  );

  isSelected(id: string): boolean { return this.selectedIds().includes(id); }

  toggleSelect(id: string): void {
    this.selectedIds.update(curr => curr.includes(id) ? curr.filter(x => x !== id) : [...curr, id]);
  }

  issueBordro(): void {
    const b = this.svc.issueCheckBordro(this.selectedIds(), this.bordroType, this.targetAccount);
    if (!b) return;
    this.selectedIds.set([]);
    this.toast.success('Resmi Bordro Kesildi', `${b.bordroNo} (${b.checkCount} çek · ₺${b.totalAmount.toLocaleString('tr-TR')} · Ort. ${b.weightedAvgDays} gün)`);
  }

  printBordro(b: OfficialCheckBordro): void {
    const win = window.open('', '_blank', 'noopener,noreferrer,width=700,height=560');
    if (!win) return;
    win.opener = null;
    win.document.write(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>${escapeHtml(b.bordroNo)}</title></head><body style="font-family:Inter,Arial,sans-serif;padding:28px;">
      <h2>Multifo ERP — ${escapeHtml(b.type)} (${escapeHtml(b.bordroNo)})</h2>
      <p><strong>Tarih:</strong> ${escapeHtml(b.date)} · <strong>Hedef Hesap / Cari:</strong> ${escapeHtml(b.targetAccount)}</p>
      <p><strong>Çek Adedi:</strong> ${b.checkCount} · <strong>Ağırlıklı Ort. Vade:</strong> ${b.weightedAvgDays} Gün · <strong>Toplam Tutar:</strong> ₺${b.totalAmount.toLocaleString('tr-TR')}</p>
      <p><strong>Seri Numaraları:</strong> ${escapeHtml(b.serialNumbers.join(', '))}</p>
      <p style="margin-top:42px;">Teslim Eden: _____________________ &nbsp;&nbsp;&nbsp; Teslim Alan: _____________________</p>
    </body></html>`);
    win.document.close();
    setTimeout(() => win.print(), 250);
  }
}
