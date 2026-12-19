import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  CustomFieldEntity,
  CustomFieldType,
  CustomerSegment,
  EnterpriseKatmanService,
  RegionKey
} from '../../core/services/enterprise-katman.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-pricing-rules-custom',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="prc-shell">
      <div class="prc-head">
        <div>
          <h1>Koşullu Fiyatlandırma Kural Motoru &amp; Özel Alanlar (Custom Fields)</h1>
          <p>Bölge, cari segment, miktar ve tutar koşullarına göre otomatik iskonto / mal fazlası kuralları ile kodsuz özel alan tasarımcısı.</p>
        </div>
      </div>

      <div class="two-col">
        <!-- LEFT: Conditional Pricing Rule Engine -->
        <section class="panel">
          <h2><span class="material-icons-outlined">sell</span> Canlı Kampanya &amp; Fiyat Simülatörü</h2>
          <div class="sim-grid">
            <label>
              <span>Cari Segmenti</span>
              <select [ngModel]="simSegment()" (ngModelChange)="simSegment.set($event)">
                <option value="VIP Bayi">VIP Bayi</option>
                <option value="Kurumsal">Kurumsal</option>
                <option value="Perakende">Perakende</option>
              </select>
            </label>
            <label>
              <span>Bölge</span>
              <select [ngModel]="simRegion()" (ngModelChange)="simRegion.set($event)">
                <option value="Marmara">Marmara</option>
                <option value="Ege">Ege</option>
                <option value="İç Anadolu">İç Anadolu</option>
                <option value="Akdeniz">Akdeniz</option>
              </select>
            </label>
            <label>
              <span>Sipariş Adedi</span>
              <input type="number" min="1" [ngModel]="simQty()" (ngModelChange)="simQty.set(+$event || 1)" />
            </label>
            <label>
              <span>Birim Liste Fiyatı (₺)</span>
              <input type="number" min="1" [ngModel]="simUnitPrice()" (ngModelChange)="simUnitPrice.set(+$event || 1)" />
            </label>
          </div>

          <div class="sim-result">
            <div class="res-box">
              <span>Brüt Tutar</span>
              <strong>₺{{ evalResult().grossTotal.toLocaleString('tr-TR') }}</strong>
            </div>
            <div class="res-box">
              <span>Toplam İndirim</span>
              <strong class="warn">-₺{{ evalResult().totalDiscountTry.toLocaleString('tr-TR') }}</strong>
            </div>
            <div class="res-box">
              <span>Mal Fazlası</span>
              <strong class="cyan">+{{ evalResult().freeUnits }} Adet</strong>
            </div>
            <div class="res-box highlight">
              <span>Net Fatura Tutarı</span>
              <strong class="lime">₺{{ evalResult().netTotal.toLocaleString('tr-TR') }}</strong>
            </div>
          </div>

          <div class="applied-list">
            <strong class="sub-head">Tetiklenen Kurallar ({{ evalResult().appliedRules.length }})</strong>
            @if (evalResult().appliedRules.length === 0) {
              <div class="empty">Bu sepet kombinasyonunda tetiklenen kampanya kuralı yok.</div>
            } @else {
              @for (ar of evalResult().appliedRules; track ar.ruleId) {
                <div class="applied-row">
                  <span class="material-icons-outlined">check_circle</span>
                  <span><strong>{{ ar.ruleName }}</strong> · {{ ar.effectText }}</span>
                </div>
              }
            }
          </div>

          <div class="rules-manage">
            <strong class="sub-head">Aktif Fiyatlandırma Kuralları (Öncelik Sıralı)</strong>
            @for (r of svc.state().pricingRules; track r.id) {
              <div class="rule-row" [class.off]="!r.active">
                <div>
                  <strong>#{{ r.priority }} {{ r.name }}</strong>
                  <div class="sub">{{ r.segment }} · {{ r.region }} · Min {{ r.minQty }} adet · Min ₺{{ r.minSubtotalTry.toLocaleString('tr-TR') }}</div>
                </div>
                <button type="button" class="toggle-btn" (click)="svc.togglePricingRule(r.id)">
                  {{ r.active ? 'Aktif' : 'Pasif' }}
                </button>
              </div>
            }
          </div>
        </section>

        <!-- RIGHT: Custom Fields Designer -->
        <section class="panel">
          <h2><span class="material-icons-outlined">tune</span> Kullanıcı Tanımlı Özel Alanlar (Custom Fields)</h2>
          <p class="sub" style="margin:0 0 12px;">
            Ürün Kartı, Cari Kart, Fatura veya İş Emrine sektöre özgü yeni alanlar ekleyin; sistem anında dinamik form önizlemesini oluşturur.
          </p>

          <div class="cf-form">
            <select [(ngModel)]="newCfEntity">
              <option value="Ürün Kartı">Ürün Kartı</option>
              <option value="Cari Kart">Cari Kart</option>
              <option value="Fatura">Fatura</option>
              <option value="İş Emri">İş Emri</option>
            </select>
            <input type="text" [(ngModel)]="newCfLabel" placeholder="Alan adı (örn. Seri Parti No)" />
            <select [(ngModel)]="newCfType">
              <option value="text">Metin</option>
              <option value="number">Sayı</option>
              <option value="date">Tarih</option>
              <option value="checkbox">Onay Kutusu</option>
            </select>
            <button type="button" class="btn-lime" (click)="createField()">+ Alan Ekle</button>
          </div>

          <div class="cf-list">
            @for (f of svc.state().customFields; track f.id) {
              <div class="cf-item">
                <div>
                  <span class="entity-pill">{{ f.entity }}</span>
                  <strong>{{ f.label }}</strong>
                  <div class="sub">Anahtar: <code>{{ f.key }}</code> · Tip: {{ f.type }}</div>
                </div>
                <button type="button" class="icon-del" title="Sil" (click)="svc.removeCustomField(f.id)">
                  <span class="material-icons-outlined">close</span>
                </button>
              </div>
            }
          </div>

          <div class="preview-card">
            <strong class="sub-head">Canlı Form Önizleme ({{ previewEntity() }})</strong>
            <div class="seg-mini">
              @for (ent of entities; track ent) {
                <button type="button" [class.active]="previewEntity() === ent" (click)="previewEntity.set(ent)">{{ ent }}</button>
              }
            </div>
            <div class="preview-fields">
              @for (f of previewFields(); track f.id) {
                <label class="pf-row">
                  <span>{{ f.label }} @if (f.required) { <em>*</em> }</span>
                  @if (f.type === 'select' && f.options) {
                    <select>
                      @for (opt of f.options; track opt) { <option>{{ opt }}</option> }
                    </select>
                  } @else if (f.type === 'checkbox') {
                    <input type="checkbox" style="width:18px;height:18px;" />
                  } @else {
                    <input [type]="f.type" [placeholder]="f.placeholder || f.label" />
                  }
                </label>
              } @empty {
                <div class="empty">Bu kart tipi için henüz özel alan eklenmedi.</div>
              }
            </div>
          </div>
        </section>
      </div>
    </div>
  `,
  styles: [`
    .prc-shell { display:flex; flex-direction:column; gap:16px; }
    .prc-head h1 { margin:0; font-size:1.32rem; color:var(--text-primary); }
    .prc-head p { margin:4px 0 0; font-size:0.83rem; color:var(--text-secondary); }
    .two-col { display:grid; grid-template-columns:1.15fr 1fr; gap:16px; }
    @media (max-width: 1080px) { .two-col { grid-template-columns:1fr; } }

    .panel { background:var(--bg-card); border:1px solid var(--border-color); border-radius:20px; padding:18px; display:flex; flex-direction:column; gap:12px; }
    .panel h2 { margin:0; font-size:1rem; display:flex; align-items:center; gap:8px; color:var(--text-primary); }
    .panel h2 .material-icons-outlined { color:var(--accent-text); font-size:20px; }
    .sub-head { font-size:0.8rem; color:var(--text-secondary); display:block; margin-bottom:6px; }
    .sub { font-size:0.74rem; color:var(--text-muted); }

    .sim-grid { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
    .sim-grid label { display:flex; flex-direction:column; gap:4px; font-size:0.74rem; color:var(--text-muted); }
    .sim-grid input, .sim-grid select { background:var(--bg-elevated); border:1px solid var(--border-color); border-radius:10px; padding:8px 10px; color:var(--text-primary); font-size:0.82rem; }

    .sim-result { display:grid; grid-template-columns:repeat(4,1fr); gap:8px; }
    @media (max-width: 640px) { .sim-result { grid-template-columns:1fr 1fr; } }
    .res-box { background:var(--bg-elevated); border:1px solid var(--border-color); border-radius:12px; padding:10px; display:flex; flex-direction:column; gap:3px; }
    .res-box.highlight { border-color:rgba(185,255,102,0.45); background:rgba(185,255,102,0.08); }
    .res-box span { font-size:0.7rem; color:var(--text-muted); }
    .res-box strong { font-size:0.95rem; }
    .lime { color:var(--accent-text); } .warn { color:var(--tone-warn-fg); } .cyan { color:var(--tone-info-fg); }

    .applied-list, .rules-manage { display:flex; flex-direction:column; gap:6px; }
    .applied-row { display:flex; align-items:center; gap:8px; padding:8px 10px; border-radius:10px; background:rgba(185,255,102,0.09); border:1px solid rgba(185,255,102,0.25); font-size:0.79rem; }
    .applied-row .material-icons-outlined { color:#B9FF66; font-size:17px; }
    .rule-row { display:flex; justify-content:space-between; align-items:center; gap:10px; padding:9px 12px; border-radius:12px; background:var(--bg-elevated); border:1px solid var(--border-color); font-size:0.8rem; }
    .rule-row.off { opacity:0.5; }
    .toggle-btn { padding:4px 10px; border-radius:999px; border:1px solid var(--border-color); background:var(--bg-card); color:#B9FF66; font-size:0.74rem; font-weight:700; cursor:pointer; }

    .cf-form { display:grid; grid-template-columns:1fr 1.3fr 0.9fr auto; gap:8px; }
    @media (max-width: 640px) { .cf-form { grid-template-columns:1fr; } }
    .cf-form input, .cf-form select { background:var(--bg-elevated); border:1px solid var(--border-color); border-radius:10px; padding:7px 9px; color:var(--text-primary); font-size:0.79rem; }
    .btn-lime { padding:8px 14px; border-radius:10px; border:none; background:#B9FF66; color:#0B1218; font-weight:700; font-size:0.78rem; cursor:pointer; white-space:nowrap; }

    .cf-list { display:flex; flex-direction:column; gap:7px; max-height:220px; overflow-y:auto; }
    .cf-item { display:flex; justify-content:space-between; align-items:center; gap:10px; padding:8px 12px; border-radius:12px; background:var(--bg-elevated); border:1px solid var(--border-color); font-size:0.8rem; }
    .entity-pill { display:inline-block; padding:2px 7px; border-radius:999px; background:rgba(185,255,102,0.14); color:#B9FF66; font-size:0.7rem; font-weight:700; margin-right:6px; }
    .icon-del { background:transparent; border:none; color:var(--text-muted); cursor:pointer; padding:4px; }
    .icon-del:hover { color:#fca5a5; }
    .icon-del .material-icons-outlined { font-size:18px; }

    .preview-card { background:var(--bg-elevated); border:1px solid var(--border-color); border-radius:14px; padding:12px; display:flex; flex-direction:column; gap:10px; }
    .seg-mini { display:flex; gap:6px; flex-wrap:wrap; }
    .seg-mini button { padding:4px 10px; border-radius:999px; border:1px solid var(--border-color); background:var(--bg-card); color:var(--text-secondary); font-size:0.73rem; cursor:pointer; }
    .seg-mini button.active { background:#B9FF66; color:#0B1218; border-color:#B9FF66; font-weight:700; }
    .preview-fields { display:flex; flex-direction:column; gap:8px; }
    .pf-row { display:flex; flex-direction:column; gap:4px; font-size:0.76rem; color:var(--text-secondary); }
    .pf-row em { color:#fca5a5; font-style:normal; }
    .pf-row input, .pf-row select { background:var(--bg-card); border:1px solid var(--border-color); border-radius:8px; padding:7px 9px; color:var(--text-primary); font-size:0.8rem; }
    .empty { font-size:0.76rem; color:var(--text-muted); padding:6px 0; }
  `]
})
export class PricingRulesCustomComponent {
  readonly svc = inject(EnterpriseKatmanService);
  private readonly toast = inject(ToastService);

  readonly entities: CustomFieldEntity[] = ['Ürün Kartı', 'Cari Kart', 'Fatura', 'İş Emri'];

  readonly simSegment = signal<CustomerSegment>('VIP Bayi');
  readonly simRegion = signal<RegionKey>('Marmara');
  readonly simQty = signal(20);
  readonly simUnitPrice = signal(3200);

  readonly previewEntity = signal<CustomFieldEntity>('Ürün Kartı');
  newCfEntity: CustomFieldEntity = 'Ürün Kartı';
  newCfLabel = '';
  newCfType: CustomFieldType = 'text';

  readonly evalResult = computed(() =>
    this.svc.evaluatePricingRules({
      segment: this.simSegment(),
      region: this.simRegion(),
      qty: this.simQty(),
      unitPrice: this.simUnitPrice()
    })
  );

  readonly previewFields = computed(() =>
    this.svc.state().customFields.filter(c => c.entity === this.previewEntity())
  );

  createField(): void {
    const label = this.newCfLabel.trim();
    if (!label) {
      this.toast.warning('Eksik Bilgi', 'Lütfen yeni özel alan adını girin.');
      return;
    }
    const created = this.svc.addCustomField({
      entity: this.newCfEntity,
      label,
      type: this.newCfType,
      required: false,
      placeholder: label
    });
    this.previewEntity.set(this.newCfEntity);
    this.newCfLabel = '';
    this.toast.success('Özel Alan Eklendi', `${created.entity} → "${created.label}" (${created.key}) tanımlandı.`);
  }
}
