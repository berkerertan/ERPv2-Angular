import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
    SubcontractOrder,
    SubcontractStatus,
    SubcontractingService
} from '../../core/services/subcontracting.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
    selector: 'app-subcontracting',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Fason Üretim &amp; Dış İşçilik Takibi<span class="curly">{{ '{' }}{{ orders().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">Fason atölyelere gönderilen hammaddeler, işçilik hak edişleri ve kısmi/tam mamul dönüş kabulü</p>
        </div>
        <button type="button" class="btn btn-primary" (click)="showModal.set(true)">
          <span class="material-icons-outlined">add</span>
          <span>Yeni Fason Emri</span>
        </button>
      </div>

      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-orange)">
          <span class="kpi-lbl">Atölyede Aktif Emir</span>
          <strong class="kpi-num">{{ activeCount() }}</strong>
          <small>Teslim bekleyen fason işlemleri</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-blue)">
          <span class="kpi-lbl">Bekleyen Mamul Adedi</span>
          <strong class="kpi-num">{{ pendingUnits().toLocaleString('tr-TR') }}</strong>
          <small>Fason atölyelerdeki açık bakiye</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-lime)">
          <span class="kpi-lbl">Toplam Fason İşçilik Bütçesi</span>
          <strong class="kpi-num" style="color: var(--primary-400)">₺{{ totalLaborBudget().toLocaleString('tr-TR') }}</strong>
          <small>Planlanan tüm emirler toplamı</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-green)">
          <span class="kpi-lbl">Tamamlanan Fason</span>
          <strong class="kpi-num">{{ completedCount() }}</strong>
          <small>Depoya eksiksiz kabul edilen</small>
        </div>
      </div>

      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Fason No &amp; İşlem</th>
                <th>Fason Atölye</th>
                <th>Gönderilen Hammadde / Çıktı</th>
                <th>Teslimat İlerlemesi</th>
                <th>İşçilik Maliyeti</th>
                <th>Termin</th>
                <th>Durum</th>
                <th style="text-align:right">Aksiyon</th>
              </tr>
            </thead>
            <tbody>
              @for (o of orders(); track o.id) {
              <tr>
                <td>
                  <div class="doc-no">{{ o.orderNo }}</div>
                  <span class="pill-chip">{{ o.processType }}</span>
                </td>
                <td class="strong-txt">{{ o.workshopName }}</td>
                <td>
                  <div class="strong-txt">{{ o.outputProduct }}</div>
                  <div class="muted-txt">{{ o.rawMaterialSummary }}</div>
                </td>
                <td>
                  <div class="strong-txt">{{ o.receivedQty }} / {{ o.plannedQty }}</div>
                  <div class="prog-track"><div class="prog-fill" [style.width.%]="pct(o)"></div></div>
                </td>
                <td>
                  <div class="strong-txt" style="color: var(--primary-400)">₺{{ (o.plannedQty * o.laborUnitCost).toLocaleString('tr-TR') }}</div>
                  <div class="muted-txt">Birim: ₺{{ o.laborUnitCost }}</div>
                </td>
                <td class="muted-txt">{{ o.expectedReturnDate }}</td>
                <td><span class="badge" [ngClass]="statusBadge(o.status)">{{ statusLabel(o.status) }}</span></td>
                <td style="text-align:right">
                  <div class="row-actions">
                    <button type="button" class="act-btn" title="Fason İrsaliye Özeti Kopyala" (click)="copySlip(o)">
                      <span class="material-icons-outlined">content_copy</span>
                    </button>
                    @if (o.status !== 'Completed') {
                      <button type="button" class="btn btn-primary btn-sm" (click)="receiveRemaining(o)">
                        Kalanı Teslim Al
                      </button>
                    }
                  </div>
                </td>
              </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      @if (showModal()) {
      <div class="overlay" (click)="showModal.set(false)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <h3>Yeni Fason Üretim Emri</h3>
          <button type="button" class="act-btn" (click)="showModal.set(false)"><span class="material-icons-outlined">close</span></button>
        </div>
        <div class="form-grid">
          <div class="form-group"><label class="form-label">Fason Atölye Adı</label><input class="form-input" [(ngModel)]="draft.workshopName" /></div>
          <div class="form-group">
            <label class="form-label">Fason İşlem Türü</label>
            <select class="form-input" [(ngModel)]="draft.processType">
              <option value="Elektrostatik Boya">Elektrostatik Boya</option>
              <option value="CNC Lazer Kesim">CNC Lazer Kesim</option>
              <option value="Dikim / Konfeksiyon">Dikim / Konfeksiyon</option>
              <option value="Montaj & Paketleme">Montaj &amp; Paketleme</option>
              <option value="Galvaniz Kaplama">Galvaniz Kaplama</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">Çıktı Mamul Adı</label><input class="form-input" [(ngModel)]="draft.outputProduct" /></div>
          <div class="form-group"><label class="form-label">Planlanan Adet</label><input type="number" min="1" class="form-input" [(ngModel)]="draft.plannedQty" /></div>
          <div class="form-group"><label class="form-label">Birim İşçilik Ücreti (₺)</label><input type="number" min="1" class="form-input" [(ngModel)]="draft.laborUnitCost" /></div>
          <div class="form-group"><label class="form-label">Planlanan Dönüş Tarihi</label><input type="date" class="form-input" [(ngModel)]="draft.expectedReturnDate" /></div>
        </div>
        <div class="form-group" style="margin-top:12px;"><label class="form-label">Gönderilen Hammadde Özeti</label><input class="form-input" [(ngModel)]="draft.rawMaterialSummary" /></div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="showModal.set(false)">İptal</button>
          <button type="button" class="btn btn-primary" (click)="save()">Fason Emrini Aç</button>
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
      .table-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; overflow: hidden; }
      .table-responsive { overflow-x: auto; }
      .doc-no { font-weight: 700; color: var(--primary-400); font-size: 0.8rem; }
      .strong-txt { color: var(--text-primary); font-weight: 600; font-size: 0.85rem; }
      .muted-txt { color: var(--text-muted); font-size: 0.74rem; }
      .pill-chip { display: inline-block; margin-top: 3px; padding: 2px 9px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); font-size: 0.72rem; color: var(--text-primary); }
      .prog-track { height: 6px; border-radius: 999px; background: var(--bg-elevated); margin-top: 5px; width: 100px; overflow: hidden; }
      .prog-fill { height: 100%; border-radius: 999px; background: var(--cat-lime); }
      .row-actions { display: inline-flex; gap: 6px; align-items: center; }
      .act-btn { width: 32px; height: 32px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-secondary); display: inline-flex; align-items: center; justify-content: center; }
      .act-btn .material-icons-outlined { font-size: 16px; }
      .erp-modal { width: 620px; max-width: 94vw; border-radius: 26px; padding: 24px; }
      .modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
      .form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
      .modal-foot { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
      @media (max-width: 900px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } .form-grid { grid-template-columns: 1fr; } }
    `]
})
export class SubcontractingComponent implements OnInit {
    private srv = inject(SubcontractingService);
    private toast = inject(ToastService);

    orders = signal<SubcontractOrder[]>([]);
    showModal = signal(false);

    draft = {
        workshopName: '',
        processType: 'Elektrostatik Boya' as SubcontractOrder['processType'],
        rawMaterialSummary: '',
        outputProduct: '',
        plannedQty: 100,
        laborUnitCost: 80,
        expectedReturnDate: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0]
    };

    readonly activeCount = computed(() => this.orders().filter(o => o.status !== 'Completed').length);
    readonly completedCount = computed(() => this.orders().filter(o => o.status === 'Completed').length);
    readonly pendingUnits = computed(() => this.orders().reduce((s, o) => s + Math.max(0, o.plannedQty - o.receivedQty), 0));
    readonly totalLaborBudget = computed(() => this.orders().reduce((s, o) => s + o.plannedQty * o.laborUnitCost, 0));

    ngOnInit(): void {
        this.srv.getAll().subscribe(rows => this.orders.set(rows));
    }

    pct(o: SubcontractOrder): number {
        return o.plannedQty > 0 ? Math.min(100, Math.round((o.receivedQty / o.plannedQty) * 100)) : 0;
    }

    receiveRemaining(o: SubcontractOrder): void {
        const rem = Math.max(1, o.plannedQty - o.receivedQty);
        this.srv.receiveDelivery(o.id, rem).subscribe(updated => {
            if (!updated) return;
            this.orders.update(list => list.map(x => x.id === o.id ? updated : x));
            this.toast.success('Fason Teslim Alındı', `${o.orderNo} · ${rem} adet depoya kabul edildi.`);
        });
    }

    save(): void {
        if (!this.draft.workshopName.trim() || !this.draft.outputProduct.trim()) {
            this.toast.warning('Eksik Bilgi', 'Atölye adı ve çıktı mamul bilgisini girin.');
            return;
        }
        this.srv.create({
            ...this.draft,
            workshopName: this.draft.workshopName.trim(),
            outputProduct: this.draft.outputProduct.trim(),
            rawMaterialSummary: this.draft.rawMaterialSummary.trim() || 'Standart reçete hammaddesi'
        }).subscribe(created => {
            this.orders.update(list => [created, ...list]);
            this.showModal.set(false);
            this.toast.success('Fason Emri Açıldı', `${created.orderNo} — ${created.workshopName}`);
        });
    }

    copySlip(o: SubcontractOrder): void {
        const text = `FASON SEVK & TESELLÜM ÖZETİ\nEmir No: ${o.orderNo}\nAtölye: ${o.workshopName} (${o.processType})\nGönderilen: ${o.rawMaterialSummary}\nBeklenen Mamul: ${o.outputProduct} (${o.receivedQty}/${o.plannedQty})\nToplam İşçilik: ₺${(o.plannedQty * o.laborUnitCost).toLocaleString('tr-TR')}`;
        navigator.clipboard?.writeText(text).then(() => this.toast.success('Kopyalandı', 'Fason irsaliye özeti panoya kopyalandı.'));
    }

    statusLabel(s: SubcontractStatus): string {
        switch (s) {
            case 'MaterialsSent': return 'Hammadde Gönderildi';
            case 'InWorkshop': return 'Atölyede';
            case 'PartialReturn': return 'Kısmi Teslim';
            default: return 'Tamamlandı';
        }
    }

    statusBadge(s: SubcontractStatus): string {
        switch (s) {
            case 'Completed': return 'badge-success';
            case 'PartialReturn': return 'badge-primary';
            case 'InWorkshop': return 'badge-info';
            default: return 'badge-warning';
        }
    }
}
