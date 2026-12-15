import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AssetReconciliation, FixedAssetService } from '../../core/services/fixed-asset.service';
import { ToastService } from '../../core/services/toast.service';
import { DepreciationMethod, FixedAsset } from '../../core/models/fixed-asset.model';
import { AccountingService } from '../../core/services/accounting.service';
import { ChartOfAccountDto } from '../../core/models/accounting.model';

@Component({
    selector: 'app-fixed-assets',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Sabit Kıymetler &amp; Amortisman<span class="curly">{{ '{' }}{{ assets().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">Demirbaş, makine ve taşıt kayıtları · normal/azalan bakiyeler amortisman ve net defter değeri</p>
        </div>
        <button type="button" class="btn btn-primary" (click)="showModal.set(true)">
          <span class="material-icons-outlined">add</span>
          <span>Yeni Sabit Kıymet</span>
        </button>
      </div>

      @if (!isDemo()) {
        <section class="table-card sub-panel" aria-label="Amortisman mutabakatı">
          <div class="sub-panel-head">
            <div>
              <h3>Amortisman mutabakatı</h3>
              <p class="muted-txt">Seçili tarihe kadar ayrılan amortismanların muhasebe fiş durumu</p>
            </div>
            <div class="recon-toolbar">
              <label class="recon-field">
                <span>Dönem bitiş tarihi</span>
                <input class="form-input" type="date" [(ngModel)]="reconciliationDate">
              </label>
              <button type="button" class="btn btn-primary btn-sm" [disabled]="!reconciliationDate || loadingReconciliation()" (click)="loadReconciliation()">Mutabakatı göster</button>
            </div>
          </div>
          @if (reconciliation(); as report) {
            <div class="recon-summary">
              <span class="muted-txt">{{ report.asOf | date:'shortDate' }} tarihine kadar olan dönemlerin güncel fiş durumu</span>
              <div class="recon-chips">
                <span class="recon-chip">Kayıtlı <strong>{{ report.recorded | currency:'TRY' }}</strong></span>
                <span class="recon-chip recon-chip--ok">Muhasebeleşen <strong>{{ report.posted | currency:'TRY' }}</strong></span>
                <span class="recon-chip recon-chip--warn">Açık <strong>{{ report.open | currency:'TRY' }}</strong></span>
              </div>
            </div>
            <div class="table-responsive sub-table-wrap">
              <table class="data-table">
                <thead><tr><th>Demirbaş</th><th>Dönem</th><th>Tutar</th><th>Fiş</th><th>Durum</th></tr></thead>
                <tbody>
                  @for (row of report.rows; track row.assetId + ':' + row.period) {
                    <tr>
                      <td class="strong-txt">{{ row.assetName }}</td>
                      <td class="muted-txt">{{ row.period }}. dönem · {{ row.periodDate | date:'shortDate' }}</td>
                      <td class="strong-txt">{{ row.amount | currency:'TRY' }}</td>
                      <td class="doc-no">{{ row.voucherNo || '—' }}</td>
                      <td><span class="badge" [ngClass]="reconciliationBadge(row.status)">{{ reconciliationLabels[row.status] }}</span></td>
                    </tr>
                  } @empty { <tr><td colspan="5" class="muted-txt" style="text-align:center; padding:16px;">Seçilen tarihe kadar kayıtlı amortisman dönemi bulunmuyor.</td></tr> }
                </tbody>
              </table>
            </div>
          }
        </section>
      }
      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-blue)">
          <span class="kpi-lbl">Toplam Aktif Alış Bedeli</span>
          <strong class="kpi-num">₺{{ totalCost().toLocaleString('tr-TR') }}</strong>
          <small>{{ assets().length }} kayıtlı sabit kıymet</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-orange)">
          <span class="kpi-lbl">Birikmiş Amortisman</span>
          <strong class="kpi-num">₺{{ totalDep().toLocaleString('tr-TR') }}</strong>
          <small>Toplam ayrılan amortisman</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-lime)">
          <span class="kpi-lbl">Net Defter Değeri</span>
          <strong class="kpi-num" style="color:var(--primary-400)">₺{{ (totalCost() - totalDep()).toLocaleString('tr-TR') }}</strong>
          <small>Güncel bilanço değeri</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-purple)">
          <span class="kpi-lbl">Ortalama İtfa Oranı</span>
          <strong class="kpi-num">%{{ avgDepPct() }}</strong>
          <small>Faydalı ömür tüketimi</small>
        </div>
      </div>

      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Kod</th>
                <th>Sabit Kıymet &amp; Konum</th>
                <th>Kategori / Yöntem</th>
                <th>Alış Bedeli</th>
                <th>Birikmiş Amortisman</th>
                <th>Net Defter Değeri</th>
                <th style="text-align:right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              @for (a of assets(); track a.id) {
              <tr>
                <td class="doc-no">{{ a.assetNo }}</td>
                <td>
                  <div class="strong-txt">{{ a.name }}</div>
                  <div class="muted-txt">{{ a.location }} · Alım: {{ a.purchaseDate }}</div>
                </td>
                <td>
                  <div class="strong-txt">{{ a.category }}</div>
                  <div class="muted-txt">{{ a.method === 'StraightLine' ? 'Normal' : 'Azalan Bakiye' }} ({{ a.usefulLifeYears }} yıl)</div>
                </td>
                <td>₺{{ a.purchaseCost.toLocaleString('tr-TR') }}</td>
                <td class="muted-txt">₺{{ a.accumulatedDepreciation.toLocaleString('tr-TR') }}</td>
                <td class="strong-txt" style="color:var(--primary-400)">₺{{ (a.purchaseCost - a.accumulatedDepreciation).toLocaleString('tr-TR') }}</td>
                <td style="text-align:right">
                  <button type="button" class="btn btn-secondary btn-sm" (click)="depreciate(a)" [disabled]="isDemo() ? a.accumulatedDepreciation >= a.purchaseCost : !a.nextDepreciationPeriod">
                    Dönem Amortismanı Ayır
                  </button>
                  @if (a.depreciationHistory?.length) {
                    <details class="dep-details">
                      <summary>Dönem geçmişi ({{ a.depreciationHistory!.length }})</summary>
                      <div class="dep-history-list">
                        @for (entry of a.depreciationHistory; track entry.period) {
                          <div class="dep-history-row">
                            <span>{{ entry.period }}. dönem · <strong>{{ entry.amount | currency:'TRY' }}</strong> · {{ entry.createdAtUtc | date:'shortDate' }}</span>
                            @if (entry.journalEntryId) {
                              <span class="badge badge-success">Fiş bağlı</span>
                            } @else if (entry.amount > 0) {
                              <button type="button" class="btn btn-secondary btn-sm" (click)="openJournal(a.id, entry.period)">Fiş taslağı oluştur</button>
                            }
                          </div>
                        }
                      </div>
                    </details>
                  }
                </td>
              </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
      @if (journalTarget(); as target) {
        <section class="table-card sub-panel">
          <div class="sub-panel-head">
            <div>
              <h3>{{ target.period }}. dönem amortisman fişi</h3>
              <p class="muted-txt">Gider (borç) ve birikmiş amortisman (alacak) hesaplarını seçin</p>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" [disabled]="savingJournal()" (click)="journalTarget.set(null)">Kapat</button>
          </div>
          <div class="journal-grid">
            <div class="form-group">
              <label class="form-label">Borç hesabı
                <select class="form-input" [(ngModel)]="expenseAccountId">
                  <option value="">Hesap seçin</option>
                  @for (account of accounts(); track account.id) {
                    <option [value]="account.id">{{ account.code }} · {{ account.name }}</option>
                  }
                </select>
              </label>
            </div>
            <div class="form-group">
              <label class="form-label">Alacak hesabı
                <select class="form-input" [(ngModel)]="accumulatedAccountId">
                  <option value="">Hesap seçin</option>
                  @for (account of accounts(); track account.id) {
                    <option [value]="account.id">{{ account.code }} · {{ account.name }}</option>
                  }
                </select>
              </label>
            </div>
            <div class="journal-actions">
              <button type="button" class="btn btn-primary btn-sm" [disabled]="savingJournal() || !expenseAccountId || !accumulatedAccountId || expenseAccountId === accumulatedAccountId" (click)="saveJournal(target)">Taslağı kaydet</button>
            </div>
          </div>
        </section>
      }

      @if (showModal()) {
      <div class="overlay" (click)="showModal.set(false)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <h3>Yeni Sabit Kıymet Kartı</h3>
          <button type="button" class="act-btn" (click)="showModal.set(false)"><span class="material-icons-outlined">close</span></button>
        </div>
        <div class="form-grid">
          <div class="form-group"><label class="form-label">Kıymet Adı</label><input class="form-input" [(ngModel)]="draft.name" /></div>
          <div class="form-group">
            <label class="form-label">Kategori</label>
            <select class="form-input" [(ngModel)]="draft.category">
              <option value="Makine & Teçhizat">Makine &amp; Teçhizat</option>
              <option value="Taşıtlar">Taşıtlar</option>
              <option value="Demirbaş & IT">Demirbaş &amp; IT</option>
              <option value="Depo Altyapı">Depo Altyapı</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">Alış Bedeli (₺)</label><input type="number" class="form-input" [(ngModel)]="draft.purchaseCost" /></div>
          <div class="form-group"><label class="form-label">Faydalı Ömür (Yıl)</label><input type="number" min="1" class="form-input" [(ngModel)]="draft.usefulLifeYears" /></div>
          <div class="form-group">
            <label class="form-label">Amortisman Yöntemi</label>
            <select class="form-input" [(ngModel)]="draft.method">
              <option value="StraightLine">Normal Amortisman</option>
              <option value="DecliningBalance">Azalan Bakiyeler</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">Konum / Depo</label><input class="form-input" [(ngModel)]="draft.location" /></div>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="showModal.set(false)">İptal</button>
          <button type="button" class="btn btn-primary" (click)="save()">Kaydet</button>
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
      .kpi-strip { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
      .kpi-box { background: var(--bg-card); border: 1px solid var(--border-color); border-top: 3px solid var(--accent); border-radius: 20px; padding: 16px 18px; display: flex; flex-direction: column; gap: 4px; }
      .kpi-lbl { font-size: 0.76rem; color: var(--text-muted); }
      .kpi-num { font-size: 1.48rem; font-weight: 700; color: var(--text-primary); }
      .kpi-box small { font-size: 0.72rem; color: var(--text-secondary); }
      .table-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; overflow: hidden; }
      .table-responsive { overflow-x: auto; }
      .doc-no { font-weight: 700; color: var(--primary-400); }
      .strong-txt { color: var(--text-primary); font-weight: 600; }
      .muted-txt { color: var(--text-muted); font-size: 0.75rem; }
      .act-btn { width: 32px; height: 32px; border-radius: 999px; background: var(--bg-elevated); color: var(--text-secondary); display: inline-flex; align-items: center; justify-content: center; }
      .sub-panel { padding: 20px; display: flex; flex-direction: column; gap: 14px; }
      .sub-panel-head { display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 12px; }
      .sub-panel-head h3 { font-size: 1.05rem; font-weight: 700; color: var(--text-primary); }
      .recon-toolbar { display: flex; align-items: flex-end; gap: 10px; flex-wrap: wrap; }
      .recon-field { display: flex; flex-direction: column; gap: 4px; font-size: 0.74rem; color: var(--text-muted); }
      .recon-summary { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; }
      .recon-chips { display: flex; gap: 8px; flex-wrap: wrap; }
      .recon-chip { padding: 5px 12px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); font-size: 0.78rem; color: var(--text-secondary); }
      .recon-chip strong { color: var(--text-primary); margin-left: 4px; }
      .recon-chip--ok { border-color: rgba(78, 149, 106, 0.4); }
      .recon-chip--ok strong { color: var(--success); }
      .recon-chip--warn { border-color: rgba(220, 111, 49, 0.4); }
      .recon-chip--warn strong { color: var(--warning); }
      .sub-table-wrap { border: 1px solid var(--border-color); border-radius: 16px; }
      .dep-details { margin-top: 8px; text-align: left; background: var(--bg-elevated); border: 1px solid var(--border-color); border-radius: 14px; padding: 8px 12px; }
      .dep-details summary { cursor: pointer; font-size: 0.78rem; font-weight: 600; color: var(--text-secondary); }
      .dep-history-list { margin-top: 8px; display: flex; flex-direction: column; gap: 6px; }
      .dep-history-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 0.76rem; color: var(--text-secondary); padding-top: 6px; border-top: 1px solid var(--border-color); }
      .journal-grid { display: grid; grid-template-columns: 1fr 1fr auto; gap: 12px; align-items: end; background: var(--bg-elevated); border: 1px solid var(--border-color); border-radius: 18px; padding: 14px; }
      .journal-actions { display: flex; gap: 8px; }
      .erp-modal { width: 580px; max-width: 94vw; border-radius: 26px; padding: 24px; }
      .modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
      .form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
      .modal-foot { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
      @media (max-width: 900px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } .form-grid, .journal-grid { grid-template-columns: 1fr; } }
    `]
})
export class FixedAssetsComponent implements OnInit {
    private srv = inject(FixedAssetService);
    readonly isDemo = this.srv.isDemo;
    private toast = inject(ToastService);
    private accounting = inject(AccountingService);
    reconciliationDate = new Date().toISOString().split('T')[0];
    reconciliation = signal<AssetReconciliation | null>(null);
    loadingReconciliation = signal(false);
    readonly reconciliationLabels = { Posted: 'Muhasebeleşti', Draft: 'Taslak', Reversed: 'Ters kayıt', Missing: 'Fiş eksik' };

    reconciliationBadge(status: AssetReconciliation['rows'][number]['status']): string {
        switch (status) {
            case 'Posted': return 'badge-success';
            case 'Draft': return 'badge-warning';
            case 'Reversed': return 'badge-info';
            default: return 'badge-danger';
        }
    }

    loadReconciliation(): void {
        this.loadingReconciliation.set(true);
        this.reconciliation.set(null);
        this.srv.reconcile(this.reconciliationDate).subscribe({
            next: report => {
                this.reconciliation.set(report);
                this.loadingReconciliation.set(false);
            },
            error: err => {
                this.loadingReconciliation.set(false);
                this.toast.error('Mutabakat yüklenemedi', typeof err.error === 'string' ? err.error : 'Rapor tarihini kontrol edin.');
            }
        });
    }
    journalTarget = signal<{ assetId: string; period: number } | null>(null);
    accounts = signal<ChartOfAccountDto[]>([]);
    savingJournal = signal(false);
    expenseAccountId = '';
    accumulatedAccountId = '';

    openJournal(assetId: string, period: number): void {
        if (this.savingJournal()) return;
        this.expenseAccountId = '';
        this.accumulatedAccountId = '';
        this.journalTarget.set({ assetId, period });
        this.accounting.getChartOfAccounts(undefined, undefined, true).subscribe({
            next: accounts => this.accounts.set(accounts),
            error: () => this.toast.error('Muhasebe fişi', 'Hesap planı yüklenemedi.')
        });
    }

    saveJournal(target: { assetId: string; period: number }): void {
        this.savingJournal.set(true);
        this.srv.createDepreciationJournal(target.assetId, target.period, this.expenseAccountId, this.accumulatedAccountId).subscribe({
            next: journalEntryId => {
                this.savingJournal.set(false);
                this.journalTarget.set(null);
                this.assets.update(rows => rows.map(asset => asset.id === target.assetId ? {
                    ...asset, depreciationHistory: asset.depreciationHistory?.map(entry =>
                        entry.period === target.period ? { ...entry, journalEntryId } : entry)
                } : asset));
                this.toast.success('Muhasebe fişi', 'Amortisman fişi taslak olarak kaydedildi.');
            },
            error: err => {
                this.savingJournal.set(false);
                this.toast.error('Fiş kaydedilemedi', typeof err.error === 'string' ? err.error : 'Hesapları kontrol edin.');
            }
        });
    }

    assets = signal<FixedAsset[]>([]);
    showModal = signal(false);

    draft = { name: '', category: 'Makine & Teçhizat' as FixedAsset['category'], purchaseDate: new Date().toISOString().split('T')[0], purchaseCost: 250000, usefulLifeYears: 5, method: 'StraightLine' as DepreciationMethod, location: 'Merkez Depo' };

    readonly totalCost = computed(() => this.assets().reduce((s, a) => s + a.purchaseCost, 0));
    readonly totalDep = computed(() => this.assets().reduce((s, a) => s + a.accumulatedDepreciation, 0));
    readonly avgDepPct = computed(() => this.totalCost() > 0 ? Math.round((this.totalDep() / this.totalCost()) * 100) : 0);

    ngOnInit(): void {
        this.srv.getAll().subscribe({
            next: list => this.assets.set(list),
            error: () => this.toast.error('Sabit kıymetler', 'Kayıtlar yüklenemedi.')
        });
    }

    depreciate(a: FixedAsset): void {
        if (!this.srv.isDemo() && !a.nextDepreciationPeriod) {
            this.toast.info('Amortisman', 'Kaydedilebilecek tamamlanmış dönem bulunmuyor.');
            return;
        }
        this.srv.runAnnualDepreciation(a.id, a.nextDepreciationPeriod).subscribe({ next: updated => {
            if (updated) {
                this.assets.update(list => list.map(x => x.id === a.id ? updated : x));
                this.toast.success('Amortisman Ayrıldı', `${a.assetNo} net defter değeri güncellendi.`);
            }
        }, error: err => this.toast.error('Amortisman kaydedilemedi', typeof err.error === 'string' ? err.error : 'Dönem bilgilerini kontrol edin.') });
    }

    save(): void {
        if (!this.draft.name.trim() || this.draft.purchaseCost <= 0) {
            this.toast.warning('Eksik Bilgi', 'Sabit kıymet adı ve alış bedelini girin.');
            return;
        }
        this.srv.create({ ...this.draft, name: this.draft.name.trim() }).subscribe({ next: created => {
            this.assets.update(list => [created, ...list]);
            this.showModal.set(false);
            this.toast.success('Eklendi', `${created.assetNo} aktiflere kaydedildi.`);
        }, error: err => this.toast.error('Sabit kıymet kaydedilemedi', typeof err.error === 'string' ? err.error : 'Kart bilgilerini kontrol edin.') });
    }
}
