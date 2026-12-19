import { Component, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BankGuaranteeLetter, EnterpriseErpWave2Service } from '../../core/services/enterprise-erp-wave2.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-bank-guarantees',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Banka Teminat Mektupları &amp; Risk Takibi<span class="curly">{{ '{' }}{{ letters().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">Alınan &amp; verilen kesin/geçici teminat mektupları, banka limit doluluğu, komisyon yükü ve vade dolum alarmları</p>
        </div>
      </div>

      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: #ef4444">
          <span class="kpi-lbl">Verilen Aktif Teminat (TL Eşdeğer)</span>
          <strong class="kpi-num">₺{{ givenTotalTry().toLocaleString('tr-TR') }}</strong>
          <small>Banka gayrinakdi kredi limiti kullanımı</small>
        </div>
        <div class="kpi-box" style="--accent: #B9FF66">
          <span class="kpi-lbl">Alınan Bayi/Müşteri Teminatı</span>
          <strong class="kpi-num">₺{{ receivedTotalTry().toLocaleString('tr-TR') }}</strong>
          <small>Cari alacak güvence toplamı</small>
        </div>
        <div class="kpi-box" style="--accent: #f59e0b">
          <span class="kpi-lbl">30 Gün İçinde Vadesi Dolacak</span>
          <strong class="kpi-num">{{ expiringSoonCount() }}</strong>
          <small>Uzatma veya iade işlemi gerekli</small>
        </div>
        <div class="kpi-box" style="--accent: #459bbe">
          <span class="kpi-lbl">Yıllık Banka Komisyon Yükü</span>
          <strong class="kpi-num">₺{{ annualCommTry().toLocaleString('tr-TR') }}</strong>
          <small>Aktif verilen mektuplar</small>
        </div>
      </div>

      <section class="create-card">
        <h2><span class="material-icons-outlined">verified_user</span> Yeni Teminat Mektubu Kaydet</h2>
        <div class="form-grid">
          <label>
            <span>Yön</span>
            <select [(ngModel)]="direction">
              <option value="Verilen (Giden)">Verilen (Giden) Teminat</option>
              <option value="Alınan (Gelen)">Alınan (Gelen) Bayi Teminatı</option>
            </select>
          </label>
          <label><span>Banka</span><input type="text" [(ngModel)]="bankName" placeholder="Garanti BBVA" /></label>
          <label><span>Muhatap / Kurum</span><input type="text" [(ngModel)]="counterparty" placeholder="Örn: Devlet İhale / Bayi" /></label>
          <label><span>Tutar</span><input type="number" [(ngModel)]="amount" min="1000" /></label>
          <label>
            <span>Para Birimi</span>
            <select [(ngModel)]="currency"><option value="TRY">TRY</option><option value="USD">USD</option><option value="EUR">EUR</option></select>
          </label>
          <label><span>Yıllık Komisyon (%)</span><input type="number" [(ngModel)]="commPct" step="0.1" /></label>
        </div>
        <div style="display:flex; justify-content:flex-end;">
          <button type="button" class="btn-lime" (click)="addLetter()">+ Mektubu Kaydet</button>
        </div>
      </section>

      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Mektup No &amp; Banka</th>
                <th>Yön &amp; Muhatap</th>
                <th>Tutar</th>
                <th>Vade &amp; Kalan</th>
                <th>Durum</th>
                <th style="text-align:right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              @for (g of letters(); track g.id) {
                <tr>
                  <td>
                    <div class="strong-txt">{{ g.letterNo }}</div>
                    <div class="muted-txt">{{ g.bankName }} · Kom. %{{ g.annualCommissionPct }}</div>
                  </td>
                  <td>
                    <span class="dir-chip" [class.in]="g.direction.startsWith('Alınan')">{{ g.direction }}</span>
                    <div class="strong-txt" style="margin-top:3px">{{ g.counterparty }}</div>
                    <div class="muted-txt">{{ g.purpose }}</div>
                  </td>
                  <td class="strong-txt" style="color:#B9FF66">{{ sym(g.currency) }}{{ g.amount.toLocaleString('tr-TR') }}</td>
                  <td>
                    <div>{{ g.expiryDate }}</div>
                    @if (g.status === 'Aktif') {
                      <span class="day-chip" [class.urgent]="g.daysToExpiry <= 30">{{ g.daysToExpiry }} gün kaldı</span>
                    }
                  </td>
                  <td><span class="badge" [class.ok]="g.status === 'İade Edildi'">{{ g.status }}</span></td>
                  <td style="text-align:right">
                    @if (g.status === 'Aktif') {
                      <div class="row-actions">
                        <button type="button" class="act-btn" (click)="setStatus(g, 'Uzatıldı')">Uzat</button>
                        <button type="button" class="act-btn act-lime" (click)="setStatus(g, 'İade Edildi')">İade Al / Kapat</button>
                      </div>
                    } @else {
                      <span class="muted-txt">Kapalı</span>
                    }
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
    .erp-title { margin: 0 0 4px; font-size: 1.45rem; font-weight: 800; }
    .curly { color: #B9FF66; margin-left: 6px; }
    .erp-sub { margin: 0; font-size: 0.86rem; color: var(--text-secondary); }
    .kpi-strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; }
    .kpi-box { padding: 14px 16px; border-radius: 16px; background: var(--bg-card); border: 1px solid var(--border-color); border-left: 3px solid var(--accent, #B9FF66); }
    .kpi-lbl { display: block; font-size: 0.74rem; color: var(--text-secondary); margin-bottom: 4px; }
    .kpi-num { display: block; font-size: 1.25rem; font-weight: 800; }
    .kpi-box small { font-size: 0.72rem; color: var(--text-secondary); }
    .create-card { padding: 18px 20px; border-radius: 18px; background: var(--bg-card); border: 1px solid var(--border-color); display: flex; flex-direction: column; gap: 14px; }
    .create-card h2 { margin: 0; font-size: 1rem; display: inline-flex; align-items: center; gap: 8px; }
    .create-card .material-icons-outlined { color: #B9FF66; font-size: 20px; }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)); gap: 12px; }
    .form-grid label { display: flex; flex-direction: column; gap: 5px; }
    .form-grid span { font-size: 0.74rem; font-weight: 700; color: var(--text-secondary); }
    .form-grid input, .form-grid select { padding: 9px 11px; border-radius: 10px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-primary); font-size: 0.84rem; font-weight: 600; }
    .btn-lime { padding: 9px 16px; border-radius: 11px; background: #B9FF66; color: #0b0f17; border: none; font-weight: 800; font-size: 0.82rem; cursor: pointer; }
    .table-card { border-radius: 18px; background: var(--bg-card); border: 1px solid var(--border-color); overflow: hidden; }
    .table-responsive { overflow-x: auto; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 0.85rem; }
    .data-table th { text-align: left; padding: 12px 14px; font-size: 0.74rem; color: var(--text-secondary); border-bottom: 1px solid var(--border-color); }
    .data-table td { padding: 12px 14px; border-bottom: 1px solid var(--border-color); vertical-align: middle; }
    .strong-txt { font-weight: 700; }
    .muted-txt { font-size: 0.75rem; color: var(--text-secondary); }
    .dir-chip { display: inline-block; font-size: 0.7rem; padding: 2px 7px; border-radius: 6px; background: rgba(239,68,68,0.16); color: #fca5a5; font-weight: 700; }
    .dir-chip.in { background: rgba(34,197,94,0.16); color: #86efac; }
    .day-chip { display: inline-block; margin-top: 3px; font-size: 0.72rem; padding: 2px 7px; border-radius: 6px; background: rgba(69,155,190,0.16); color: #7dd3fc; font-weight: 700; }
    .day-chip.urgent { background: rgba(239,68,68,0.2); color: #fca5a5; }
    .badge { padding: 4px 10px; border-radius: 999px; font-size: 0.72rem; font-weight: 700; background: rgba(185,255,102,0.16); color: #B9FF66; }
    .badge.ok { background: rgba(148,163,184,0.16); color: #cbd5e1; }
    .row-actions { display: inline-flex; gap: 6px; justify-content: flex-end; }
    .act-btn { padding: 6px 10px; border-radius: 9px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-primary); font-size: 0.76rem; font-weight: 700; cursor: pointer; }
    .act-lime { background: rgba(185,255,102,0.15); border-color: rgba(185,255,102,0.45); color: #B9FF66; }
  `]
})
export class BankGuaranteesComponent {
  private wave2 = inject(EnterpriseErpWave2Service);
  private toast = inject(ToastService);

  readonly letters = computed(() => this.wave2.state().guarantees);

  private toTry(g: BankGuaranteeLetter): number {
    const rate = g.currency === 'USD' ? 39.2 : g.currency === 'EUR' ? 42.5 : 1;
    return Math.round(g.amount * rate);
  }

  readonly givenTotalTry = computed(() =>
    this.letters().filter(g => g.status === 'Aktif' && g.direction.startsWith('Verilen')).reduce((s, g) => s + this.toTry(g), 0)
  );
  readonly receivedTotalTry = computed(() =>
    this.letters().filter(g => g.status === 'Aktif' && g.direction.startsWith('Alınan')).reduce((s, g) => s + this.toTry(g), 0)
  );
  readonly expiringSoonCount = computed(() =>
    this.letters().filter(g => g.status === 'Aktif' && g.daysToExpiry <= 30).length
  );
  readonly annualCommTry = computed(() =>
    Math.round(this.letters().filter(g => g.status === 'Aktif' && g.direction.startsWith('Verilen')).reduce((s, g) => s + this.toTry(g) * (g.annualCommissionPct / 100), 0))
  );

  direction: 'Verilen (Giden)' | 'Alınan (Gelen)' = 'Verilen (Giden)';
  bankName = 'Garanti BBVA';
  counterparty = '';
  amount = 250000;
  currency: 'TRY' | 'USD' | 'EUR' = 'TRY';
  commPct = 2.0;

  sym(c: string): string { return c === 'USD' ? '$' : c === 'EUR' ? '€' : '₺'; }

  addLetter(): void {
    this.wave2.addGuarantee({
      letterNo: `TM-2026-${Math.floor(1000 + Math.random() * 8999)}`,
      direction: this.direction,
      bankName: this.bankName.trim() || 'Garanti BBVA',
      counterparty: this.counterparty.trim() || 'Kurumsal Muhatap A.Ş.',
      purpose: 'Kesin Teminat Mektubu',
      amount: Math.max(1000, Number(this.amount) || 100000),
      currency: this.currency,
      annualCommissionPct: Number(this.commPct) || 0,
      expiryDate: '30.06.2027',
      daysToExpiry: 193
    });
    this.counterparty = '';
    this.toast.success('Teminat Mektubu Kaydedildi', 'Nazım hesap risk takibine eklendi.');
  }

  setStatus(g: BankGuaranteeLetter, status: BankGuaranteeLetter['status']): void {
    this.wave2.setGuaranteeStatus(g.id, status);
    this.toast.success('Mektup Güncellendi', `${g.letterNo} → ${status}`);
  }
}
