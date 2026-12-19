import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CompetitorErpService } from '../../core/services/competitor-erp.service';
import { ToastService } from '../../core/services/toast.service';
import { buildSafeCsv } from '../../core/security/security.util';

@Component({
  selector: 'app-smmm-portal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Mali Müşavir (SMMM) Portalı, KDV-1 &amp; e-Defter</h1>
          <p class="erp-sub">Ayın 26’sında sürpriz KDV yaşamayın · Luca / Zirve / Mikro / Logo uyumlu SMMM paketi ve e-Defter berat takibi</p>
        </div>
        <div class="erp-actions">
          <button type="button" class="btn btn-secondary" (click)="copySmmmSummary()">
            <span class="material-icons-outlined">content_copy</span>
            <span>Müşavire Özet Kopyala</span>
          </button>
          <button type="button" class="btn btn-primary" (click)="downloadSmmmPack()">
            <span class="material-icons-outlined">download</span>
            <span>Luca / Zirve CSV Paketi İndir</span>
          </button>
        </div>
      </div>

      <!-- KDV-1 Pre-Declaration Simulator -->
      <section class="kdv-card">
        <div class="kdv-head">
          <h2><span class="material-icons-outlined">calculate</span> KDV-1 Ön Beyanname Tahmin Motoru (Aralık 2026)</h2>
          <span class="kdv-pill" [class.carry]="kdvCalc().nextCarryover > 0">
            {{ kdvCalc().netPayable > 0 ? 'Ödenecek KDV Çıkıyor' : 'Sonraki Döneme Devreden KDV' }}
          </span>
        </div>
        <div class="form-grid">
          <label><span>%20 Satış Matrahı (₺)</span><input type="number" [ngModel]="sales20()" (ngModelChange)="sales20.set(+$event || 0)" /></label>
          <label><span>%10 Satış Matrahı (₺)</span><input type="number" [ngModel]="sales10()" (ngModelChange)="sales10.set(+$event || 0)" /></label>
          <label><span>İndirilecek Alış+Masraf KDV (₺)</span><input type="number" [ngModel]="deductibleVat()" (ngModelChange)="deductibleVat.set(+$event || 0)" /></label>
          <label><span>Önceki Dönemden Devreden KDV (₺)</span><input type="number" [ngModel]="prevCarryover()" (ngModelChange)="prevCarryover.set(+$event || 0)" /></label>
        </div>
        <div class="kpi-strip">
          <div class="kpi-box" style="--accent: #459bbe">
            <span class="kpi-lbl">Hesaplanan Satış KDV</span>
            <strong class="kpi-num">₺{{ kdvCalc().calcVat.toLocaleString('tr-TR') }}</strong>
          </div>
          <div class="kpi-box" style="--accent: #a855f7">
            <span class="kpi-lbl">Toplam İndirilecek KDV</span>
            <strong class="kpi-num">₺{{ kdvCalc().totalDeductible.toLocaleString('tr-TR') }}</strong>
          </div>
          <div class="kpi-box" [style.--accent]="kdvCalc().netPayable > 0 ? '#ef4444' : '#B9FF66'">
            <span class="kpi-lbl">Ayın 28'inde Ödenecek Tahmini KDV</span>
            <strong class="kpi-num" [style.color]="kdvCalc().netPayable > 0 ? '#f87171' : '#B9FF66'">
              ₺{{ kdvCalc().netPayable.toLocaleString('tr-TR') }}
            </strong>
          </div>
          <div class="kpi-box" style="--accent: #B9FF66">
            <span class="kpi-lbl">Sonraki Aya Devreden KDV</span>
            <strong class="kpi-num">₺{{ kdvCalc().nextCarryover.toLocaleString('tr-TR') }}</strong>
          </div>
        </div>
      </section>

      <div class="split-2">
        <!-- e-Defter Berat Status -->
        <section class="panel-card">
          <h2><span class="material-icons-outlined">menu_book</span> e-Defter Yevmiye &amp; Kebir Beratları</h2>
          <div class="berat-list">
            @for (b of state().eLedgerBerats; track b.id) {
              <div class="berat-row">
                <div>
                  <strong>{{ b.period }} — {{ b.ledgerType }}</strong>
                  <div class="muted-txt">{{ b.voucherCount }} yevmiye fişi · GİB Son Gün: {{ b.dueDate }}</div>
                </div>
                <div class="berat-right">
                  <span class="badge" [class.ok]="b.status === 'GİB Yüklendi'" [class.mid]="b.status === 'SMMM Onayında'">{{ b.status }}</span>
                  @if (b.status !== 'GİB Yüklendi') {
                    <button type="button" class="mini-btn" (click)="advanceBerat(b.id)">İlerlet →</button>
                  }
                </div>
              </div>
            }
          </div>
        </section>

        <!-- SMMM Monthly Evrak Checklist -->
        <section class="panel-card">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <h2><span class="material-icons-outlined">fact_check</span> Aylık SMMM Evrak Teslim Kontrolü</h2>
            <span class="prog-chip">{{ doneCount() }} / {{ state().smmmChecklist.length }} Tamam</span>
          </div>
          <div class="chk-list">
            @for (item of state().smmmChecklist; track item.id) {
              <div class="chk-row" [class.done]="item.done" (click)="toggleCheck(item.id)">
                <span class="material-icons-outlined chk-ic">{{ item.done ? 'check_circle' : 'radio_button_unchecked' }}</span>
                <div>
                  <strong>{{ item.title }}</strong>
                  <div class="muted-txt">{{ item.detail }}</div>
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
    .erp-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 14px; flex-wrap: wrap; }
    .erp-title { margin: 0 0 4px; font-size: 1.45rem; font-weight: 800; }
    .erp-sub { margin: 0; font-size: 0.86rem; color: var(--text-secondary); }
    .erp-actions { display: flex; gap: 8px; flex-wrap: wrap; }
    .kdv-card, .panel-card { padding: 20px; border-radius: 18px; background: var(--bg-card); border: 1px solid var(--border-color); display: flex; flex-direction: column; gap: 15px; }
    .kdv-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
    .kdv-card h2, .panel-card h2 { margin: 0; font-size: 1.04rem; display: inline-flex; align-items: center; gap: 8px; }
    .kdv-card .material-icons-outlined, .panel-card h2 .material-icons-outlined { color: #B9FF66; font-size: 20px; }
    .kdv-pill { padding: 4px 11px; border-radius: 999px; background: rgba(239,68,68,0.16); color: #fca5a5; font-size: 0.74rem; font-weight: 700; }
    .kdv-pill.carry { background: rgba(185,255,102,0.16); color: #B9FF66; }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; }
    .form-grid label { display: flex; flex-direction: column; gap: 5px; }
    .form-grid span { font-size: 0.74rem; font-weight: 700; color: var(--text-secondary); }
    .form-grid input { padding: 9px 11px; border-radius: 10px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-primary); font-size: 0.88rem; font-weight: 700; }
    .kpi-strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; }
    .kpi-box { padding: 13px 15px; border-radius: 14px; background: var(--bg-elevated); border: 1px solid var(--border-color); border-left: 3px solid var(--accent, #B9FF66); }
    .kpi-lbl { display: block; font-size: 0.72rem; color: var(--text-secondary); margin-bottom: 4px; }
    .kpi-num { font-size: 1.22rem; font-weight: 800; }
    .split-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(380px, 1fr)); gap: 18px; }
    .berat-list, .chk-list { display: flex; flex-direction: column; gap: 10px; }
    .berat-row { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 12px 14px; border-radius: 14px; background: var(--bg-elevated); border: 1px solid var(--border-color); }
    .muted-txt { font-size: 0.75rem; color: var(--text-secondary); margin-top: 2px; }
    .berat-right { display: flex; align-items: center; gap: 8px; }
    .badge { padding: 4px 10px; border-radius: 999px; font-size: 0.72rem; font-weight: 700; background: rgba(245,158,11,0.16); color: #fcd34d; }
    .badge.mid { background: rgba(69,155,190,0.18); color: #7dd3fc; }
    .badge.ok { background: rgba(34,197,94,0.16); color: #86efac; }
    .mini-btn { padding: 6px 10px; border-radius: 8px; background: #B9FF66; color: #0b0f17; border: none; font-weight: 800; font-size: 0.74rem; cursor: pointer; }
    .prog-chip { padding: 4px 10px; border-radius: 999px; background: rgba(185,255,102,0.14); color: #B9FF66; font-size: 0.74rem; font-weight: 700; }
    .chk-row { display: flex; gap: 10px; align-items: flex-start; padding: 11px 13px; border-radius: 13px; background: var(--bg-elevated); border: 1px solid var(--border-color); cursor: pointer; }
    .chk-row.done { border-color: rgba(185,255,102,0.35); background: rgba(185,255,102,0.06); }
    .chk-ic { font-size: 20px; color: var(--text-secondary); margin-top: 1px; }
    .chk-row.done .chk-ic { color: #B9FF66; }
  `]
})
export class SmmmPortalComponent {
  private erp = inject(CompetitorErpService);
  private toast = inject(ToastService);

  readonly state = this.erp.state;
  readonly sales20 = signal(1180000);
  readonly sales10 = signal(240000);
  readonly deductibleVat = signal(196000);
  readonly prevCarryover = signal(14500);

  readonly kdvCalc = computed(() => {
    const calcVat = Math.round(this.sales20() * 0.2 + this.sales10() * 0.1);
    const totalDeductible = Math.round(this.deductibleVat() + this.prevCarryover());
    const diff = calcVat - totalDeductible;
    return {
      calcVat,
      totalDeductible,
      netPayable: diff > 0 ? diff : 0,
      nextCarryover: diff < 0 ? Math.abs(diff) : 0
    };
  });

  readonly doneCount = computed(() => this.state().smmmChecklist.filter(c => c.done).length);

  toggleCheck(id: string): void {
    this.erp.toggleSmmmCheck(id);
  }

  advanceBerat(id: string): void {
    this.erp.advanceBeratStatus(id);
    this.toast.success('e-Defter Beratı Güncellendi', 'Durum bir sonraki onay aşamasına geçirildi.');
  }

  copySmmmSummary(): void {
    const k = this.kdvCalc();
    const msg = `Multifo Aralık 2026 SMMM Ön Özeti — Hesaplanan KDV: ₺${k.calcVat.toLocaleString('tr-TR')}, İndirilecek+Devir: ₺${k.totalDeductible.toLocaleString('tr-TR')}, Tahmini Ödenecek KDV: ₺${k.netPayable.toLocaleString('tr-TR')}. Evrak Hazırlık: ${this.doneCount()}/${this.state().smmmChecklist.length}.`;
    if (navigator?.clipboard?.writeText) navigator.clipboard.writeText(msg).catch(() => {});
    this.toast.success('SMMM Özeti Kopyalandı', 'Mali müşavirinize WhatsApp/e-posta ile gönderebilirsiniz.');
  }

  downloadSmmmPack(): void {
    const k = this.kdvCalc();
    const csv = buildSafeCsv(
      ['Kalem', 'Dönem', 'Tutar / Durum'],
      [
        ['Hesaplanan KDV (%20 + %10)', '2026-12', k.calcVat],
        ['Toplam İndirilecek KDV', '2026-12', k.totalDeductible],
        ['Tahmini Ödenecek KDV', '2026-12', k.netPayable],
        ['Devreden KDV', '2026-12', k.nextCarryover],
        ...this.state().eLedgerBerats.map(b => [`e-Defter ${b.period}`, b.dueDate, `${b.status} (${b.voucherCount} fiş)`])
      ]
    );
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'multifo-smmm-luca-zirve-2026-12.csv';
    a.click();
    URL.revokeObjectURL(url);
    this.toast.success('SMMM Paketi İndirildi', 'Luca / Zirve / Mikro aktarım CSV dosyası hazır.');
  }
}
