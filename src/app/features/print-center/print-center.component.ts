import { Component, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ToastService } from '../../core/services/toast.service';

type DocTemplateKey = 'waybill' | 'proforma' | 'reconciliation' | 'service';

@Component({
    selector: 'app-print-center',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Resmi Belge &amp; Fiş Yazdırma Merkezi<span class="curly">{{ '{' }}A4 / PDF{{ '}' }}</span></h1>
          <p class="erp-sub">İrsaliye, proforma teklif, cari mutabakat ve servis teslim fişi canlı önizleme &amp; tek tıkla yazdırma</p>
        </div>
        <button type="button" class="btn btn-primary" (click)="printDoc()">
          <span class="material-icons-outlined">print</span>
          <span>Yazdır / PDF Kaydet</span>
        </button>
      </div>

      <div class="print-layout">
        <!-- Template Selector & Quick Edit -->
        <aside class="tpl-panel">
          <h3>Belge Şablonu</h3>
          <div class="tpl-list">
            @for (t of templates; track t.key) {
            <button type="button" class="tpl-btn" [class.active]="selected() === t.key" (click)="selected.set(t.key)">
              <span class="material-icons-outlined">{{ t.icon }}</span>
              <div>
                <strong>{{ t.title }}</strong>
                <small>{{ t.desc }}</small>
              </div>
            </button>
            }
          </div>

          <div class="quick-fields">
            <div class="form-group">
              <label class="form-label">Cari / Muhatap</label>
              <input class="form-input" [ngModel]="customerName()" (ngModelChange)="customerName.set($event)" />
            </div>
            <div class="form-group">
              <label class="form-label">Belge No</label>
              <input class="form-input" [ngModel]="docNo()" (ngModelChange)="docNo.set($event)" />
            </div>
            <div class="form-group">
              <label class="form-label">Toplam Tutar (₺)</label>
              <input type="number" class="form-input" [ngModel]="amount()" (ngModelChange)="amount.set(+$event || 0)" />
            </div>
          </div>
        </aside>

        <!-- A4 Paper Live Preview -->
        <section class="paper-stage">
          <div class="a4-sheet">
            <div class="a4-head">
              <div>
                <div class="a4-brand">MULTIFO KURUMSAL ERP</div>
                <div class="a4-sub">İkitelli OSB · İstanbul · VKN: 8120456789</div>
              </div>
              <div class="a4-doc-meta">
                <strong>{{ activeTemplate().title }}</strong>
                <span>No: {{ docNo() }}</span>
                <span>Tarih: {{ today }}</span>
              </div>
            </div>

            <div class="a4-party">
              <div><small>SAYIN / MUHATAP</small><strong>{{ customerName() }}</strong></div>
              <div><small>BELGE TÜRÜ</small><strong>{{ activeTemplate().title }}</strong></div>
            </div>

            <table class="a4-table">
              <thead>
                <tr><th>Kalem / Açıklama</th><th>Miktar</th><th>Birim Fiyat</th><th style="text-align:right">Tutar</th></tr>
              </thead>
              <tbody>
                <tr>
                  <td>Endüstriyel Matkap Seti 18V (SKU-1042)</td>
                  <td>10 Adet</td>
                  <td>₺3.890</td>
                  <td style="text-align:right">₺38.900</td>
                </tr>
                <tr>
                  <td>LED Panel Armatür 60x60 40W (SKU-9021)</td>
                  <td>60 Adet</td>
                  <td>₺420</td>
                  <td style="text-align:right">₺25.200</td>
                </tr>
              </tbody>
            </table>

            <div class="a4-totals">
              <div><span>Ara Toplam</span><strong>₺{{ amount().toLocaleString('tr-TR') }}</strong></div>
              <div><span>KDV (%20)</span><strong>₺{{ (amount() * 0.2).toLocaleString('tr-TR') }}</strong></div>
              <div class="grand"><span>Genel Toplam</span><strong>₺{{ (amount() * 1.2).toLocaleString('tr-TR') }}</strong></div>
            </div>

            <div class="a4-signs">
              <div><span>Teslim Eden / Kaşe</span><div class="sign-line"></div></div>
              <div><span>Teslim Alan / İmza</span><div class="sign-line"></div></div>
            </div>
          </div>
        </section>
      </div>
    </div>
    `,
    styles: [`
      .erp-page { max-width: var(--content-max-width); margin: 0 auto; display: flex; flex-direction: column; gap: 18px; }
      .erp-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px; }
      .erp-title { font-size: 1.9rem; font-weight: 700; letter-spacing: -0.03em; }
      .curly { font-family: 'Space Grotesk', sans-serif; font-size: 0.78rem; color: var(--text-muted); vertical-align: super; margin-left: 4px; }
      .erp-sub { font-size: 0.84rem; color: var(--text-muted); margin-top: 2px; }
      .print-layout { display: grid; grid-template-columns: minmax(270px, 4fr) minmax(0, 8fr); gap: 18px; align-items: start; }
      .tpl-panel { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; padding: 20px; display: flex; flex-direction: column; gap: 14px; }
      .tpl-list { display: flex; flex-direction: column; gap: 8px; }
      .tpl-btn { display: flex; align-items: center; gap: 10px; padding: 11px 12px; border-radius: 14px; background: var(--bg-elevated); border: 1px solid var(--border-color); text-align: left; color: var(--text-secondary); }
      .tpl-btn strong { display: block; font-size: 0.84rem; color: var(--text-primary); }
      .tpl-btn small { font-size: 0.72rem; color: var(--text-muted); }
      .tpl-btn.active { border-color: var(--cat-lime); background: rgba(185,255,102,0.1); }
      .tpl-btn.active .material-icons-outlined { color: var(--primary-400); }
      .quick-fields { display: flex; flex-direction: column; gap: 10px; padding-top: 10px; border-top: 1px solid var(--border-color); }
      .paper-stage { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; padding: 24px; display: flex; justify-content: center; }
      .a4-sheet { width: 100%; max-width: 680px; background: #ffffff; color: #111827; border-radius: 12px; padding: 32px; box-shadow: 0 20px 50px rgba(0,0,0,0.35); display: flex; flex-direction: column; gap: 20px; }
      .a4-head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #111827; padding-bottom: 14px; }
      .a4-brand { font-size: 1.1rem; font-weight: 800; letter-spacing: 0.04em; }
      .a4-sub { font-size: 0.75rem; color: #4b5563; margin-top: 2px; }
      .a4-doc-meta { text-align: right; display: flex; flex-direction: column; font-size: 0.78rem; color: #374151; }
      .a4-doc-meta strong { font-size: 0.95rem; color: #111827; }
      .a4-party { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; background: #f3f4f6; padding: 12px 14px; border-radius: 8px; }
      .a4-party small { display: block; font-size: 0.66rem; color: #6b7280; font-weight: 700; }
      .a4-party strong { font-size: 0.88rem; color: #111827; }
      .a4-table { width: 100%; border-collapse: collapse; font-size: 0.82rem; }
      .a4-table th { text-align: left; border-bottom: 1.5px solid #111827; padding: 8px 6px; font-size: 0.72rem; text-transform: uppercase; color: #374151; }
      .a4-table td { border-bottom: 1px solid #e5e7eb; padding: 10px 6px; }
      .a4-totals { align-self: flex-end; width: 240px; display: flex; flex-direction: column; gap: 6px; font-size: 0.82rem; }
      .a4-totals div { display: flex; justify-content: space-between; }
      .a4-totals .grand { border-top: 2px solid #111827; padding-top: 8px; font-size: 0.96rem; }
      .a4-signs { display: grid; grid-template-columns: 1fr 1fr; gap: 28px; margin-top: 16px; font-size: 0.76rem; color: #4b5563; }
      .sign-line { border-bottom: 1px dashed #9ca3af; height: 34px; }
      @media (max-width: 960px) { .print-layout { grid-template-columns: 1fr; } }
    `]
})
export class PrintCenterComponent {
    private toast = inject(ToastService);

    readonly today = new Date().toLocaleDateString('tr-TR');
    readonly templates: { key: DocTemplateKey; title: string; desc: string; icon: string }[] = [
        { key: 'waybill', title: 'Sevk İrsaliyesi', desc: 'Plaka, taşıyıcı ve kalem teslim formu', icon: 'local_shipping' },
        { key: 'proforma', title: 'Proforma Teklif', desc: 'KDV dahil resmi satış teklifi', icon: 'request_quote' },
        { key: 'reconciliation', title: 'Cari Mutabakat Mektubu', desc: 'BA/BS ve dönem bakiye onayı', icon: 'handshake' },
        { key: 'service', title: 'Teknik Servis Fişi', desc: 'Garanti ve arıza teslim tutanağı', icon: 'build_circle' }
    ];

    selected = signal<DocTemplateKey>('waybill');
    customerName = signal('Anadolu Teknik A.Ş.');
    docNo = signal('IRS-2026-000142');
    amount = signal(64100);

    activeTemplate() {
        return this.templates.find(t => t.key === this.selected()) ?? this.templates[0];
    }

    printDoc(): void {
        this.toast.info('Yazdırma Hazır', 'Tarayıcı yazdırma / PDF kaydetme penceresi açılıyor.');
        window.print();
    }
}
