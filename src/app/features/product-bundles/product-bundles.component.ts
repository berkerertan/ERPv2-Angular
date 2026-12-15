import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BundleComponentItem, ProductBundle, ProductBundlesService, computeBundleCapacity } from '../../core/services/product-bundles.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
    selector: 'app-product-bundles',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Ürün Paket / Set (Bundle) Yönetimi<span class="curly">{{ '{' }}{{ bundles().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">Bileşen stoklarından otomatik üretilebilir maksimum set kapasitesi, paket maliyeti ve kâr marjı kontrolü</p>
        </div>
        <button type="button" class="btn btn-primary" (click)="openCreate()">
          <span class="material-icons-outlined">add</span>
          <span>Yeni Paket / Set</span>
        </button>
      </div>

      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-lime)">
          <span class="kpi-lbl">Satışa Hazır Set Kapasitesi</span>
          <strong class="kpi-num" style="color: var(--primary-400)">{{ totalBuildableSets() }} set</strong>
          <small>Mevcut bileşen stoklarına göre</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-blue)">
          <span class="kpi-lbl">Aktif Paket Ürün</span>
          <strong class="kpi-num">{{ activeCount() }}</strong>
          <small>Pazaryeri, B2B ve POS kanalları</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-green)">
          <span class="kpi-lbl">Potansiyel Set Cirosu</span>
          <strong class="kpi-num">₺{{ potentialRevenue().toLocaleString('tr-TR') }}</strong>
          <small>Hazır setlerin satış değeri</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-purple)">
          <span class="kpi-lbl">Ortalama Paket Marjı</span>
          <strong class="kpi-num">%{{ avgMargin() }}</strong>
          <small>Bileşen maliyetleri düşüldükten sonra</small>
        </div>
      </div>

      <div class="bundle-grid">
        @for (item of evaluated(); track item.b.id) {
        <div class="bundle-card">
          <div class="bundle-head">
            <div>
              <span class="bundle-sku">{{ item.b.bundleSku }} · {{ item.b.channel }}</span>
              <h3>{{ item.b.title }}</h3>
            </div>
            <div class="bundle-price">
              <small>Set Satış Fiyatı</small>
              <strong>₺{{ item.b.salePrice.toLocaleString('tr-TR') }}</strong>
            </div>
          </div>

          <div class="bundle-stats">
            <span class="pill-chip">Hazır Kapasite: <strong>{{ item.m.buildableSets }} set</strong></span>
            <span class="pill-chip">Maliyet: <strong>₺{{ item.m.bundleCost.toLocaleString('tr-TR') }}</strong></span>
            <span class="badge" [ngClass]="item.m.marginPct >= 15 ? 'badge-success' : 'badge-warning'">Net Marj %{{ item.m.marginPct }}</span>
          </div>

          <div class="comp-list">
            @for (c of item.b.components; track c.sku) {
            <div class="comp-row">
              <span><strong>{{ c.name }}</strong> <small>({{ c.sku }})</small></span>
              <span>{{ c.qtyPerBundle }} ad/set · Stok: {{ c.availableStock }}</span>
            </div>
            }
          </div>

          <div class="bundle-foot">
            <span class="badge" [ngClass]="item.b.isActive ? 'badge-success' : 'badge-danger'">{{ item.b.isActive ? 'Satışta' : 'Pasif' }}</span>
            <button type="button" class="btn btn-secondary btn-sm" (click)="toggle(item.b)">
              {{ item.b.isActive ? 'Satışı Durdur' : 'Satışa Aç' }}
            </button>
          </div>
        </div>
        }
      </div>

      @if (showModal()) {
      <div class="overlay" (click)="showModal.set(false)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <h3>Yeni Paket / Set (Bundle) Oluştur</h3>
          <button type="button" class="act-btn" (click)="showModal.set(false)"><span class="material-icons-outlined">close</span></button>
        </div>
        <div class="form-grid">
          <div class="form-group"><label class="form-label">Set Adı</label><input class="form-input" [(ngModel)]="draft.title" placeholder="Örn: Atölye Pro Set" /></div>
          <div class="form-group">
            <label class="form-label">Satış Kanalı</label>
            <select class="form-input" [(ngModel)]="draft.channel">
              <option value="Tümü">Tümü</option>
              <option value="Pazaryeri">Pazaryeri</option>
              <option value="B2B Bayi">B2B Bayi</option>
              <option value="Mağaza POS">Mağaza POS</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">Set Satış Fiyatı (₺)</label><input type="number" min="1" class="form-input" [(ngModel)]="draft.salePrice" /></div>
        </div>
        <div class="comp-edit-box">
          <div class="comp-edit-head">
            <span>Set Bileşenleri</span>
            <button type="button" class="btn btn-secondary btn-sm" (click)="addComponent()">+ Bileşen Ekle</button>
          </div>
          @for (c of draft.components; track $index) {
          <div class="comp-edit-row">
            <input class="form-input" [(ngModel)]="c.name" placeholder="Bileşen ürün adı" />
            <input class="form-input" type="number" min="1" [(ngModel)]="c.qtyPerBundle" placeholder="Ad/Set" />
            <input class="form-input" type="number" min="0" [(ngModel)]="c.availableStock" placeholder="Stok" />
            <input class="form-input" type="number" min="0" [(ngModel)]="c.unitCost" placeholder="Maliyet ₺" />
          </div>
          }
        </div>
        <div class="preview-strip">
          <span>Hazır Kapasite: <strong>{{ draftPreview().buildableSets }} set</strong></span>
          <span>Maliyet: <strong>₺{{ draftPreview().bundleCost.toLocaleString('tr-TR') }}</strong></span>
          <span>Net Marj: <strong style="color: var(--primary-400)">%{{ draftPreview().marginPct }}</strong></span>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="showModal.set(false)">İptal</button>
          <button type="button" class="btn btn-primary" (click)="saveBundle()">Seti Yayınla</button>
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
      .kpi-num { font-size: 1.42rem; font-weight: 700; color: var(--text-primary); }
      .kpi-box small { font-size: 0.72rem; color: var(--text-secondary); }
      .bundle-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(380px, 1fr)); gap: 16px; }
      .bundle-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; padding: 20px; display: flex; flex-direction: column; gap: 14px; }
      .bundle-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
      .bundle-sku { display: inline-block; padding: 2px 10px; border-radius: 999px; background: rgba(var(--primary-rgb), 0.14); color: var(--primary-400); font-size: 0.72rem; font-weight: 700; margin-bottom: 4px; }
      .bundle-head h3 { font-size: 1.05rem; font-weight: 700; color: var(--text-primary); }
      .bundle-price { text-align: right; }
      .bundle-price small { display: block; font-size: 0.7rem; color: var(--text-muted); }
      .bundle-price strong { font-size: 1.2rem; color: var(--primary-400); }
      .bundle-stats { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
      .pill-chip { padding: 4px 11px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); font-size: 0.76rem; color: var(--text-secondary); }
      .pill-chip strong { color: var(--text-primary); }
      .comp-list { background: var(--bg-elevated); border-radius: 16px; padding: 12px; display: flex; flex-direction: column; gap: 7px; }
      .comp-row { display: flex; justify-content: space-between; gap: 8px; font-size: 0.78rem; color: var(--text-secondary); }
      .comp-row strong { color: var(--text-primary); font-weight: 500; }
      .comp-row small { color: var(--text-muted); }
      .bundle-foot { display: flex; justify-content: space-between; align-items: center; }
      .act-btn { width: 32px; height: 32px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-secondary); display: inline-flex; align-items: center; justify-content: center; }
      .erp-modal { width: 660px; max-width: 94vw; border-radius: 26px; padding: 24px; }
      .modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
      .form-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
      .comp-edit-box { margin-top: 14px; padding: 14px; border-radius: 16px; background: var(--bg-elevated); display: flex; flex-direction: column; gap: 8px; }
      .comp-edit-head { display: flex; justify-content: space-between; align-items: center; font-size: 0.82rem; font-weight: 600; }
      .comp-edit-row { display: grid; grid-template-columns: 2fr 70px 75px 95px; gap: 8px; }
      .preview-strip { margin-top: 12px; padding: 11px 14px; border-radius: 14px; background: var(--bg-elevated); border: 1px solid rgba(var(--primary-rgb), 0.3); display: flex; justify-content: space-between; flex-wrap: wrap; gap: 10px; font-size: 0.82rem; color: var(--text-secondary); }
      .preview-strip strong { color: var(--text-primary); }
      .modal-foot { display: flex; justify-content: flex-end; gap: 10px; margin-top: 16px; }
      @media (max-width: 900px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } .form-grid, .comp-edit-row { grid-template-columns: 1fr; } }
    `]
})
export class ProductBundlesComponent implements OnInit {
    private srv = inject(ProductBundlesService);
    private toast = inject(ToastService);

    bundles = signal<ProductBundle[]>([]);
    showModal = signal(false);

    draft: { title: string; channel: ProductBundle['channel']; salePrice: number; components: BundleComponentItem[] } = this.emptyDraft();

    readonly evaluated = computed(() => this.bundles().map(b => ({ b, m: computeBundleCapacity(b) })));
    readonly totalBuildableSets = computed(() => this.evaluated().reduce((s, x) => s + x.m.buildableSets, 0));
    readonly activeCount = computed(() => this.bundles().filter(b => b.isActive).length);
    readonly potentialRevenue = computed(() => this.evaluated().reduce((s, x) => s + x.m.buildableSets * x.b.salePrice, 0));
    readonly avgMargin = computed(() => {
        const list = this.evaluated();
        if (!list.length) return '0.0';
        return (list.reduce((s, x) => s + x.m.marginPct, 0) / list.length).toFixed(1);
    });

    ngOnInit(): void {
        this.srv.getAll().subscribe(rows => this.bundles.set(rows));
    }

    openCreate(): void {
        this.draft = this.emptyDraft();
        this.showModal.set(true);
    }

    addComponent(): void {
        this.draft.components.push({ sku: `SKU-${Math.floor(100 + Math.random() * 899)}`, name: '', qtyPerBundle: 1, availableStock: 20, unitCost: 250 });
    }

    draftPreview() {
        return computeBundleCapacity({ id: 'draft', bundleSku: 'SET', isActive: true, ...this.draft });
    }

    saveBundle(): void {
        const valid = this.draft.components.filter(c => c.name.trim() && c.qtyPerBundle > 0);
        if (!this.draft.title.trim() || this.draft.salePrice <= 0 || valid.length === 0) {
            this.toast.warning('Eksik Bilgi', 'Set adı, satış fiyatı ve en az bir bileşen girin.');
            return;
        }
        this.srv.create({ ...this.draft, title: this.draft.title.trim(), components: valid }).subscribe(created => {
            this.bundles.update(list => [created, ...list]);
            this.showModal.set(false);
            this.toast.success('Set Oluşturuldu', `${created.bundleSku} — ${created.title}`);
        });
    }

    toggle(b: ProductBundle): void {
        this.srv.toggle(b.id).subscribe(updated => {
            if (!updated) return;
            this.bundles.update(list => list.map(x => x.id === b.id ? updated : x));
            this.toast.info('Set Güncellendi', `${b.bundleSku} → ${updated.isActive ? 'Satışta' : 'Pasif'}`);
        });
    }

    private emptyDraft() {
        return {
            title: '',
            channel: 'Pazaryeri' as ProductBundle['channel'],
            salePrice: 2500,
            components: [
                { sku: 'SKU-101', name: '', qtyPerBundle: 1, availableStock: 30, unitCost: 1200 },
                { sku: 'SKU-102', name: '', qtyPerBundle: 2, availableStock: 50, unitCost: 350 }
            ]
        };
    }
}
