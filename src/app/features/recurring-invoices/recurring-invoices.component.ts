import { Component, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { CompetitorErpService, RecurringInvoiceTemplate } from '../../core/services/competitor-erp.service';
import { SectorPainkillersService } from '../../core/services/sector-painkillers.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-recurring-invoices',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Tekrarlayan (Otomatik Abonelik) Faturalar<span class="curly">{{ '{' }}{{ templates().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">Kira, bakım SLA, danışmanlık ve abonelik faturalarını unutmayın · TÜFE/USD endeksli otomatik dönem faturalaması</p>
        </div>
        <div class="erp-actions">
          <button type="button" class="btn btn-primary" (click)="runDue()" [disabled]="dueCount() === 0">
            <span class="material-icons-outlined">play_arrow</span>
            <span>Günü Gelenleri Toplu Kes ({{ dueCount() }})</span>
          </button>
        </div>
      </div>

      <!-- KPI Strip -->
      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: #B9FF66">
          <span class="kpi-lbl">Aylık Düzenli Gelir (MRR)</span>
          <strong class="kpi-num">₺{{ monthlyMrr().toLocaleString('tr-TR') }}</strong>
          <small>Aktif {{ activeCount() }} abonelik sözleşmesi</small>
        </div>
        <div class="kpi-box" style="--accent: #f59e0b">
          <span class="kpi-lbl">Bugün Kesilecek (Günü Gelen)</span>
          <strong class="kpi-num">{{ dueCount() }}</strong>
          <small>₺{{ dueTotal().toLocaleString('tr-TR') }} KDV dahil</small>
        </div>
        <div class="kpi-box" style="--accent: #459bbe">
          <span class="kpi-lbl">Yıllık Garantili Ciro (ARR)</span>
          <strong class="kpi-num">₺{{ (monthlyMrr() * 12).toLocaleString('tr-TR') }}</strong>
          <small>Otomatik tekrarlayan sözleşmeler</small>
        </div>
      </div>

      <!-- New Recurring Template Form -->
      <section class="create-card">
        <h2><span class="material-icons-outlined">autorenew</span> Yeni Tekrarlayan Fatura Şablonu</h2>
        <div class="form-grid">
          <label><span>Cari / Müşteri</span><input type="text" [(ngModel)]="customer" placeholder="Örn: Nova Yazılım A.Ş." /></label>
          <label><span>Hizmet / Abonelik Adı</span><input type="text" [(ngModel)]="title" placeholder="Aylık Destek & Bakım" /></label>
          <label>
            <span>Belge Tipi</span>
            <select [(ngModel)]="docType">
              <option value="e-Fatura">e-Fatura</option>
              <option value="e-Arşiv">e-Arşiv</option>
              <option value="e-SMM">e-SMM</option>
            </select>
          </label>
          <label>
            <span>Periyot</span>
            <select [(ngModel)]="period">
              <option value="Aylık">Aylık</option>
              <option value="3 Aylık">3 Aylık</option>
              <option value="Yıllık">Yıllık</option>
            </select>
          </label>
          <label><span>Tutar (KDV Hariç ₺)</span><input type="number" [(ngModel)]="amount" min="100" /></label>
          <label>
            <span>Fiyat Artış Kuralı</span>
            <select [(ngModel)]="escalation">
              <option value="Sabit">Sabit Fiyat</option>
              <option value="TÜFE Endeks">TÜFE Endeksli</option>
              <option value="USD Endeks">USD Kur Endeksli</option>
            </select>
          </label>
        </div>
        <div style="display:flex; justify-content:flex-end;">
          <button type="button" class="btn-lime" (click)="addTemplate()">
            <span class="material-icons-outlined">add</span>
            Şablonu Ekle
          </button>
        </div>
      </section>

      <!-- Templates Table -->
      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Müşteri &amp; Abonelik</th>
                <th>Belge &amp; Periyot</th>
                <th>Tutar (KDV Dahil)</th>
                <th>Sonraki Kesim</th>
                <th>Durum</th>
                <th style="text-align:right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              @for (r of templates(); track r.id) {
                <tr>
                  <td>
                    <div class="strong-txt">{{ r.customer }}</div>
                    <div class="muted-txt">{{ r.title }} · {{ r.escalation }}</div>
                  </td>
                  <td>
                    <span class="doc-chip">{{ r.docType }}</span>
                    <span class="muted-txt" style="margin-left:6px">{{ r.period }} ({{ r.generatedCount }} kez kesildi)</span>
                  </td>
                  <td class="strong-txt" style="color: #B9FF66">
                    ₺{{ Math.round(r.amount * (1 + r.vatRate / 100)).toLocaleString('tr-TR') }}
                  </td>
                  <td>
                    <div class="strong-txt">{{ r.nextRunDate }}</div>
                    @if (r.lastGeneratedNo) { <div class="muted-txt">Son: {{ r.lastGeneratedNo }}</div> }
                  </td>
                  <td>
                    @if (!r.active) {
                      <span class="badge badge-off">Duraklatıldı</span>
                    } @else if (r.dueToday) {
                      <span class="badge badge-due">Günü Geldi!</span>
                    } @else {
                      <span class="badge badge-ok">Aktif · Planlı</span>
                    }
                  </td>
                  <td style="text-align:right">
                    <div class="row-actions">
                      <button type="button" class="act-btn" (click)="toggle(r)">
                        <span class="material-icons-outlined">{{ r.active ? 'pause' : 'play_arrow' }}</span>
                        <span>{{ r.active ? 'Duraklat' : 'Aktifleştir' }}</span>
                      </button>
                      <button type="button" class="act-btn act-lime" (click)="sendToInvoice(r)">
                        <span class="material-icons-outlined">receipt_long</span>
                        <span>Şimdi Kes</span>
                      </button>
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
    .erp-page { display: flex; flex-direction: column; gap: 18px; }
    .erp-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 14px; flex-wrap: wrap; }
    .erp-title { margin: 0 0 4px; font-size: 1.45rem; font-weight: 800; }
    .curly { color: #B9FF66; margin-left: 6px; }
    .erp-sub { margin: 0; font-size: 0.86rem; color: var(--text-secondary); }
    .kpi-strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; }
    .kpi-box { padding: 14px 16px; border-radius: 16px; background: var(--bg-card); border: 1px solid var(--border-color); border-left: 3px solid var(--accent, #B9FF66); }
    .kpi-lbl { display: block; font-size: 0.74rem; color: var(--text-secondary); margin-bottom: 4px; }
    .kpi-num { display: block; font-size: 1.25rem; font-weight: 800; }
    .kpi-box small { font-size: 0.72rem; color: var(--text-secondary); }
    .create-card { padding: 18px 20px; border-radius: 18px; background: var(--bg-card); border: 1px solid var(--border-color); display: flex; flex-direction: column; gap: 14px; }
    .create-card h2 { margin: 0; font-size: 1rem; display: inline-flex; align-items: center; gap: 8px; }
    .create-card .material-icons-outlined { color: #B9FF66; font-size: 20px; }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; }
    .form-grid label { display: flex; flex-direction: column; gap: 5px; }
    .form-grid span { font-size: 0.74rem; font-weight: 700; color: var(--text-secondary); }
    .form-grid input, .form-grid select { padding: 9px 11px; border-radius: 10px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-primary); font-size: 0.84rem; font-weight: 600; }
    .btn-lime { display: inline-flex; align-items: center; gap: 6px; padding: 9px 16px; border-radius: 11px; background: #B9FF66; color: #0b0f17; border: none; font-weight: 800; font-size: 0.82rem; cursor: pointer; }
    .table-card { border-radius: 18px; background: var(--bg-card); border: 1px solid var(--border-color); overflow: hidden; }
    .table-responsive { overflow-x: auto; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 0.85rem; }
    .data-table th { text-align: left; padding: 12px 14px; font-size: 0.74rem; color: var(--text-secondary); border-bottom: 1px solid var(--border-color); }
    .data-table td { padding: 12px 14px; border-bottom: 1px solid var(--border-color); vertical-align: middle; }
    .strong-txt { font-weight: 700; }
    .muted-txt { font-size: 0.76rem; color: var(--text-secondary); }
    .doc-chip { font-size: 0.72rem; padding: 3px 8px; border-radius: 7px; background: rgba(69,155,190,0.16); color: #7dd3fc; font-weight: 700; }
    .badge { padding: 4px 10px; border-radius: 999px; font-size: 0.72rem; font-weight: 700; }
    .badge-ok { background: rgba(34,197,94,0.16); color: #86efac; }
    .badge-due { background: rgba(245,158,11,0.2); color: #fcd34d; }
    .badge-off { background: rgba(148,163,184,0.15); color: #94a3b8; }
    .row-actions { display: inline-flex; gap: 6px; justify-content: flex-end; }
    .act-btn { display: inline-flex; align-items: center; gap: 5px; padding: 6px 10px; border-radius: 9px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-primary); font-size: 0.76rem; font-weight: 700; cursor: pointer; }
    .act-btn .material-icons-outlined { font-size: 15px; }
    .act-lime { background: rgba(185,255,102,0.14); border-color: rgba(185,255,102,0.4); color: #B9FF66; }
  `]
})
export class RecurringInvoicesComponent {
  readonly Math = Math;
  private erp = inject(CompetitorErpService);
  private pk = inject(SectorPainkillersService);
  private toast = inject(ToastService);
  private router = inject(Router);

  readonly templates = computed(() => this.erp.state().recurringTemplates);
  readonly activeCount = computed(() => this.templates().filter(r => r.active).length);
  readonly dueCount = computed(() => this.templates().filter(r => r.active && r.dueToday).length);
  readonly dueTotal = computed(() =>
    Math.round(this.templates().filter(r => r.active && r.dueToday).reduce((s, r) => s + r.amount * (1 + r.vatRate / 100), 0))
  );
  readonly monthlyMrr = computed(() =>
    Math.round(this.templates().filter(r => r.active).reduce((s, r) => {
      const div = r.period === 'Yıllık' ? 12 : r.period === '3 Aylık' ? 3 : 1;
      return s + r.amount / div;
    }, 0))
  );

  customer = '';
  title = '';
  docType: 'e-Fatura' | 'e-Arşiv' | 'e-SMM' = 'e-Fatura';
  period: 'Aylık' | '3 Aylık' | 'Yıllık' = 'Aylık';
  amount = 18500;
  escalation: 'Sabit' | 'TÜFE Endeks' | 'USD Endeks' = 'TÜFE Endeks';

  addTemplate(): void {
    this.erp.addRecurringTemplate({
      customer: this.customer.trim() || 'Yeni Abone Firma Ltd.',
      title: this.title.trim() || 'Aylık Hizmet & Bakım Anlaşması',
      docType: this.docType,
      period: this.period,
      amount: Math.max(100, Number(this.amount) || 10000),
      vatRate: 20,
      escalation: this.escalation,
      nextRunDate: '19.12.2026'
    });
    this.customer = '';
    this.title = '';
    this.toast.success('Şablon Eklendi', 'Tekrarlayan fatura planına kaydedildi.');
  }

  toggle(r: RecurringInvoiceTemplate): void {
    this.erp.toggleRecurringActive(r.id);
    this.toast.info('Durum Güncellendi', `${r.customer} şablonu ${r.active ? 'duraklatıldı' : 'aktifleştirildi'}.`);
  }

  runDue(): void {
    const res = this.erp.runDueRecurringInvoices();
    this.toast.success('Dönem Faturaları Kesildi', `${res.count} adet tekrarlayan fatura (₺${res.totalAmount.toLocaleString('tr-TR')}) GİB kuyruğuna oluşturuldu.`);
  }

  sendToInvoice(r: RecurringInvoiceTemplate): void {
    const target = r.docType === 'e-Fatura' ? 'efatura' : 'earsiv';
    this.pk.queueErpBridgeDraft({
      sourceSector: 'Tekrarlayan Fatura Motoru',
      target,
      customer: r.customer,
      description: `${r.title} (${r.period})`,
      amount: r.amount
    });
    this.toast.success('Fatura Taslağı Aktarıldı', `${r.customer} → ${r.docType}`);
    this.router.navigate([target === 'efatura' ? '/invoices/efatura' : '/invoices/earsiv']);
  }
}
