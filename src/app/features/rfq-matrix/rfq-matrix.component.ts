import { sanitizeCsvDocument } from '../../core/security/security.util';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RfqMatrixService, RfqTender, scoreRfqOffers } from '../../core/services/rfq-matrix.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
    selector: 'app-rfq-matrix',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Tedarikçi Teklif Karşılaştırma Matrisi<span class="curly">{{ '{' }}{{ tenders().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">Fiyat (%60), vade (%25) ve termin süresi (%15) ağırlıklı akıllı satın alma ihale puanlaması</p>
        </div>
        <div class="erp-actions">
          <button type="button" class="btn btn-secondary" (click)="showTenderModal.set(true)">
            <span class="material-icons-outlined">post_add</span>
            <span>Yeni İhale Aç</span>
          </button>
          @if (activeTender(); as t) {
            <button type="button" class="btn btn-secondary" (click)="exportCsv(t)">
              <span class="material-icons-outlined">download</span>
              <span>Matrisi CSV İndir</span>
            </button>
            <button type="button" class="btn btn-primary" (click)="showOfferModal.set(true)" [disabled]="t.status === 'Awarded'">
              <span class="material-icons-outlined">add</span>
              <span>Teklif Ekle</span>
            </button>
          }
        </div>
      </div>

      <!-- Tender Selector Pills -->
      <div class="tab-pills">
        @for (t of tenders(); track t.id) {
          <button type="button" class="tab-pill" [class.active]="activeId() === t.id" (click)="activeId.set(t.id)">
            {{ t.tenderNo }} · {{ t.title }} ({{ t.offers.length }})
          </button>
        }
      </div>

      @if (activeTender(); as tender) {
      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-blue)">
          <span class="kpi-lbl">Talep Edilen Kalem</span>
          <strong class="kpi-num">{{ tender.quantity }} {{ tender.unit }}</strong>
          <small>{{ tender.itemName }}</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-lime)">
          <span class="kpi-lbl">En İyi Toplam Maliyet</span>
          <strong class="kpi-num" style="color: var(--primary-400)">₺{{ lowestCost().toLocaleString('tr-TR') }}</strong>
          <small>Nakliye dahil en düşük teklif</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-green)">
          <span class="kpi-lbl">Potansiyel Pazarlık Tasarrufu</span>
          <strong class="kpi-num">₺{{ savingsSpread().toLocaleString('tr-TR') }}</strong>
          <small>En yüksek ile en düşük fark</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-purple)">
          <span class="kpi-lbl">İhale Durumu</span>
          <strong class="kpi-num">{{ tender.status === 'Awarded' ? 'Kazanan Seçildi' : 'Açık İhale' }}</strong>
          <small>{{ tender.offers.length }} tedarikçi teklifi</small>
        </div>
      </div>

      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Tedarikçi</th>
                <th>Birim Fiyat</th>
                <th>Nakliye</th>
                <th>Toplam Maliyet</th>
                <th>Ödeme Vadesi</th>
                <th>Termin</th>
                <th>Ağırlıklı Skor</th>
                <th style="text-align:right">Karar</th>
              </tr>
            </thead>
            <tbody>
              @for (s of scoredOffers(); track s.offer.id) {
              <tr [class.best-row]="s.isBest">
                <td>
                  <div class="strong-txt">{{ s.offer.supplierName }}</div>
                  <div class="muted-txt">Garanti: {{ s.offer.warrantyMonths }} ay</div>
                </td>
                <td>₺{{ s.offer.unitPrice.toLocaleString('tr-TR') }}</td>
                <td class="muted-txt">{{ s.offer.shippingFee > 0 ? '₺' + s.offer.shippingFee.toLocaleString('tr-TR') : 'Dahil' }}</td>
                <td class="strong-txt" style="color: var(--primary-400)">₺{{ s.totalLandedCost.toLocaleString('tr-TR') }}</td>
                <td><span class="pill-chip">{{ s.offer.paymentTermDays === 0 ? 'Peşin' : s.offer.paymentTermDays + ' gün' }}</span></td>
                <td class="muted-txt">{{ s.offer.leadTimeDays }} gün</td>
                <td>
                  <span class="badge" [ngClass]="s.isBest ? 'badge-success' : 'badge-info'">
                    {{ s.score }} / 100{{ s.isBest ? ' ★ Önerilen' : '' }}
                  </span>
                </td>
                <td style="text-align:right">
                  @if (tender.awardedOfferId === s.offer.id) {
                    <span class="badge badge-success">Siparişe Çevrildi</span>
                  } @else if (tender.status === 'Open') {
                    <button type="button" class="btn btn-sm" [ngClass]="s.isBest ? 'btn-primary' : 'btn-secondary'" (click)="award(tender, s.offer.id, s.offer.supplierName)">
                      Kazanan Seç
                    </button>
                  } @else {
                    <span class="muted-txt">Elendi</span>
                  }
                </td>
              </tr>
              } @empty {
              <tr><td colspan="8" class="muted-txt" style="text-align:center; padding:24px;">Bu ihale için henüz tedarikçi teklifi girilmedi. "Teklif Ekle" butonuyla ekleyin.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>
      }

      <!-- Add Offer Modal -->
      @if (showOfferModal() && activeTender(); as t) {
      <div class="overlay" (click)="showOfferModal.set(false)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <h3>{{ t.tenderNo }} · Yeni Tedarikçi Teklifi</h3>
          <button type="button" class="act-btn" (click)="showOfferModal.set(false)"><span class="material-icons-outlined">close</span></button>
        </div>
        <div class="form-grid">
          <div class="form-group"><label class="form-label">Tedarikçi Ünvanı</label><input class="form-input" [(ngModel)]="offerDraft.supplierName" /></div>
          <div class="form-group"><label class="form-label">Birim Fiyat (₺)</label><input type="number" min="1" class="form-input" [(ngModel)]="offerDraft.unitPrice" /></div>
          <div class="form-group"><label class="form-label">Ödeme Vadesi (Gün)</label><input type="number" min="0" class="form-input" [(ngModel)]="offerDraft.paymentTermDays" /></div>
          <div class="form-group"><label class="form-label">Teslim Süresi (Gün)</label><input type="number" min="1" class="form-input" [(ngModel)]="offerDraft.leadTimeDays" /></div>
          <div class="form-group"><label class="form-label">Nakliye Ücreti (₺)</label><input type="number" min="0" class="form-input" [(ngModel)]="offerDraft.shippingFee" /></div>
          <div class="form-group"><label class="form-label">Garanti (Ay)</label><input type="number" min="0" class="form-input" [(ngModel)]="offerDraft.warrantyMonths" /></div>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="showOfferModal.set(false)">İptal</button>
          <button type="button" class="btn btn-primary" (click)="saveOffer(t)">Teklifi Ekle</button>
        </div>
      </div>
      }

      <!-- New Tender Modal -->
      @if (showTenderModal()) {
      <div class="overlay" (click)="showTenderModal.set(false)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <h3>Yeni Satın Alma İhalesi (RFQ) Aç</h3>
          <button type="button" class="act-btn" (click)="showTenderModal.set(false)"><span class="material-icons-outlined">close</span></button>
        </div>
        <div class="form-grid">
          <div class="form-group"><label class="form-label">İhale Başlığı</label><input class="form-input" [(ngModel)]="tenderDraft.title" placeholder="Örn: Q1 Hammadde Alımı" /></div>
          <div class="form-group"><label class="form-label">Talep Edilen Ürün / Kalem</label><input class="form-input" [(ngModel)]="tenderDraft.itemName" /></div>
          <div class="form-group"><label class="form-label">Miktar</label><input type="number" min="1" class="form-input" [(ngModel)]="tenderDraft.quantity" /></div>
          <div class="form-group"><label class="form-label">Birim</label><input class="form-input" [(ngModel)]="tenderDraft.unit" placeholder="Adet / Koli / Kg" /></div>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="showTenderModal.set(false)">İptal</button>
          <button type="button" class="btn btn-primary" (click)="saveTender()">İhaleyi Aç</button>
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
      .erp-actions { display: flex; gap: 10px; flex-wrap: wrap; }
      .tab-pills { display: inline-flex; padding: 4px; border-radius: 18px; background: var(--bg-card); border: 1px solid var(--border-color); flex-wrap: wrap; gap: 4px; }
      .tab-pill { padding: 8px 14px; border-radius: 14px; font-size: 0.8rem; color: var(--text-secondary); font-weight: 500; }
      .tab-pill.active { background: var(--bg-hover); color: var(--text-primary); font-weight: 600; }
      .kpi-strip { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
      .kpi-box { background: var(--bg-card); border: 1px solid var(--border-color); border-top: 3px solid var(--accent); border-radius: 20px; padding: 16px 18px; display: flex; flex-direction: column; gap: 4px; }
      .kpi-lbl { font-size: 0.76rem; color: var(--text-muted); }
      .kpi-num { font-size: 1.4rem; font-weight: 700; color: var(--text-primary); }
      .kpi-box small { font-size: 0.72rem; color: var(--text-secondary); }
      .table-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; overflow: hidden; }
      .table-responsive { overflow-x: auto; }
      .best-row { background: rgba(var(--primary-rgb), 0.06); }
      .strong-txt { color: var(--text-primary); font-weight: 600; font-size: 0.85rem; }
      .muted-txt { color: var(--text-muted); font-size: 0.74rem; }
      .pill-chip { padding: 3px 10px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); font-size: 0.76rem; color: var(--text-primary); }
      .act-btn { width: 32px; height: 32px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-secondary); display: inline-flex; align-items: center; justify-content: center; }
      .erp-modal { width: 580px; max-width: 94vw; border-radius: 26px; padding: 24px; }
      .modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
      .form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
      .modal-foot { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
      @media (max-width: 900px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } .form-grid { grid-template-columns: 1fr; } }
    `]
})
export class RfqMatrixComponent implements OnInit {
    private srv = inject(RfqMatrixService);
    private toast = inject(ToastService);

    tenders = signal<RfqTender[]>([]);
    activeId = signal('');
    showOfferModal = signal(false);
    showTenderModal = signal(false);

    tenderDraft = { title: '', itemName: '', quantity: 50, unit: 'Adet' };
    offerDraft = {
        supplierName: '',
        unitPrice: 4500,
        paymentTermDays: 30,
        leadTimeDays: 4,
        shippingFee: 0,
        warrantyMonths: 24
    };

    readonly activeTender = computed(() => this.tenders().find(t => t.id === this.activeId()) ?? this.tenders()[0] ?? null);
    readonly scoredOffers = computed(() => {
        const t = this.activeTender();
        return t ? scoreRfqOffers(t) : [];
    });
    readonly lowestCost = computed(() => {
        const list = this.scoredOffers();
        return list.length ? Math.min(...list.map(x => x.totalLandedCost)) : 0;
    });
    readonly savingsSpread = computed(() => {
        const list = this.scoredOffers();
        if (list.length < 2) return 0;
        const costs = list.map(x => x.totalLandedCost);
        return Math.max(...costs) - Math.min(...costs);
    });

    ngOnInit(): void {
        this.srv.getAll().subscribe(list => {
            this.tenders.set(list);
            if (list.length && !this.activeId()) this.activeId.set(list[0].id);
        });
    }

    saveOffer(tender: RfqTender): void {
        if (!this.offerDraft.supplierName.trim() || this.offerDraft.unitPrice <= 0) {
            this.toast.warning('Eksik Bilgi', 'Tedarikçi adı ve birim fiyatını girin.');
            return;
        }
        this.srv.addOffer(tender.id, { ...this.offerDraft, supplierName: this.offerDraft.supplierName.trim() }).subscribe(updated => {
            if (!updated) return;
            this.tenders.update(list => list.map(x => x.id === tender.id ? updated : x));
            this.showOfferModal.set(false);
            this.offerDraft.supplierName = '';
            this.toast.success('Teklif Eklendi', `${tender.tenderNo} matrisi yeniden puanlandı.`);
        });
    }

    saveTender(): void {
        if (!this.tenderDraft.title.trim() || !this.tenderDraft.itemName.trim()) {
            this.toast.warning('Eksik Bilgi', 'İhale başlığı ve kalem adını girin.');
            return;
        }
        this.srv.createTender({
            title: this.tenderDraft.title.trim(),
            itemName: this.tenderDraft.itemName.trim(),
            quantity: Math.max(1, Number(this.tenderDraft.quantity) || 1),
            unit: this.tenderDraft.unit.trim() || 'Adet'
        }).subscribe(created => {
            this.tenders.update(list => [created, ...list]);
            this.activeId.set(created.id);
            this.showTenderModal.set(false);
            this.tenderDraft.title = '';
            this.tenderDraft.itemName = '';
            this.toast.success('Yeni İhale Açıldı', `${created.tenderNo} teklif toplamaya hazır.`);
        });
    }

    award(tender: RfqTender, offerId: string, supplierName: string): void {
        this.srv.awardOffer(tender.id, offerId).subscribe(updated => {
            if (!updated) return;
            this.tenders.update(list => list.map(x => x.id === tender.id ? updated : x));
            this.toast.success('Kazanan Seçildi', `${tender.tenderNo} → ${supplierName} satın alma siparişi olarak onaylandı.`);
        });
    }

    exportCsv(tender: RfqTender): void {
        const headers = ['İhale No', 'Tedarikçi', 'Birim Fiyat (₺)', 'Nakliye (₺)', 'Toplam Maliyet (₺)', 'Vade (Gün)', 'Termin (Gün)', 'Garanti (Ay)', 'Skor'];
        const rows = this.scoredOffers().map(s => [
            tender.tenderNo, s.offer.supplierName, s.offer.unitPrice, s.offer.shippingFee,
            s.totalLandedCost, s.offer.paymentTermDays, s.offer.leadTimeDays, s.offer.warrantyMonths, s.score
        ]);
        const csv = '\uFEFF' + [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
        const blob = new Blob([sanitizeCsvDocument(csv)], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `rfq-matris-${tender.tenderNo}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        this.toast.success('CSV İndirildi', `${tender.tenderNo} karşılaştırma matrisi indirildi.`);
    }
}
