import { sanitizeCsvDocument } from '../../core/security/security.util';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
    ShiftAttendanceRow,
    ShiftOvertimeService,
    ShiftSlot,
    calculateOvertimePay
} from '../../core/services/shift-overtime.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
    selector: 'app-shift-overtime',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Vardiya, Fazla Mesai &amp; Puantaj Çizelgesi<span class="curly">{{ '{' }}{{ rows().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">4857 sayılı İş Kanunu %50 hafta içi / %100 hafta sonu mesai hesabı, vardiya rotasyonu ve bordro puantaj CSV</p>
        </div>
        <button type="button" class="btn btn-primary" (click)="exportCsv()">
          <span class="material-icons-outlined">download</span>
          <span>Puantaj CSV İndir</span>
        </button>
      </div>

      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-blue)">
          <span class="kpi-lbl">Toplam Çalışma Saati</span>
          <strong class="kpi-num">{{ totalHours().toLocaleString('tr-TR') }} saat</strong>
          <small>Normal + fazla mesai toplamı</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-orange)">
          <span class="kpi-lbl">Toplam Fazla Mesai</span>
          <strong class="kpi-num">{{ totalOvertimeHours() }} saat</strong>
          <small>Hafta içi 1.5x · Hafta sonu 2.0x</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-lime)">
          <span class="kpi-lbl">Toplam Fazla Mesai Ücreti</span>
          <strong class="kpi-num" style="color: var(--primary-400)">₺{{ totalOvertimePay().toLocaleString('tr-TR', { maximumFractionDigits: 0 }) }}</strong>
          <small>Dönem bordrosuna yansıyacak</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-green)">
          <span class="kpi-lbl">Devamsızlık Toplamı</span>
          <strong class="kpi-num">{{ totalAbsences() }} gün</strong>
          <small>Aktif {{ rows().length }} vardiya personeli</small>
        </div>
      </div>

      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Personel &amp; Departman</th>
                <th>Aktif Vardiya</th>
                <th>Normal Saat</th>
                <th>H.İçi / H.Sonu Mesai</th>
                <th>Mesai Ücreti</th>
                <th style="text-align:right">Hızlı Puantaj</th>
              </tr>
            </thead>
            <tbody>
              @for (item of computedRows(); track item.row.id) {
              <tr>
                <td>
                  <div class="doc-no">{{ item.row.employeeCode }}</div>
                  <div class="strong-txt">{{ item.row.fullName }}</div>
                  <div class="muted-txt">{{ item.row.department }} · Saatlik ₺{{ item.row.hourlyRate }}</div>
                </td>
                <td>
                  <select class="form-input shift-select" [ngModel]="item.row.shift" (ngModelChange)="updateShift(item.row, $event)">
                    <option value="Sabah (08-17)">Sabah (08-17)</option>
                    <option value="Akşam (16-01)">Akşam (16-01)</option>
                    <option value="Gece (00-09)">Gece (00-09)</option>
                    <option value="İzinli">İzinli</option>
                  </select>
                </td>
                <td class="strong-txt">{{ item.row.regularHours }} sa</td>
                <td>
                  <div class="strong-txt">{{ item.row.weekdayOvertimeHours }} sa (1.5x) · {{ item.row.weekendOvertimeHours }} sa (2x)</div>
                  <div class="muted-txt">Mesai oranı: %{{ item.calc.overtimeRatioPct }}</div>
                </td>
                <td class="strong-txt" style="color: var(--primary-400)">₺{{ item.calc.overtimePay.toLocaleString('tr-TR', { minimumFractionDigits: 2 }) }}</td>
                <td style="text-align:right">
                  <div class="row-actions">
                    <button type="button" class="btn btn-secondary btn-sm" (click)="logOvertime(item.row, 2, 0)">+2s H.İçi</button>
                    <button type="button" class="btn btn-primary btn-sm" (click)="logOvertime(item.row, 0, 4)">+4s H.Sonu</button>
                  </div>
                </td>
              </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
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
      .shift-select { width: 155px; padding: 5px 10px; font-size: 0.78rem; border-radius: 10px; }
      .row-actions { display: inline-flex; gap: 6px; }
      @media (max-width: 900px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } }
    `]
})
export class ShiftOvertimeComponent implements OnInit {
    private srv = inject(ShiftOvertimeService);
    private toast = inject(ToastService);

    rows = signal<ShiftAttendanceRow[]>([]);

    readonly computedRows = computed(() => this.rows().map(row => ({ row, calc: calculateOvertimePay(row) })));
    readonly totalHours = computed(() => this.computedRows().reduce((s, x) => s + x.calc.totalHours, 0));
    readonly totalOvertimeHours = computed(() => this.rows().reduce((s, r) => s + r.weekdayOvertimeHours + r.weekendOvertimeHours, 0));
    readonly totalOvertimePay = computed(() => this.computedRows().reduce((s, x) => s + x.calc.overtimePay, 0));
    readonly totalAbsences = computed(() => this.rows().reduce((s, r) => s + r.absenceDays, 0));

    ngOnInit(): void {
        this.srv.getAll().subscribe(list => this.rows.set(list));
    }

    logOvertime(row: ShiftAttendanceRow, wd: number, we: number): void {
        this.srv.addOvertime(row.id, wd, we).subscribe(updated => {
            if (!updated) return;
            this.rows.update(list => list.map(x => x.id === row.id ? updated : x));
            this.toast.success('Mesai İşlendi', `${row.fullName} puantajı güncellendi.`);
        });
    }

    updateShift(row: ShiftAttendanceRow, shift: ShiftSlot): void {
        this.srv.changeShift(row.id, shift).subscribe(updated => {
            if (!updated) return;
            this.rows.update(list => list.map(x => x.id === row.id ? updated : x));
            this.toast.info('Vardiya Güncellendi', `${row.fullName} → ${shift}`);
        });
    }

    exportCsv(): void {
        const header = 'Sicil;AdSoyad;Departman;Vardiya;NormalSaat;HaftaIciMesai;HaftaSonuMesai;MesaiUcreti';
        const lines = this.computedRows().map(x =>
            `${x.row.employeeCode};${x.row.fullName};${x.row.department};${x.row.shift};${x.row.regularHours};${x.row.weekdayOvertimeHours};${x.row.weekendOvertimeHours};${x.calc.overtimePay}`
        );
        const blob = new Blob([sanitizeCsvDocument([header, ...lines].join('\n'))], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `stoknet-puantaj-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        this.toast.success('Puantaj İndirildi', 'Bordroya hazır puantaj CSV dosyası indirildi.');
    }
}
