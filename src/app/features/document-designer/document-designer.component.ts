import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  DEFAULT_DOC_TEMPLATES,
  DocDesignConfig,
  DocTemplateType,
  DocumentDesignerService
} from '../../core/services/document-designer.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-document-designer',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="dd-shell">
      <div class="dd-head">
        <div>
          <h1>Sürükle-Bırak Belge &amp; Form Tasarım Editörü</h1>
          <p>A4 e-Fatura, Sevk İrsaliyesi, Çek Bordrosu ve Barkod Etiketi şablonlarını sürükle-bırak bloklarla özelleştirip güvenle yazdırın.</p>
        </div>
        <div class="dd-actions">
          <button type="button" class="btn-sec" (click)="saveCurrent()">
            <span class="material-icons-outlined">save</span> Şablonu Kaydet
          </button>
          <button type="button" class="btn-lime" (click)="printPreview()">
            <span class="material-icons-outlined">print</span> Güvenli A4 Yazdır
          </button>
        </div>
      </div>

      <!-- Template Preset Switcher -->
      <div class="tpl-bar">
        @for (t of templateTypes; track t.key) {
          <button type="button" [class.active]="activeConfig().type === t.key" (click)="loadPreset(t.key)">
            <span class="material-icons-outlined">{{ t.icon }}</span>
            {{ t.label }}
          </button>
        }
      </div>

      <div class="dd-grid">
        <!-- LEFT: Controls & Draggable Blocks -->
        <section class="panel">
          <h2><span class="material-icons-outlined">drag_indicator</span> Blok Sırası (Sürükle-Bırak veya Oklar)</h2>
          <div class="block-list">
            @for (b of activeConfig().blocks; track b.id; let i = $index) {
              <div
                class="block-item"
                [class.hidden-block]="!b.visible"
                draggable="true"
                (dragstart)="onDragStart(i)"
                (dragover)="onDragOver($event)"
                (drop)="onDrop(i)">
                <div class="b-left">
                  <span class="material-icons-outlined drag-ico">drag_indicator</span>
                  <span class="material-icons-outlined b-ico">{{ b.icon }}</span>
                  <span>{{ b.label }}</span>
                </div>
                <div class="b-btns">
                  <button type="button" title="Yukarı taşı" (click)="moveBlock(i, i - 1)" [disabled]="i === 0">
                    <span class="material-icons-outlined">arrow_upward</span>
                  </button>
                  <button type="button" title="Aşağı taşı" (click)="moveBlock(i, i + 1)" [disabled]="i === activeConfig().blocks.length - 1">
                    <span class="material-icons-outlined">arrow_downward</span>
                  </button>
                  <button type="button" title="Göster / Gizle" (click)="toggleBlock(b.id)">
                    <span class="material-icons-outlined">{{ b.visible ? 'visibility' : 'visibility_off' }}</span>
                  </button>
                </div>
              </div>
            }
          </div>

          <h2 style="margin-top:8px;"><span class="material-icons-outlined">palette</span> Marka, Filigran &amp; Metin Ayarları</h2>
          <div class="form-grid">
            <label><span>Şablon Adı</span><input type="text" [ngModel]="activeConfig().name" (ngModelChange)="patch({ name: $event })" /></label>
            <label>
              <span>Filigran</span>
              <select [ngModel]="activeConfig().watermark" (ngModelChange)="patch({ watermark: $event })">
                <option value="">Yok</option>
                <option value="TASLAK">TASLAK</option>
                <option value="ASLI GİBİDİR">ASLI GİBİDİR</option>
                <option value="ÖDENDİ">ÖDENDİ</option>
              </select>
            </label>
            <label>
              <span>Vurgu Rengi</span>
              <input type="color" [ngModel]="activeConfig().accentColor" (ngModelChange)="patch({ accentColor: $event })" />
            </label>
            <label class="chk">
              <input type="checkbox" [ngModel]="activeConfig().showQr" (ngModelChange)="patch({ showQr: $event })" />
              <span>e-Belge / Ödeme QR Göster</span>
            </label>
            <label class="span2"><span>Firma Başlığı</span><input type="text" [ngModel]="activeConfig().companyTitle" (ngModelChange)="patch({ companyTitle: $event })" /></label>
            <label class="span2"><span>IBAN / Ödeme / Adres Satırı</span><input type="text" [ngModel]="activeConfig().ibanText" (ngModelChange)="patch({ ibanText: $event })" /></label>
            <label class="span2"><span>Belge Dipnotu</span><input type="text" [ngModel]="activeConfig().footerNote" (ngModelChange)="patch({ footerNote: $event })" /></label>
          </div>

          <div class="saved-box">
            <strong>Kayıtlı Şablonlar ({{ svc.savedTemplates().length }})</strong>
            <div class="saved-list">
              @for (st of svc.savedTemplates(); track st.id) {
                <div class="saved-chip">
                  <button type="button" class="saved-load" (click)="applySaved(st)">{{ st.name }}</button>
                  <button type="button" class="saved-del" (click)="svc.deleteTemplate(st.id)">
                    <span class="material-icons-outlined">close</span>
                  </button>
                </div>
              }
            </div>
          </div>
        </section>

        <!-- RIGHT: Live A4 Paper Preview -->
        <section class="preview-wrap">
          <div class="a4-sheet">
            @if (activeConfig().watermark) {
              <div class="watermark">{{ activeConfig().watermark }}</div>
            }

            @for (b of activeConfig().blocks; track b.id) {
              @if (b.visible) {
                @if (b.id === 'header') {
                  <div class="doc-hdr" [style.border-bottom-color]="activeConfig().accentColor">
                    <div>
                      <h3 [style.color]="activeConfig().accentColor">{{ activeConfig().companyTitle }}</h3>
                      <p>{{ activeConfig().companyMeta }}</p>
                    </div>
                    <div class="doc-meta">
                      <strong>{{ activeConfig().name }}</strong>
                      <div>Tarih: 19.12.2026</div>
                      <div>No: MLT2026000001842</div>
                    </div>
                  </div>
                }
                @if (b.id === 'party') {
                  <div class="doc-party">
                    <strong>SAYIN: ANADOLU TEKNOLOJİ &amp; DAĞITIM A.Ş.</strong>
                    <div>VKN: 3210987654 · Ümraniye VD · İstanbul</div>
                  </div>
                }
                @if (b.id === 'lines') {
                  <table class="doc-tbl">
                    <thead>
                      <tr [style.background]="activeConfig().accentColor">
                        <th>Mal / Hizmet</th><th class="num">Miktar</th><th class="num">Birim</th><th class="num">Tutar</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr><td>CNC Kontrol Panosu (Tip-A)</td><td class="num">4 Adet</td><td class="num">₺18.500</td><td class="num">₺74.000</td></tr>
                      <tr><td>3x2.5mm NYM Bakır Kablo</td><td class="num">10 Top</td><td class="num">₺2.829</td><td class="num">₺28.290</td></tr>
                    </tbody>
                  </table>
                }
                @if (b.id === 'totals') {
                  <div class="doc-totals">
                    <div><span>Ara Toplam</span><span>₺102.290,00</span></div>
                    <div><span>KDV (%20)</span><span>₺20.458,00</span></div>
                    <div class="grand" [style.border-top-color]="activeConfig().accentColor">
                      <span>GENEL TOPLAM</span><span>₺122.748,00</span>
                    </div>
                  </div>
                }
                @if (b.id === 'bank') {
                  <div class="doc-bank">
                    <div>
                      <strong>Ödeme / Adres:</strong> {{ activeConfig().ibanText }}
                    </div>
                    @if (activeConfig().showQr) {
                      <span class="qr-pill"><span class="material-icons-outlined">qr_code_2</span> QR</span>
                    }
                  </div>
                }
                @if (b.id === 'signatures') {
                  <div class="doc-sig">
                    <div><strong>Teslim Eden / Kaşe</strong><div class="sig-line"></div></div>
                    <div><strong>Teslim Alan / İmza</strong><div class="sig-line"></div></div>
                  </div>
                }
              }
            }

            <div class="doc-footer">{{ activeConfig().footerNote }}</div>
          </div>
        </section>
      </div>
    </div>
  `,
  styles: [`
    .dd-shell { display:flex; flex-direction:column; gap:16px; }
    .dd-head { display:flex; justify-content:space-between; align-items:flex-end; gap:12px; flex-wrap:wrap; }
    .dd-head h1 { margin:0; font-size:1.32rem; color:var(--text-primary); }
    .dd-head p { margin:4px 0 0; font-size:0.83rem; color:var(--text-secondary); }
    .dd-actions { display:flex; gap:8px; flex-wrap:wrap; }
    .btn-lime { display:inline-flex; align-items:center; gap:6px; padding:8px 15px; border-radius:999px; border:none; background:#B9FF66; color:#0B1218; font-weight:700; font-size:0.8rem; cursor:pointer; }
    .btn-sec { display:inline-flex; align-items:center; gap:6px; padding:8px 14px; border-radius:999px; border:1px solid var(--border-color); background:var(--bg-elevated); color:var(--text-primary); font-weight:600; font-size:0.8rem; cursor:pointer; }
    .btn-lime .material-icons-outlined, .btn-sec .material-icons-outlined { font-size:18px; }

    .tpl-bar { display:flex; gap:8px; flex-wrap:wrap; }
    .tpl-bar button { display:inline-flex; align-items:center; gap:7px; padding:8px 14px; border-radius:999px; border:1px solid var(--border-color); background:var(--bg-card); color:var(--text-secondary); font-size:0.79rem; font-weight:600; cursor:pointer; }
    .tpl-bar button.active { background:#B9FF66; color:#0B1218; border-color:#B9FF66; }
    .tpl-bar .material-icons-outlined { font-size:17px; }

    .dd-grid { display:grid; grid-template-columns:1fr 1.15fr; gap:18px; align-items:start; }
    @media (max-width: 1080px) { .dd-grid { grid-template-columns:1fr; } }

    .panel { background:var(--bg-card); border:1px solid var(--border-color); border-radius:20px; padding:18px; display:flex; flex-direction:column; gap:12px; }
    .panel h2 { margin:0; font-size:0.96rem; display:flex; align-items:center; gap:7px; color:var(--text-primary); }
    .panel h2 .material-icons-outlined { color:var(--accent-text); font-size:19px; }

    .block-list { display:flex; flex-direction:column; gap:7px; }
    .block-item { display:flex; justify-content:space-between; align-items:center; gap:8px; padding:9px 11px; border-radius:12px; background:var(--bg-elevated); border:1px solid var(--border-color); font-size:0.8rem; cursor:grab; }
    .block-item.hidden-block { opacity:0.45; }
    .b-left { display:flex; align-items:center; gap:7px; }
    .drag-ico { color:var(--text-muted); font-size:18px; }
    .b-ico { color:#B9FF66; font-size:18px; }
    .b-btns { display:flex; gap:4px; }
    .b-btns button { border:1px solid var(--border-color); background:var(--bg-card); color:var(--text-secondary); border-radius:8px; padding:3px 5px; cursor:pointer; display:inline-flex; }
    .b-btns button:disabled { opacity:0.35; cursor:not-allowed; }
    .b-btns .material-icons-outlined { font-size:16px; }

    .form-grid { display:grid; grid-template-columns:1fr 1fr; gap:9px; }
    .form-grid label { display:flex; flex-direction:column; gap:4px; font-size:0.73rem; color:var(--text-muted); }
    .form-grid .span2 { grid-column:span 2; }
    .form-grid input[type="text"], .form-grid select { background:var(--bg-elevated); border:1px solid var(--border-color); border-radius:9px; padding:7px 9px; color:var(--text-primary); font-size:0.79rem; }
    .form-grid input[type="color"] { width:100%; height:34px; border:1px solid var(--border-color); border-radius:9px; background:var(--bg-elevated); cursor:pointer; }
    .form-grid label.chk { flex-direction:row; align-items:center; gap:7px; align-self:end; padding-bottom:6px; color:var(--text-primary); font-size:0.78rem; }

    .saved-box { display:flex; flex-direction:column; gap:7px; font-size:0.78rem; padding-top:8px; border-top:1px solid var(--border-color); }
    .saved-list { display:flex; gap:7px; flex-wrap:wrap; }
    .saved-chip { display:inline-flex; align-items:center; background:var(--bg-elevated); border:1px solid var(--border-color); border-radius:999px; overflow:hidden; }
    .saved-load { border:none; background:transparent; color:var(--text-primary); padding:5px 10px; font-size:0.75rem; cursor:pointer; }
    .saved-del { border:none; background:transparent; color:var(--text-muted); padding:4px 7px 4px 2px; cursor:pointer; display:inline-flex; }
    .saved-del .material-icons-outlined { font-size:15px; }

    .preview-wrap { background:#11161f; border:1px solid var(--border-color); border-radius:20px; padding:18px; }
    .a4-sheet { position:relative; background:#ffffff; color:#111827; border-radius:10px; padding:24px; min-height:580px; box-shadow:0 16px 36px rgba(0,0,0,0.45); display:flex; flex-direction:column; gap:14px; overflow:hidden; }
    .watermark { position:absolute; top:38%; left:14%; font-size:3rem; font-weight:800; color:rgba(17,24,39,0.07); transform:rotate(-24deg); pointer-events:none; user-select:none; }
    .doc-hdr { display:flex; justify-content:space-between; gap:12px; border-bottom:3px solid #111827; padding-bottom:10px; }
    .doc-hdr h3 { margin:0; font-size:1.05rem; }
    .doc-hdr p { margin:3px 0 0; font-size:0.72rem; color:#4b5563; }
    .doc-meta { text-align:right; font-size:0.72rem; color:#374151; }
    .doc-party { border:1px solid #d1d5db; border-radius:8px; padding:9px 12px; font-size:0.76rem; }
    .doc-tbl { width:100%; border-collapse:collapse; font-size:0.76rem; }
    .doc-tbl th { color:#ffffff; padding:7px 8px; text-align:left; }
    .doc-tbl td { padding:7px 8px; border-bottom:1px solid #e5e7eb; }
    .doc-tbl .num { text-align:right; }
    .doc-totals { margin-left:auto; width:230px; display:flex; flex-direction:column; gap:4px; font-size:0.76rem; }
    .doc-totals > div { display:flex; justify-content:space-between; }
    .doc-totals .grand { border-top:2px solid #111827; padding-top:5px; font-weight:800; font-size:0.86rem; }
    .doc-bank { display:flex; justify-content:space-between; align-items:center; gap:10px; background:#f3f4f6; border:1px dashed #9ca3af; border-radius:8px; padding:9px 12px; font-size:0.74rem; }
    .qr-pill { display:inline-flex; align-items:center; gap:4px; padding:4px 8px; border-radius:6px; background:#111827; color:#ffffff; font-size:0.72rem; font-weight:700; }
    .qr-pill .material-icons-outlined { font-size:16px; }
    .doc-sig { display:grid; grid-template-columns:1fr 1fr; gap:20px; margin-top:8px; font-size:0.74rem; }
    .sig-line { margin-top:26px; border-bottom:1px solid #9ca3af; }
    .doc-footer { margin-top:auto; padding-top:8px; border-top:1px solid #e5e7eb; font-size:0.69rem; color:#6b7280; }
  `]
})
export class DocumentDesignerComponent {
  readonly svc = inject(DocumentDesignerService);
  private readonly toast = inject(ToastService);

  readonly templateTypes: { key: DocTemplateType; label: string; icon: string }[] = [
    { key: 'invoice', label: 'e-Fatura (A4)', icon: 'receipt_long' },
    { key: 'waybill', label: 'Sevk İrsaliyesi', icon: 'local_shipping' },
    { key: 'bordro', label: 'Çek Bordrosu', icon: 'assignment' },
    { key: 'label', label: 'Depo Etiketi', icon: 'qr_code_2' }
  ];

  readonly activeConfig = signal<DocDesignConfig>({
    ...DEFAULT_DOC_TEMPLATES.invoice,
    blocks: DEFAULT_DOC_TEMPLATES.invoice.blocks.map(b => ({ ...b }))
  });

  private dragIndex = -1;

  loadPreset(type: DocTemplateType): void {
    const base = DEFAULT_DOC_TEMPLATES[type];
    this.activeConfig.set({ ...base, blocks: base.blocks.map(b => ({ ...b })) });
  }

  applySaved(cfg: DocDesignConfig): void {
    this.activeConfig.set({ ...cfg, blocks: cfg.blocks.map(b => ({ ...b })) });
    this.toast.info('Yüklendi', `"${cfg.name}" şablonu editöre alındı.`);
  }

  patch(partial: Partial<DocDesignConfig>): void {
    this.activeConfig.update(curr => ({ ...curr, ...partial }));
  }

  toggleBlock(blockId: string): void {
    this.activeConfig.update(curr => ({
      ...curr,
      blocks: curr.blocks.map(b => b.id === blockId ? { ...b, visible: !b.visible } : b)
    }));
  }

  moveBlock(from: number, to: number): void {
    this.activeConfig.update(curr => ({
      ...curr,
      blocks: this.svc.reorderBlocks(curr.blocks, from, to)
    }));
  }

  onDragStart(index: number): void {
    this.dragIndex = index;
  }

  onDragOver(ev: DragEvent): void {
    ev.preventDefault();
  }

  onDrop(targetIndex: number): void {
    if (this.dragIndex >= 0 && this.dragIndex !== targetIndex) {
      this.moveBlock(this.dragIndex, targetIndex);
    }
    this.dragIndex = -1;
  }

  saveCurrent(): void {
    const saved = this.svc.saveTemplate(this.activeConfig());
    this.toast.success('Şablon Kaydedildi', `"${saved.name}" kaydedildi.`);
  }

  printPreview(): void {
    const html = this.svc.buildPrintableHtml(this.activeConfig());
    const win = window.open('', '_blank', 'noopener,noreferrer,width=880,height=920');
    if (!win) {
      this.toast.warning('Popup Engellendi', 'Yazdırma penceresi için tarayıcı izni verin.');
      return;
    }
    win.opener = null;
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 250);
  }
}
