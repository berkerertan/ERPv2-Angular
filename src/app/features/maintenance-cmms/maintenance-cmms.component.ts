import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MaintenanceCmmsService, MaintenanceTask } from '../../core/services/maintenance-cmms.service';
import { daysUntilDue } from '../../core/services/tax-calendar.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
    selector: 'app-maintenance-cmms',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Makine Bakım, Kalibrasyon &amp; CMMS<span class="curly">{{ '{' }}{{ tasks().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">Forklift, kompresör, terazi ve üretim makineleri için periyodik bakım, İSG kontrolü ve duruş süresi takibi</p>
        </div>
        <button type="button" class="btn btn-primary" (click)="showModal.set(true)">
          <span class="material-icons-outlined">add</span>
          <span>Yeni Bakım Planı</span>
        </button>
      </div>

      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-red)">
          <span class="kpi-lbl">Gecikmiş Bakım / Kontrol</span>
          <strong class="kpi-num" style="color: var(--danger)">{{ overdueCount() }}</strong>
          <small>Acil servis planlaması gerekli</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-orange)">
          <span class="kpi-lbl">14 Gün İçinde Yaklaşan</span>
          <strong class="kpi-num">{{ soonCount() }}</strong>
          <small>Planlı koruyucu bakım</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-lime)">
          <span class="kpi-lbl">Planlı Bakım Bütçesi</span>
          <strong class="kpi-num" style="color: var(--primary-400)">₺{{ totalCost().toLocaleString('tr-TR') }}</strong>
          <small>Tahmini servis &amp; kalibrasyon</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-blue)">
          <span class="kpi-lbl">Toplam Planlı Duruş</span>
          <strong class="kpi-num">{{ totalDowntime() }} saat</strong>
          <small>Bakım kaynaklı hat duruşu</small>
        </div>
      </div>

      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Plan No &amp; Ekipman</th>
                <th>Bakım Türü</th>
                <th>Son Bakım / Periyot</th>
                <th>Sonraki Tarih</th>
                <th>Servis &amp; Maliyet</th>
                <th>Durum</th>
                <th style="text-align:right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              @for (item of sorted(); track item.task.id) {
              <tr>
                <td>
                  <div class="doc-no">{{ item.task.taskNo }}</div>
                  <div class="strong-txt">{{ item.task.equipmentName }}</div>
                  <div class="muted-txt">{{ item.task.location }}</div>
                </td>
                <td><span class="pill-chip">{{ item.task.maintenanceType }}</span></td>
                <td>
                  <div class="strong-txt">{{ item.task.lastDoneDate }}</div>
                  <div class="muted-txt">Her {{ item.task.intervalDays }} günde bir</div>
                </td>
                <td>
                  <div class="strong-txt">{{ item.task.nextDueDate }}</div>
                  <div class="muted-txt" [style.color]="item.days <= 7 ? 'var(--danger)' : ''">
                    @if (item.days < 0) { {{ -item.days }} gün gecikti }
                    @else { {{ item.days }} gün kaldı }
                  </div>
                </td>
                <td>
                  <div class="strong-txt">₺{{ item.task.estimatedCost.toLocaleString('tr-TR') }}</div>
                  <div class="muted-txt">{{ item.task.technician }}</div>
                </td>
                <td>
                  <span class="badge" [ngClass]="item.days < 0 ? 'badge-danger' : item.days <= 14 ? 'badge-warning' : 'badge-success'">
                    {{ item.days < 0 ? 'Gecikti' : item.days <= 14 ? 'Yaklaşıyor' : 'Planlı' }}
                  </span>
                </td>
                <td style="text-align:right">
                  <button type="button" class="btn btn-primary btn-sm" (click)="complete(item.task)">
                    Bakım Tamamlandı
                  </button>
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
          <h3>Yeni Periyodik Bakım / Kalibrasyon Planı</h3>
          <button type="button" class="act-btn" (click)="showModal.set(false)"><span class="material-icons-outlined">close</span></button>
        </div>
        <div class="form-grid">
          <div class="form-group"><label class="form-label">Makine / Ekipman</label><input class="form-input" [(ngModel)]="draft.equipmentName" /></div>
          <div class="form-group"><label class="form-label">Konum / Hat</label><input class="form-input" [(ngModel)]="draft.location" /></div>
          <div class="form-group">
            <label class="form-label">Bakım Türü</label>
            <select class="form-input" [(ngModel)]="draft.maintenanceType">
              <option value="Periyodik Bakım">Periyodik Bakım</option>
              <option value="Kalibrasyon">Kalibrasyon</option>
              <option value="İSG Periyodik Kontrol">İSG Periyodik Kontrol</option>
              <option value="Arıza Müdahale">Arıza Müdahale</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">Periyot (Gün)</label><input type="number" min="7" class="form-input" [(ngModel)]="draft.intervalDays" /></div>
          <div class="form-group"><label class="form-label">Sonraki Bakım Tarihi</label><input type="date" class="form-input" [(ngModel)]="draft.nextDueDate" /></div>
          <div class="form-group"><label class="form-label">Tahmini Maliyet (₺)</label><input type="number" min="0" class="form-input" [(ngModel)]="draft.estimatedCost" /></div>
          <div class="form-group"><label class="form-label">Yetkili Servis / Teknisyen</label><input class="form-input" [(ngModel)]="draft.technician" /></div>
          <div class="form-group"><label class="form-label">Planlı Duruş (Saat)</label><input type="number" min="0" step="0.5" class="form-input" [(ngModel)]="draft.downtimeHours" /></div>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="showModal.set(false)">İptal</button>
          <button type="button" class="btn btn-primary" (click)="save()">Planı Kaydet</button>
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
      .doc-no { font-weight: 700; color: var(--primary-400); font-size: 0.78rem; }
      .strong-txt { color: var(--text-primary); font-weight: 600; font-size: 0.85rem; }
      .muted-txt { color: var(--text-muted); font-size: 0.74rem; }
      .pill-chip { padding: 3px 10px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); font-size: 0.76rem; color: var(--text-primary); }
      .act-btn { width: 32px; height: 32px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-secondary); display: inline-flex; align-items: center; justify-content: center; }
      .erp-modal { width: 620px; max-width: 94vw; border-radius: 26px; padding: 24px; }
      .modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
      .form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
      .modal-foot { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
      @media (max-width: 900px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } .form-grid { grid-template-columns: 1fr; } }
    `]
})
export class MaintenanceCmmsComponent implements OnInit {
    private srv = inject(MaintenanceCmmsService);
    private toast = inject(ToastService);

    tasks = signal<MaintenanceTask[]>([]);
    showModal = signal(false);

    draft = {
        equipmentName: '',
        location: 'Merkez Depo',
        maintenanceType: 'Periyodik Bakım' as MaintenanceTask['maintenanceType'],
        intervalDays: 90,
        lastDoneDate: new Date().toISOString().split('T')[0],
        nextDueDate: new Date(Date.now() + 90 * 86400000).toISOString().split('T')[0],
        estimatedCost: 8500,
        technician: 'Yetkili Servis',
        downtimeHours: 2
    };

    readonly sorted = computed(() =>
        this.tasks().map(task => ({ task, days: daysUntilDue(task.nextDueDate) })).sort((a, b) => a.days - b.days)
    );
    readonly overdueCount = computed(() => this.sorted().filter(x => x.days < 0).length);
    readonly soonCount = computed(() => this.sorted().filter(x => x.days >= 0 && x.days <= 14).length);
    readonly totalCost = computed(() => this.tasks().reduce((s, t) => s + t.estimatedCost, 0));
    readonly totalDowntime = computed(() => this.tasks().reduce((s, t) => s + t.downtimeHours, 0));

    ngOnInit(): void {
        this.srv.getAll().subscribe(rows => this.tasks.set(rows));
    }

    complete(task: MaintenanceTask): void {
        this.srv.completeAndReschedule(task.id).subscribe(updated => {
            if (!updated) return;
            this.tasks.update(list => list.map(x => x.id === task.id ? updated : x));
            this.toast.success('Bakım İşlendi', `${task.taskNo} tamamlandı · Sonraki tarih: ${updated.nextDueDate}`);
        });
    }

    save(): void {
        if (!this.draft.equipmentName.trim() || !this.draft.nextDueDate) {
            this.toast.warning('Eksik Bilgi', 'Ekipman adı ve sonraki bakım tarihini girin.');
            return;
        }
        this.srv.create({ ...this.draft, equipmentName: this.draft.equipmentName.trim() }).subscribe(created => {
            this.tasks.update(list => [created, ...list]);
            this.showModal.set(false);
            this.toast.success('Bakım Planı Eklendi', `${created.taskNo} — ${created.equipmentName}`);
        });
    }
}
