import { sanitizeCsvDocument } from '../../core/security/security.util';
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
          <p class="erp-sub">Müşteri segmenti bazlı fiyat listeleri, toplu iskonto/zam ayarı ve kampanya motoru</p>
        </div>
        <div class="erp-actions">
          <div class="tab-pills">
            <button type="button" class="tab-pill" [class.active]="tab() === 'lists'" (click)="tab.set('lists')">Fiyat Listeleri ({{ priceLists().length }})</button>
            <button type="button" class="tab-pill" [class.active]="tab() === 'campaigns'" (click)="tab.set('campaigns')">Kampanya Motoru ({{ campaigns().length }})</button>
          </div>
          @if (tab() === 'lists') {
          <button type="button" class="btn btn-secondary" (click)="bulkAdjust(2)" title="Tüm listelerin iskontosunu +2 puan artır">
            <span class="material-icons-outlined">trending_down</span>
            <span>Toplu +%2 İskonto</span>
          </button>
          <button type="button" class="btn btn-secondary" (click)="bulkAdjust(-2)" title="Tüm listelerin iskontosunu 2 puan düşür">
            <span class="material-icons-outlined">trending_up</span>
            <span>Toplu -%2 İskonto</span>
          </button>
          }
          <button type="button" class="btn btn-secondary" (click)="exportCsv()">
            <span class="material-icons-outlined">download</span>
            <span>CSV Dışa Aktar</span>
          </button>
          @if (tab() === 'lists') {
          <button type="button" class="btn btn-primary" (click)="showModal.set(true)">
            <span class="material-icons-outlined">add</span>
            <span>Yeni Fiyat Listesi</span>
          </button>
          } @else {
          <button type="button" class="btn btn-primary" (click)="showCampaignModal.set(true)">
            <span class="material-icons-outlined">local_offer</span>
            <span>Yeni Kampanya Kuralı</span>
          </button>
          }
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

      <div class="filter-bar">
        <div class="search-box">
          <span class="material-icons-outlined">search</span>
          <input type="text" [placeholder]="tab() === 'lists' ? 'Liste kodu, ad veya segment ara...' : 'Kampanya adı, koşul veya avantaj ara...'"
                 [ngModel]="search()" (ngModelChange)="search.set($event)" />
        </div>
        @if (tab() === 'lists') {
        <div class="pill-filters">
          @for (seg of segments; track seg) {
          <button type="button" class="filter-pill" [class.active]="segmentFilter() === seg" (click)="segmentFilter.set(seg)">{{ seg }}</button>
          }
        </div>
        }
      </div>

      @if (tab() === 'lists') {
      <div class="cards-grid">
        @for (pl of filteredLists(); track pl.id) {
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
        } @empty {
        <div class="empty-card">Filtreye uyan fiyat listesi bulunamadı.</div>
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
              @for (c of filteredCampaigns(); track c.id) {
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
              } @empty {
              <tr><td colspan="7" style="text-align:center; padding:28px" class="muted-txt">Aramaya uyan kampanya bulunamadı.</td></tr>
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

      @if (showCampaignModal()) {
      <div class="overlay" (click)="showCampaignModal.set(false)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <h3>Yeni Kampanya Kuralı</h3>
          <button type="button" class="act-btn" (click)="showCampaignModal.set(false)"><span class="material-icons-outlined">close</span></button>
        </div>
        <div class="form-grid">
          <div class="form-group"><label class="form-label">Kampanya Adı</label><input class="form-input" [(ngModel)]="campDraft.name" placeholder="Örn: Bahar Bayi Sepet Fırsatı" /></div>
          <div class="form-group">
            <label class="form-label">Kural Tipi</label>
            <select class="form-input" [(ngModel)]="campDraft.ruleType">
              <option value="MinBasketDiscount">Minimum Sepet İndirimi</option>
              <option value="BuyXGetY">X Al Y Bedava</option>
              <option value="CategoryDiscount">Kategori İndirimi</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">Koşul Açıklaması</label><input class="form-input" [(ngModel)]="campDraft.conditionText" placeholder="₺25.000 üzeri tek sipariş" /></div>
          <div class="form-group"><label class="form-label">İndirim / Avantaj Etiketi</label><input class="form-input" [(ngModel)]="campDraft.discountLabel" placeholder="%10 Ek İskonto" /></div>
          <div class="form-group"><label class="form-label">Geçerlilik Aralığı</label><input class="form-input" [(ngModel)]="campDraft.validRange" placeholder="01 Oca – 31 Mar 2027" /></div>
          <div class="form-group">
            <label class="form-label">Başlangıç Durumu</label>
            <select class="form-input" [(ngModel)]="campDraft.isActive">
              <option [ngValue]="true">Hemen Aktif</option>
              <option [ngValue]="false">Taslak (Duraklatıldı)</option>
            </select>
          </div>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="showCampaignModal.set(false)">İptal</button>
          <button type="button" class="btn btn-primary" (click)="saveCampaign()">Kampanyayı Yayınla</button>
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
      .filter-bar { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
      .search-box { display: flex; align-items: center; gap: 8px; padding: 8px 14px; border-radius: 999px; background: var(--bg-card); border: 1px solid var(--border-color); min-width: 260px; flex: 1; max-width: 400px; }
      .search-box .material-icons-outlined { font-size: 18px; color: var(--text-muted); }
      .search-box input { background: transparent; border: none; color: var(--text-primary); width: 100%; font-size: 0.83rem; outline: none; }
      .pill-filters { display: flex; gap: 6px; flex-wrap: wrap; }
      .filter-pill { padding: 7px 14px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-secondary); font-size: 0.78rem; font-weight: 500; }
      .filter-pill.active { background: var(--cat-lime); color: #0b0f17; border-color: var(--cat-lime); font-weight: 600; }
      .cards-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(310px, 1fr)); gap: 16px; }
      .pl-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; padding: 20px; display: flex; flex-direction: column; gap: 14px; }
      .pl-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; }
      .code-pill { display: inline-block; padding: 2px 9px; border-radius: 999px; background: rgba(185,255,102,0.14); color: var(--primary-400); font-size: 0.72rem; font-weight: 700; margin-bottom: 5px; }
      .pl-top h3 { font-size: 1.02rem; font-weight: 700; }
      .disc-badge { padding: 6px 12px; border-radius: 999px; background: var(--cat-blue); color: #fff; font-weight: 700; font-size: 0.85rem; flex-shrink: 0; }
      .pl-meta { display: flex; justify-content: space-between; align-items: center; font-size: 0.8rem; color: var(--text-secondary); background: var(--bg-elevated); padding: 10px 12px; border-radius: 14px; }
      .pl-actions { display: flex; gap: 8px; justify-content: flex-end; }
      .empty-card { grid-column: 1 / -1; padding: 28px; text-align: center; background: var(--bg-card); border: 1px dashed var(--border-color); border-radius: 20px; color: var(--text-muted); font-size: 0.85rem; }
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
    search = signal('');
    segmentFilter = signal<'Tümü' | PriceList['segment']>('Tümü');
    showModal = signal(false);
    showCampaignModal = signal(false);

    readonly segments: ('Tümü' | PriceList['segment'])[] = ['Tümü', 'Perakende', 'Toptan Bayi', 'VIP Kurumsal', 'İhracat'];

    draft = { code: 'FYT-NEW', name: '', segment: 'Toptan Bayi' as PriceList['segment'], currency: 'TRY' as PriceList['currency'], discountPercent: 10, productCount: 150, validUntil: '2027-12-31', isActive: true };
    campDraft = { name: '', ruleType: 'MinBasketDiscount' as CampaignRule['ruleType'], conditionText: '', discountLabel: '%10 Ek İskonto', validRange: '01 Oca – 31 Mar 2027', isActive: true };

    readonly filteredLists = computed(() => {
        const q = this.search().trim().toLowerCase();
        const seg = this.segmentFilter();
        return this.priceLists().filter(pl =>
            (seg === 'Tümü' || pl.segment === seg) &&
            (!q || pl.code.toLowerCase().includes(q) || pl.name.toLowerCase().includes(q) || pl.segment.toLowerCase().includes(q))
        );
    });

    readonly filteredCampaigns = computed(() => {
        const q = this.search().trim().toLowerCase();
        return this.campaigns().filter(c =>
            !q || c.name.toLowerCase().includes(q) || c.conditionText.toLowerCase().includes(q) || c.discountLabel.toLowerCase().includes(q)
        );
    });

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

    bulkAdjust(delta: number): void {
        this.plService.bulkAdjustAll(delta).subscribe(updated => {
            this.priceLists.set(updated);
            this.toast.success('Toplu İskonto Güncellendi', `Tüm listelere ${delta > 0 ? '+' : ''}%${delta} uygulandı.`);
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
            this.draft.name = '';
            this.toast.success('Fiyat Listesi Oluşturuldu', `${created.code} — ${created.name}`);
        });
    }

    saveCampaign(): void {
        if (!this.campDraft.name.trim() || !this.campDraft.conditionText.trim()) {
            this.toast.warning('Eksik Bilgi', 'Kampanya adı ve koşul bilgisini girin.');
            return;
        }
        this.plService.createCampaign({ ...this.campDraft, name: this.campDraft.name.trim() }).subscribe(created => {
            this.campaigns.update(list => [created, ...list]);
            this.showCampaignModal.set(false);
            this.campDraft.name = '';
            this.campDraft.conditionText = '';
            this.toast.success('Kampanya Oluşturuldu', `${created.name} kampanya motoruna eklendi.`);
        });
    }

    exportCsv(): void {
        let csv = '';
        let filename = '';
        if (this.tab() === 'lists') {
            const headers = ['Kod', 'Ad', 'Segment', 'Para Birimi', 'İskonto (%)', 'Ürün Sayısı', 'Geçerlilik'];
            const rows = this.filteredLists().map(p => [p.code, p.name, p.segment, p.currency, p.discountPercent, p.productCount, p.validUntil]);
            csv = '\uFEFF' + [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
            filename = `fiyat-listeleri-${new Date().toISOString().split('T')[0]}.csv`;
        } else {
            const headers = ['Kampanya', 'Koşul', 'Avantaj', 'Geçerlilik', 'Kullanım', 'Durum'];
            const rows = this.filteredCampaigns().map(c => [c.name, c.conditionText, c.discountLabel, c.validRange, c.usageCount, c.isActive ? 'Aktif' : 'Duraklatıldı']);
            csv = '\uFEFF' + [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
            filename = `kampanyalar-${new Date().toISOString().split('T')[0]}.csv`;
        }
        const blob = new Blob([sanitizeCsvDocument(csv)], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
        this.toast.success('CSV İndirildi', `${filename} oluşturuldu.`);
    }
}
