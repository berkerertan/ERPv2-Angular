import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
    CustomsStatus,
    ImportExportService,
    TradeFile,
    calculateLandedCost
} from '../../core/services/import-export.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
    selector: 'app-import-export',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">İthalat / İhracat &amp; Gümrük Maliyet Dağıtımı<span class="curly">{{ '{' }}{{ files().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">CIF/FOB dış ticaret dosyaları, navlun + gümrük vergisi + ardiye dağıtımı ve gerçek birim stok maliyeti</p>
        </div>
        <button type="button" class="btn btn-primary" (click)="showModal.set(true)">
          <span class="material-icons-outlined">add</span>
          <span>Yeni Dış Ticaret Dosyası</span>
        </button>
      </div>

      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-blue)">
          <span class="kpi-lbl">Toplam İthalat Hacmi (TL)</span>
          <strong class="kpi-num">₺{{ importTotalTry().toLocaleString('tr-TR', { maximumFractionDigits: 0 }) }}</strong>
          <small>Navlun &amp; gümrük dahil landed cost</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-green)">
          <span class="kpi-lbl">Toplam İhracat Hacmi (TL)</span>
          <strong class="kpi-num" style="color: var(--primary-400)">₺{{ exportTotalTry().toLocaleString('tr-TR', { maximumFractionDigits: 0 }) }}</strong>
          <small>Yurtdışı döviz satışları</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-orange)">
          <span class="kpi-lbl">Gümrük / Yoldaki Dosya</span>
          <strong class="kpi-num">{{ openFilesCount() }}</strong>
          <small>Millileşme ve depoya giriş bekleyen</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-purple)">
          <span class="kpi-lbl">Toplam Gümrük &amp; Navlun Yükü</span>
          <strong class="kpi-num">₺{{ totalExtraTry().toLocaleString('tr-TR', { maximumFractionDigits: 0 }) }}</strong>
          <small>Mal bedeli üzerine eklenen masraf</small>
        </div>
      </div>

      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Dosya No &amp; Yön</th>
                <th>Partner &amp; Ülke</th>
                <th>Mal Bedeli (Döviz)</th>
                <th>Gümrük + Navlun + Ardiye</th>
                <th>Toplam / Birim Maliyet</th>
                <th>Durum</th>
                <th style="text-align:right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              @for (item of rows(); track item.f.id) {
              <tr>
                <td>
                  <div class="doc-no">{{ item.f.fileNo }}</div>
                  <span class="pill-chip">{{ item.f.direction === 'Import' ? 'İthalat' : 'İhracat' }} · {{ item.f.incoterm }}</span>
                </td>
                <td>
                  <div class="strong-txt">{{ item.f.partnerName }}</div>
                  <div class="muted-txt">{{ item.f.country }} · ETA {{ item.f.etaDate }}</div>
                </td>
                <td>
                  <div class="strong-txt">{{ item.f.goodsValueFx.toLocaleString('tr-TR') }} {{ item.f.currency }}</div>
                  <div class="muted-txt">Kur: ₺{{ item.f.fxRate }} · ₺{{ item.c.goodsTry.toLocaleString('tr-TR', { maximumFractionDigits: 0 }) }}</div>
                </td>
                <td>
                  <div class="strong-txt">₺{{ item.c.extraCostsTry.toLocaleString('tr-TR', { maximumFractionDigits: 0 }) }}</div>
                  <div class="muted-txt">+%{{ item.c.overheadPct }} maliyet yükü</div>
                </td>
                <td>
                  <div class="strong-txt" style="color: var(--primary-400)">₺{{ item.c.totalLandedTry.toLocaleString('tr-TR', { maximumFractionDigits: 0 }) }}</div>
                  <div class="muted-txt">{{ item.f.totalUnits }} ad · Birim ₺{{ item.c.unitLandedTry.toLocaleString('tr-TR') }}</div>
                </td>
                <td><span class="badge" [ngClass]="statusBadge(item.f.status)">{{ statusLabel(item.f.status) }}</span></td>
                <td style="text-align:right">
                  @if (nextStatus(item.f.status); as next) {
                    <button type="button" class="btn btn-sm" [ngClass]="next === 'Warehoused' ? 'btn-primary' : 'btn-secondary'" (click)="advance(item.f, next)">
                      {{ nextLabel(next) }}
                    </button>
                  } @else {
                    <span class="muted-txt">Kapandı</span>
                  }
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
          <h3>Yeni İthalat / İhracat Dosyası</h3>
          <button type="button" class="act-btn" (click)="showModal.set(false)"><span class="material-icons-outlined">close</span></button>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">İşlem Yönü</label>
            <select class="form-input" [(ngModel)]="draft.direction">
              <option value="Import">İthalat</option>
              <option value="Export">İhracat</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Teslim Şekli (Incoterm)</label>
            <select class="form-input" [(ngModel)]="draft.incoterm">
              <option value="CIF">CIF</option>
              <option value="FOB">FOB</option>
              <option value="EXW">EXW</option>
              <option value="DAP">DAP</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">Yurtdışı Firma</label><input class="form-input" [(ngModel)]="draft.partnerName" /></div>
          <div class="form-group"><label class="form-label">Ülke</label><input class="form-input" [(ngModel)]="draft.country" /></div>
          <div class="form-group">
            <label class="form-label">Döviz &amp; Kur</label>
            <div style="display:grid; grid-template-columns:90px 1fr; gap:8px;">
              <select class="form-input" [(ngModel)]="draft.currency"><option value="USD">USD</option><option value="EUR">EUR</option></select>
              <input type="number" step="0.1" class="form-input" [(ngModel)]="draft.fxRate" />
            </div>
          </div>
          <div class="form-group"><label class="form-label">Mal Bedeli (Döviz)</label><input type="number" min="1" class="form-input" [(ngModel)]="draft.goodsValueFx" /></div>
          <div class="form-group"><label class="form-label">Toplam Adet</label><input type="number" min="1" class="form-input" [(ngModel)]="draft.totalUnits" /></div>
          <div class="form-group"><label class="form-label">Navlun (₺)</label><input type="number" min="0" class="form-input" [(ngModel)]="draft.freightTry" /></div>
          <div class="form-group"><label class="form-label">Gümrük Vergisi (₺)</label><input type="number" min="0" class="form-input" [(ngModel)]="draft.customsDutyTry" /></div>
          <div class="form-group"><label class="form-label">Sigorta &amp; Ardiye (₺)</label><input type="number" min="0" class="form-input" [(ngModel)]="draft.insuranceAndStorageTry" /></div>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="showModal.set(false)">İptal</button>
          <button type="button" class="btn btn-primary" (click)="save()">Dosyayı Aç</button>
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
      .act-btn { width: 32px; height: 32px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-secondary); display: inline-flex; align-items: center; justify-content: center; }
      .erp-modal { width: 640px; max-width: 94vw; border-radius: 26px; padding: 24px; }
      .modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
      .form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
      .modal-foot { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
      @media (max-width: 900px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } .form-grid { grid-template-columns: 1fr; } }
    `]
})
export class ImportExportComponent implements OnInit {
    private srv = inject(ImportExportService);
    private toast = inject(ToastService);

    files = signal<TradeFile[]>([]);
    showModal = signal(false);

    draft = {
        direction: 'Import' as TradeFile['direction'],
        partnerName: '',
        country: 'Almanya',
        incoterm: 'CIF' as TradeFile['incoterm'],
        currency: 'EUR' as TradeFile['currency'],
        fxRate: 38.2,
        goodsValueFx: 15000,
        totalUnits: 200,
        freightTry: 45000,
        customsDutyTry: 35000,
        insuranceAndStorageTry: 12000,
        etaDate: new Date(Date.now() + 10 * 86400000).toISOString().split('T')[0]
    };

    readonly rows = computed(() => this.files().map(f => ({ f, c: calculateLandedCost(f) })));
    readonly importTotalTry = computed(() => this.rows().filter(x => x.f.direction === 'Import').reduce((s, x) => s + x.c.totalLandedTry, 0));
    readonly exportTotalTry = computed(() => this.rows().filter(x => x.f.direction === 'Export').reduce((s, x) => s + x.c.goodsTry, 0));
    readonly openFilesCount = computed(() => this.files().filter(f => f.status !== 'Warehoused').length);
    readonly totalExtraTry = computed(() => this.rows().reduce((s, x) => s + x.c.extraCostsTry, 0));

    ngOnInit(): void {
        this.srv.getAll().subscribe(list => this.files.set(list));
    }

    advance(f: TradeFile, next: CustomsStatus): void {
        this.srv.advance(f.id, next).subscribe(updated => {
            if (!updated) return;
            this.files.update(list => list.map(x => x.id === f.id ? updated : x));
            this.toast.success('Dosya Güncellendi', `${f.fileNo} → ${this.statusLabel(next)}`);
        });
    }

    save(): void {
        if (!this.draft.partnerName.trim() || this.draft.goodsValueFx <= 0) {
            this.toast.warning('Eksik Bilgi', 'Yurtdışı firma adı ve döviz tutarını girin.');
            return;
        }
        this.srv.create({ ...this.draft, partnerName: this.draft.partnerName.trim() }).subscribe(created => {
            this.files.update(list => [created, ...list]);
            this.showModal.set(false);
            this.toast.success('Dosya Açıldı', `${created.fileNo} — ${created.partnerName}`);
        });
    }

    nextStatus(s: CustomsStatus): CustomsStatus | null {
        switch (s) {
            case 'InTransit': return 'AtCustoms';
            case 'AtCustoms': return 'Cleared';
            case 'Cleared': return 'Warehoused';
            default: return null;
        }
    }

    nextLabel(next: CustomsStatus): string {
        return next === 'AtCustoms' ? 'Gümrüğe Geldi' : next === 'Cleared' ? 'Millileşti' : 'Depoya Al';
    }

    statusLabel(s: CustomsStatus): string {
        switch (s) {
            case 'InTransit': return 'Yolda';
            case 'AtCustoms': return 'Gümrükte';
            case 'Cleared': return 'Millileşti';
            default: return 'Depoya Alındı';
        }
    }

    statusBadge(s: CustomsStatus): string {
        switch (s) {
            case 'Warehoused': return 'badge-success';
            case 'Cleared': return 'badge-primary';
            case 'AtCustoms': return 'badge-warning';
            default: return 'badge-info';
        }
    }
}
