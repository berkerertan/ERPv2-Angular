import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EnterpriseKatmanService, OfflineQueueItem, UblInvoiceDraft } from '../../core/services/enterprise-katman.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-gib-hardware-bridge',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="ghb-shell">
      <div class="ghb-head">
        <div>
          <h1>GİB UBL-TR 1.2 XML, Donanım Köprüsü (ZPL / ESC-POS) &amp; Offline Kuyruk</h1>
          <p>Şematron doğrulamalı gerçek UBL-TR 1.2 e-Fatura XML üretimi, Zebra ZPL-II / Termal ESC-POS komutları ve idempotency korumalı PWA offline senkronizasyonu.</p>
        </div>
        <div class="status-pills">
          <span class="status-pill ok">
            <span class="material-icons-outlined">wifi</span>
            Ağ: {{ isOnline() ? 'Çevrimiçi' : 'Çevrimdışı' }}
          </span>
          <span class="status-pill" [class.ok]="pendingCount() === 0" [class.warn]="pendingCount() > 0">
            <span class="material-icons-outlined">sync</span>
            Offline Kuyruk: {{ pendingCount() }} Bekliyor
          </span>
        </div>
      </div>

      <!-- Mode Tabs -->
      <div class="mode-tabs">
        <button type="button" [class.active]="tab() === 'ubl'" (click)="tab.set('ubl')">
          <span class="material-icons-outlined">code</span> GİB UBL-TR 1.2 XML &amp; Şematron
        </button>
        <button type="button" [class.active]="tab() === 'hardware'" (click)="tab.set('hardware')">
          <span class="material-icons-outlined">print</span> ZPL-II Etiket &amp; ESC/POS ÖKC Köprüsü
        </button>
        <button type="button" [class.active]="tab() === 'offline'" (click)="tab.set('offline')">
          <span class="material-icons-outlined">cloud_sync</span> Offline-First PWA Kuyruğu ({{ pendingCount() }})
        </button>
      </div>

      <!-- TAB 1: GİB UBL-TR 1.2 XML -->
      @if (tab() === 'ubl') {
        <div class="two-col">
          <section class="panel">
            <h2><span class="material-icons-outlined">receipt_long</span> UBL-TR 1.2 Fatura Parametreleri</h2>
            <div class="form-grid">
              <label><span>Fatura No (16 Hane)</span><input type="text" [(ngModel)]="draft.invoiceNo" (ngModelChange)="refreshUbl()" /></label>
              <label><span>Tarih</span><input type="date" [(ngModel)]="draft.issueDate" (ngModelChange)="refreshUbl()" /></label>
              <label>
                <span>GİB Senaryo</span>
                <select [(ngModel)]="draft.profileId" (ngModelChange)="refreshUbl()">
                  <option value="TICARIFATURA">TICARIFATURA</option>
                  <option value="TEMELFATURA">TEMELFATURA</option>
                  <option value="EARSIVFATURA">EARSIVFATURA</option>
                  <option value="IHRACAT">IHRACAT</option>
                </select>
              </label>
              <label>
                <span>Fatura Tipi</span>
                <select [(ngModel)]="draft.invoiceTypeCode" (ngModelChange)="refreshUbl()">
                  <option value="SATIS">SATIS</option>
                  <option value="IADE">IADE</option>
                  <option value="TEVKIFAT">TEVKIFAT</option>
                  <option value="ISTISNA">ISTISNA</option>
                </select>
              </label>
              <label><span>Gönderici VKN</span><input type="text" [(ngModel)]="draft.supplierVkn" (ngModelChange)="refreshUbl()" /></label>
              <label><span>Alıcı VKN / TCKN</span><input type="text" [(ngModel)]="draft.customerVkn" (ngModelChange)="refreshUbl()" /></label>
              <label class="span2"><span>Alıcı Unvan</span><input type="text" [(ngModel)]="draft.customerName" (ngModelChange)="refreshUbl()" /></label>
              <label class="span2"><span>Mal / Hizmet Açıklaması</span><input type="text" [(ngModel)]="draft.lineName" (ngModelChange)="refreshUbl()" /></label>
              <label><span>Miktar</span><input type="number" [(ngModel)]="draft.quantity" (ngModelChange)="refreshUbl()" /></label>
              <label><span>Birim Fiyat</span><input type="number" [(ngModel)]="draft.unitPrice" (ngModelChange)="refreshUbl()" /></label>
              <label><span>KDV %</span><input type="number" [(ngModel)]="draft.vatRate" (ngModelChange)="refreshUbl()" /></label>
              <label>
                <span>Para Birimi</span>
                <select [(ngModel)]="draft.currency" (ngModelChange)="refreshUbl()">
                  <option value="TRY">TRY</option><option value="USD">USD</option><option value="EUR">EUR</option>
                </select>
              </label>
            </div>

            <div class="sch-list">
              <div class="sch-head">
                <strong>Şematron Ön Doğrulama ({{ passedChecks() }}/{{ checks().length }})</strong>
              </div>
              @for (c of checks(); track c.code) {
                <div class="sch-row" [class.fail]="!c.passed">
                  <span class="material-icons-outlined">{{ c.passed ? 'check_circle' : 'error' }}</span>
                  <div>
                    <strong>{{ c.code }} · {{ c.rule }}</strong>
                    <div class="sub">{{ c.detail }}</div>
                  </div>
                </div>
              }
            </div>
          </section>

          <section class="panel">
            <div class="panel-head">
              <h2><span class="material-icons-outlined">description</span> Canlı UBL-TR 1.2 XML Çıktısı</h2>
              <div style="display:flex;gap:8px;">
                <button type="button" class="btn-sec" (click)="copyText(ublXml(), 'UBL-TR XML')">Kopyala</button>
                <button type="button" class="btn-lime" (click)="downloadXml()">
                  <span class="material-icons-outlined">download</span> .XML İndir
                </button>
              </div>
            </div>
            <pre class="code-box">{{ ublXml() }}</pre>
          </section>
        </div>
      }

      <!-- TAB 2: ZPL-II & ESC/POS HARDWARE BRIDGE -->
      @if (tab() === 'hardware') {
        <div class="two-col">
          <section class="panel">
            <div class="panel-head">
              <h2><span class="material-icons-outlined">qr_code_2</span> Zebra / Argox ZPL-II Barkod Etiketi</h2>
              <button type="button" class="btn-lime" (click)="downloadZpl()">
                <span class="material-icons-outlined">download</span> .ZPL İndir
              </button>
            </div>
            <div class="form-grid" style="margin-bottom:12px;">
              <label><span>SKU / Barkod</span><input type="text" [(ngModel)]="zplSku" (ngModelChange)="refreshHardware()" /></label>
              <label><span>3D Raf Adresi</span><input type="text" [(ngModel)]="zplShelf" (ngModelChange)="refreshHardware()" /></label>
              <label class="span2"><span>Ürün Adı</span><input type="text" [(ngModel)]="zplName" (ngModelChange)="refreshHardware()" /></label>
              <label><span>Etiket Fiyatı (₺)</span><input type="number" [(ngModel)]="zplPrice" (ngModelChange)="refreshHardware()" /></label>
              <label><span>Yerel Ajan Adresi</span><input type="text" value="ws://127.0.0.1:9100/multifo-bridge" readonly /></label>
            </div>
            <pre class="code-box">{{ zplCode() }}</pre>
          </section>

          <section class="panel">
            <div class="panel-head">
              <h2><span class="material-icons-outlined">point_of_sale</span> ESC/POS Termal Fiş &amp; Yeni Nesil ÖKC (GMP3)</h2>
              <button type="button" class="btn-sec" (click)="copyText(escPosCode(), 'ESC/POS Fiş')">Komutu Kopyala</button>
            </div>
            <p class="sub" style="margin:0 0 12px;">
              Tarayıcı güvenlik sınırları nedeniyle fiziki USB/COM yazıcı ve Beko/Ingenico/Hugin ÖKC cihazları yerel <code>Multifo Device Bridge</code> servisi üzerinden sessiz baskı alır.
            </p>
            <pre class="code-box receipt">{{ escPosCode() }}</pre>
          </section>
        </div>
      }

      <!-- TAB 3: OFFLINE-FIRST QUEUE -->
      @if (tab() === 'offline') {
        <section class="panel">
          <div class="panel-head">
            <h2><span class="material-icons-outlined">cloud_sync</span> Offline-First Saha &amp; POS İşlem Kuyruğu (Idempotency)</h2>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn-sec" (click)="simulateOfflineSale()">+ Örnek Offline POS Satışı Ekle</button>
              <button type="button" class="btn-lime" (click)="syncAll()" [disabled]="pendingCount() === 0">
                <span class="material-icons-outlined">sync</span> Bekleyenleri Senkronize Et ({{ pendingCount() }})
              </button>
            </div>
          </div>

          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Idempotency Key</th>
                  <th>Kaynak</th>
                  <th>İşlem Özeti</th>
                  <th class="num">Tutar</th>
                  <th>Zaman</th>
                  <th>Durum</th>
                </tr>
              </thead>
              <tbody>
                @for (item of svc.state().offlineQueue; track item.id) {
                  <tr>
                    <td><code>{{ item.idempotencyKey }}</code></td>
                    <td><span class="pill">{{ item.source }}</span></td>
                    <td>{{ item.summary }}</td>
                    <td class="num">{{ item.amountTry > 0 ? ('₺' + item.amountTry.toLocaleString('tr-TR')) : '—' }}</td>
                    <td class="sub">{{ item.createdAt }}</td>
                    <td>
                      <span class="badge" [class.ok]="item.status === 'Senkronize'" [class.warn]="item.status === 'Bekliyor'">
                        {{ item.status }}
                      </span>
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
    .ghb-shell { display:flex; flex-direction:column; gap:16px; }
    .ghb-head { display:flex; justify-content:space-between; align-items:flex-end; gap:12px; flex-wrap:wrap; }
    .ghb-head h1 { margin:0; font-size:1.3rem; color:var(--text-primary); }
    .ghb-head p { margin:4px 0 0; font-size:0.83rem; color:var(--text-secondary); }
    .status-pills { display:flex; gap:8px; flex-wrap:wrap; }
    .status-pill { display:inline-flex; align-items:center; gap:6px; padding:6px 12px; border-radius:999px; font-size:0.78rem; font-weight:700; border:1px solid var(--border-color); background:var(--bg-elevated); }
    .status-pill.ok { color:var(--accent-text); border-color:var(--border-light); }
    .status-pill.warn { color:var(--tone-warn-fg); border-color:var(--tone-warn-border); }
    .status-pill .material-icons-outlined { font-size:16px; }

    .mode-tabs { display:flex; gap:8px; flex-wrap:wrap; }
    .mode-tabs button { display:inline-flex; align-items:center; gap:7px; padding:9px 15px; border-radius:999px; border:1px solid var(--border-color); background:var(--bg-card); color:var(--text-secondary); font-size:0.8rem; font-weight:600; cursor:pointer; }
    .mode-tabs button.active { background:#B9FF66; color:#0B1218; border-color:#B9FF66; }
    .mode-tabs .material-icons-outlined { font-size:18px; }

    .two-col { display:grid; grid-template-columns:1fr 1fr; gap:16px; }
    @media (max-width: 1024px) { .two-col { grid-template-columns:1fr; } }

    .panel { background:var(--bg-card); border:1px solid var(--border-color); border-radius:20px; padding:18px; }
    .panel-head { display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:12px; }
    .panel h2 { margin:0 0 12px; font-size:0.98rem; display:flex; align-items:center; gap:8px; color:var(--text-primary); }
    .panel-head h2 { margin:0; }
    .panel h2 .material-icons-outlined { color:var(--accent-text); font-size:20px; }

    .form-grid { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
    .form-grid label { display:flex; flex-direction:column; gap:4px; font-size:0.74rem; color:var(--text-muted); }
    .form-grid .span2 { grid-column:span 2; }
    .form-grid input, .form-grid select { background:var(--bg-elevated); border:1px solid var(--border-color); border-radius:10px; padding:7px 10px; color:var(--text-primary); font-size:0.8rem; }

    .sch-list { margin-top:14px; display:flex; flex-direction:column; gap:8px; }
    .sch-head { font-size:0.82rem; color:var(--text-primary); }
    .sch-row { display:flex; align-items:flex-start; gap:8px; padding:8px 10px; border-radius:10px; background:rgba(185,255,102,0.08); border:1px solid rgba(185,255,102,0.22); font-size:0.78rem; }
    .sch-row .material-icons-outlined { color:#B9FF66; font-size:18px; }
    .sch-row.fail { background:rgba(239,68,68,0.1); border-color:rgba(239,68,68,0.3); }
    .sch-row.fail .material-icons-outlined { color:#fca5a5; }
    .sub { font-size:0.73rem; color:var(--text-muted); }

    .code-box { margin:0; padding:14px; border-radius:14px; background:#090e14; border:1px solid var(--border-color); color:#d1fae5; font-size:0.74rem; line-height:1.45; overflow:auto; max-height:460px; white-space:pre; }
    .code-box.receipt { color:#e2e8f0; }

    .btn-lime { display:inline-flex; align-items:center; gap:6px; padding:7px 14px; border-radius:999px; border:none; background:#B9FF66; color:#0B1218; font-weight:700; font-size:0.78rem; cursor:pointer; }
    .btn-lime:disabled { opacity:0.45; cursor:not-allowed; }
    .btn-lime .material-icons-outlined { font-size:17px; }
    .btn-sec { display:inline-flex; align-items:center; gap:6px; padding:7px 13px; border-radius:999px; border:1px solid var(--border-color); background:var(--bg-elevated); color:var(--text-primary); font-weight:600; font-size:0.78rem; cursor:pointer; }

    .table-wrap { overflow-x:auto; }
    table { width:100%; border-collapse:collapse; font-size:0.82rem; }
    th, td { padding:10px 12px; border-bottom:1px solid var(--border-color); text-align:left; }
    th { color:var(--text-muted); font-size:0.74rem; text-transform:uppercase; }
    .num { text-align:right; font-variant-numeric:tabular-nums; }
    .pill { display:inline-block; padding:3px 9px; border-radius:999px; background:var(--bg-elevated); border:1px solid var(--border-color); font-size:0.72rem; }
    .badge { padding:3px 9px; border-radius:999px; font-size:0.72rem; font-weight:700; }
    .badge.ok { background:var(--tone-ok-bg); color:var(--tone-ok-fg); }
    .badge.warn { background:var(--tone-warn-bg); color:var(--tone-warn-fg); }
  `]
})
export class GibHardwareBridgeComponent {
  readonly svc = inject(EnterpriseKatmanService);
  private readonly toast = inject(ToastService);

  readonly tab = signal<'ubl' | 'hardware' | 'offline'>('ubl');
  readonly isOnline = signal<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  readonly versionTick = signal(0);

  draft: UblInvoiceDraft = {
    invoiceNo: 'MLT2026000001842',
    ettn: '8c4f1d2e-91b0-4f7a-b2d1-6a5e9c01842a',
    issueDate: '2026-12-19',
    profileId: 'TICARIFATURA',
    invoiceTypeCode: 'SATIS',
    currency: 'TRY',
    supplierVkn: '6140829104',
    supplierName: 'Multifo Ticaret & Teknoloji A.Ş.',
    customerVkn: '3210987654',
    customerName: 'Anadolu Teknoloji & Dağıtım A.Ş.',
    lineName: 'Endüstriyel CNC Kontrol Panosu (Tip-A)',
    quantity: 4,
    unitPrice: 18500,
    vatRate: 20
  };

  zplSku = 'ELK-325-NYM';
  zplName = '3x2.5mm NYM Bakir Kablo 100m';
  zplPrice = 3290;
  zplShelf = 'KOR-B / RAF-04';

  readonly checks = computed(() => {
    this.versionTick();
    return this.svc.validateUblDraft(this.draft);
  });

  readonly passedChecks = computed(() => this.checks().filter(c => c.passed).length);

  readonly ublXml = computed(() => {
    this.versionTick();
    return this.svc.generateUblTrXml(this.draft);
  });

  readonly zplCode = computed(() => {
    this.versionTick();
    return this.svc.generateZplLabel(this.zplSku, this.zplName, this.zplPrice, this.zplShelf);
  });

  readonly escPosCode = computed(() => {
    this.versionTick();
    return this.svc.generateEscPosReceipt(this.draft.supplierName, this.zplName, 2, this.zplPrice, 20);
  });

  readonly pendingCount = computed(() =>
    this.svc.state().offlineQueue.filter((i: OfflineQueueItem) => i.status === 'Bekliyor').length
  );

  refreshUbl(): void { this.versionTick.update(v => v + 1); }
  refreshHardware(): void { this.versionTick.update(v => v + 1); }

  downloadXml(): void {
    const blob = new Blob([this.ublXml()], { type: 'application/xml;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${this.draft.invoiceNo || 'fatura'}-ubl-tr12.xml`;
    a.click();
    URL.revokeObjectURL(url);
    this.toast.success('UBL-TR 1.2 İndirildi', 'GİB UBL-TR 1.2 XML dosyası kaydedildi.');
  }

  downloadZpl(): void {
    const blob = new Blob([this.zplCode()], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${this.zplSku || 'etiket'}.zpl`;
    a.click();
    URL.revokeObjectURL(url);
    this.toast.success('ZPL-II İndirildi', 'Zebra/Argox etiket dosyası kaydedildi.');
  }

  copyText(text: string, label: string): void {
    navigator.clipboard?.writeText(text).then(
      () => this.toast.success('Kopyalandı', `${label} panoya kopyalandı.`),
      () => this.toast.info('Hazır', `${label} seçilerek kopyalanabilir.`)
    );
  }

  simulateOfflineSale(): void {
    const added = this.svc.enqueueOfflineAction('POS Kasa', 'Offline Kasa #1 · 3 kalem hızlı satış (Kart)', 1490);
    this.toast.info('Kuyruğa Alındı', `${added.idempotencyKey} yerel offline kuyruğa eklendi.`);
  }

  syncAll(): void {
    const count = this.svc.flushOfflineQueue();
    this.toast.success('Senkronize Edildi', `${count} offline işlem idempotency anahtarıyla sunucuya aktarıldı.`);
  }
}
