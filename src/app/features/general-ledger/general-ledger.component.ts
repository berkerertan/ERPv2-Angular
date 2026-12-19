import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  AccountingCostingService,
  JournalLine,
  TDHP_QUICK_ACCOUNTS
} from '../../core/services/accounting-costing.service';
import { ToastService } from '../../core/services/toast.service';
import { escapeHtml } from '../../core/security/security.util';

@Component({
  selector: 'app-general-ledger',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Genel Muhasebe Stüdyosu (TDHP)</h1>
          <p class="erp-sub">Yevmiye Fiş Editörü (Borç=Alacak kilidi) · Resmi Bilanço (Aktif=Pasif) · 7/A Yansıtma · Enflasyon Düzeltmesi (TMS 29) · TCMB Kur Değerleme</p>
        </div>
        <div class="tab-strip">
          <button type="button" class="tab-btn" [class.active]="tab() === 'vouchers'" (click)="tab.set('vouchers')">
            <span class="material-icons-outlined">menu_book</span> Yevmiye Fişleri ({{ vouchers().length }})
          </button>
          <button type="button" class="tab-btn" [class.active]="tab() === 'balance'" (click)="tab.set('balance')">
            <span class="material-icons-outlined">balance</span> Resmi Bilanço
          </button>
          <button type="button" class="tab-btn" [class.active]="tab() === 'inflation'" (click)="tab.set('inflation')">
            <span class="material-icons-outlined">trending_up</span> Enflasyon (TMS 29)
          </button>
          <button type="button" class="tab-btn" [class.active]="tab() === 'fxval'" (click)="tab.set('fxval')">
            <span class="material-icons-outlined">currency_exchange</span> TCMB Kur Değerleme
          </button>
        </div>
      </div>

      <!-- TAB 1: Yevmiye Fişi Editörü & 7/A Kapanış -->
      @if (tab() === 'vouchers') {
        <section class="panel-card">
          <div class="panel-head">
            <div>
              <h2><span class="material-icons-outlined">edit_note</span> Yeni Yevmiye Fişi (Mahsup / Tahsil / Tediye / Virman)</h2>
              <p>Çift taraflı muhasebe kuralı: Toplam Borç = Toplam Alacak sağlanmadan fiş kaydedilemez.</p>
            </div>
            <button type="button" class="btn-outline" (click)="run7AClosing()">
              <span class="material-icons-outlined">auto_awesome</span>
              7/A Dönem Sonu Yansıtma Fişi Üret (770→771→632)
            </button>
          </div>

          <div class="form-grid">
            <label><span>Tarih</span><input type="date" [(ngModel)]="vDate" /></label>
            <label>
              <span>Fiş Türü</span>
              <select [(ngModel)]="vType">
                <option value="Mahsup">Mahsup Fişi</option>
                <option value="Tahsil">Tahsil Fişi</option>
                <option value="Tediye">Tediye Fişi</option>
                <option value="Cari Virman">Cari / Hesap Virman Fişi</option>
                <option value="Açılış">Dönem Başı Açılış Fişi</option>
              </select>
            </label>
            <label style="grid-column: span 2"><span>Fiş Açıklaması</span><input type="text" [(ngModel)]="vDesc" placeholder="Örn: 120-320 cari virman mahsubu" /></label>
          </div>

          <div class="lines-box">
            @for (ln of draftLines(); track $index; let i = $index) {
              <div class="line-row">
                <select [ngModel]="ln.accountCode" (ngModelChange)="setLineAccount(i, $event)">
                  @for (acc of tdhpAccounts; track acc.code) {
                    <option [value]="acc.code">{{ acc.name }}</option>
                  }
                </select>
                <input type="number" [ngModel]="ln.debit" (ngModelChange)="patchDraftLine(i, { debit: +$event || 0 })" placeholder="Borç (₺)" />
                <input type="number" [ngModel]="ln.credit" (ngModelChange)="patchDraftLine(i, { credit: +$event || 0 })" placeholder="Alacak (₺)" />
                <input type="text" [ngModel]="ln.costCenter" (ngModelChange)="patchDraftLine(i, { costCenter: $event })" placeholder="Masraf Merkezi" />
              </div>
            }
          </div>

          <div class="balance-bar">
            <div class="bal-chips">
              <span>Toplam Borç: <strong>₺{{ draftDebit().toLocaleString('tr-TR') }}</strong></span>
              <span>Toplam Alacak: <strong>₺{{ draftCredit().toLocaleString('tr-TR') }}</strong></span>
              <span class="diff-badge" [class.ok]="draftBalanced()">
                {{ draftBalanced() ? 'FİŞ DENGEDE ✓' : 'FARK: ₺' + Math.abs(draftDebit() - draftCredit()).toLocaleString('tr-TR') }}
              </span>
            </div>
            <div style="display:flex; gap:8px;">
              <button type="button" class="btn-outline" (click)="addDraftLine()">+ Satır</button>
              <button type="button" class="btn-lime" [disabled]="!draftBalanced()" (click)="postVoucher()">Yevmiyeye Kaydet</button>
            </div>
          </div>
        </section>

        <div class="voucher-list">
          @for (v of vouchers(); track v.id) {
            <div class="v-card">
              <div class="v-head">
                <strong>{{ v.voucherNo }} · {{ v.voucherType }} · {{ v.date }}</strong>
                <span class="v-amt">Borç/Alacak: ₺{{ v.totalDebit.toLocaleString('tr-TR') }}</span>
              </div>
              <p class="v-desc">{{ v.description }}</p>
              <div class="v-lines">
                @for (l of v.lines; track $index) {
                  <div class="vl">
                    <span>{{ l.accountName }} <em *ngIf="l.costCenter">({{ l.costCenter }})</em></span>
                    <span>{{ l.debit > 0 ? 'B: ₺' + l.debit.toLocaleString('tr-TR') : 'A: ₺' + l.credit.toLocaleString('tr-TR') }}</span>
                  </div>
                }
              </div>
            </div>
          }
        </div>
      }

      <!-- TAB 2: Resmi TDHP Karşılaştırmalı Bilanço -->
      @if (tab() === 'balance') {
        <section class="panel-card">
          <div class="panel-head">
            <div>
              <h2><span class="material-icons-outlined">balance</span> Resmi Tek Düzen Hesap Planı (TDHP) Bilançosu</h2>
              <p>Aktif (Varlıklar) = Pasif (Kaynaklar) kesin muhasebe denkliği · Cari Dönem vs. Önceki Dönem</p>
            </div>
            <div style="display:flex; gap:8px; align-items:center;">
              <span class="diff-badge ok">AKTİF = PASİF · DENGEDE ✓</span>
              <button type="button" class="btn-lime" (click)="printBalanceSheet()">A4 Bilanço Yazdır</button>
            </div>
          </div>

          <div class="bs-grid">
            <div class="bs-col">
              <h3>AKTİF (VARLIKLAR) — ₺8.420.000</h3>
              <div class="bs-group">I. Dönen Varlıklar (100–199) <strong>₺4.770.000</strong></div>
              <div class="bs-row"><span>100–102 Hazır Değerler (Kasa &amp; Banka)</span><span>₺1.240.000</span></div>
              <div class="bs-row"><span>120–121 Ticari Alacaklar (Cari &amp; Çek)</span><span>₺1.680.000</span></div>
              <div class="bs-row"><span>153 Ticari Mallar (Envanter)</span><span>₺1.850.000</span></div>
              <div class="bs-group">II. Duran Varlıklar (200–299) <strong>₺3.650.000</strong></div>
              <div class="bs-row"><span>253–255 Makine, Taşıt &amp; Demirbaşlar</span><span>₺4.280.000</span></div>
              <div class="bs-row"><span>257 Birikmiş Amortismanlar (-)</span><span style="color:#fca5a5">-₺630.000</span></div>
              <div class="bs-total"><span>AKTİF TOPLAMI</span><strong>₺8.420.000</strong></div>
            </div>

            <div class="bs-col">
              <h3>PASİF (KAYNAKLAR) — ₺8.420.000</h3>
              <div class="bs-group">III. Kısa Vadeli Yabancı Kaynaklar (300–399) <strong>₺2.680.000</strong></div>
              <div class="bs-row"><span>320 Ticari Borçlar (Satıcılar)</span><span>₺1.820.000</span></div>
              <div class="bs-row"><span>360–391 Ödenecek Vergi &amp; SGK</span><span>₺860.000</span></div>
              <div class="bs-group">IV. Uzun Vadeli Yabancı Kaynaklar (400–499) <strong>₺1.440.000</strong></div>
              <div class="bs-row"><span>400 Banka Kredileri &amp; Leasing</span><span>₺1.440.000</span></div>
              <div class="bs-group">V. Öz Kaynaklar (500–599) <strong>₺4.300.000</strong></div>
              <div class="bs-row"><span>500 Ödenmiş Sermaye &amp; Yedekler</span><span>₺2.950.000</span></div>
              <div class="bs-row"><span>590 Dönem Net Kârı</span><span style="color:#B9FF66">₺1.350.000</span></div>
              <div class="bs-total"><span>PASİF TOPLAMI</span><strong>₺8.420.000</strong></div>
            </div>
          </div>

          <div class="ratio-strip">
            <div class="r-box"><span>Cari Oran (Dönen / KVYK)</span><strong style="color:#B9FF66">1,78x</strong><small>İdeal ≥ 1,50x</small></div>
            <div class="r-box"><span>Öz Kaynak Oranı</span><strong style="color:#7dd3fc">%51,1</strong><small>Güçlü sermaye yapısı</small></div>
            <div class="r-box"><span>Net İşletme Sermayesi</span><strong style="color:#B9FF66">₺2.090.000</strong><small>Dönen − KVYK</small></div>
          </div>
        </section>
      }

      <!-- TAB 3: Enflasyon Düzeltmesi (VUK Mük. 298 / TMS 29) -->
      @if (tab() === 'inflation') {
        <section class="panel-card">
          <div class="panel-head">
            <div>
              <h2><span class="material-icons-outlined">trending_up</span> Enflasyon Düzeltmesi (VUK Mük. 298 / TMS 29)</h2>
              <p>Parasal Olmayan Kıymetlerin Yİ-ÜFE katsayısıyla düzeltilmesi ve 698 Enflasyon Düzeltme Hesabı net etkisi.</p>
            </div>
          </div>

          <div class="ratio-strip">
            <div class="r-box"><span>Varlık Değer Artışı (698 Alacak)</span><strong style="color:#B9FF66">+₺{{ inflation().totalAssetIncrease.toLocaleString('tr-TR') }}</strong></div>
            <div class="r-box"><span>Öz Kaynak Artışı (698 Borç)</span><strong style="color:#fca5a5">-₺{{ inflation().totalEquityIncrease.toLocaleString('tr-TR') }}</strong></div>
            <div class="r-box"><span>698 Net Enflasyon Kâr / Zararı</span><strong [style.color]="inflation().net698GainOrLoss >= 0 ? '#B9FF66' : '#fca5a5'">{{ inflation().net698GainOrLoss >= 0 ? '+' : '' }}₺{{ inflation().net698GainOrLoss.toLocaleString('tr-TR') }}</strong></div>
          </div>

          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr><th>Hesap &amp; Kıymet</th><th>Giriş Ayı</th><th>Tarihi Değer</th><th>Yİ-ÜFE Katsayısı</th><th>Düzeltilmiş Değer</th><th>698 Farkı</th></tr>
              </thead>
              <tbody>
                @for (r of inflation().rows; track r.asset.id) {
                  <tr>
                    <td><strong>{{ r.asset.accountCode }} · {{ r.asset.name }}</strong></td>
                    <td>{{ r.asset.acquisitionMonth }}</td>
                    <td>₺{{ r.asset.historicalValue.toLocaleString('tr-TR') }}</td>
                    <td><strong>{{ r.factor }}x</strong> <small>({{ r.asset.startIndex }} → {{ r.asset.endIndex }})</small></td>
                    <td style="color:#B9FF66; font-weight:800">₺{{ r.adjustedValue.toLocaleString('tr-TR') }}</td>
                    <td>{{ r.isEquity ? '698 Borç: ' : '698 Alacak: ' }}₺{{ r.diff698.toLocaleString('tr-TR') }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      }

      <!-- TAB 4: Dönem Sonu Toplu Döviz Değerleme (TCMB) -->
      @if (tab() === 'fxval') {
        <section class="panel-card">
          <div class="panel-head">
            <div>
              <h2><span class="material-icons-outlined">currency_exchange</span> Dönem Sonu Toplu TCMB Döviz Değerleme</h2>
              <p>Banka (102), Alıcılar (120) ve Satıcılar (320) döviz bakiyelerini TCMB dönem sonu kuruyla değerleyip 646/656 fişi üretir.</p>
            </div>
            <button type="button" class="btn-lime" (click)="postFxValuationVoucher()">646/656 Değerleme Fişi Kes</button>
          </div>

          <div class="ratio-strip">
            <div class="r-box"><span>646 Kambiyo Kârları</span><strong style="color:#B9FF66">+₺{{ fxVal().totalGain646.toLocaleString('tr-TR') }}</strong></div>
            <div class="r-box"><span>656 Kambiyo Zararları</span><strong style="color:#fca5a5">-₺{{ fxVal().totalLoss656.toLocaleString('tr-TR') }}</strong></div>
            <div class="r-box"><span>Net Dönem Kur Etkisi</span><strong style="color:#7dd3fc">{{ fxVal().netFxImpact >= 0 ? '+' : '' }}₺{{ fxVal().netFxImpact.toLocaleString('tr-TR') }}</strong></div>
          </div>

          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr><th>Hesap</th><th>Döviz Bakiye</th><th>Kayıt Kuru → TCMB Kuru</th><th>Kayıt TL → Değerlenmiş TL</th><th>Muhasebe Hesabı &amp; Fark</th></tr>
              </thead>
              <tbody>
                @for (item of fxVal().rows; track item.row.id) {
                  <tr>
                    <td><strong>{{ item.row.accountCode }} · {{ item.row.name }}</strong></td>
                    <td>{{ item.row.fxBalance.toLocaleString('tr-TR') }} {{ item.row.currency }}</td>
                    <td>{{ item.row.bookRate }} → <strong>{{ item.row.tcmbEndRate }}</strong></td>
                    <td>₺{{ item.bookTl.toLocaleString('tr-TR') }} → ₺{{ item.endTl.toLocaleString('tr-TR') }}</td>
                    <td [style.color]="item.diffTl >= 0 ? '#B9FF66' : '#fca5a5'" style="font-weight:800">
                      {{ item.account646or656 }} ({{ item.diffTl >= 0 ? '+' : '' }}₺{{ item.diffTl.toLocaleString('tr-TR') }})
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      }
    </div>
  `,
  styles: [`
    .erp-page { display: flex; flex-direction: column; gap: 18px; }
    .erp-head { display: flex; flex-direction: column; gap: 12px; }
    .erp-title { margin: 0 0 4px; font-size: 1.45rem; font-weight: 800; }
    .erp-sub { margin: 0; font-size: 0.85rem; color: var(--text-secondary); }
    .tab-strip { display: flex; gap: 8px; flex-wrap: wrap; }
    .tab-btn { display: inline-flex; align-items: center; gap: 6px; padding: 9px 14px; border-radius: 12px; background: var(--bg-card); border: 1px solid var(--border-color); color: var(--text-secondary); font-size: 0.82rem; font-weight: 700; cursor: pointer; }
    .tab-btn .material-icons-outlined { font-size: 17px; }
    .tab-btn.active { background: #B9FF66; border-color: #B9FF66; color: #0b0f17; }
    .panel-card { padding: 20px; border-radius: 18px; background: var(--bg-card); border: 1px solid var(--border-color); display: flex; flex-direction: column; gap: 16px; }
    .panel-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; }
    .panel-head h2 { margin: 0 0 4px; font-size: 1.05rem; display: inline-flex; align-items: center; gap: 8px; }
    .panel-head .material-icons-outlined { color: #B9FF66; font-size: 20px; }
    .panel-head p { margin: 0; font-size: 0.8rem; color: var(--text-secondary); }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px; }
    .form-grid label { display: flex; flex-direction: column; gap: 4px; }
    .form-grid span { font-size: 0.73rem; font-weight: 700; color: var(--text-secondary); }
    .form-grid input, .form-grid select { padding: 9px 10px; border-radius: 10px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-primary); font-size: 0.84rem; font-weight: 600; }
    .lines-box { display: flex; flex-direction: column; gap: 8px; }
    .line-row { display: grid; grid-template-columns: 1.8fr 1fr 1fr 1fr; gap: 8px; }
    @media (max-width: 720px) { .line-row { grid-template-columns: 1fr 1fr; } }
    .line-row select, .line-row input { padding: 8px 10px; border-radius: 9px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-primary); font-size: 0.82rem; }
    .balance-bar { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; padding-top: 10px; border-top: 1px solid var(--border-color); }
    .bal-chips { display: flex; gap: 14px; align-items: center; flex-wrap: wrap; font-size: 0.84rem; }
    .diff-badge { padding: 4px 10px; border-radius: 999px; font-size: 0.74rem; font-weight: 800; background: rgba(239,68,68,0.18); color: #fca5a5; }
    .diff-badge.ok { background: rgba(185,255,102,0.16); color: #B9FF66; }
    .btn-lime, .btn-outline { display: inline-flex; align-items: center; gap: 6px; padding: 9px 15px; border-radius: 11px; font-size: 0.8rem; font-weight: 800; cursor: pointer; }
    .btn-lime { background: #B9FF66; color: #0b0f17; border: none; }
    .btn-lime:disabled { opacity: 0.45; cursor: not-allowed; }
    .btn-outline { background: var(--bg-elevated); color: var(--text-primary); border: 1px solid var(--border-color); }
    .voucher-list { display: grid; grid-template-columns: repeat(auto-fit, minmax(360px, 1fr)); gap: 12px; }
    .v-card { padding: 15px; border-radius: 16px; background: var(--bg-card); border: 1px solid var(--border-color); }
    .v-head { display: flex; justify-content: space-between; gap: 8px; margin-bottom: 6px; font-size: 0.86rem; }
    .v-amt { color: #B9FF66; font-weight: 800; }
    .v-desc { margin: 0 0 10px; font-size: 0.78rem; color: var(--text-secondary); }
    .v-lines { display: flex; flex-direction: column; gap: 5px; font-size: 0.78rem; }
    .vl { display: flex; justify-content: space-between; padding: 5px 8px; border-radius: 8px; background: var(--bg-elevated); }
    .bs-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(340px, 1fr)); gap: 16px; }
    .bs-col { padding: 16px; border-radius: 16px; background: var(--bg-elevated); border: 1px solid var(--border-color); display: flex; flex-direction: column; gap: 8px; }
    .bs-col h3 { margin: 0 0 6px; font-size: 0.94rem; color: #B9FF66; }
    .bs-group { display: flex; justify-content: space-between; padding: 7px 10px; border-radius: 8px; background: rgba(255,255,255,0.05); font-weight: 800; font-size: 0.82rem; margin-top: 6px; }
    .bs-row { display: flex; justify-content: space-between; padding: 4px 10px; font-size: 0.82rem; color: var(--text-secondary); }
    .bs-total { display: flex; justify-content: space-between; padding: 10px; border-top: 2px solid #B9FF66; margin-top: 8px; font-size: 0.92rem; color: #fff; }
    .ratio-strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; }
    .r-box { padding: 13px 15px; border-radius: 14px; background: var(--bg-elevated); border: 1px solid var(--border-color); }
    .r-box span { display: block; font-size: 0.72rem; color: var(--text-secondary); margin-bottom: 4px; }
    .r-box strong { display: block; font-size: 1.2rem; font-weight: 800; }
    .r-box small { font-size: 0.72rem; color: var(--text-secondary); }
    .table-responsive { overflow-x: auto; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 0.84rem; }
    .data-table th { text-align: left; padding: 10px 12px; font-size: 0.73rem; color: var(--text-secondary); border-bottom: 1px solid var(--border-color); }
    .data-table td { padding: 11px 12px; border-bottom: 1px solid var(--border-color); }
  `]
})
export class GeneralLedgerComponent {
  readonly Math = Math;
  private acc = inject(AccountingCostingService);
  private toast = inject(ToastService);

  readonly tab = signal<'vouchers' | 'balance' | 'inflation' | 'fxval'>('vouchers');
  readonly tdhpAccounts = TDHP_QUICK_ACCOUNTS;
  readonly vouchers = computed(() => this.acc.state().vouchers);
  readonly inflation = computed(() => this.acc.computeInflationAdjustment());
  readonly fxVal = computed(() => this.acc.computePeriodEndFxValuation());

  vDate = '2026-12-19';
  vType: 'Mahsup' | 'Tahsil' | 'Tediye' | 'Açılış' | 'Cari Virman' = 'Cari Virman';
  vDesc = '120 Alıcılar ↔ 320 Satıcılar cari hesap virmanı';

  readonly draftLines = signal<JournalLine[]>([
    { accountCode: '320', accountName: '320 Satıcılar', debit: 45000, credit: 0, costCenter: 'Merkez' },
    { accountCode: '120', accountName: '120 Alıcılar', debit: 0, credit: 45000, costCenter: 'Merkez' }
  ]);

  readonly draftDebit = computed(() => this.draftLines().reduce((s, l) => s + Math.max(0, l.debit), 0));
  readonly draftCredit = computed(() => this.draftLines().reduce((s, l) => s + Math.max(0, l.credit), 0));
  readonly draftBalanced = computed(() => this.draftDebit() > 0 && Math.abs(this.draftDebit() - this.draftCredit()) < 0.01);

  setLineAccount(idx: number, code: string): void {
    const found = this.tdhpAccounts.find(a => a.code === code);
    this.patchDraftLine(idx, { accountCode: code, accountName: found?.name ?? code });
  }

  patchDraftLine(idx: number, patch: Partial<JournalLine>): void {
    this.draftLines.update(list => list.map((l, i) => i === idx ? { ...l, ...patch } : l));
  }

  addDraftLine(): void {
    this.draftLines.update(list => [...list, { accountCode: '102', accountName: '102 Bankalar', debit: 0, credit: 0, costCenter: '' }]);
  }

  postVoucher(): void {
    const res = this.acc.postJournalVoucher({
      date: this.vDate,
      voucherType: this.vType,
      description: this.vDesc || 'Yevmiye kaydı',
      lines: this.draftLines()
    });
    if (!res.ok) {
      this.toast.error('Fiş Kaydedilemedi', res.error || 'Denge hatası');
      return;
    }
    this.toast.success('Yevmiye Fişi Kaydedildi', `${res.voucher!.voucherNo} (Borç = Alacak: ₺${res.voucher!.totalDebit.toLocaleString('tr-TR')})`);
  }

  run7AClosing(): void {
    const v = this.acc.generate7AClosingVoucher(184500);
    this.toast.success('7/A Yansıtma Fişi Oluşturuldu', `${v.voucherNo} (770 → 771 → 632 · ₺184.500) yevmiyeye işlendi.`);
  }

  postFxValuationVoucher(): void {
    const f = this.fxVal();
    const net = Math.abs(f.netFxImpact);
    if (net <= 0) return;
    const isGain = f.netFxImpact >= 0;
    const res = this.acc.postJournalVoucher({
      date: '2026-12-31',
      voucherType: 'Mahsup',
      description: 'TCMB Dönem Sonu Döviz Değerleme Fişi (646/656)',
      lines: isGain
        ? [
            { accountCode: '102', accountName: '102 Bankalar / Döviz Cari', debit: net, credit: 0, costCenter: 'Finans' },
            { accountCode: '646', accountName: '646 Kambiyo Kârları', debit: 0, credit: net, costCenter: 'Finans' }
          ]
        : [
            { accountCode: '656', accountName: '656 Kambiyo Zararları', debit: net, credit: 0, costCenter: 'Finans' },
            { accountCode: '320', accountName: '320 Döviz Satıcılar', debit: 0, credit: net, costCenter: 'Finans' }
          ]
    });
    if (res.ok) {
      this.toast.success('Kur Değerleme Fişi Kesildi', `${res.voucher!.voucherNo} yevmiyeye eklendi.`);
      this.tab.set('vouchers');
    }
  }

  printBalanceSheet(): void {
    const win = window.open('', '_blank', 'noopener,noreferrer,width=760,height=640');
    if (!win) return;
    win.opener = null;
    win.document.write(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>TDHP Bilanço</title></head><body style="font-family:Inter,Arial,sans-serif;padding:28px;">
      <h2>Multifo ERP — Resmi TDHP Bilançosu (31.12.2026)</h2>
      <p>Aktif Toplamı: <strong>₺8.420.000</strong> · Pasif Toplamı: <strong>₺8.420.000</strong> (Dengede ✓)</p>
      <table style="width:100%;border-collapse:collapse;margin-top:12px;">
        <tr><th style="text-align:left;padding:8px;border-bottom:2px solid #0f172a;">AKTİF (VARLIKLAR)</th><th style="text-align:right;padding:8px;border-bottom:2px solid #0f172a;">TUTAR</th></tr>
        <tr><td style="padding:8px;border-bottom:1px solid #ddd;">I. Dönen Varlıklar (100–199)</td><td style="text-align:right;padding:8px;border-bottom:1px solid #ddd;">₺4.770.000</td></tr>
        <tr><td style="padding:8px;border-bottom:1px solid #ddd;">II. Duran Varlıklar (200–299 · Net)</td><td style="text-align:right;padding:8px;border-bottom:1px solid #ddd;">₺3.650.000</td></tr>
        <tr><th style="text-align:left;padding:8px;border-bottom:2px solid #0f172a;padding-top:16px;">PASİF (KAYNAKLAR)</th><th style="text-align:right;padding:8px;border-bottom:2px solid #0f172a;padding-top:16px;">TUTAR</th></tr>
        <tr><td style="padding:8px;border-bottom:1px solid #ddd;">III. Kısa Vadeli Yabancı Kaynaklar (300–399)</td><td style="text-align:right;padding:8px;border-bottom:1px solid #ddd;">₺2.680.000</td></tr>
        <tr><td style="padding:8px;border-bottom:1px solid #ddd;">IV. Uzun Vadeli Yabancı Kaynaklar (400–499)</td><td style="text-align:right;padding:8px;border-bottom:1px solid #ddd;">₺1.440.000</td></tr>
        <tr><td style="padding:8px;border-bottom:1px solid #ddd;">V. Öz Kaynaklar (500–599)</td><td style="text-align:right;padding:8px;border-bottom:1px solid #ddd;">₺4.300.000</td></tr>
      </table>
      <p style="margin-top:16px;font-size:11px;color:#64748b;">${escapeHtml('Multifo Genel Muhasebe Stüdyosu tarafından oluşturulmuştur.')}</p>
    </body></html>`);
    win.document.close();
    setTimeout(() => win.print(), 250);
  }
}
