import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CompetitorErpService, OpenBankTransaction } from '../../core/services/competitor-erp.service';
import { ToastService } from '../../core/services/toast.service';
import { buildSafeCsv } from '../../core/security/security.util';

@Component({
  selector: 'app-open-banking',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Açık Bankacılık &amp; Otomatik Ekstre<span class="curly">{{ '{' }}{{ state().bankAccounts.length }}{{ '}' }}</span></h1>
          <p class="erp-sub">Tüm ticari banka hesapları tek ekranda · Gelen FAST/EFT/Havale hareketlerini cari &amp; faturayla tek tık eşleştirin</p>
        </div>
        <div class="erp-actions">
          <button type="button" class="btn btn-secondary" (click)="syncFeeds()">
            <span class="material-icons-outlined">sync</span>
            <span>Bankaları Şimdi Eşitle</span>
          </button>
          <button type="button" class="btn btn-secondary" (click)="exportCsv()">
            <span class="material-icons-outlined">download</span>
            <span>Ekstre CSV</span>
          </button>
          <button type="button" class="btn btn-primary" (click)="autoMatchAll()" [disabled]="highConfidenceCount() === 0">
            <span class="material-icons-outlined">auto_awesome</span>
            <span>Yüksek Güvenli Eşleştir ({{ highConfidenceCount() }})</span>
          </button>
        </div>
      </div>

      <!-- Connected Bank Accounts Grid -->
      <div class="bank-grid">
        @for (acc of state().bankAccounts; track acc.id) {
          <div class="bank-card" [class.active]="selectedBankId() === acc.id" [style.--bank-accent]="acc.color" (click)="toggleBankFilter(acc.id)">
            <div class="bank-top">
              <span class="bank-dot"></span>
              <strong>{{ acc.bankName }}</strong>
              <span class="bank-sync">{{ acc.lastSynced }}</span>
            </div>
            <div class="bank-bal">
              {{ currencySym(acc.currency) }}{{ acc.balance.toLocaleString('tr-TR') }}
            </div>
            <div class="bank-iban">{{ acc.iban }}</div>
          </div>
        }
      </div>

      <!-- KPI Strip -->
      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: #B9FF66">
          <span class="kpi-lbl">Toplam Likidite (TL Eşdeğer)</span>
          <strong class="kpi-num">₺{{ totalLiquidityTry().toLocaleString('tr-TR') }}</strong>
          <small>USD 39.20 · EUR 42.50 kur bazlı</small>
        </div>
        <div class="kpi-box" style="--accent: #f59e0b">
          <span class="kpi-lbl">Eşleşme Bekleyen Hareket</span>
          <strong class="kpi-num">{{ unmatchedCount() }}</strong>
          <small>{{ highConfidenceCount() }} tanesi %94+ otomatik eşleşmeye hazır</small>
        </div>
        <div class="kpi-box" style="--accent: #22c55e">
          <span class="kpi-lbl">Eşleşen Hareket</span>
          <strong class="kpi-num">{{ matchedCount() }}</strong>
          <small>Cari &amp; banka defterine işlendi</small>
        </div>
        <div class="kpi-box" style="--accent: #459bbe">
          <span class="kpi-lbl">Toplam Gelen Tahsilat</span>
          <strong class="kpi-num">₺{{ incomingTotal().toLocaleString('tr-TR') }}</strong>
          <small>Son 48 saat gelen FAST/Havale</small>
        </div>
      </div>

      <!-- Filters -->
      <div class="filter-bar">
        <div class="search-wrap">
          <span class="material-icons-outlined">search</span>
          <input type="text" placeholder="Gönderen, açıklama, cari veya fatura no ara..." [ngModel]="search()" (ngModelChange)="search.set($event)" />
        </div>
        <div class="pill-filters">
          <button type="button" class="filter-pill" [class.active]="statusFilter() === 'ALL'" (click)="statusFilter.set('ALL')">Tümü</button>
          <button type="button" class="filter-pill" [class.active]="statusFilter() === 'Unmatched'" (click)="statusFilter.set('Unmatched')">Eşleşmemiş ({{ unmatchedCount() }})</button>
          <button type="button" class="filter-pill" [class.active]="statusFilter() === 'Matched'" (click)="statusFilter.set('Matched')">Eşleşmiş ({{ matchedCount() }})</button>
          @if (selectedBankId()) {
            <button type="button" class="filter-pill active" (click)="selectedBankId.set('')">Banka Filtresini Temizle ×</button>
          }
        </div>
      </div>

      <!-- Transactions Table -->
      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Banka &amp; Tarih</th>
                <th>Karşı Taraf &amp; Açıklama</th>
                <th>Tutar</th>
                <th>Akıllı Eşleşme Önerisi</th>
                <th>Durum</th>
                <th style="text-align:right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              @for (tx of filteredTransactions(); track tx.id) {
                <tr>
                  <td>
                    <div class="strong-txt">{{ tx.bankName }}</div>
                    <div class="muted-txt">{{ tx.date }}</div>
                  </td>
                  <td>
                    <div class="strong-txt">{{ tx.counterparty }}</div>
                    <div class="muted-txt">{{ tx.description }}</div>
                  </td>
                  <td>
                    <strong [style.color]="tx.direction === 'IN' ? '#B9FF66' : '#f87171'">
                      {{ tx.direction === 'IN' ? '+' : '-' }}{{ currencySym(tx.currency) }}{{ tx.amount.toLocaleString('tr-TR') }}
                    </strong>
                  </td>
                  <td>
                    <div class="strong-txt">{{ tx.suggestedCari }}</div>
                    <div class="match-meta">
                      <span class="doc-chip">{{ tx.suggestedDocNo }}</span>
                      <span class="conf-chip" [class.high]="tx.matchConfidence >= 94">%{{ tx.matchConfidence }} Güven</span>
                    </div>
                  </td>
                  <td>
                    @if (tx.status === 'Matched') {
                      <span class="badge badge-ok">Eşleşti ✓ ({{ tx.matchedAt }})</span>
                    } @else {
                      <span class="badge badge-wait">Bekliyor</span>
                    }
                  </td>
                  <td style="text-align:right">
                    @if (tx.status === 'Unmatched') {
                      <button type="button" class="btn-match" (click)="matchOne(tx)">
                        <span class="material-icons-outlined">link</span>
                        Cariye İşle
                      </button>
                    } @else {
                      <span class="muted-txt">İşlendi</span>
                    }
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="6" class="empty-cell">Kriterlere uygun banka hareketi bulunamadı.</td></tr>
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
    .curly { color: var(--accent-text); margin-left: 6px; font-weight: 700; }
    .erp-sub { margin: 0; font-size: 0.86rem; color: var(--text-secondary); }
    .erp-actions { display: flex; gap: 8px; flex-wrap: wrap; }

    .bank-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
    .bank-card {
      padding: 15px 16px; border-radius: 16px; background: var(--bg-card);
      border: 1px solid var(--border-color); cursor: pointer; transition: all 0.16s ease;
    }
    .bank-card:hover, .bank-card.active {
      border-color: var(--bank-accent, var(--primary-500));
      background: color-mix(in srgb, var(--bank-accent, var(--primary-500)) 9%, var(--bg-card));
      box-shadow: var(--shadow-md);
    }
    .bank-top { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; font-size: 0.84rem; }
    .bank-dot { width: 10px; height: 10px; border-radius: 50%; background: var(--bank-accent, var(--primary-500)); }
    .bank-sync { margin-left: auto; font-size: 0.7rem; color: var(--text-secondary); }
    .bank-bal { font-size: 1.32rem; font-weight: 800; margin-bottom: 4px; color: var(--text-primary); }
    .bank-iban { font-size: 0.72rem; color: var(--text-secondary); font-family: monospace; }

    .kpi-strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; }
    .kpi-box {
      padding: 14px 16px; border-radius: 16px; background: var(--bg-card);
      border: 1px solid var(--border-color); border-left: 3px solid var(--accent, var(--primary-500));
    }
    .kpi-lbl { display: block; font-size: 0.74rem; color: var(--text-secondary); margin-bottom: 4px; }
    .kpi-num { display: block; font-size: 1.28rem; font-weight: 800; color: var(--text-primary); }
    .kpi-box small { font-size: 0.72rem; color: var(--text-secondary); }

    .filter-bar { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
    .search-wrap {
      display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-radius: 12px;
      background: var(--bg-card); border: 1px solid var(--border-color); min-width: 280px; flex: 1; max-width: 440px;
    }
    .search-wrap input { background: transparent; border: none; color: var(--text-primary); outline: none; width: 100%; font-size: 0.85rem; }
    .pill-filters { display: flex; gap: 8px; flex-wrap: wrap; }
    .filter-pill {
      padding: 7px 13px; border-radius: 999px; border: 1px solid var(--border-color);
      background: var(--bg-card); color: var(--text-secondary); font-size: 0.78rem; font-weight: 700; cursor: pointer;
    }
    .filter-pill.active { background: color-mix(in srgb, var(--primary-500) 14%, var(--bg-card)); border-color: var(--primary-500); color: var(--accent-text); }

    .table-card { border-radius: 18px; background: var(--bg-card); border: 1px solid var(--border-color); overflow: hidden; }
    .table-responsive { overflow-x: auto; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 0.85rem; }
    .data-table th { text-align: left; padding: 12px 14px; font-size: 0.74rem; color: var(--text-secondary); border-bottom: 1px solid var(--border-color); }
    .data-table td { padding: 12px 14px; border-bottom: 1px solid var(--border-color); vertical-align: middle; }
    .strong-txt { font-weight: 700; color: var(--text-primary); }
    .muted-txt { font-size: 0.76rem; color: var(--text-secondary); }
    .match-meta { display: flex; gap: 6px; margin-top: 3px; flex-wrap: wrap; }
    .doc-chip { font-size: 0.7rem; padding: 2px 7px; border-radius: 6px; background: var(--tone-info-bg); color: var(--tone-info-fg); font-weight: 700; }
    .conf-chip { font-size: 0.7rem; padding: 2px 7px; border-radius: 6px; background: var(--tone-warn-bg); color: var(--tone-warn-fg); font-weight: 700; }
    .conf-chip.high { background: var(--tone-ok-bg); color: var(--accent-text); }
    .badge { padding: 4px 10px; border-radius: 999px; font-size: 0.72rem; font-weight: 700; }
    .badge-ok { background: var(--tone-ok-bg); color: var(--tone-ok-fg); }
    .badge-wait { background: var(--tone-warn-bg); color: var(--tone-warn-fg); }
    .btn-match {
      display: inline-flex; align-items: center; gap: 5px; padding: 7px 12px; border-radius: 10px;
      background: #B9FF66; color: #0b0f17; border: none; font-size: 0.78rem; font-weight: 800; cursor: pointer;
    }
    .btn-match .material-icons-outlined { font-size: 16px; }
    .empty-cell { text-align: center; padding: 28px; color: var(--text-secondary); }
  `]
})
export class OpenBankingComponent {
  private erp = inject(CompetitorErpService);
  private toast = inject(ToastService);

  readonly state = this.erp.state;
  readonly search = signal('');
  readonly statusFilter = signal<'ALL' | 'Unmatched' | 'Matched'>('ALL');
  readonly selectedBankId = signal('');

  readonly totalLiquidityTry = computed(() =>
    Math.round(this.state().bankAccounts.reduce((s, a) => {
      const rate = a.currency === 'USD' ? 39.2 : a.currency === 'EUR' ? 42.5 : 1;
      return s + a.balance * rate;
    }, 0))
  );

  readonly unmatchedCount = computed(() => this.state().bankTransactions.filter(t => t.status === 'Unmatched').length);
  readonly matchedCount = computed(() => this.state().bankTransactions.filter(t => t.status === 'Matched').length);
  readonly highConfidenceCount = computed(() =>
    this.state().bankTransactions.filter(t => t.status === 'Unmatched' && t.matchConfidence >= 94).length
  );

  readonly incomingTotal = computed(() =>
    Math.round(this.state().bankTransactions
      .filter(t => t.direction === 'IN')
      .reduce((s, t) => s + t.amount * (t.currency === 'USD' ? 39.2 : t.currency === 'EUR' ? 42.5 : 1), 0))
  );

  readonly filteredTransactions = computed(() => {
    const q = this.search().trim().toLowerCase();
    const st = this.statusFilter();
    const bId = this.selectedBankId();
    return this.state().bankTransactions.filter(tx => {
      if (st !== 'ALL' && tx.status !== st) return false;
      if (bId && tx.bankId !== bId) return false;
      if (q && !(`${tx.bankName} ${tx.counterparty} ${tx.description} ${tx.suggestedCari} ${tx.suggestedDocNo}`).toLowerCase().includes(q)) return false;
      return true;
    });
  });

  currencySym(c: string): string {
    return c === 'USD' ? '$' : c === 'EUR' ? '€' : '₺';
  }

  toggleBankFilter(bankId: string): void {
    this.selectedBankId.set(this.selectedBankId() === bankId ? '' : bankId);
  }

  matchOne(tx: OpenBankTransaction): void {
    this.erp.matchBankTransaction(tx.id);
    this.toast.success('Banka Hareketi Eşleşti', `${tx.suggestedCari} (${tx.suggestedDocNo}) cari hesabına işlendi.`);
  }

  autoMatchAll(): void {
    const count = this.erp.autoMatchHighConfidence(94);
    this.toast.success('Otomatik Mutabakat Tamamlandı', `${count} adet yüksek güvenli (%94+) banka hareketi cari hesaplarla eşleştirildi.`);
  }

  syncFeeds(): void {
    const tx = this.erp.syncNewBankFeed();
    this.toast.info('Açık Bankacılık Eşitlendi', `Garanti BBVA üzerinden +₺${tx.amount.toLocaleString('tr-TR')} yeni FAST tahsilatı çekildi.`);
  }

  exportCsv(): void {
    const csv = buildSafeCsv(
      ['Banka', 'Tarih', 'Yön', 'Tutar', 'Para Birimi', 'Karşı Taraf', 'Önerilen Cari', 'Belge No', 'Durum'],
      this.filteredTransactions().map(t => [
        t.bankName, t.date, t.direction === 'IN' ? 'Gelen' : 'Giden', t.amount, t.currency,
        t.counterparty, t.suggestedCari, t.suggestedDocNo, t.status === 'Matched' ? 'Eşleşti' : 'Bekliyor'
      ])
    );
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'multifo-acik-bankacilik.csv';
    a.click();
    URL.revokeObjectURL(url);
    this.toast.success('Ekstre İndirildi', 'multifo-acik-bankacilik.csv hazır.');
  }
}
