import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FleetService } from '../../core/services/fleet.service';
import { ToastService } from '../../core/services/toast.service';
import { FleetVehicle, VehicleStatus } from '../../core/models/fleet.model';

@Component({
    selector: 'app-fleet-management',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Araç Filosu &amp; Bakım<span class="curly">{{ '{' }}{{ vehicles().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">Şirket sevkiyat araçları, TÜVTÜRK muayene/sigorta bitiş takibi, km ve aylık yakıt maliyeti</p>
        </div>
        <button type="button" class="btn btn-primary" (click)="showModal.set(true)">
          <span class="material-icons-outlined">add</span>
          <span>Yeni Araç Ekle</span>
        </button>
      </div>

      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-blue)">
          <span class="kpi-lbl">Toplam Filo</span>
          <strong class="kpi-num">{{ vehicles().length }}</strong>
          <small>Kayıtlı ticari / saha aracı</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-orange)">
          <span class="kpi-lbl">Aylık Yakıt Maliyeti</span>
          <strong class="kpi-num">₺{{ totalFuel().toLocaleString('tr-TR') }}</strong>
          <small>UTTS + kurumsal yakıt</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-red)">
          <span class="kpi-lbl">Muayene / Bakım Uyarısı</span>
          <strong class="kpi-num">{{ alertCount() }}</strong>
          <small>Yaklaşan muayene veya serviste</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-green)">
          <span class="kpi-lbl">Toplam Filo KM</span>
          <strong class="kpi-num">{{ totalKm().toLocaleString('tr-TR') }}</strong>
          <small>Kümülatif kilometre</small>
        </div>
      </div>

      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Plaka &amp; Model</th>
                <th>Sürücü</th>
                <th>Kilometre</th>
                <th>Aylık Yakıt</th>
                <th>Muayene / Sigorta</th>
                <th>Durum</th>
                <th style="text-align:right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              @for (v of vehicles(); track v.id) {
              <tr>
                <td>
                  <div class="doc-no">{{ v.plate }}</div>
                  <div class="muted-txt">{{ v.model }}</div>
                </td>
                <td class="strong-txt">{{ v.driverName }}</td>
                <td>{{ v.km.toLocaleString('tr-TR') }} km</td>
                <td class="strong-txt" style="color:var(--primary-400)">₺{{ v.monthlyFuelCost.toLocaleString('tr-TR') }}</td>
                <td>
                  <div class="muted-txt">Muayene: {{ v.inspectionExpiry }}</div>
                  <div class="muted-txt">Sigorta: {{ v.insuranceExpiry }}</div>
                </td>
                <td><span class="badge" [ngClass]="statusBadge(v.status)">{{ statusLabel(v.status) }}</span></td>
                <td style="text-align:right">
                  @if (v.status !== 'Active') {
                  <button type="button" class="btn btn-primary btn-sm" (click)="setStatus(v, 'Active')">Aktife Al</button>
                  } @else {
                  <button type="button" class="btn btn-secondary btn-sm" (click)="setStatus(v, 'InService')">Servise Al</button>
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
          <h3>Yeni Filo Aracı</h3>
          <button type="button" class="act-btn" (click)="showModal.set(false)"><span class="material-icons-outlined">close</span></button>
        </div>
        <div class="form-grid">
          <div class="form-group"><label class="form-label">Plaka</label><input class="form-input" [(ngModel)]="draft.plate" placeholder="34 ABC 123" /></div>
          <div class="form-group"><label class="form-label">Marka / Model</label><input class="form-input" [(ngModel)]="draft.model" /></div>
          <div class="form-group"><label class="form-label">Sürücü</label><input class="form-input" [(ngModel)]="draft.driverName" /></div>
          <div class="form-group"><label class="form-label">Güncel KM</label><input type="number" class="form-input" [(ngModel)]="draft.km" /></div>
          <div class="form-group"><label class="form-label">Muayene Bitiş</label><input type="date" class="form-input" [(ngModel)]="draft.inspectionExpiry" /></div>
          <div class="form-group"><label class="form-label">Sigorta Bitiş</label><input type="date" class="form-input" [(ngModel)]="draft.insuranceExpiry" /></div>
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
      .kpi-strip { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
      .kpi-box { background: var(--bg-card); border: 1px solid var(--border-color); border-top: 3px solid var(--accent); border-radius: 20px; padding: 16px 18px; display: flex; flex-direction: column; gap: 4px; }
      .kpi-lbl { font-size: 0.76rem; color: var(--text-muted); }
      .kpi-num { font-size: 1.48rem; font-weight: 700; color: var(--text-primary); }
      .kpi-box small { font-size: 0.72rem; color: var(--text-secondary); }
      .table-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; overflow: hidden; }
      .table-responsive { overflow-x: auto; }
      .doc-no { font-weight: 700; color: var(--primary-400); }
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
export class FleetManagementComponent implements OnInit {
    private srv = inject(FleetService);
    private toast = inject(ToastService);

    vehicles = signal<FleetVehicle[]>([]);
    showModal = signal(false);

    draft = { plate: '', model: '', driverName: '', km: 0, monthlyFuelCost: 6500, inspectionExpiry: '2027-12-31', insuranceExpiry: '2027-12-31', lastServiceDate: new Date().toISOString().split('T')[0], status: 'Active' as VehicleStatus };

    readonly totalFuel = computed(() => this.vehicles().reduce((s, v) => s + v.monthlyFuelCost, 0));
    readonly totalKm = computed(() => this.vehicles().reduce((s, v) => s + v.km, 0));
    readonly alertCount = computed(() => this.vehicles().filter(v => v.status !== 'Active').length);

    ngOnInit(): void {
        this.srv.getAll().subscribe(list => this.vehicles.set(list));
    }

    setStatus(v: FleetVehicle, status: VehicleStatus): void {
        this.srv.updateStatus(v.id, status).subscribe(updated => {
            if (updated) {
                this.vehicles.update(list => list.map(x => x.id === v.id ? updated : x));
                this.toast.success('Filo Güncellendi', `${v.plate} → ${this.statusLabel(status)}`);
            }
        });
    }

    save(): void {
        if (!this.draft.plate.trim()) {
            this.toast.warning('Eksik Bilgi', 'Araç plakasını girin.');
            return;
        }
        this.srv.create({ ...this.draft, plate: this.draft.plate.trim().toUpperCase() }).subscribe(created => {
            this.vehicles.update(list => [created, ...list]);
            this.showModal.set(false);
            this.toast.success('Araç Eklendi', `${created.plate} filoya kaydedildi.`);
        });
    }

    statusLabel(s: VehicleStatus): string {
        return s === 'Active' ? 'Aktif' : s === 'InService' ? 'Bakımda' : 'Muayene Yakın';
    }

    statusBadge(s: VehicleStatus): string {
        return s === 'Active' ? 'badge-success' : s === 'InService' ? 'badge-warning' : 'badge-danger';
    }
}
