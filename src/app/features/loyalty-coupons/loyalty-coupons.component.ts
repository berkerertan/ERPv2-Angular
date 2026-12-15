import { sanitizeCsvDocument } from '../../core/security/security.util';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
    LoyaltyCouponsService,
    LoyaltyMember,
    LoyaltyTier,
    PromoCoupon,
    applyCouponDiscount,
    tierEarnRatePct
} from '../../core/services/loyalty-coupons.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
    selector: 'app-loyalty-coupons',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Müşteri Sadakat, Puan &amp; Kupon Motoru</h1>
          <p class="erp-sub">Bronz–Platin seviye bazlı puan kazanımı, indirim kuponları ve canlı sepet indirim simülatörü</p>
        </div>
        <div class="erp-actions">
          <div class="tab-pills">
            <button type="button" class="tab-pill" [class.active]="tab() === 'members'" (click)="tab.set('members')">Sadakat Üyeleri ({{ members().length }})</button>
            <button type="button" class="tab-pill" [class.active]="tab() === 'coupons'" (click)="tab.set('coupons')">İndirim Kuponları ({{ coupons().length }})</button>
          </div>
          <button type="button" class="btn btn-secondary" (click)="exportCsv()">
            <span class="material-icons-outlined">download</span>
            <span>CSV Dışa Aktar</span>
          </button>
          @if (tab() === 'coupons') {
            <button type="button" class="btn btn-primary" (click)="showModal.set(true)">
              <span class="material-icons-outlined">add</span>
              <span>Yeni Kupon</span>
            </button>
          }
        </div>
      </div>

      <!-- KPI Strip -->
      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-lime)">
          <span class="kpi-lbl">Toplam Aktif Puan Bakiyesi</span>
          <strong class="kpi-num" style="color: var(--primary-400)">{{ totalPoints().toLocaleString('tr-TR') }} P</strong>
          <small>1 Puan = ₺1 indirim karşılığı</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-purple)">
          <span class="kpi-lbl">Platin &amp; Altın Müşteriler</span>
          <strong class="kpi-num">{{ vipCount() }}</strong>
          <small>Yüksek tekrar sipariş segmenti</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-green)">
          <span class="kpi-lbl">Aktif Kampanya Kuponu</span>
          <strong class="kpi-num">{{ activeCouponsCount() }}</strong>
          <small>Toplam {{ totalRedemptions() }} kez kullanıldı</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-blue)">
          <span class="kpi-lbl">Toplam Sadakat Cirosu</span>
          <strong class="kpi-num">₺{{ totalSpend().toLocaleString('tr-TR') }}</strong>
          <small>Üye müşterilerin yaşam boyu cirosu</small>
        </div>
      </div>

      <!-- MEMBERS TAB -->
      @if (tab() === 'members') {
      <div class="filter-strip">
        <div class="tab-pills">
          <button type="button" class="tab-pill" [class.active]="tierFilter() === 'ALL'" (click)="tierFilter.set('ALL')">Tüm Seviyeler</button>
          <button type="button" class="tab-pill" [class.active]="tierFilter() === 'Platinum'" (click)="tierFilter.set('Platinum')">Platin</button>
          <button type="button" class="tab-pill" [class.active]="tierFilter() === 'Gold'" (click)="tierFilter.set('Gold')">Altın</button>
          <button type="button" class="tab-pill" [class.active]="tierFilter() === 'Silver'" (click)="tierFilter.set('Silver')">Gümüş</button>
          <button type="button" class="tab-pill" [class.active]="tierFilter() === 'Bronze'" (click)="tierFilter.set('Bronze')">Bronz</button>
        </div>
        <input type="text" class="form-input search-input" placeholder="Üye kodu, müşteri veya telefon ara..." [ngModel]="search()" (ngModelChange)="search.set($event)" />
      </div>

      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Üye Kodu &amp; Müşteri</th>
                <th>Seviye / Kazanım</th>
                <th>Yaşam Boyu Harcama</th>
                <th>Puan Bakiyesi</th>
                <th>Son Alışveriş</th>
                <th style="text-align:right">Puan İşlemi</th>
              </tr>
            </thead>
            <tbody>
              @for (m of filteredMembers(); track m.id) {
              <tr>
                <td>
                  <div class="doc-no">{{ m.memberCode }}</div>
                  <div class="strong-txt">{{ m.customerName }}</div>
                  <div class="muted-txt">{{ m.phone }}</div>
                </td>
                <td>
                  <span class="badge" [ngClass]="tierBadge(m.tier)">{{ tierLabel(m.tier) }} (%{{ earnRate(m.tier) }})</span>
                </td>
                <td class="strong-txt">₺{{ m.lifetimeSpend.toLocaleString('tr-TR') }}</td>
                <td class="strong-txt" style="color: var(--primary-400)">{{ m.pointsBalance.toLocaleString('tr-TR') }} P</td>
                <td class="muted-txt">{{ m.lastPurchaseDate }}</td>
                <td style="text-align:right">
                  <div class="row-actions">
                    <button type="button" class="btn btn-secondary btn-sm" (click)="openCustomPoints(m)">Özel Puan</button>
                    <button type="button" class="btn btn-primary btn-sm" (click)="adjust(m, 500)">+500 P</button>
                    <button type="button" class="btn btn-secondary btn-sm" [disabled]="m.pointsBalance < 500" (click)="adjust(m, -500)">−500 P</button>
                  </div>
                </td>
              </tr>
              } @empty {
              <tr><td colspan="6" class="muted-txt" style="text-align:center; padding:24px;">Filtreye uyan sadakat üyesi bulunamadı.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>
      }

      <!-- COUPONS TAB -->
      @if (tab() === 'coupons') {
      <div class="sim-bar">
        <label class="sim-label">Sepet Test Tutarı (₺):
          <input type="number" min="0" step="500" class="form-input sim-input" [ngModel]="simBasket()" (ngModelChange)="simBasket.set(+$event)" />
        </label>
        <input type="text" class="form-input search-input" placeholder="Kupon kodu veya başlık ara..." [ngModel]="search()" (ngModelChange)="search.set($event)" />
      </div>

      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Kupon Kodu &amp; Kampanya</th>
                <th>İndirim</th>
                <th>Min. Sepet</th>
                <th>Kullanım</th>
                <th>Test Sepet Sonucu</th>
                <th>Durum</th>
                <th style="text-align:right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              @for (c of filteredCoupons(); track c.id) {
              <tr>
                <td>
                  <div class="doc-no" style="font-family:monospace;">{{ c.code }}</div>
                  <div class="strong-txt">{{ c.title }}</div>
                  <div class="muted-txt">Son gün: {{ c.validUntil }}</div>
                </td>
                <td class="strong-txt">{{ c.discountType === 'Percent' ? '%' + c.discountValue : '₺' + c.discountValue.toLocaleString('tr-TR') }}</td>
                <td class="muted-txt">₺{{ c.minBasketAmount.toLocaleString('tr-TR') }}</td>
                <td class="muted-txt">{{ c.usedCount }} / {{ c.maxUses }}</td>
                <td>
                  @if (testCoupon(c).eligible) {
                    <div class="strong-txt" style="color: var(--primary-400)">−₺{{ testCoupon(c).discount.toLocaleString('tr-TR') }}</div>
                    <div class="muted-txt">Net: ₺{{ testCoupon(c).finalAmount.toLocaleString('tr-TR') }}</div>
                  } @else {
                    <span class="muted-txt">Koşul sağlanmadı</span>
                  }
                </td>
                <td><span class="badge" [ngClass]="c.isActive ? 'badge-success' : 'badge-danger'">{{ c.isActive ? 'Aktif' : 'Pasif' }}</span></td>
                <td style="text-align:right">
                  <div class="row-actions">
                    <button type="button" class="act-btn" title="Kodu Kopyala" (click)="copyCode(c.code)"><span class="material-icons-outlined">content_copy</span></button>
                    <button type="button" class="btn btn-secondary btn-sm" (click)="toggle(c)">{{ c.isActive ? 'Durdur' : 'Aktifleştir' }}</button>
                  </div>
                </td>
              </tr>
              } @empty {
              <tr><td colspan="7" class="muted-txt" style="text-align:center; padding:24px;">Aramaya uyan kupon bulunamadı.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>
      }

      <!-- Custom Points Modal -->
      @if (pointTarget(); as pt) {
      <div class="overlay" (click)="pointTarget.set(null)"></div>
      <div class="modal erp-modal" style="width:460px">
        <div class="modal-head">
          <h3>Özel Puan İşlemi — {{ pt.customerName }}</h3>
          <button type="button" class="act-btn" (click)="pointTarget.set(null)"><span class="material-icons-outlined">close</span></button>
        </div>
        <p class="muted-txt" style="margin-bottom:12px">Mevcut Puan Bakiyesi: {{ pt.pointsBalance.toLocaleString('tr-TR') }} P (Pozitif ekler, negatif düşer)</p>
        <div class="form-group">
          <label class="form-label">Puan Değişimi (±)</label>
          <input type="number" class="form-input" [(ngModel)]="customPointDelta" />
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="pointTarget.set(null)">İptal</button>
          <button type="button" class="btn btn-primary" (click)="saveCustomPoints()">Uygula</button>
        </div>
      </div>
      }

      <!-- New Coupon Modal -->
      @if (showModal()) {
      <div class="overlay" (click)="showModal.set(false)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <h3>Yeni İndirim Kuponu Oluştur</h3>
          <button type="button" class="act-btn" (click)="showModal.set(false)"><span class="material-icons-outlined">close</span></button>
        </div>
        <div class="form-grid">
          <div class="form-group"><label class="form-label">Kupon Kodu</label><input class="form-input" [(ngModel)]="draft.code" placeholder="KOBI15" /></div>
          <div class="form-group"><label class="form-label">Kampanya Başlığı</label><input class="form-input" [(ngModel)]="draft.title" /></div>
          <div class="form-group">
            <label class="form-label">İndirim Tipi</label>
            <select class="form-input" [(ngModel)]="draft.discountType">
              <option value="Percent">Yüzde (%)</option>
              <option value="Fixed">Sabit Tutar (₺)</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">İndirim Değeri</label><input type="number" min="1" class="form-input" [(ngModel)]="draft.discountValue" /></div>
          <div class="form-group"><label class="form-label">Min. Sepet Tutarı (₺)</label><input type="number" min="0" class="form-input" [(ngModel)]="draft.minBasketAmount" /></div>
          <div class="form-group"><label class="form-label">Maks. Kullanım Adedi</label><input type="number" min="1" class="form-input" [(ngModel)]="draft.maxUses" /></div>
          <div class="form-group"><label class="form-label">Geçerlilik Tarihi</label><input type="date" class="form-input" [(ngModel)]="draft.validUntil" /></div>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="showModal.set(false)">İptal</button>
          <button type="button" class="btn btn-primary" (click)="saveCoupon()">Kuponu Yayınla</button>
        </div>
      </div>
      }
    </div>
    `,
    styles: [`
      .erp-page { max-width: var(--content-max-width); margin: 0 auto; display: flex; flex-direction: column; gap: 18px; }
      .erp-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px; }
      .erp-title { font-size: 1.9rem; font-weight: 700; letter-spacing: -0.03em; }
      .erp-sub { font-size: 0.84rem; color: var(--text-muted); margin-top: 2px; }
      .erp-actions { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
      .tab-pills { display: inline-flex; padding: 4px; border-radius: 999px; background: var(--bg-card); border: 1px solid var(--border-color); flex-wrap: wrap; }
      .tab-pill { padding: 7px 14px; border-radius: 999px; font-size: 0.8rem; color: var(--text-secondary); font-weight: 500; }
      .tab-pill.active { background: var(--bg-hover); color: var(--text-primary); font-weight: 600; }
      .kpi-strip { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
      .kpi-box { background: var(--bg-card); border: 1px solid var(--border-color); border-top: 3px solid var(--accent); border-radius: 20px; padding: 16px 18px; display: flex; flex-direction: column; gap: 4px; }
      .kpi-lbl { font-size: 0.76rem; color: var(--text-muted); }
      .kpi-num { font-size: 1.42rem; font-weight: 700; color: var(--text-primary); }
      .kpi-box small { font-size: 0.72rem; color: var(--text-secondary); }
      .filter-strip { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; }
      .search-input { width: 250px; max-width: 100%; border-radius: 999px; }
      .sim-bar { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px; padding: 12px 16px; border-radius: 18px; background: var(--bg-card); border: 1px solid var(--border-color); }
      .sim-label { display: inline-flex; align-items: center; gap: 10px; font-size: 0.82rem; font-weight: 600; color: var(--text-primary); }
      .sim-input { width: 140px; }
      .table-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; overflow: hidden; }
      .table-responsive { overflow-x: auto; }
      .doc-no { font-weight: 700; color: var(--primary-400); font-size: 0.8rem; }
      .strong-txt { color: var(--text-primary); font-weight: 600; font-size: 0.85rem; }
      .muted-txt { color: var(--text-muted); font-size: 0.74rem; }
      .row-actions { display: inline-flex; gap: 6px; align-items: center; }
      .act-btn { width: 32px; height: 32px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-secondary); display: inline-flex; align-items: center; justify-content: center; }
      .act-btn .material-icons-outlined { font-size: 16px; }
      .erp-modal { width: 600px; max-width: 94vw; border-radius: 26px; padding: 24px; }
      .modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
      .form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
      .modal-foot { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
      @media (max-width: 900px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } .form-grid { grid-template-columns: 1fr; } }
    `]
})
export class LoyaltyCouponsComponent implements OnInit {
    private srv = inject(LoyaltyCouponsService);
    private toast = inject(ToastService);

    tab = signal<'members' | 'coupons'>('members');
    members = signal<LoyaltyMember[]>([]);
    coupons = signal<PromoCoupon[]>([]);
    tierFilter = signal<'ALL' | LoyaltyTier>('ALL');
    search = signal('');
    simBasket = signal(20000);
    showModal = signal(false);
    pointTarget = signal<LoyaltyMember | null>(null);
    customPointDelta = 1000;

    draft = {
        code: '',
        title: '',
        discountType: 'Percent' as PromoCoupon['discountType'],
        discountValue: 10,
        minBasketAmount: 5000,
        maxUses: 100,
        validUntil: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0]
    };

    readonly filteredMembers = computed(() => {
        const tf = this.tierFilter();
        const q = this.search().trim().toLowerCase();
        return this.members().filter(m =>
            (tf === 'ALL' || m.tier === tf) &&
            (!q || m.memberCode.toLowerCase().includes(q) || m.customerName.toLowerCase().includes(q) || m.phone.toLowerCase().includes(q))
        );
    });

    readonly filteredCoupons = computed(() => {
        const q = this.search().trim().toLowerCase();
        return this.coupons().filter(c => !q || c.code.toLowerCase().includes(q) || c.title.toLowerCase().includes(q));
    });

    readonly totalPoints = computed(() => this.members().reduce((s, m) => s + m.pointsBalance, 0));
    readonly vipCount = computed(() => this.members().filter(m => m.tier === 'Platinum' || m.tier === 'Gold').length);
    readonly activeCouponsCount = computed(() => this.coupons().filter(c => c.isActive).length);
    readonly totalRedemptions = computed(() => this.coupons().reduce((s, c) => s + c.usedCount, 0));
    readonly totalSpend = computed(() => this.members().reduce((s, m) => s + m.lifetimeSpend, 0));

    ngOnInit(): void {
        this.srv.getMembers().subscribe(rows => this.members.set(rows));
        this.srv.getCoupons().subscribe(rows => this.coupons.set(rows));
    }

    earnRate(tier: LoyaltyTier): number {
        return tierEarnRatePct(tier);
    }

    testCoupon(c: PromoCoupon) {
        return applyCouponDiscount(this.simBasket(), c);
    }

    openCustomPoints(m: LoyaltyMember): void {
        this.customPointDelta = 1000;
        this.pointTarget.set(m);
    }

    saveCustomPoints(): void {
        const target = this.pointTarget();
        if (!target || !this.customPointDelta) return;
        this.adjust(target, Number(this.customPointDelta));
        this.pointTarget.set(null);
    }

    adjust(m: LoyaltyMember, delta: number): void {
        this.srv.adjustPoints(m.id, delta).subscribe(updated => {
            if (!updated) return;
            this.members.update(list => list.map(x => x.id === m.id ? updated : x));
            this.toast.success('Puan Güncellendi', `${m.customerName} · Yeni bakiye: ${updated.pointsBalance.toLocaleString('tr-TR')} P`);
        });
    }

    toggle(c: PromoCoupon): void {
        this.srv.toggleCoupon(c.id).subscribe(updated => {
            if (!updated) return;
            this.coupons.update(list => list.map(x => x.id === c.id ? updated : x));
            this.toast.info('Kupon Güncellendi', `${c.code} → ${updated.isActive ? 'Aktif' : 'Pasif'}`);
        });
    }

    saveCoupon(): void {
        if (!this.draft.code.trim() || !this.draft.title.trim()) {
            this.toast.warning('Eksik Bilgi', 'Kupon kodu ve kampanya başlığını girin.');
            return;
        }
        this.srv.createCoupon({ ...this.draft }).subscribe(created => {
            this.coupons.update(list => [created, ...list]);
            this.showModal.set(false);
            this.draft.code = '';
            this.draft.title = '';
            this.toast.success('Kupon Yayınlandı', `${created.code} kullanıma açıldı.`);
        });
    }

    exportCsv(): void {
        let csv = '';
        let filename = '';
        if (this.tab() === 'members') {
            const headers = ['Üye Kodu', 'Müşteri', 'Telefon', 'Seviye', 'Kazanım (%)', 'Yaşam Boyu Harcama (₺)', 'Puan Bakiyesi', 'Son Alışveriş'];
            const rows = this.filteredMembers().map(m => [
                m.memberCode, m.customerName, m.phone, this.tierLabel(m.tier), this.earnRate(m.tier),
                m.lifetimeSpend, m.pointsBalance, m.lastPurchaseDate
            ]);
            csv = '\uFEFF' + [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
            filename = `sadakat-uyeleri-${new Date().toISOString().split('T')[0]}.csv`;
        } else {
            const headers = ['Kod', 'Başlık', 'Tip', 'Değer', 'Min Sepet (₺)', 'Kullanım', 'Limit', 'Geçerlilik', 'Durum'];
            const rows = this.filteredCoupons().map(c => [
                c.code, c.title, c.discountType, c.discountValue, c.minBasketAmount,
                c.usedCount, c.maxUses, c.validUntil, c.isActive ? 'Aktif' : 'Pasif'
            ]);
            csv = '\uFEFF' + [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
            filename = `indirim-kuponlari-${new Date().toISOString().split('T')[0]}.csv`;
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

    copyCode(code: string): void {
        navigator.clipboard?.writeText(code).then(() => this.toast.success('Kopyalandı', `Kupon kodu (${code}) panoya kopyalandı.`));
    }

    tierLabel(t: LoyaltyTier): string {
        return t === 'Platinum' ? 'Platin' : t === 'Gold' ? 'Altın' : t === 'Silver' ? 'Gümüş' : 'Bronz';
    }

    tierBadge(t: LoyaltyTier): string {
        return t === 'Platinum' ? 'badge-primary' : t === 'Gold' ? 'badge-warning' : t === 'Silver' ? 'badge-info' : 'badge-success';
    }
}
