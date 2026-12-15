import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { WaybillService } from '../../core/services/waybill.service';
import { ExpenseService } from '../../core/services/expense.service';
import { CrmService } from '../../core/services/crm.service';
import { ContractService } from '../../core/services/contract.service';
import { ApprovalsRbacService } from '../../core/services/approvals-rbac.service';
import { LotTrackingService } from '../../core/services/lot-tracking.service';
import { BudgetTargetService } from '../../core/services/budget-target.service';
import { PosSettlementService } from '../../core/services/pos-settlement.service';
import { ReorderMrpService, evaluateReorder } from '../../core/services/reorder-mrp.service';
import { TaxCalendarService, daysUntilDue } from '../../core/services/tax-calendar.service';
import { DocumentVaultService, evaluateDocValidity } from '../../core/services/document-vault.service';
import { CreditRiskService, computeCreditRisk } from '../../core/services/credit-risk.service';
import { CustomerTicketsService } from '../../core/services/customer-tickets.service';
import { ToastService } from '../../core/services/toast.service';

interface BriefAlert {
    severity: 'critical' | 'warning' | 'info';
    module: string;
    title: string;
    detail: string;
    route: string;
}

@Component({
    selector: 'app-executive-brief',
    standalone: true,
    imports: [CommonModule, RouterModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Yönetici Haftalık Özet Brifingi</h1>
          <p class="erp-sub">Tüm KOBİ modüllerinden anlık derlenen tek sayfa operasyon, finans ve risk özeti · {{ todayLabel }}</p>
        </div>
        <div class="erp-actions">
          <button type="button" class="btn btn-secondary" (click)="copyBrief()">
            <span class="material-icons-outlined">content_copy</span>
            <span>WhatsApp / E-Posta Özeti Kopyala</span>
          </button>
          <button type="button" class="btn btn-primary" (click)="printBrief()">
            <span class="material-icons-outlined">print</span>
            <span>A4 Yazdır</span>
          </button>
        </div>
      </div>

      <!-- Health Score + Executive Summary Bento -->
      <div class="brief-hero">
        <div class="score-card">
          <span class="score-eyebrow">KOBİ Operasyon Sağlık Skoru</span>
          <div class="score-row">
            <strong class="score-value">{{ healthScore() }}<span>/100</span></strong>
            <span class="badge" [ngClass]="healthScore() >= 80 ? 'badge-success' : healthScore() >= 60 ? 'badge-warning' : 'badge-danger'">
              {{ healthScore() >= 80 ? 'Sağlıklı' : healthScore() >= 60 ? 'Takip Gerekli' : 'Müdahale Gerekli' }}
            </span>
          </div>
          <div class="score-bar"><div class="score-fill" [style.width.%]="healthScore()"></div></div>
          <p class="muted-txt">Onay bekleyen işlemler, faturasız irsaliyeler, SKT riski ve bütçe sapmalarına göre hesaplanır.</p>
        </div>

        <div class="hero-metrics">
          <div class="metric-tile" style="--accent: var(--cat-lime)">
            <span class="kpi-lbl">Ağırlıklı CRM Satış Tahmini</span>
            <strong class="kpi-num">₺{{ crmWeighted().toLocaleString('tr-TR') }}</strong>
            <small>{{ openDealsCount() }} açık fırsat</small>
          </div>
          <div class="metric-tile" style="--accent: var(--cat-blue)">
            <span class="kpi-lbl">Aylık Tekrarlayan Gelir (MRR)</span>
            <strong class="kpi-num">₺{{ activeMrr().toLocaleString('tr-TR') }}</strong>
            <small>{{ activeContractsCount() }} aktif sözleşme</small>
          </div>
          <div class="metric-tile" style="--accent: var(--cat-green)">
            <span class="kpi-lbl">Bugün Valörü Dolan POS</span>
            <strong class="kpi-num">₺{{ posDueToday().toLocaleString('tr-TR', { minimumFractionDigits: 2 }) }}</strong>
            <small>Blokajda: ₺{{ posBlocked().toLocaleString('tr-TR', { minimumFractionDigits: 2 }) }}</small>
          </div>
          <div class="metric-tile" style="--accent: var(--cat-orange)">
            <span class="kpi-lbl">Dönem Toplam Masraf</span>
            <strong class="kpi-num">₺{{ totalExpenses().toLocaleString('tr-TR') }}</strong>
            <small>{{ overBudgetCount() }} bütçe aşan departman</small>
          </div>
        </div>
      </div>

      <!-- Critical Actions Radar -->
      <div class="table-card brief-card">
        <div class="card-head">
          <div>
            <h3>Öncelikli Yönetici Aksiyonları ({{ alerts().length }})</h3>
            <p class="muted-txt">Doğrudan ilgili hub sekmesine geçip tek tıkla aksiyon alabilirsiniz</p>
          </div>
        </div>
        <div class="alert-list">
          @for (item of alerts(); track item.title) {
            <div class="alert-row" [ngClass]="'alert-row--' + item.severity">
              <div class="alert-main">
                <span class="badge" [ngClass]="item.severity === 'critical' ? 'badge-danger' : item.severity === 'warning' ? 'badge-warning' : 'badge-info'">
                  {{ item.module }}
                </span>
                <div>
                  <div class="strong-txt">{{ item.title }}</div>
                  <div class="muted-txt">{{ item.detail }}</div>
                </div>
              </div>
              <a class="btn btn-secondary btn-sm" [routerLink]="item.route.split('?')[0]" [queryParams]="extractParams(item.route)">
                İncele
              </a>
            </div>
          } @empty {
            <p class="muted-txt" style="padding: 16px 0;">Kritik bekleyen operasyon uyarısı bulunmuyor. Tüm süreçler yolunda.</p>
          }
        </div>
      </div>
    </div>
    `,
    styles: [`
      .erp-page { max-width: var(--content-max-width); margin: 0 auto; display: flex; flex-direction: column; gap: 18px; }
      .erp-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px; }
      .erp-title { font-size: 1.9rem; font-weight: 700; letter-spacing: -0.03em; }
      .erp-sub { font-size: 0.84rem; color: var(--text-muted); margin-top: 2px; }
      .erp-actions { display: flex; gap: 10px; flex-wrap: wrap; }
      .brief-hero { display: grid; grid-template-columns: 340px 1fr; gap: 16px; }
      .score-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; padding: 22px; display: flex; flex-direction: column; gap: 12px; justify-content: center; }
      .score-eyebrow { font-size: 0.78rem; font-weight: 700; color: var(--primary-400); text-transform: uppercase; letter-spacing: 0.05em; }
      .score-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
      .score-value { font-size: 2.6rem; font-weight: 800; color: var(--text-primary); line-height: 1; }
      .score-value span { font-size: 1rem; color: var(--text-muted); font-weight: 500; margin-left: 2px; }
      .score-bar { height: 10px; border-radius: 999px; background: var(--bg-elevated); overflow: hidden; }
      .score-fill { height: 100%; border-radius: 999px; background: var(--cat-lime); transition: width 300ms ease; }
      .hero-metrics { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
      .metric-tile { background: var(--bg-card); border: 1px solid var(--border-color); border-top: 3px solid var(--accent); border-radius: 20px; padding: 16px 18px; display: flex; flex-direction: column; gap: 4px; justify-content: center; }
      .kpi-lbl { font-size: 0.76rem; color: var(--text-muted); }
      .kpi-num { font-size: 1.42rem; font-weight: 700; color: var(--text-primary); }
      .metric-tile small { font-size: 0.74rem; color: var(--text-secondary); }
      .table-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; }
      .brief-card { padding: 20px; display: flex; flex-direction: column; gap: 14px; }
      .card-head h3 { font-size: 1.08rem; font-weight: 700; color: var(--text-primary); }
      .strong-txt { color: var(--text-primary); font-weight: 600; font-size: 0.88rem; }
      .muted-txt { color: var(--text-muted); font-size: 0.76rem; }
      .alert-list { display: flex; flex-direction: column; gap: 10px; }
      .alert-row { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; padding: 13px 16px; border-radius: 16px; background: var(--bg-elevated); border: 1px solid var(--border-color); border-left-width: 4px; }
      .alert-row--critical { border-left-color: var(--danger); }
      .alert-row--warning { border-left-color: var(--warning); }
      .alert-row--info { border-left-color: var(--cat-blue); }
      .alert-main { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
      @media (max-width: 960px) { .brief-hero { grid-template-columns: 1fr; } .hero-metrics { grid-template-columns: 1fr; } }
    `]
})
export class ExecutiveBriefComponent implements OnInit {
    private waybillSrv = inject(WaybillService);
    private expenseSrv = inject(ExpenseService);
    private crmSrv = inject(CrmService);
    private contractSrv = inject(ContractService);
    private approvalSrv = inject(ApprovalsRbacService);
    private lotSrv = inject(LotTrackingService);
    private budgetSrv = inject(BudgetTargetService);
    private posSrv = inject(PosSettlementService);
    private mrpSrv = inject(ReorderMrpService);
    private taxSrv = inject(TaxCalendarService);
    private vaultSrv = inject(DocumentVaultService);
    private creditSrv = inject(CreditRiskService);
    private ticketSrv = inject(CustomerTicketsService);
    private toast = inject(ToastService);

    readonly todayLabel = new Date().toLocaleDateString('tr-TR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

    unbilledWaybills = signal(0);
    unbilledWaybillTotal = signal(0);
    totalExpenses = signal(0);
    crmWeighted = signal(0);
    openDealsCount = signal(0);
    activeMrr = signal(0);
    activeContractsCount = signal(0);
    pendingApprovals = signal(0);
    pendingApprovalTotal = signal(0);
    riskyLots = signal(0);
    overBudgetCount = signal(0);
    posDueToday = signal(0);
    posBlocked = signal(0);
    criticalMrpCount = signal(0);
    urgentTaxCount = signal(0);
    urgentTaxLiability = signal(0);
    expiredDocsCount = signal(0);
    blockedCarisCount = signal(0);
    urgentTicketsCount = signal(0);

    readonly alerts = computed<BriefAlert[]>(() => {
        const list: BriefAlert[] = [];
        if (this.blockedCarisCount() > 0) {
            list.push({
                severity: 'critical',
                module: 'Cari Risk',
                title: `${this.blockedCarisCount()} cari hesap satışa bloke durumda`,
                detail: 'Karşılıksız çek veya gecikmiş bakiye nedeniyle risk skorunu inceleyin.',
                route: '/hub/finance-ops?tab=credit-risk'
            });
        }
        if (this.expiredDocsCount() > 0) {
            list.push({
                severity: 'critical',
                module: 'Evrak Kasası',
                title: `${this.expiredDocsCount()} kurumsal evrakın geçerlilik süresi doldu`,
                detail: 'İSG, imza sirküleri veya poliçe yenileme işlemini tamamlayın.',
                route: '/hub/enterprise?tab=document-vault'
            });
        }
        if (this.urgentTicketsCount() > 0) {
            list.push({
                severity: 'warning',
                module: 'Müşteri SLA',
                title: `${this.urgentTicketsCount()} adet acil/yüksek öncelikli destek kaydı açık`,
                detail: 'SLA süresi dolmadan müşteri geri dönüşünü tamamlayın.',
                route: '/hub/after-sales?tab=customer-tickets'
            });
        }
        if (this.criticalMrpCount() > 0) {
            list.push({
                severity: 'critical',
                module: 'Kritik Stok MRP',
                title: `${this.criticalMrpCount()} ürün tedarik süresinden az stoka düştü`,
                detail: 'Satış kaybını önlemek için MRP ekranından tek tıkla satın alma siparişi açın.',
                route: '/hub/operations?tab=reorder-mrp'
            });
        }
        if (this.urgentTaxCount() > 0) {
            list.push({
                severity: 'critical',
                module: 'Vergi & SGK',
                title: `${this.urgentTaxCount()} beyanname / SGK ödemesinin son günü 7 gün içinde`,
                detail: `Yaklaşan tahmini yükümlülük ₺${this.urgentTaxLiability().toLocaleString('tr-TR')}`,
                route: '/hub/finance-ops?tab=tax-calendar'
            });
        }
        if (this.pendingApprovals() > 0) {
            list.push({
                severity: 'critical',
                module: 'Onay Kuyruğu',
                title: `${this.pendingApprovals()} adet işlem yönetici onayı bekliyor`,
                detail: `Toplam bekleyen onay tutarı ₺${this.pendingApprovalTotal().toLocaleString('tr-TR')}`,
                route: '/hub/enterprise?tab=approvals'
            });
        }
        if (this.riskyLots() > 0) {
            list.push({
                severity: 'critical',
                module: 'Lot & SKT',
                title: `${this.riskyLots()} parti SKT uyarısı veya karantinada`,
                detail: 'Stok kaybını önlemek için FEFO sevkiyat veya karantina kontrolü önerilir.',
                route: '/hub/operations?tab=lot-tracking'
            });
        }
        if (this.unbilledWaybills() > 0) {
            list.push({
                severity: 'warning',
                module: 'İrsaliye',
                title: `${this.unbilledWaybills()} irsaliye henüz faturalaştırılmadı`,
                detail: `Fatura kesilmeyi bekleyen sevkiyat hacmi ₺${this.unbilledWaybillTotal().toLocaleString('tr-TR')}`,
                route: '/hub/operations?tab=waybills'
            });
        }
        if (this.overBudgetCount() > 0) {
            list.push({
                severity: 'warning',
                module: 'Bütçe',
                title: `${this.overBudgetCount()} departman gider bütçe limitini aştı`,
                detail: 'Masraf merkezi harcamalarını gözden geçirmeniz önerilir.',
                route: '/hub/finance-ops?tab=budget'
            });
        }
        if (this.posDueToday() > 0) {
            list.push({
                severity: 'info',
                module: 'POS Valör',
                title: `Bugün ₺${this.posDueToday().toLocaleString('tr-TR', { minimumFractionDigits: 2 })} net POS tahsilatı hesaba geçiyor`,
                detail: 'Banka hareketleriyle gün sonu mutabakatını onaylayın.',
                route: '/hub/finance-ops?tab=pos-settlement'
            });
        }
        return list;
    });

    readonly healthScore = computed(() => {
        let score = 100;
        score -= Math.min(25, this.pendingApprovals() * 6);
        score -= Math.min(20, this.riskyLots() * 8);
        score -= Math.min(18, this.unbilledWaybills() * 4);
        score -= Math.min(20, this.overBudgetCount() * 9);
        return Math.max(35, score);
    });

    ngOnInit(): void {
        this.waybillSrv.getAll().subscribe(rows => {
            const unbilled = rows.filter(w => w.status === 'Delivered' || w.status === 'Dispatched');
            this.unbilledWaybills.set(unbilled.length);
            this.unbilledWaybillTotal.set(unbilled.reduce((s, w) => s + w.totalAmount, 0));
        });
        this.expenseSrv.getAll().subscribe(rows => {
            this.totalExpenses.set(rows.reduce((s, e) => s + e.amountGross, 0));
        });
        this.crmSrv.getAll().subscribe(rows => {
            const open = rows.filter(d => d.stage !== 'Won' && d.stage !== 'Lost');
            this.openDealsCount.set(open.length);
            this.crmWeighted.set(Math.round(open.reduce((s, d) => s + (d.value * d.probability) / 100, 0)));
        });
        this.contractSrv.getAll().subscribe(rows => {
            const active = rows.filter(c => c.status === 'Active' || c.status === 'ExpiringSoon');
            this.activeContractsCount.set(active.length);
            this.activeMrr.set(active.reduce((s, c) => s + (c.billingCycle === 'Monthly' ? c.amountPerPeriod : Math.round(c.amountPerPeriod / 12)), 0));
        });
        this.approvalSrv.getApprovals().subscribe(rows => {
            const pending = rows.filter(a => a.status === 'Pending');
            this.pendingApprovals.set(pending.length);
            this.pendingApprovalTotal.set(pending.reduce((s, a) => s + a.amount, 0));
        });
        this.lotSrv.getLots().subscribe(rows => {
            this.riskyLots.set(rows.filter(l => l.status === 'ExpiringSoon' || l.status === 'Expired' || l.status === 'Quarantine').length);
        });
        this.budgetSrv.getAll().subscribe(rows => {
            this.overBudgetCount.set(rows.filter(b => b.kind === 'ExpenseBudget' && b.actualAmount > b.plannedAmount).length);
        });
        this.posSrv.getAll().subscribe(rows => {
            this.posDueToday.set(rows.filter(r => r.status === 'DueToday').reduce((s, r) => s + r.netAmount, 0));
            this.posBlocked.set(rows.filter(r => r.status === 'Blocked').reduce((s, r) => s + r.netAmount, 0));
        });
        this.mrpSrv.getAll().subscribe(rows => {
            this.criticalMrpCount.set(rows.filter(r => evaluateReorder(r).urgency === 'Critical').length);
        });
        this.taxSrv.getAll().subscribe(rows => {
            const urgent = rows.filter(t => t.status !== 'Paid' && daysUntilDue(t.dueDate) <= 7);
            this.urgentTaxCount.set(urgent.length);
            this.urgentTaxLiability.set(urgent.reduce((s, t) => s + t.estimatedAmount, 0));
        });
        this.vaultSrv.getAll().subscribe(rows => {
            this.expiredDocsCount.set(rows.filter(d => evaluateDocValidity(d.expiryDate).status === 'Expired').length);
        });
        this.creditSrv.getAll().subscribe(rows => {
            this.blockedCarisCount.set(rows.filter(p => computeCreditRisk(p).policy === 'Blocked').length);
        });
        this.ticketSrv.getAll().subscribe(rows => {
            this.urgentTicketsCount.set(rows.filter(t => t.status !== 'Resolved' && (t.priority === 'Urgent' || t.priority === 'High')).length);
        });
    }

    extractParams(route: string): Record<string, string> {
        const q = route.split('?')[1];
        if (!q) return {};
        const params: Record<string, string> = {};
        for (const pair of q.split('&')) {
            const [k, v] = pair.split('=');
            if (k && v) params[k] = v;
        }
        return params;
    }

    copyBrief(): void {
        const lines = [
            `STOKNET YÖNETİCİ HAFTALIK ÖZETİ (${this.todayLabel})`,
            `Operasyon Sağlık Skoru: ${this.healthScore()}/100`,
            `• Ağırlıklı CRM Tahmini: ₺${this.crmWeighted().toLocaleString('tr-TR')} (${this.openDealsCount()} açık fırsat)`,
            `• Aylık Tekrarlayan Gelir (MRR): ₺${this.activeMrr().toLocaleString('tr-TR')} (${this.activeContractsCount()} sözleşme)`,
            `• Bugün Valörü Dolan POS: ₺${this.posDueToday().toLocaleString('tr-TR', { minimumFractionDigits: 2 })} (Blokajda: ₺${this.posBlocked().toLocaleString('tr-TR', { minimumFractionDigits: 2 })})`,
            `• Dönem Toplam Masraf: ₺${this.totalExpenses().toLocaleString('tr-TR')}`,
            '',
            'Öncelikli Aksiyonlar:',
            ...this.alerts().map(a => `- [${a.module}] ${a.title}`)
        ];
        navigator.clipboard?.writeText(lines.join('\n')).then(() =>
            this.toast.success('Brifing Kopyalandı', 'Yönetici özeti WhatsApp / e-posta için panoya kopyalandı.')
        );
    }

    printBrief(): void {
        window.print();
    }
}
