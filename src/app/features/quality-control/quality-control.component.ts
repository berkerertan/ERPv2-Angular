import { sanitizeCsvDocument } from '../../core/security/security.util';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
    QcVerdict,
    QualityControlService,
    QualityInspection,
    defectRatePct
} from '../../core/services/quality-control.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
    selector: 'app-quality-control',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Kalite Kontrol &amp; Uygunsuzluk (KK / NCR)<span class="curly">{{ '{' }}{{ records().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">Mal kabul, üretim çıkışı ve sevkiyat öncesi numune kontrolü, kusur oranı (%) ve kabul/karantina kararları</p>
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          <button type="button" class="btn btn-secondary" (click)="exportCsv()">
            <span class="material-icons-outlined">download</span>
            <span>CSV Dışa Aktar</span>
          </button>
          <button type="button" class="btn btn-primary" (click)="showModal.set(true)">
            <span class="material-icons-outlined">add</span>
            <span>Yeni Kalite Kontrol</span>
          </button>
        </div>
      </div>

      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-green)">
          <span class="kpi-lbl">Kabul Edilen Parti</span>
          <strong class="kpi-num" style="color: var(--primary-400)">{{ acceptedCount() }}</strong>
          <small>Tolerans içi onaylı</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-orange)">
          <span class="kpi-lbl">Karar Bekleyen / Şartlı</span>
          <strong class="kpi-num">{{ pendingOrConditional() }}</strong>
          <small>İnceleme ve rötuş takibi</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-red)">
          <span class="kpi-lbl">Red &amp; Karantina</span>
          <strong class="kpi-num" style="color: var(--danger)">{{ rejectedCount() }}</strong>
          <small>Tedarikçi iadesi / ayırma</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-blue)">
          <span class="kpi-lbl">Ortalama Kusur Oranı</span>
          <strong class="kpi-num">%{{ avgDefectRate() }}</strong>
          <small>Toplam {{ totalInspected() }} kontrol edilen numune</small>
        </div>
      </div>

      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
        <div class="tab-pills">
          <button type="button" class="tab-pill" [class.active]="verdictFilter() === 'ALL'" (click)="verdictFilter.set('ALL')">Tümü</button>
          <button type="button" class="tab-pill" [class.active]="verdictFilter() === 'Accepted'" (click)="verdictFilter.set('Accepted')">Kabul</button>
          <button type="button" class="tab-pill" [class.active]="verdictFilter() === 'Conditional'" (click)="verdictFilter.set('Conditional')">Şartlı</button>
          <button type="button" class="tab-pill" [class.active]="verdictFilter() === 'Rejected'" (click)="verdictFilter.set('Rejected')">Karantina</button>
          <button type="button" class="tab-pill" [class.active]="verdictFilter() === 'Pending'" (click)="verdictFilter.set('Pending')">Bekleyen</button>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          <select class="form-input" style="width:auto; min-width:155px; border-radius:999px;" [ngModel]="stageFilter()" (ngModelChange)="stageFilter.set($event)">
            <option value="">Tüm Aşamalar</option>
            <option value="Mal Kabul">Mal Kabul</option>
            <option value="Üretim Çıkışı">Üretim Çıkışı</option>
            <option value="Sevkiyat Öncesi">Sevkiyat Öncesi</option>
          </select>
          <input type="text" class="form-input" style="width:230px; border-radius:999px;" placeholder="KK no, ürün, parti veya hat ara..." [ngModel]="search()" (ngModelChange)="search.set($event)" />
        </div>
      </div>

      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>KK No &amp; Aşama</th>
                <th>Ürün &amp; Parti</th>
                <th>Kaynak / Hat</th>
                <th>Numune / Hatalı</th>
                <th>Kusur %</th>
                <th>Karar</th>
                <th style="text-align:right">Aksiyon</th>
              </tr>
            </thead>
            <tbody>
              @for (r of filteredRecords(); track r.id) {
              <tr>
                <td>
                  <div class="doc-no">{{ r.qcNo }}</div>
                  <span class="pill-chip">{{ r.stage }}</span>
                </td>
                <td>
                  <div class="strong-txt">{{ r.productName }}</div>
                  <div class="muted-txt">{{ r.lotOrOrderNo }} · {{ r.inspectionDate }}</div>
                  @if (r.notes) { <div class="muted-txt">{{ r.notes }}</div> }
                </td>
                <td>
                  <div class="strong-txt">{{ r.supplierOrLine }}</div>
                  <div class="muted-txt">Kontrol: {{ r.inspector }}</div>
                </td>
                <td class="strong-txt">{{ r.inspectedQty }} / {{ r.defectiveQty }}</td>
                <td>
                  <strong [style.color]="rate(r) > 5 ? 'var(--danger)' : rate(r) > 0 ? 'var(--warning)' : 'var(--primary-400)'">
                    %{{ rate(r) }}
                  </strong>
                </td>
                <td><span class="badge" [ngClass]="verdictBadge(r.verdict)">{{ verdictLabel(r.verdict) }}</span></td>
                <td style="text-align:right">
                  @if (r.verdict === 'Pending' || r.verdict === 'Conditional') {
                    <div class="row-actions">
                      <button type="button" class="btn btn-primary btn-sm" (click)="decide(r, 'Accepted')">Kabul</button>
                      <button type="button" class="btn btn-secondary btn-sm" (click)="decide(r, 'Rejected')">Karantina</button>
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
      </div>

      @if (showModal()) {
      <div class="overlay" (click)="showModal.set(false)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <h3>Yeni Kalite Kontrol (KK) Kaydı</h3>
          <button type="button" class="act-btn" (click)="showModal.set(false)"><span class="material-icons-outlined">close</span></button>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Kontrol Aşaması</label>
            <select class="form-input" [(ngModel)]="draft.stage">
              <option value="Mal Kabul">Mal Kabul</option>
              <option value="Üretim Çıkışı">Üretim Çıkışı</option>
              <option value="Sevkiyat Öncesi">Sevkiyat Öncesi</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">Parti / İş Emri No</label><input class="form-input" [(ngModel)]="draft.lotOrOrderNo" /></div>
          <div class="form-group"><label class="form-label">Ürün Adı</label><input class="form-input" [(ngModel)]="draft.productName" /></div>
          <div class="form-group"><label class="form-label">Tedarikçi / Üretim Hattı</label><input class="form-input" [(ngModel)]="draft.supplierOrLine" /></div>
          <div class="form-group"><label class="form-label">Kontrol Edilen Adet</label><input type="number" min="1" class="form-input" [(ngModel)]="draft.inspectedQty" /></div>
          <div class="form-group"><label class="form-label">Hatalı Adet</label><input type="number" min="0" class="form-input" [(ngModel)]="draft.defectiveQty" /></div>
          <div class="form-group"><label class="form-label">Kontrol Uzmanı</label><input class="form-input" [(ngModel)]="draft.inspector" /></div>
          <div class="form-group"><label class="form-label">Tarih</label><input type="date" class="form-input" [(ngModel)]="draft.inspectionDate" /></div>
        </div>
        <div class="form-group" style="margin-top:12px;"><label class="form-label">Ölçüm / Kusur Notu</label><input class="form-input" [(ngModel)]="draft.notes" /></div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="showModal.set(false)">İptal</button>
          <button type="button" class="btn btn-primary" (click)="save()">Kontrolü Kaydet</button>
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
      .tab-pills { display: inline-flex; padding: 4px; border-radius: 999px; background: var(--bg-card); border: 1px solid var(--border-color); flex-wrap: wrap; }
      .tab-pill { padding: 7px 14px; border-radius: 999px; font-size: 0.8rem; color: var(--text-secondary); font-weight: 500; }
      .tab-pill.active { background: var(--bg-hover); color: var(--text-primary); font-weight: 600; }
      .table-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; overflow: hidden; }
      .table-responsive { overflow-x: auto; }
      .doc-no { font-weight: 700; color: var(--primary-400); font-size: 0.8rem; }
      .strong-txt { color: var(--text-primary); font-weight: 600; font-size: 0.85rem; }
      .muted-txt { color: var(--text-muted); font-size: 0.74rem; }
      .pill-chip { display: inline-block; margin-top: 3px; padding: 2px 9px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); font-size: 0.72rem; color: var(--text-primary); }
      .row-actions { display: inline-flex; gap: 6px; align-items: center; }
      .act-btn { width: 32px; height: 32px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-secondary); display: inline-flex; align-items: center; justify-content: center; }
      .erp-modal { width: 620px; max-width: 94vw; border-radius: 26px; padding: 24px; }
      .modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
      .form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
      .modal-foot { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
      @media (max-width: 900px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } .form-grid { grid-template-columns: 1fr; } }
    `]
})
export class QualityControlComponent implements OnInit {
    private srv = inject(QualityControlService);
    private toast = inject(ToastService);

    records = signal<QualityInspection[]>([]);
    verdictFilter = signal<'ALL' | QcVerdict>('ALL');
    stageFilter = signal('');
    search = signal('');
    showModal = signal(false);

    draft = {
        stage: 'Mal Kabul' as QualityInspection['stage'],
        lotOrOrderNo: '',
        productName: '',
        supplierOrLine: '',
        inspectedQty: 20,
        defectiveQty: 0,
        inspector: 'Emre Yılmaz',
        inspectionDate: new Date().toISOString().split('T')[0],
        notes: ''
    };

    readonly filteredRecords = computed(() => {
        const vf = this.verdictFilter();
        const sf = this.stageFilter();
        const q = this.search().trim().toLowerCase();
        return this.records().filter(r =>
            (vf === 'ALL' || r.verdict === vf) &&
            (!sf || r.stage === sf) &&
            (!q || r.qcNo.toLowerCase().includes(q) || r.productName.toLowerCase().includes(q) || r.lotOrOrderNo.toLowerCase().includes(q) || r.supplierOrLine.toLowerCase().includes(q))
        );
    });
    readonly acceptedCount = computed(() => this.records().filter(r => r.verdict === 'Accepted').length);
    readonly pendingOrConditional = computed(() => this.records().filter(r => r.verdict === 'Pending' || r.verdict === 'Conditional').length);
    readonly rejectedCount = computed(() => this.records().filter(r => r.verdict === 'Rejected').length);
    readonly totalInspected = computed(() => this.records().reduce((s, r) => s + r.inspectedQty, 0));
    readonly avgDefectRate = computed(() => {
        const total = this.totalInspected();
        const def = this.records().reduce((s, r) => s + r.defectiveQty, 0);
        return defectRatePct(total, def);
    });

    ngOnInit(): void {
        this.srv.getAll().subscribe(rows => this.records.set(rows));
    }

    rate(r: QualityInspection): number {
        return defectRatePct(r.inspectedQty, r.defectiveQty);
    }

    exportCsv(): void {
        const headers = ['KK No', 'Aşama', 'Tarih', 'Ürün', 'Parti/İş Emri', 'Kaynak/Hat', 'Uzman', 'Numune', 'Hatalı', 'Kusur (%)', 'Karar'];
        const rows = this.filteredRecords().map(r => [
            r.qcNo, r.stage, r.inspectionDate, r.productName, r.lotOrOrderNo, r.supplierOrLine,
            r.inspector, r.inspectedQty, r.defectiveQty, this.rate(r), this.verdictLabel(r.verdict)
        ]);
        const csv = '\uFEFF' + [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
        const blob = new Blob([sanitizeCsvDocument(csv)], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `kalite-kontrol-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        this.toast.success('CSV İndirildi', 'Kalite kontrol & uygunsuzluk kayıtları dışa aktarıldı.');
    }

    decide(r: QualityInspection, verdict: QcVerdict): void {
        this.srv.setVerdict(r.id, verdict).subscribe(updated => {
            if (!updated) return;
            this.records.update(list => list.map(x => x.id === r.id ? updated : x));
            this.toast.success('KK Kararı Kaydedildi', `${r.qcNo} → ${this.verdictLabel(verdict)}`);
        });
    }

    save(): void {
        if (!this.draft.productName.trim() || this.draft.inspectedQty <= 0) {
            this.toast.warning('Eksik Bilgi', 'Ürün adı ve kontrol edilen numune adedini girin.');
            return;
        }
        this.srv.create({
            ...this.draft,
            productName: this.draft.productName.trim(),
            lotOrOrderNo: this.draft.lotOrOrderNo.trim() || 'PARTI-01',
            supplierOrLine: this.draft.supplierOrLine.trim() || 'Merkez'
        }).subscribe(created => {
            this.records.update(list => [created, ...list]);
            this.showModal.set(false);
            this.toast.success('Kalite Kaydı Açıldı', `${created.qcNo} · Karar: ${this.verdictLabel(created.verdict)}`);
        });
    }

    verdictLabel(v: QcVerdict): string {
        switch (v) {
            case 'Accepted': return 'Kabul Edildi';
            case 'Conditional': return 'Şartlı Kabul';
            case 'Rejected': return 'Red / Karantina';
            default: return 'Karar Bekliyor';
        }
    }

    verdictBadge(v: QcVerdict): string {
        switch (v) {
            case 'Accepted': return 'badge-success';
            case 'Conditional': return 'badge-warning';
            case 'Rejected': return 'badge-danger';
            default: return 'badge-info';
        }
    }
}
