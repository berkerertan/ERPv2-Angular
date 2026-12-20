import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EnterpriseErpWave2Service, IncomingEInvoice } from '../../core/services/enterprise-erp-wave2.service';
import { ToastService } from '../../core/services/toast.service';
import { buildSafeCsv } from '../../core/security/security.util';

@Component({
  selector: 'app-einvoice-inbox',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Gelen e-Fatura Kabul / Red Gelen Kutusu<span class="curly">{{ '{' }}{{ filtered().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">GİB 8 günlük ticari e-fatura yasal yanıt takibi · Tek tık Kabul Et &amp; Stok/Alışa İşle veya gerekçeli Reddet</p>
        </div>
        <div class="erp-actions">
          <button type="button" class="btn btn-secondary" (click)="exportCsv()">
            <span class="material-icons-outlined">download</span>
            <span>Gelen Kutusu CSV</span>
          </button>
        </div>
      </div>

      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: #ef4444">
          <span class="kpi-lbl">8 Günlük Yanıt Bekleyen</span>
          <strong class="kpi-num">{{ pendingCount() }}</strong>
          <small>{{ urgentCount() }} fatura ≤ 3 gün içinde otomatik onaylanacak!</small>
        </div>
        <div class="kpi-box" style="--accent: #f59e0b">
          <span class="kpi-lbl">Bekleyen Toplam Tutar</span>
          <strong class="kpi-num">₺{{ pendingTotal().toLocaleString('tr-TR') }}</strong>
          <small>KDV dahil ticari e-faturalar</small>
        </div>
        <div class="kpi-box" style="--accent: #B9FF66">
          <span class="kpi-lbl">Kabul &amp; Stoğa İşlenen</span>
          <strong class="kpi-num">{{ acceptedCount() }}</strong>
          <small>Alış faturası &amp; cari borç kaydı tamam</small>
        </div>
        <div class="kpi-box" style="--accent: #459bbe">
          <span class="kpi-lbl">Reddedilen / İtiraz</span>
          <strong class="kpi-num">{{ rejectedCount() }}</strong>
          <small>GİB red yanıtı iletildi</small>
        </div>
      </div>

      <div class="filter-bar">
        <div class="search-wrap">
          <span class="material-icons-outlined">search</span>
          <input type="text" placeholder="Tedarikçi, VKN, fatura no veya ETTN ara..." [ngModel]="search()" (ngModelChange)="search.set($event)" />
        </div>
        <div class="pill-filters">
          <button type="button" class="filter-pill" [class.active]="filter() === 'ALL'" (click)="filter.set('ALL')">Tümü</button>
          <button type="button" class="filter-pill" [class.active]="filter() === 'Yanıt Bekliyor'" (click)="filter.set('Yanıt Bekliyor')">Yanıt Bekliyor ({{ pendingCount() }})</button>
          <button type="button" class="filter-pill" [class.active]="filter() === 'Kabul Edildi'" (click)="filter.set('Kabul Edildi')">Kabul Edildi</button>
          <button type="button" class="filter-pill" [class.active]="filter() === 'Reddedildi'" (click)="filter.set('Reddedildi')">Reddedildi</button>
        </div>
      </div>

      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Fatura No &amp; Senaryo</th>
                <th>Gönderici Tedarikçi</th>
                <th>Tarih &amp; 8 Gün Süre</th>
                <th>Tutar (KDV Dahil)</th>
                <th>Durum</th>
                <th style="text-align:right">GİB Yanıtı</th>
              </tr>
            </thead>
            <tbody>
              @for (inv of filtered(); track inv.id) {
                <tr>
                  <td>
                    <div class="strong-txt">{{ inv.invoiceNo }}</div>
                    <span class="scen-chip" [class.ticari]="inv.scenario === 'TİCARİ'">{{ inv.scenario }}</span>
                  </td>
                  <td>
                    <div class="strong-txt">{{ inv.supplierName }}</div>
                    <div class="muted-txt">VKN: {{ inv.supplierVkn }}</div>
                  </td>
                  <td>
                    <div>{{ inv.issueDate }}</div>
                    @if (inv.status === 'Yanıt Bekliyor') {
                      <span class="day-chip" [class.urgent]="inv.daysLeftToRespond <= 3">
                        Son {{ inv.daysLeftToRespond }} Gün!
                      </span>
                    }
                  </td>
                  <td>
                    <div class="strong-txt" style="color: var(--accent-text)">₺{{ inv.totalAmount.toLocaleString('tr-TR') }}</div>
                    <div class="muted-txt">KDV: ₺{{ inv.vatAmount.toLocaleString('tr-TR') }}</div>
                  </td>
                  <td>
                    <span class="badge" [class.ok]="inv.status === 'Kabul Edildi'" [class.rej]="inv.status === 'Reddedildi'">
                      {{ inv.status }}
                    </span>
                    @if (inv.postedToStock) { <div class="muted-txt">✓ Alış &amp; Stoğa İşlendi</div> }
                    @if (inv.rejectReason) { <div class="muted-txt" style="color: var(--tone-danger-fg)">Gerekçe: {{ inv.rejectReason }}</div> }
                  </td>
                  <td style="text-align:right">
                    @if (inv.status === 'Yanıt Bekliyor') {
                      <div class="row-actions">
                        <button type="button" class="act-btn act-lime" (click)="accept(inv)">
                          <span class="material-icons-outlined">check_circle</span>
                          Kabul Et &amp; İşle
                        </button>
                        <button type="button" class="act-btn act-danger" (click)="openReject(inv)">
                          <span class="material-icons-outlined">cancel</span>
                          Reddet
                        </button>
                      </div>
                    } @else {
                      <span class="muted-txt">GİB Tamam</span>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      @if (rejectTarget(); as target) {
        <div class="reject-bar">
          <div>
            <strong>{{ target.invoiceNo }} ({{ target.supplierName }}) Red Gerekçesi:</strong>
            <input type="text" [(ngModel)]="rejectReasonInput" placeholder="Örn: Fiyat farkı / eksik teslimat" />
          </div>
          <div style="display:flex; gap:8px;">
            <button type="button" class="act-btn" (click)="rejectTarget.set(null)">Vazgeç</button>
            <button type="button" class="act-btn act-danger" (click)="confirmReject(target)">GİB Red Yanıtı Gönder</button>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .erp-page { display: flex; flex-direction: column; gap: 18px; }
    .erp-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 14px; flex-wrap: wrap; }
    .erp-title { margin: 0 0 4px; font-size: 1.45rem; font-weight: 800; }
    .curly { color: var(--accent-text); margin-left: 6px; }
    .erp-sub { margin: 0; font-size: 0.86rem; color: var(--text-secondary); }
    .kpi-strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; }
    .kpi-box { padding: 14px 16px; border-radius: 16px; background: var(--bg-card); border: 1px solid var(--border-color); border-left: 3px solid var(--accent, var(--primary-500)); }
    .kpi-lbl { display: block; font-size: 0.74rem; color: var(--text-secondary); margin-bottom: 4px; }
    .kpi-num { display: block; font-size: 1.25rem; font-weight: 800; }
    .kpi-box small { font-size: 0.72rem; color: var(--text-secondary); }
    .filter-bar { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
    .search-wrap { display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-radius: 12px; background: var(--bg-card); border: 1px solid var(--border-color); min-width: 260px; flex: 1; max-width: 420px; }
    .search-wrap input { background: transparent; border: none; color: var(--text-primary); outline: none; width: 100%; font-size: 0.85rem; }
    .pill-filters { display: flex; gap: 8px; flex-wrap: wrap; }
    .filter-pill { padding: 7px 13px; border-radius: 999px; border: 1px solid var(--border-color); background: var(--bg-card); color: var(--text-secondary); font-size: 0.78rem; font-weight: 700; cursor: pointer; }
    .filter-pill.active { background: color-mix(in srgb, var(--primary-500) 14%, var(--bg-card)); border-color: var(--primary-500); color: var(--accent-text); }
    .table-card { border-radius: 18px; background: var(--bg-card); border: 1px solid var(--border-color); overflow: hidden; }
    .table-responsive { overflow-x: auto; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 0.85rem; }
    .data-table th { text-align: left; padding: 12px 14px; font-size: 0.74rem; color: var(--text-secondary); border-bottom: 1px solid var(--border-color); }
    .data-table td { padding: 12px 14px; border-bottom: 1px solid var(--border-color); vertical-align: middle; }
    .strong-txt { font-weight: 700; }
    .muted-txt { font-size: 0.75rem; color: var(--text-secondary); margin-top: 2px; }
    .scen-chip { display: inline-block; margin-top: 3px; font-size: 0.7rem; padding: 2px 7px; border-radius: 6px; background: var(--bg-elevated); color: var(--text-secondary); font-weight: 700; }
    .scen-chip.ticari { background: var(--tone-info-bg); color: var(--tone-info-fg); }
    .day-chip { display: inline-block; margin-top: 3px; font-size: 0.72rem; padding: 2px 7px; border-radius: 6px; background: var(--tone-warn-bg); color: var(--tone-warn-fg); font-weight: 700; }
    .day-chip.urgent { background: var(--tone-danger-bg); color: var(--tone-danger-fg); }
    .badge { padding: 4px 10px; border-radius: 999px; font-size: 0.72rem; font-weight: 700; background: var(--tone-warn-bg); color: var(--tone-warn-fg); }
    .badge.ok { background: var(--tone-ok-bg); color: var(--tone-ok-fg); }
    .badge.rej { background: var(--tone-danger-bg); color: var(--tone-danger-fg); }
    .row-actions { display: inline-flex; gap: 6px; justify-content: flex-end; }
    .act-btn { display: inline-flex; align-items: center; gap: 5px; padding: 6px 10px; border-radius: 9px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-primary); font-size: 0.76rem; font-weight: 700; cursor: pointer; }
    .act-btn .material-icons-outlined { font-size: 15px; }
    .act-lime { background: #B9FF66; border-color: #B9FF66; color: #0b0f17; }
    .act-danger { background: var(--tone-danger-bg); border-color: color-mix(in srgb, var(--tone-danger-fg) 42%, var(--border-color)); color: var(--tone-danger-fg); }
    .reject-bar { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; padding: 14px 16px; border-radius: 14px; background: rgba(239,68,68,0.12); border: 1px solid rgba(239,68,68,0.4); }
    .reject-bar input { margin-left: 10px; padding: 7px 10px; border-radius: 9px; background: var(--bg-card); border: 1px solid var(--border-color); color: var(--text-primary); min-width: 260px; }
  `]
})
export class EInvoiceInboxComponent {
  private wave2 = inject(EnterpriseErpWave2Service);
  private toast = inject(ToastService);

  readonly search = signal('');
  readonly filter = signal<'ALL' | IncomingEInvoice['status']>('ALL');
  readonly rejectTarget = signal<IncomingEInvoice | null>(null);
  rejectReasonInput = 'Miktar / birim fiyat uyuşmazlığı';

  readonly all = computed(() => this.wave2.state().incomingInvoices);
  readonly pendingCount = computed(() => this.all().filter(i => i.status === 'Yanıt Bekliyor').length);
  readonly urgentCount = computed(() => this.all().filter(i => i.status === 'Yanıt Bekliyor' && i.daysLeftToRespond <= 3).length);
  readonly acceptedCount = computed(() => this.all().filter(i => i.status === 'Kabul Edildi').length);
  readonly rejectedCount = computed(() => this.all().filter(i => i.status === 'Reddedildi').length);
  readonly pendingTotal = computed(() => this.all().filter(i => i.status === 'Yanıt Bekliyor').reduce((s, i) => s + i.totalAmount, 0));

  readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    const f = this.filter();
    return this.all().filter(i => {
      if (f !== 'ALL' && i.status !== f) return false;
      if (q && !(`${i.invoiceNo} ${i.supplierName} ${i.supplierVkn} ${i.ettn}`).toLowerCase().includes(q)) return false;
      return true;
    });
  });

  accept(inv: IncomingEInvoice): void {
    this.wave2.acceptIncomingInvoice(inv.id);
    this.toast.success('e-Fatura Kabul Edildi', `${inv.invoiceNo} GİB kabul yanıtı iletildi ve alış/stok kaydına işlendi.`);
  }

  openReject(inv: IncomingEInvoice): void {
    this.rejectTarget.set(inv);
    this.rejectReasonInput = 'Miktar / birim fiyat uyuşmazlığı';
  }

  confirmReject(inv: IncomingEInvoice): void {
    this.wave2.rejectIncomingInvoice(inv.id, this.rejectReasonInput);
    this.rejectTarget.set(null);
    this.toast.warning('e-Fatura Reddedildi', `${inv.invoiceNo} için GİB ticari red yanıtı kaydedildi.`);
  }

  exportCsv(): void {
    const csv = buildSafeCsv(
      ['Fatura No', 'Senaryo', 'Tedarikçi', 'VKN', 'Tarih', 'Toplam (₺)', 'Durum'],
      this.filtered().map(i => [i.invoiceNo, i.scenario, i.supplierName, i.supplierVkn, i.issueDate, i.totalAmount, i.status])
    );
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'multifo-gelen-efatura.csv';
    a.click();
    URL.revokeObjectURL(url);
    this.toast.success('CSV İndirildi', 'multifo-gelen-efatura.csv hazır.');
  }
}
