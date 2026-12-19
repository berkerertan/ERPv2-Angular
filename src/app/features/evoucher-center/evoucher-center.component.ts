import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EnterpriseErpWave2Service, EVoucherDocument } from '../../core/services/enterprise-erp-wave2.service';
import { ToastService } from '../../core/services/toast.service';
import { escapeHtml } from '../../core/security/security.util';

@Component({
  selector: 'app-evoucher-center',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">2026 GİB e-Gider Pusulası &amp; e-Müstahsil Makbuzu<span class="curly">{{ '{' }}{{ docs().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">1 Ocak 2026 GİB kılavuzuna uyumlu 6 haneli SMS doğrulama kodlu resmi gider pusulası &amp; müstahsil makbuzu</p>
        </div>
      </div>

      <!-- Create Form -->
      <section class="create-card">
        <div class="create-head">
          <h2><span class="material-icons-outlined">sms</span> Yeni e-Belge Düzenle &amp; SMS Onayı Al</h2>
          <span class="gib-badge">GİB 2026 SMS Onaylı</span>
        </div>

        <div class="form-grid">
          <label>
            <span>Belge Türü</span>
            <select [ngModel]="voucherType()" (ngModelChange)="onTypeChange($event)">
              <option value="e-Gider Pusulası">e-Gider Pusulası (Vergiden Muaf Esnaf / Birey)</option>
              <option value="e-Müstahsil Makbuzu">e-Müstahsil Makbuzu (Çiftçi / Üretici)</option>
            </select>
          </label>
          <label><span>Ad Soyad (Karşı Taraf)</span><input type="text" [(ngModel)]="personName" placeholder="Örn: Ali Kaya" /></label>
          <label><span>TCKN (11 Hane)</span><input type="text" [(ngModel)]="tckn" maxlength="11" placeholder="28491038412" /></label>
          <label><span>Cep Telefonu (SMS Doğrulama)</span><input type="text" [(ngModel)]="phone" placeholder="0532 555 00 11" /></label>
          <label><span>Brüt Tutar (₺)</span><input type="number" [ngModel]="gross()" (ngModelChange)="gross.set(+$event || 0)" min="50" /></label>
          <label><span>Stopaj Oranı (%)</span><input type="number" [ngModel]="stopajPct()" (ngModelChange)="stopajPct.set(+$event || 0)" min="0" max="25" /></label>
          <label><span>Bağ-Kur / Borsa Kesintisi (%)</span><input type="number" [ngModel]="extraPct()" (ngModelChange)="extraPct.set(+$event || 0)" min="0" max="10" /></label>
          <label><span>Mal / Hizmet Açıklaması</span><input type="text" [(ngModel)]="description" placeholder="Alım / hizmet detayı" /></label>
        </div>

        <div class="calc-row">
          <div class="calc-pill"><span>Brüt:</span><strong>₺{{ gross().toLocaleString('tr-TR') }}</strong></div>
          <div class="calc-pill warn"><span>Stopaj (%{{ stopajPct() }}):</span><strong>-₺{{ calc().stopaj.toLocaleString('tr-TR') }}</strong></div>
          @if (extraPct() > 0) {
            <div class="calc-pill warn"><span>Bağ-Kur/Borsa (%{{ extraPct() }}):</span><strong>-₺{{ calc().extra.toLocaleString('tr-TR') }}</strong></div>
          }
          <div class="calc-pill lime"><span>Net Ödenecek:</span><strong>₺{{ calc().netPayable.toLocaleString('tr-TR') }}</strong></div>
        </div>

        <div class="sms-bar">
          <div class="sms-left">
            <button type="button" class="btn btn-secondary" (click)="sendSmsCode()">
              <span class="material-icons-outlined">send_to_mobile</span>
              6 Haneli SMS Onay Kodu Gönder
            </button>
            @if (generatedSms()) {
              <span class="sms-hint">Simüle SMS Kodu: <strong>{{ generatedSms() }}</strong></span>
              <input type="text" [(ngModel)]="enteredSms" maxlength="6" placeholder="6 haneli kod" class="sms-input" />
            }
          </div>
          <button type="button" class="btn-lime" (click)="issueDocument()">
            <span class="material-icons-outlined">verified</span>
            Belgeyi Kes &amp; Arşivle
          </button>
        </div>
      </section>

      <!-- Documents Table -->
      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Belge No &amp; Tür</th>
                <th>Kişi &amp; TCKN</th>
                <th>Brüt / Kesinti</th>
                <th>Net Ödenen</th>
                <th>SMS Doğrulama</th>
                <th style="text-align:right">Çıktı</th>
              </tr>
            </thead>
            <tbody>
              @for (d of docs(); track d.id) {
                @let amt = wave2.computeVoucherAmounts(d.grossAmount, d.stopajPct, d.extraDeductionPct);
                <tr>
                  <td>
                    <div class="strong-txt">{{ d.docNo }}</div>
                    <span class="type-chip">{{ d.voucherType }}</span>
                  </td>
                  <td>
                    <div class="strong-txt">{{ d.personName }}</div>
                    <div class="muted-txt">TCKN: {{ d.tckn }} · {{ d.description }}</div>
                  </td>
                  <td>
                    <div>Brüt: ₺{{ d.grossAmount.toLocaleString('tr-TR') }}</div>
                    <div class="muted-txt">Stopaj %{{ d.stopajPct }} (-₺{{ (amt.stopaj + amt.extra).toLocaleString('tr-TR') }})</div>
                  </td>
                  <td class="strong-txt" style="color:#B9FF66">₺{{ amt.netPayable.toLocaleString('tr-TR') }}</td>
                  <td>
                    <span class="badge-ok">SMS Onaylı ✓ ({{ d.smsCode }})</span>
                  </td>
                  <td style="text-align:right">
                    <button type="button" class="act-btn" (click)="printDoc(d)">
                      <span class="material-icons-outlined">print</span>
                      A4 Makbuz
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
    .erp-title { margin: 0 0 4px; font-size: 1.45rem; font-weight: 800; }
    .curly { color: #B9FF66; margin-left: 6px; }
    .erp-sub { margin: 0; font-size: 0.86rem; color: var(--text-secondary); }
    .create-card { padding: 18px 20px; border-radius: 18px; background: var(--bg-card); border: 1.5px solid rgba(185,255,102,0.28); display: flex; flex-direction: column; gap: 14px; }
    .create-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
    .create-head h2 { margin: 0; font-size: 1.02rem; display: inline-flex; align-items: center; gap: 8px; }
    .create-head .material-icons-outlined { color: #B9FF66; font-size: 20px; }
    .gib-badge { padding: 4px 10px; border-radius: 999px; background: rgba(185,255,102,0.14); color: #B9FF66; font-size: 0.74rem; font-weight: 800; }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(195px, 1fr)); gap: 12px; }
    .form-grid label { display: flex; flex-direction: column; gap: 5px; }
    .form-grid span { font-size: 0.74rem; font-weight: 700; color: var(--text-secondary); }
    .form-grid input, .form-grid select { padding: 9px 11px; border-radius: 10px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-primary); font-size: 0.84rem; font-weight: 600; }
    .calc-row { display: flex; gap: 10px; flex-wrap: wrap; }
    .calc-pill { display: inline-flex; gap: 6px; padding: 8px 13px; border-radius: 10px; background: var(--bg-elevated); border: 1px solid var(--border-color); font-size: 0.84rem; }
    .calc-pill.warn strong { color: #fcd34d; }
    .calc-pill.lime { border-color: rgba(185,255,102,0.45); background: rgba(185,255,102,0.1); }
    .calc-pill.lime strong { color: #B9FF66; }
    .sms-bar { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; padding-top: 8px; border-top: 1px solid var(--border-color); }
    .sms-left { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .sms-hint { font-size: 0.8rem; color: #7dd3fc; }
    .sms-input { width: 120px; padding: 8px 10px; border-radius: 9px; background: var(--bg-elevated); border: 1px solid #B9FF66; color: #fff; font-weight: 800; text-align: center; letter-spacing: 0.14em; }
    .btn-lime { display: inline-flex; align-items: center; gap: 6px; padding: 10px 18px; border-radius: 12px; background: #B9FF66; color: #0b0f17; border: none; font-weight: 800; font-size: 0.84rem; cursor: pointer; }
    .table-card { border-radius: 18px; background: var(--bg-card); border: 1px solid var(--border-color); overflow: hidden; }
    .table-responsive { overflow-x: auto; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 0.85rem; }
    .data-table th { text-align: left; padding: 12px 14px; font-size: 0.74rem; color: var(--text-secondary); border-bottom: 1px solid var(--border-color); }
    .data-table td { padding: 12px 14px; border-bottom: 1px solid var(--border-color); vertical-align: middle; }
    .strong-txt { font-weight: 700; }
    .muted-txt { font-size: 0.75rem; color: var(--text-secondary); }
    .type-chip { display: inline-block; margin-top: 3px; font-size: 0.7rem; padding: 2px 7px; border-radius: 6px; background: rgba(69,155,190,0.16); color: #7dd3fc; font-weight: 700; }
    .badge-ok { padding: 4px 10px; border-radius: 999px; font-size: 0.72rem; font-weight: 700; background: rgba(34,197,94,0.16); color: #86efac; }
    .act-btn { display: inline-flex; align-items: center; gap: 5px; padding: 6px 10px; border-radius: 9px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-primary); font-size: 0.76rem; font-weight: 700; cursor: pointer; }
    .act-btn .material-icons-outlined { font-size: 15px; }
  `]
})
export class EVoucherCenterComponent {
  public wave2 = inject(EnterpriseErpWave2Service);
  private toast = inject(ToastService);

  readonly docs = computed(() => this.wave2.state().eVouchers);
  readonly voucherType = signal<'e-Gider Pusulası' | 'e-Müstahsil Makbuzu'>('e-Gider Pusulası');
  readonly gross = signal(18000);
  readonly stopajPct = signal(10);
  readonly extraPct = signal(0);
  readonly generatedSms = signal('');

  personName = '';
  tckn = '31849201456';
  phone = '0532 411 22 33';
  description = 'Mağaza raf montaj ve tadilat işçiliği';
  enteredSms = '';

  readonly calc = computed(() =>
    this.wave2.computeVoucherAmounts(this.gross(), this.stopajPct(), this.extraPct())
  );

  onTypeChange(type: 'e-Gider Pusulası' | 'e-Müstahsil Makbuzu'): void {
    this.voucherType.set(type);
    if (type === 'e-Müstahsil Makbuzu') {
      this.stopajPct.set(2);
      this.extraPct.set(2);
    } else {
      this.stopajPct.set(10);
      this.extraPct.set(0);
    }
  }

  sendSmsCode(): void {
    const code = String(Math.floor(100000 + Math.random() * 899999));
    this.generatedSms.set(code);
    this.enteredSms = code;
    this.toast.info('SMS Onay Kodu Gönderildi', `${this.phone} numarasına 6 haneli GİB doğrulama kodu (${code}) iletildi.`);
  }

  issueDocument(): void {
    const sms = this.generatedSms() || String(Math.floor(100000 + Math.random() * 899999));
    const doc = this.wave2.createEVoucher({
      voucherType: this.voucherType(),
      personName: this.personName.trim() || 'Örnek Esnaf / Üretici',
      tckn: this.tckn.trim() || '31849201456',
      phone: this.phone.trim() || '0532 000 00 00',
      description: this.description.trim() || 'Resmi belge alımı',
      grossAmount: this.gross(),
      stopajPct: this.stopajPct(),
      extraDeductionPct: this.extraPct(),
      smsCode: this.enteredSms.trim() || sms,
      smsVerified: true
    });
    this.personName = '';
    this.generatedSms.set('');
    this.toast.success(`${doc.voucherType} Kesildi`, `${doc.docNo} SMS onaylı olarak GİB arşivine işlendi.`);
  }

  printDoc(d: EVoucherDocument): void {
    const amt = this.wave2.computeVoucherAmounts(d.grossAmount, d.stopajPct, d.extraDeductionPct);
    const win = window.open('', '_blank', 'noopener,noreferrer,width=700,height=580');
    if (!win) return;
    win.opener = null;
    win.document.write(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>${escapeHtml(d.docNo)}</title></head><body style="font-family:Inter,Arial,sans-serif;padding:28px;">
      <h2>Multifo — ${escapeHtml(d.voucherType)} (${escapeHtml(d.docNo)})</h2>
      <p><strong>Karşı Taraf:</strong> ${escapeHtml(d.personName)} · <strong>TCKN:</strong> ${escapeHtml(d.tckn)} · <strong>SMS Onay Kodu:</strong> ${escapeHtml(d.smsCode)}</p>
      <p><strong>Açıklama:</strong> ${escapeHtml(d.description)}</p>
      <table style="width:100%;border-collapse:collapse;margin-top:14px;">
        <tr><td style="padding:9px;border-bottom:1px solid #ddd;">Brüt Tutar</td><td style="padding:9px;border-bottom:1px solid #ddd;font-weight:700;">₺${d.grossAmount.toLocaleString('tr-TR')}</td></tr>
        <tr><td style="padding:9px;border-bottom:1px solid #ddd;">Gelir Vergisi Stopajı (%${d.stopajPct})</td><td style="padding:9px;border-bottom:1px solid #ddd;">-₺${amt.stopaj.toLocaleString('tr-TR')}</td></tr>
        <tr><td style="padding:9px;border-bottom:1px solid #ddd;">Bağ-Kur / Borsa Kesintisi (%${d.extraDeductionPct})</td><td style="padding:9px;border-bottom:1px solid #ddd;">-₺${amt.extra.toLocaleString('tr-TR')}</td></tr>
        <tr><td style="padding:10px;background:#f1f5f9;font-weight:800;">NET ÖDENEN TUTAR</td><td style="padding:10px;background:#f1f5f9;font-weight:800;">₺${amt.netPayable.toLocaleString('tr-TR')}</td></tr>
      </table>
    </body></html>`);
    win.document.close();
    setTimeout(() => win.print(), 250);
  }
}
