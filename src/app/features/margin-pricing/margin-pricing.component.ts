import { sanitizeCsvDocument } from '../../core/security/security.util';
import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
    calculateUnitMargin,
    suggestPriceForTargetMargin
} from '../../core/services/margin-pricing.util';
import { ToastService } from '../../core/services/toast.service';

@Component({
    selector: 'app-margin-pricing',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Maliyet, Komisyon &amp; Kârlılık Simülatörü</h1>
          <p class="erp-sub">Pazaryeri komisyonu, kargo, KDV, POS ve iade payı dahil gerçek net birim kâr ve hedef marj fiyat hesaplayıcı</p>
        </div>
        <div class="erp-actions">
          <button type="button" class="btn btn-secondary" (click)="exportComparisonCsv()">
            <span class="material-icons-outlined">download</span>
            <span>Kanal Karşılaştırma CSV</span>
          </button>
          <button type="button" class="btn btn-secondary" (click)="copyAnalysis()">
            <span class="material-icons-outlined">content_copy</span>
            <span>Analizi Kopyala</span>
          </button>
          <button type="button" class="btn btn-primary" (click)="applyTargetPrice()">
            <span class="material-icons-outlined">auto_fix_high</span>
            <span>Hedef Fiyatı Uygula</span>
          </button>
        </div>
      </div>

      <!-- Channel Presets -->
      <div class="tab-pills">
        <button type="button" class="tab-pill" [class.active]="channel() === 'Trendyol'" (click)="applyPreset('Trendyol', 18, 95, 1.85, 3)">Trendyol (%18)</button>
        <button type="button" class="tab-pill" [class.active]="channel() === 'Hepsiburada'" (click)="applyPreset('Hepsiburada', 16, 90, 1.85, 2.5)">Hepsiburada (%16)</button>
        <button type="button" class="tab-pill" [class.active]="channel() === 'N11'" (click)="applyPreset('N11', 15, 85, 1.85, 2)">N11 (%15)</button>
        <button type="button" class="tab-pill" [class.active]="channel() === 'Web'" (click)="applyPreset('Web', 0, 80, 2.2, 1.5)">Kendi E-Ticaret</button>
        <button type="button" class="tab-pill" [class.active]="channel() === 'B2B'" (click)="applyPreset('B2B', 0, 0, 0, 0.5)">Toptan / B2B</button>
      </div>

      <!-- KPI Strip -->
      <div class="kpi-strip">
        <div class="kpi-box" [style.--accent]="result().netProfit >= 0 ? 'var(--cat-lime)' : 'var(--cat-red)'">
          <span class="kpi-lbl">Gerçek Net Birim Kâr</span>
          <strong class="kpi-num" [style.color]="result().netProfit >= 0 ? 'var(--primary-400)' : 'var(--danger)'">
            ₺{{ result().netProfit.toLocaleString('tr-TR', { minimumFractionDigits: 2 }) }}
          </strong>
          <small>Net Kâr Marjı: %{{ result().netMarginPct }} · ROI: %{{ result().roiPct }}</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-orange)">
          <span class="kpi-lbl">Başabaş Satış Fiyatı (KDV Dahil)</span>
          <strong class="kpi-num">₺{{ result().breakEvenSaleGross.toLocaleString('tr-TR', { minimumFractionDigits: 2 }) }}</strong>
          <small>Bu fiyatın altı zarar yazar</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-blue)">
          <span class="kpi-lbl">%{{ targetMarginPct() }} Marj İçin Önerilen Fiyat</span>
          <strong class="kpi-num">₺{{ recommendedPrice().toLocaleString('tr-TR', { minimumFractionDigits: 2 }) }}</strong>
          <small>Hedef net marj satış fiyatı</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-purple)">
          <span class="kpi-lbl">Ödenecek Net KDV Farkı</span>
          <strong class="kpi-num">₺{{ result().netVatPayable.toLocaleString('tr-TR', { minimumFractionDigits: 2 }) }}</strong>
          <small>Tahsil ₺{{ result().vatCollected }} − İndirilecek ₺{{ result().vatPaid }}</small>
        </div>
      </div>

      <!-- Calculator Grid -->
      <div class="calc-grid">
        <section class="table-card panel-pad">
          <h3>Maliyet &amp; Satış Parametreleri ({{ channel() }})</h3>
          <div class="form-grid">
            <div class="form-group"><label class="form-label">Ürün Adı / SKU</label><input class="form-input" [ngModel]="productLabel()" (ngModelChange)="productLabel.set($event)" /></div>
            <div class="form-group"><label class="form-label">Alış Maliyeti — KDV Hariç (₺)</label><input type="number" min="0" class="form-input" [ngModel]="purchaseCostNet()" (ngModelChange)="purchaseCostNet.set(+$event)" /></div>
            <div class="form-group"><label class="form-label">Satış Fiyatı — KDV Dahil (₺)</label><input type="number" min="0" class="form-input" [ngModel]="salePriceGross()" (ngModelChange)="salePriceGross.set(+$event)" /></div>
            <div class="form-group"><label class="form-label">KDV Oranı (%)</label><input type="number" min="0" max="40" class="form-input" [ngModel]="vatRatePct()" (ngModelChange)="vatRatePct.set(+$event)" /></div>
            <div class="form-group"><label class="form-label">Pazaryeri Komisyonu (%)</label><input type="number" min="0" max="50" step="0.5" class="form-input" [ngModel]="marketplaceCommissionPct()" (ngModelChange)="marketplaceCommissionPct.set(+$event)" /></div>
            <div class="form-group"><label class="form-label">POS / Ödeme Komisyonu (%)</label><input type="number" min="0" max="20" step="0.1" class="form-input" [ngModel]="posFeePct()" (ngModelChange)="posFeePct.set(+$event)" /></div>
            <div class="form-group"><label class="form-label">Kargo Maliyeti (₺)</label><input type="number" min="0" class="form-input" [ngModel]="shippingCost()" (ngModelChange)="shippingCost.set(+$event)" /></div>
            <div class="form-group"><label class="form-label">Paketleme / Koli (₺)</label><input type="number" min="0" class="form-input" [ngModel]="packagingCost()" (ngModelChange)="packagingCost.set(+$event)" /></div>
            <div class="form-group"><label class="form-label">İade / Fire Payı (%)</label><input type="number" min="0" max="30" step="0.5" class="form-input" [ngModel]="returnAllowancePct()" (ngModelChange)="returnAllowancePct.set(+$event)" /></div>
            <div class="form-group"><label class="form-label">Hedef Net Marj (%)</label><input type="number" min="5" max="70" class="form-input" [ngModel]="targetMarginPct()" (ngModelChange)="targetMarginPct.set(+$event)" /></div>
          </div>
        </section>

        <section class="table-card panel-pad">
          <h3>Birim Maliyet Dağılımı</h3>
          <div class="breakdown-list">
            <div class="bk-row"><span>Satış Geliri (KDV Hariç)</span><strong>₺{{ result().salePriceNet.toLocaleString('tr-TR', { minimumFractionDigits: 2 }) }}</strong></div>
            <div class="bk-row"><span>Ürün Alış Maliyeti</span><span>− ₺{{ purchaseCostNet().toLocaleString('tr-TR', { minimumFractionDigits: 2 }) }}</span></div>
            <div class="bk-row"><span>Pazaryeri Komisyonu (%{{ marketplaceCommissionPct() }})</span><span>− ₺{{ result().commissionFee.toLocaleString('tr-TR', { minimumFractionDigits: 2 }) }}</span></div>
            <div class="bk-row"><span>POS Kesintisi (%{{ posFeePct() }})</span><span>− ₺{{ result().posFee.toLocaleString('tr-TR', { minimumFractionDigits: 2 }) }}</span></div>
            <div class="bk-row"><span>Kargo + Paketleme</span><span>− ₺{{ (shippingCost() + packagingCost()).toLocaleString('tr-TR', { minimumFractionDigits: 2 }) }}</span></div>
            <div class="bk-row"><span>İade Risk Karşılığı (%{{ returnAllowancePct() }})</span><span>− ₺{{ result().returnProvision.toLocaleString('tr-TR', { minimumFractionDigits: 2 }) }}</span></div>
            <div class="bk-row bk-row--total">
              <span>Net Birim Kâr</span>
              <strong [style.color]="result().netProfit >= 0 ? 'var(--primary-400)' : 'var(--danger)'">
                ₺{{ result().netProfit.toLocaleString('tr-TR', { minimumFractionDigits: 2 }) }} (%{{ result().netMarginPct }})
              </strong>
            </div>
          </div>
        </section>
      </div>

      <!-- Multi-Channel Comparison Matrix -->
      <section class="table-card panel-pad">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <h3>Kanallar Arası Canlı Kârlılık Karşılaştırması (₺{{ salePriceGross().toLocaleString('tr-TR') }})</h3>
          <span class="muted-txt" style="font-size:0.78rem; color:var(--text-muted)">Satıra tıklayarak ilgili kanala geçiş yapabilirsiniz</span>
        </div>
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Satış Kanalı</th>
                <th>Komisyon</th>
                <th>Kargo</th>
                <th>Başabaş Fiyat</th>
                <th>Net Birim Kâr</th>
                <th>Net Marj</th>
                <th>%{{ targetMarginPct() }} Hedef Fiyat</th>
              </tr>
            </thead>
            <tbody>
              @for (c of channelComparison(); track c.name) {
              <tr style="cursor:pointer" [style.background]="channel() === c.name ? 'rgba(var(--primary-rgb),0.08)' : ''"
                  (click)="applyPreset(c.name, c.comm, c.ship, c.pos, c.ret)">
                <td style="font-weight:700; color:var(--text-primary)">{{ c.name }}</td>
                <td>%{{ c.comm }}</td>
                <td>₺{{ c.ship }}</td>
                <td>₺{{ c.calc.breakEvenSaleGross.toLocaleString('tr-TR', { minimumFractionDigits: 2 }) }}</td>
                <td [style.color]="c.calc.netProfit >= 0 ? 'var(--primary-400)' : 'var(--danger)'" style="font-weight:700">
                  ₺{{ c.calc.netProfit.toLocaleString('tr-TR', { minimumFractionDigits: 2 }) }}
                </td>
                <td><span class="badge" [ngClass]="c.calc.netMarginPct >= targetMarginPct() ? 'badge-success' : c.calc.netMarginPct >= 0 ? 'badge-warning' : 'badge-danger'">%{{ c.calc.netMarginPct }}</span></td>
                <td style="font-weight:600">₺{{ c.suggested.toLocaleString('tr-TR', { minimumFractionDigits: 2 }) }}</td>
              </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    </div>
    `,
    styles: [`
      .erp-page { max-width: var(--content-max-width); margin: 0 auto; display: flex; flex-direction: column; gap: 18px; }
      .erp-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px; }
      .erp-title { font-size: 1.9rem; font-weight: 700; letter-spacing: -0.03em; }
      .erp-sub { font-size: 0.84rem; color: var(--text-muted); margin-top: 2px; }
      .erp-actions { display: flex; gap: 10px; flex-wrap: wrap; }
      .tab-pills { display: inline-flex; padding: 4px; border-radius: 999px; background: var(--bg-card); border: 1px solid var(--border-color); flex-wrap: wrap; }
      .tab-pill { padding: 7px 14px; border-radius: 999px; font-size: 0.8rem; color: var(--text-secondary); font-weight: 500; }
      .tab-pill.active { background: var(--bg-hover); color: var(--text-primary); font-weight: 600; }
      .kpi-strip { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
      .kpi-box { background: var(--bg-card); border: 1px solid var(--border-color); border-top: 3px solid var(--accent); border-radius: 20px; padding: 16px 18px; display: flex; flex-direction: column; gap: 4px; }
      .kpi-lbl { font-size: 0.76rem; color: var(--text-muted); }
      .kpi-num { font-size: 1.42rem; font-weight: 700; color: var(--text-primary); }
      .kpi-box small { font-size: 0.72rem; color: var(--text-secondary); }
      .table-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; }
      .panel-pad { padding: 20px; display: flex; flex-direction: column; gap: 14px; }
      .panel-pad h3 { font-size: 1.05rem; font-weight: 700; color: var(--text-primary); }
      .calc-grid { display: grid; grid-template-columns: 1.35fr 1fr; gap: 16px; }
      .form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
      .breakdown-list { display: flex; flex-direction: column; gap: 10px; }
      .bk-row { display: flex; justify-content: space-between; align-items: center; padding: 10px 12px; border-radius: 12px; background: var(--bg-elevated); font-size: 0.84rem; color: var(--text-secondary); }
      .bk-row strong { color: var(--text-primary); }
      .bk-row--total { border: 1px solid rgba(var(--primary-rgb), 0.35); background: rgba(var(--primary-rgb), 0.08); font-weight: 700; color: var(--text-primary); }
      @media (max-width: 960px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } .calc-grid, .form-grid { grid-template-columns: 1fr; } }
    `]
})
export class MarginPricingComponent {
    private toast = inject(ToastService);

    channel = signal('Trendyol');
    productLabel = signal('Bosch GSR 18V-55 Akülü Vidalama');
    purchaseCostNet = signal(4850);
    salePriceGross = signal(8490);
    vatRatePct = signal(20);
    marketplaceCommissionPct = signal(18);
    posFeePct = signal(1.85);
    shippingCost = signal(95);
    packagingCost = signal(35);
    returnAllowancePct = signal(3);
    targetMarginPct = signal(22);

    readonly result = computed(() => calculateUnitMargin({
        purchaseCostNet: this.purchaseCostNet(),
        vatRatePct: this.vatRatePct(),
        salePriceGross: this.salePriceGross(),
        marketplaceCommissionPct: this.marketplaceCommissionPct(),
        posFeePct: this.posFeePct(),
        shippingCost: this.shippingCost(),
        packagingCost: this.packagingCost(),
        returnAllowancePct: this.returnAllowancePct()
    }));

    readonly recommendedPrice = computed(() => suggestPriceForTargetMargin({
        purchaseCostNet: this.purchaseCostNet(),
        vatRatePct: this.vatRatePct(),
        marketplaceCommissionPct: this.marketplaceCommissionPct(),
        posFeePct: this.posFeePct(),
        shippingCost: this.shippingCost(),
        packagingCost: this.packagingCost(),
        returnAllowancePct: this.returnAllowancePct()
    }, this.targetMarginPct()));

    private readonly channelDefs = [
        { name: 'Trendyol', comm: 18, ship: 95, pos: 1.85, ret: 3 },
        { name: 'Hepsiburada', comm: 16, ship: 90, pos: 1.85, ret: 2.5 },
        { name: 'N11', comm: 15, ship: 85, pos: 1.85, ret: 2 },
        { name: 'Web', comm: 0, ship: 80, pos: 2.2, ret: 1.5 },
        { name: 'B2B', comm: 0, ship: 0, pos: 0, ret: 0.5 }
    ];

    readonly channelComparison = computed(() =>
        this.channelDefs.map(def => {
            const base = {
                purchaseCostNet: this.purchaseCostNet(),
                vatRatePct: this.vatRatePct(),
                marketplaceCommissionPct: def.comm,
                posFeePct: def.pos,
                shippingCost: def.ship,
                packagingCost: this.packagingCost(),
                returnAllowancePct: def.ret
            };
            return {
                ...def,
                calc: calculateUnitMargin({ ...base, salePriceGross: this.salePriceGross() }),
                suggested: suggestPriceForTargetMargin(base, this.targetMarginPct())
            };
        })
    );

    exportComparisonCsv(): void {
        const headers = ['Ürün', 'Kanal', 'Satış (₺)', 'Alış Net (₺)', 'Komisyon (%)', 'Kargo (₺)', 'Başabaş (₺)', 'Net Kâr (₺)', 'Net Marj (%)', 'Hedef Fiyat (₺)'];
        const rows = this.channelComparison().map(c => [
            this.productLabel(), c.name, this.salePriceGross(), this.purchaseCostNet(),
            c.comm, c.ship, c.calc.breakEvenSaleGross, c.calc.netProfit, c.calc.netMarginPct, c.suggested
        ]);
        const csv = '\uFEFF' + [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
        const blob = new Blob([sanitizeCsvDocument(csv)], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `kanal-karlilik-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        this.toast.success('CSV İndirildi', 'Çoklu kanal kârlılık tablosu indirildi.');
    }

    applyPreset(name: string, comm: number, ship: number, pos: number, ret: number): void {
        this.channel.set(name);
        this.marketplaceCommissionPct.set(comm);
        this.shippingCost.set(ship);
        this.posFeePct.set(pos);
        this.returnAllowancePct.set(ret);
    }

    applyTargetPrice(): void {
        const suggested = this.recommendedPrice();
        if (suggested <= 0) {
            this.toast.warning('Hesaplanamadı', 'Komisyon ve hedef marj toplamı %100 sınırını aşıyor.');
            return;
        }
        this.salePriceGross.set(suggested);
        this.toast.success('Hedef Fiyat Uygulandı', `%${this.targetMarginPct()} net marj için ₺${suggested.toLocaleString('tr-TR')}`);
    }

    copyAnalysis(): void {
        const r = this.result();
        const text = `MULTIFO KÂRLILIK ANALİZİ (${this.channel()})\nÜrün: ${this.productLabel()}\nSatış (KDV Dahil): ₺${this.salePriceGross().toLocaleString('tr-TR')}\nAlış (KDV Hariç): ₺${this.purchaseCostNet().toLocaleString('tr-TR')}\nKomisyon + POS: ₺${(r.commissionFee + r.posFee).toLocaleString('tr-TR')}\nBaşabaş Fiyat: ₺${r.breakEvenSaleGross.toLocaleString('tr-TR')}\nNet Kâr: ₺${r.netProfit.toLocaleString('tr-TR')} (%${r.netMarginPct} marj)`;
        navigator.clipboard?.writeText(text).then(() =>
            this.toast.success('Kopyalandı', 'Fiyat ve kârlılık analizi panoya kopyalandı.')
        );
    }
}
