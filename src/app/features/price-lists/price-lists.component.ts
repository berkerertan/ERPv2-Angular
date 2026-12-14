import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PriceListService } from '../../core/services/price-list.service';
import { ToastService } from '../../core/services/toast.service';
import { CampaignRule, PriceList } from '../../core/models/price-list.model';

@Component({
    selector: 'app-price-lists',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Fiyat Listeleri &amp; Kampanyalar<span class="curly">{{ '{' }}{{ priceLists().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">Müşteri segmenti bazlı fiyat listeleri, tek tıkla iskonto/zam ayarı ve kampanya kuralları</p>
        </div>
        <div class="erp-actions">
          <div class="tab-pills">
            <button type="button" class="tab-pill" [class.active]="tab() === 'lists'" (click)="tab.set('lists')">Fiyat Listeleri ({{ priceLists().length }})</button>
            <button type="button" class="tab-pill" [class.active]="tab() === 'campaigns'" (click)="tab.set('campaigns')">Kampanya Motoru ({{ campaigns().length }})</button>
          </div>
          <button type="button" class="btn btn-primary" (click)="showModal.set(true)">
            <span class="material-icons-outlined">add</span>
            <span>Yeni Fiyat Listesi</span>
          </button>
        </div>
      </div>

      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-blue)">
          <span class="kpi-lbl">Aktif Fiyat Listesi</span>
          <strong class="kpi-num">{{ priceLists().length }}</strong>
          <small>Toptan, Perakende, VIP, İhracat</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-lime)">
          <span class="kpi-lbl">Aktif Kampanya</span>
          <strong class="kpi-num" style="color:var(--primary-400)">{{ activeCampaignCount() }}</strong>
          <small>POS &amp; Sipariş otomatik uygular</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-purple)">
          <span class="kpi-lbl">Toplam Kampanya Kullanımı</span>
          <strong class="kpi-num">{{ totalCampaignUsage() }}</strong>
          <small>Bu ay uygulanan indirim</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-orange)">
          <span class="kpi-lbl">Ortalama Bayi İskontosu</span>
          <strong class="kpi-num">%{{ avgDiscount() }}</strong>
          <small>Tüm listeler ortalaması</small>
        </div>
      </div>

      @if (tab() === 'lists') {
      <div class="cards-grid">
        @for (pl of priceLists(); track pl.id) {
        <div class="pl-card">
          <div class="pl-top">
            <div>
              <span class="code-pill">{{ pl.code }} · {{ pl.currency }}</span>
              <h3>{{ pl.name }}</h3>
              <p class="muted-txt">Segment: {{ pl.segment }} · Geçerlilik: {{ pl.validUntil }}</p>
            </div>
            <span class="disc-badge">-%{{ pl.discountPercent }}</span>
          </div>

          <div class="pl-meta">
            <span>{{ pl.productCount }} ürün tanımlı</span>
            <span class="badge badge-success">Aktif</span>
          </div>

          <div class="pl-actions">
            <button type="button" class="btn btn-secondary btn-sm" (click)="adjust(pl, -2)">İskonto -%2</button>
            <button type="button" class="btn btn-primary btn-sm" (click)="adjust(pl, 2)">İskonto +%2</button>
          </div>
        </div>
        }
      </div>
      }

      @if (tab() === 'campaigns') {
      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Kampanya Adı</th>
                <th>Koşul</th>
                <th>Avantaj</th>
                <th>Geçerlilik</th>
                <th>Kullanım</th>
                <th>Durum</th>
                <th style="text-align:right">Anahtar</th>
              </tr>
            </thead>
            <tbody>
              @for (c of campaigns(); track c.id) {
              <tr>
                <td class="strong-txt">{{ c.name }}</td>
                <td class="muted-txt">{{ c.conditionText }}</td>
                <td class="strong-txt" style="color:var(--primary-400)">{{ c.discountLabel }}</td>
                <td class="muted-txt">{{ c.validRange }}</td>
                <td>{{ c.usageCount }} kez</td>
                <td><span class="badge" [ngClass]="c.isActive ? 'badge-success' : 'badge-warning'">{{ c.isActive ? 'Aktif' : 'Duraklatıldı' }}</span></td>
                <td style="text-align:right">
                  <button type="button" class="btn btn-secondary btn-sm" (click)="toggleCamp(c)">
                    {{ c.isActive ? 'Duraklat' : 'Aktifleştir' }}
                  </button>
                </td>
              </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
      }

      @if (showModal()) {
      <div class="overlay" (click)="showModal.set(false)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <h3>Yeni Fiyat Listesi</h3>
          <button type="button" class="act-btn" (click)="showModal.set(false)"><span class="material-icons-outlined">close</span></button>
        </div>
        <div class="form-grid">
          <div class="form-group"><label class="form-label">Liste Kodu</label><input class="form-input" [(ngModel)]="draft.code" /></div>
          <div class="form-group"><label class="form-label">Liste Adı</label><input class="form-input" [(ngModel)]="draft.name" placeholder="Örn: 2027 Marmara Bayi" /></div>
          <div class="form-group">
            <label class="form-label">Segment</label>
            <select class="form-input" [(ngModel)]="draft.segment">
              <option value="Toptan Bayi">Toptan Bayi</option>
              <option value="Perakende">Perakende</option>
              <option value="VIP Kurumsal">VIP Kurumsal</option>
              <option value="İhracat">İhracat</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Para Birimi</label>
            <select class="form-input" [(ngModel)]="draft.currency">
              <option value="TRY">TRY</option>
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">Varsayılan İskonto (%)</label><input type="number" class="form-input" [(ngModel)]="draft.discountPercent" /></div>
          <div class="form-group"><label class="form-label">Geçerlilik Tarihi</label><input type="date" class="form-input" [(ngModel)]="draft.validUntil" /></div>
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
      .erp-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
      .tab-pills { display: inline-flex; padding: 4px; border-radius: 999px; background: var(--bg-card); border: 1px solid var(--border-color); }
      .tab-pill { padding: 7px 14px; border-radius: 999px; font-size: 0.8rem; color: var(--text-secondary); font-weight: 500; }
      .tab-pill.active { background: var(--bg-hover); color: var(--text-primary); font-weight: 600; }
      .kpi-strip { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
      .kpi-box { background: var(--bg-card); border: 1px solid var(--border-color); border-top: 3px solid var(--accent); border-radius: 20px; padding: 16px 18px; display: flex; flex-direction: column; gap: 4px; }
      .kpi-lbl { font-size: 0.76rem; color: var(--text-muted); }
      .kpi-num { font-size: 1.48rem; font-weight: 700; color: var(--text-primary); }
      .kpi-box small { font-size: 0.72rem; color: var(--text-secondary); }
      .cards-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(310px, 1fr)); gap: 16px; }
      .pl-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; padding: 20px; display: flex; flex-direction: column; gap: 14px; }
      .pl-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; }
      .code-pill { display: inline-block; padding: 2px 9px; border-radius: 999px; background: rgba(185,255,102,0.14); color: var(--primary-400); font-size: 0.72rem; font-weight: 700; margin-bottom: 5px; }
      .pl-top h3 { font-size: 1.02rem; font-weight: 700; }
      .disc-badge { padding: 6px 12px; border-radius: 999px; background: var(--cat-blue); color: #fff; font-weight: 700; font-size: 0.85rem; flex-shrink: 0; }
      .pl-meta { display: flex; justify-content: space-between; align-items: center; font-size: 0.8rem; color: var(--text-secondary); background: var(--bg-elevated); padding: 10px 12px; border-radius: 14px; }
      .pl-actions { display: flex; gap: 8px; justify-content: flex-end; }
      .table-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; overflow: hidden; }
      .table-responsive { overflow-x: auto; }
      .strong-txt { color: var(--text-primary); font-weight: 600; }
      .muted-txt { color: var(--text-muted); font-size: 0.75rem; }
      .act-btn { width: 32px; height: 32px; border-radius: 999px; background: var(--bg-elevated); color: var(--text-secondary); display: inline-flex; align-items: center; justify-content: center; }
      .erp-modal { width: 580px; max-width: 94vw; border-radius: 26px; padding: 24px; }
      .modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
      .form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
      .modal-foot { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
      @media (max-width: 900px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } .form-grid { grid-template-columns: 1fr; } }
    `]
})
export class PriceListsComponent implements OnInit {
    private plService = inject(PriceListService);
    private toast = inject(ToastService);

    tab = signal<'lists' | 'campaigns'>('lists');
    priceLists = signal<PriceList[]>([]);
    campaigns = signal<CampaignRule[]>([]);
    showModal = signal(false);

    draft = { code: 'FYT-NEW', name: '', segment: 'Toptan Bayi' as PriceList['segment'], currency: 'TRY' as PriceList['currency'], discountPercent: 10, productCount: 150, validUntil: '2027-12-31', isActive: true };

    readonly activeCampaignCount = computed(() => this.campaigns().filter(c => c.isActive).length);
    readonly totalCampaignUsage = computed(() => this.campaigns().reduce((s, c) => s + c.usageCount, 0));
    readonly avgDiscount = computed(() => {
        const list = this.priceLists();
        return list.length ? Math.round(list.reduce((s, p) => s + p.discountPercent, 0) / list.length) : 0;
    });

    ngOnInit(): void {
        this.plService.getPriceLists().subscribe(l => this.priceLists.set(l));
        this.plService.getCampaigns().subscribe(c => this.campaigns.set(c));
    }

    adjust(pl: PriceList, delta: number): void {
        this.plService.adjustDiscount(pl.id, delta).subscribe(updated => {
            if (updated) {
                this.priceLists.update(list => list.map(x => x.id === pl.id ? updated : x));
                this.toast.success('İskonto Güncellendi', `${pl.name}: %${updated.discountPercent}`);
            }
        });
    }

    toggleCamp(c: CampaignRule): void {
        this.plService.toggleCampaign(c.id).subscribe(updated => {
            if (updated) {
                this.campaigns.update(list => list.map(x => x.id === c.id ? updated : x));
                this.toast.info('Kampanya Durumu', `${c.name} → ${updated.isActive ? 'Aktif' : 'Duraklatıldı'}`);
            }
        });
    }

    save(): void {
        if (!this.draft.name.trim()) {
            this.toast.warning('Eksik Bilgi', 'Fiyat listesi adını girin.');
            return;
        }
        this.plService.createPriceList({ ...this.draft, name: this.draft.name.trim() }).subscribe(created => {
            this.priceLists.update(list => [created, ...list]);
            this.showModal.set(false);
            this.toast.success('Fiyat Listesi Oluşturuldu', `${created.code} — ${created.name}`);
        });
    }
}
