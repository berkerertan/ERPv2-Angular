import { Component, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { ConsignmentRecord, EnterpriseErpWave2Service } from '../../core/services/enterprise-erp-wave2.service';
import { SectorPainkillersService } from '../../core/services/sector-painkillers.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-consignment-reserve',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Konsinye Mal &amp; Omnichannel Stok Rezervasyon (ATP)</h1>
          <p class="erp-sub">Bayilere emanet bırakılan konsinye stokları yönetin · E-Ticaret, B2B ve Mağaza çifte satışını ATP kalkanıyla önleyin</p>
        </div>
      </div>

      <!-- SECTION 1: Omnichannel Stock Reservation (ATP) -->
      <section class="panel-card">
        <div class="panel-head">
          <div>
            <h2><span class="material-icons-outlined">lock</span> Kanal Bazlı Stok Rezervasyon &amp; Satılabilir Stok (ATP)</h2>
            <p>Fiziki Stok − (E-Ticaret + B2B + Mağaza Rezerve) = Anlık Serbest Satılabilir Stok. Sıfır çifte satış garantisi.</p>
          </div>
          <span class="kpi-pill">Kritik ATP (≤ 5): {{ criticalAtpCount() }} Ürün</span>
        </div>

        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>SKU &amp; Ürün</th>
                <th>Fiziki Depo</th>
                <th>E-Ticaret Rez.</th>
                <th>B2B Sipariş Rez.</th>
                <th>Mağaza Rez.</th>
                <th>Satılabilir (ATP)</th>
                <th>Yoldaki Sipariş</th>
              </tr>
            </thead>
            <tbody>
              @for (r of reservations(); track r.id) {
                @let atp = wave2.computeAvailableToPromise(r);
                <tr>
                  <td>
                    <div class="strong-txt">{{ r.productName }}</div>
                    <div class="muted-txt">{{ r.sku }}</div>
                  </td>
                  <td class="strong-txt">{{ r.physicalStock }}</td>
                  <td>
                    <div class="step-ctrl">
                      <button type="button" (click)="adj(r.id, 'ecom', -1)">-</button>
                      <strong>{{ r.reservedECommerce }}</strong>
                      <button type="button" (click)="adj(r.id, 'ecom', 1)">+</button>
                    </div>
                  </td>
                  <td>
                    <div class="step-ctrl">
                      <button type="button" (click)="adj(r.id, 'b2b', -1)">-</button>
                      <strong>{{ r.reservedB2B }}</strong>
                      <button type="button" (click)="adj(r.id, 'b2b', 1)">+</button>
                    </div>
                  </td>
                  <td>
                    <div class="step-ctrl">
                      <button type="button" (click)="adj(r.id, 'store', -1)">-</button>
                      <strong>{{ r.reservedStore }}</strong>
                      <button type="button" (click)="adj(r.id, 'store', 1)">+</button>
                    </div>
                  </td>
                  <td>
                    <span class="atp-badge" [class.danger]="atp <= 5">{{ atp }} Adet</span>
                  </td>
                  <td class="muted-txt">+{{ r.incomingPo }} yolda</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>

      <!-- SECTION 2: Consignment Tracking -->
      <section class="panel-card">
        <div class="panel-head">
          <div>
            <h2><span class="material-icons-outlined">storefront</span> Bayi Konsinye (Emanet Satış) Takibi</h2>
            <p>Bayide bekleyen konsinye mallardan satılanları anlık işaretleyin ve tek tıkla e-Fatura taslağına çevirin.</p>
          </div>
          <span class="kpi-pill lime">Faturalanabilir Satılan: ₺{{ billableConsignmentTl().toLocaleString('tr-TR') }}</span>
        </div>

        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Belge &amp; Bayi</th>
                <th>Ürün &amp; Gün</th>
                <th>Gönderilen / Satılan / Kalan</th>
                <th>Faturalanacak Tutar</th>
                <th>Durum</th>
                <th style="text-align:right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              @for (c of consignments(); track c.id) {
                @let remaining = c.sentQty - c.soldQty - c.returnedQty;
                <tr>
                  <td>
                    <div class="strong-txt">{{ c.dealerName }}</div>
                    <div class="muted-txt">{{ c.docNo }}</div>
                  </td>
                  <td>
                    <div class="strong-txt">{{ c.productName }}</div>
                    <div class="muted-txt">{{ c.daysOut }} gündür bayide · Birim ₺{{ c.unitPrice.toLocaleString('tr-TR') }}</div>
                  </td>
                  <td>
                    <strong>{{ c.sentQty }}</strong> giden · <strong style="color:#B9FF66">{{ c.soldQty }}</strong> satılan · <strong>{{ remaining }}</strong> kalan
                  </td>
                  <td class="strong-txt" style="color:#B9FF66">₺{{ (c.soldQty * c.unitPrice).toLocaleString('tr-TR') }}</td>
                  <td><span class="badge" [class.ok]="c.status === 'Faturalandı'">{{ c.status }}</span></td>
                  <td style="text-align:right">
                    @if (c.status === 'Bayide Açık') {
                      <div class="row-actions">
                        <button type="button" class="act-btn" (click)="addSold(c)">+1 Satıldı</button>
                        <button type="button" class="act-btn act-lime" (click)="invoiceSold(c)">Satılanı e-Faturala</button>
                      </div>
                    } @else {
                      <span class="muted-txt">Tamamlandı</span>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `,
  styles: [`
    .erp-page { display: flex; flex-direction: column; gap: 18px; }
    .erp-title { margin: 0 0 4px; font-size: 1.45rem; font-weight: 800; }
    .erp-sub { margin: 0; font-size: 0.86rem; color: var(--text-secondary); }
    .panel-card { padding: 20px; border-radius: 18px; background: var(--bg-card); border: 1px solid var(--border-color); display: flex; flex-direction: column; gap: 14px; }
    .panel-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; flex-wrap: wrap; }
    .panel-head h2 { margin: 0 0 4px; font-size: 1.04rem; display: inline-flex; align-items: center; gap: 8px; }
    .panel-head .material-icons-outlined { color: #B9FF66; font-size: 20px; }
    .panel-head p { margin: 0; font-size: 0.8rem; color: var(--text-secondary); }
    .kpi-pill { padding: 5px 11px; border-radius: 999px; background: rgba(239,68,68,0.16); color: #fca5a5; font-size: 0.74rem; font-weight: 700; }
    .kpi-pill.lime { background: rgba(185,255,102,0.14); color: #B9FF66; }
    .table-responsive { overflow-x: auto; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 0.85rem; }
    .data-table th { text-align: left; padding: 10px 12px; font-size: 0.74rem; color: var(--text-secondary); border-bottom: 1px solid var(--border-color); }
    .data-table td { padding: 11px 12px; border-bottom: 1px solid var(--border-color); vertical-align: middle; }
    .strong-txt { font-weight: 700; }
    .muted-txt { font-size: 0.75rem; color: var(--text-secondary); }
    .step-ctrl { display: inline-flex; align-items: center; gap: 8px; background: var(--bg-elevated); border: 1px solid var(--border-color); border-radius: 9px; padding: 3px 6px; }
    .step-ctrl button { width: 22px; height: 22px; border-radius: 6px; border: none; background: rgba(255,255,255,0.08); color: #fff; font-weight: 800; cursor: pointer; }
    .atp-badge { padding: 4px 10px; border-radius: 999px; background: rgba(185,255,102,0.16); color: #B9FF66; font-weight: 800; font-size: 0.76rem; }
    .atp-badge.danger { background: rgba(239,68,68,0.2); color: #fca5a5; }
    .badge { padding: 4px 10px; border-radius: 999px; font-size: 0.72rem; font-weight: 700; background: rgba(245,158,11,0.16); color: #fcd34d; }
    .badge.ok { background: rgba(34,197,94,0.16); color: #86efac; }
    .row-actions { display: inline-flex; gap: 6px; justify-content: flex-end; }
    .act-btn { padding: 6px 10px; border-radius: 9px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-primary); font-size: 0.76rem; font-weight: 700; cursor: pointer; }
    .act-lime { background: #B9FF66; border-color: #B9FF66; color: #0b0f17; }
  `]
})
export class ConsignmentReserveComponent {
  public wave2 = inject(EnterpriseErpWave2Service);
  private pk = inject(SectorPainkillersService);
  private toast = inject(ToastService);
  private router = inject(Router);

  readonly reservations = computed(() => this.wave2.state().reservations);
  readonly consignments = computed(() => this.wave2.state().consignments);

  readonly criticalAtpCount = computed(() =>
    this.reservations().filter(r => this.wave2.computeAvailableToPromise(r) <= 5).length
  );

  readonly billableConsignmentTl = computed(() =>
    this.consignments().filter(c => c.status === 'Bayide Açık').reduce((s, c) => s + c.soldQty * c.unitPrice, 0)
  );

  adj(id: string, ch: 'ecom' | 'b2b' | 'store', delta: number): void {
    this.wave2.adjustReservation(id, ch, delta);
  }

  addSold(c: ConsignmentRecord): void {
    this.wave2.incrementConsignmentSold(c.id);
    this.toast.info('Konsinye Satış Güncellendi', `${c.dealerName} — satılan adet artırıldı.`);
  }

  invoiceSold(c: ConsignmentRecord): void {
    const amount = c.soldQty * c.unitPrice;
    this.wave2.markConsignmentStatus(c.id, 'Faturalandı');
    this.pk.queueErpBridgeDraft({
      sourceSector: 'Konsinye Yönetimi',
      target: 'efatura',
      customer: c.dealerName,
      description: `${c.docNo} Konsinye Satış (${c.soldQty} Adet × ${c.productName})`,
      amount
    });
    this.toast.success('Konsinye e-Faturaya Aktarıldı', `₺${amount.toLocaleString('tr-TR')} taslak hazır.`);
    this.router.navigate(['/invoices/efatura']);
  }
}
