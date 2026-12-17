import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { ReportService, DueListItemDto } from '../../core/services/report.service';
import { SalesOrderService } from '../../core/services/sales-order.service';
import { CariAccountService } from '../../core/services/cari-account.service';
import { WaybillService } from '../../core/services/waybill.service';
import { LotTrackingService } from '../../core/services/lot-tracking.service';
import { ApprovalsRbacService } from '../../core/services/approvals-rbac.service';
import { CrmService } from '../../core/services/crm.service';
import { ExpenseService } from '../../core/services/expense.service';
import { ContractService } from '../../core/services/contract.service';
import { ReorderMrpService, evaluateReorder } from '../../core/services/reorder-mrp.service';
import { PosSettlementService } from '../../core/services/pos-settlement.service';
import { TaxCalendarService, daysUntilDue } from '../../core/services/tax-calendar.service';
import { CopilotActionCard, ErpCopilotService } from '../../core/services/erp-copilot.service';
import { SectorProfileService } from '../../core/services/sector-profile.service';
import { SalesOrder, OrderStatus } from '../../core/models/sales-order.model';
import { catchError, forkJoin, of } from 'rxjs';

interface PulseItem {
    id: string;
    label: string;
    value: string;
    icon: string;
    color: string;
    route: string;
    tab: string;
}

interface ModuleCard {
    id: string;
    tag: string;
    title: string;
    subtitle: string;
    value: string;
    route: string;
    color: string;
    badge: string;
    icon: string;
}

interface CalendarDay {
    day: number;
    ringColor: string | null;
    events: { title: string; amount: string; tag: string; color: string }[];
}

interface ProfitBar {
    month: string;
    heightPct: number;
    orders: number;
    amountLabel: string;
}

@Component({
    selector: 'app-dashboard',
    standalone: true,
    imports: [CommonModule, RouterModule],
    templateUrl: './dashboard.component.html',
    styleUrl: './dashboard.component.css'
})
export class DashboardComponent implements OnInit {
    private reportService = inject(ReportService);
    private salesOrderService = inject(SalesOrderService);
    private cariService = inject(CariAccountService);
    private waybillService = inject(WaybillService);
    private lotService = inject(LotTrackingService);
    private approvalService = inject(ApprovalsRbacService);
    private crmService = inject(CrmService);
    private expenseService = inject(ExpenseService);
    private contractService = inject(ContractService);
    private reorderMrpService = inject(ReorderMrpService);
    private posSettlementService = inject(PosSettlementService);
    private taxCalendarService = inject(TaxCalendarService);
    public copilot = inject(ErpCopilotService);
    public sectorProfile = inject(SectorProfileService);

    pulseItems = signal<PulseItem[]>([]);
    aiActionCards = signal<CopilotActionCard[]>([]);
    aiPlanMode = signal<'core' | 'sector'>('core');

    readonly sectorAnomalyCards = computed<CopilotActionCard[]>(() =>
        this.copilot.getSectorAnomalyAlerts().slice(0, 4)
    );

    readonly displayedActionCards = computed<CopilotActionCard[]>(() =>
        this.aiPlanMode() === 'sector' ? this.sectorAnomalyCards() : this.aiActionCards()
    );

    readonly visibleModuleCards = computed<ModuleCard[]>(() =>
        this.moduleCards().filter(card => this.sectorProfile.isRouteEnabled(card.route))
    );

    readonly onboardingChecklist = computed(() => {
        const profile = this.sectorProfile.activeProfile();
        const done = new Set(this.sectorProfile.workspaceConfig().completedOnboardingSteps);
        const firstActionRoute = this.sectorProfile.isRouteEnabled('/pos')
            ? '/pos'
            : this.sectorProfile.isRouteEnabled('/invoices/efatura')
                ? '/invoices/efatura'
                : '/cari-accounts/buyers';
        const firstActionLabel = firstActionRoute === '/pos'
            ? 'Hızlı Satış (POS) / Kasa Modunu Dene'
            : firstActionRoute === '/invoices/efatura'
                ? 'İlk e-Fatura Taslağını Oluştur'
                : 'İlk Cari Hesabını Ekle';

        return [
            { id: 'studio', label: `${profile.shortName} Dikey Stüdyosunu Aç`, route: '/sector-studio', icon: profile.icon, done: done.has('studio') },
            { id: 'first-op', label: firstActionLabel, route: firstActionRoute, icon: 'bolt', done: done.has('first-op') },
            { id: 'modules', label: 'Modülleri İncele / Özelleştir', route: '/setup', queryParams: { step: '2' }, icon: 'tune', done: done.has('modules') },
            { id: 'ai', label: 'AI Asistan ile Anomali Taraması Yap', route: '', icon: 'auto_awesome', done: done.has('ai') }
        ];
    });

    readonly onboardingDoneCount = computed(() =>
        this.onboardingChecklist().filter(item => item.done).length
    );

    onChecklistAction(id: string): void {
        if (!this.sectorProfile.workspaceConfig().completedOnboardingSteps.includes(id)) {
            this.sectorProfile.toggleOnboardingStep(id);
        }
        if (id === 'ai') {
            this.copilot.open('Sektörümdeki canlı anomali ve riskleri tara');
        }
    }

    readonly currentMonthLabel = new Intl.DateTimeFormat('tr-TR', { month: 'long' }).format(new Date());

    // Hero inline KPI metrics
    heroTotalSales = signal('₺0');
    heroOrderCount = signal('0');
    heroProductCount = signal('0');
    heroCariCount = signal('0');

    // Treasury & Check-Notes summary
    treasurySummary = signal({ bankBalance: '₺0', cashBalance: '₺0', totalBalance: '₺0' });
    checkNoteSummary = signal({ receivableTotal: '₺0', overdueCount: 0 });

    // 6 Vibrant Categorical Module Cards (exact reference color wheel)
    moduleCards = signal<ModuleCard[]>([
        {
            id: 'sales',
            tag: '#Ticaret',
            title: 'Satış Siparişleri',
            subtitle: 'Aktif sipariş akışı',
            value: '—',
            route: '/sales-orders',
            color: 'var(--cat-blue)',
            badge: 'Sipariş',
            icon: 'shopping_cart'
        },
        {
            id: 'stock',
            tag: '#Stok',
            title: 'Ürünler & Depo',
            subtitle: 'Kayıtlı stok kalemleri',
            value: '—',
            route: '/products',
            color: 'var(--cat-orange)',
            badge: 'SKU',
            icon: 'inventory_2'
        },
        {
            id: 'finance',
            tag: '#Finans',
            title: 'Banka & Kasa',
            subtitle: 'Toplam nakit likidite',
            value: '—',
            route: '/treasury',
            color: 'var(--cat-purple)',
            badge: 'Hazine',
            icon: 'account_balance_wallet'
        },
        {
            id: 'pos',
            tag: '#POS',
            title: 'Hızlı Satış POS',
            subtitle: 'Kasa bakiyesi & satış',
            value: '—',
            route: '/pos',
            color: 'var(--cat-green)',
            badge: 'Kasa',
            icon: 'point_of_sale'
        },
        {
            id: 'risk',
            tag: '#Risk',
            title: 'Vadesi Geçenler',
            subtitle: 'Gecikmiş alacak & çek',
            value: '—',
            route: '/checks-bills',
            color: 'var(--cat-red)',
            badge: 'Takip',
            icon: 'warning_amber'
        },
        {
            id: 'caris',
            tag: '#Lojistik',
            title: 'Alıcı & Tedarikçi',
            subtitle: 'Aktif cari hesaplar',
            value: '—',
            route: '/cari-accounts/buyers',
            color: 'var(--cat-cyan)',
            badge: 'Cari',
            icon: 'groups'
        }
    ]);

    // Recent Orders
    recentOrders = signal<{ id: string; customer: string; amount: string; status: string; date: string }[]>([]);

    // Interactive Calendar (Color-ringed days)
    selectedDay = signal<number>(new Date().getDate());
    calendarDays = signal<CalendarDay[]>(this.buildBaseCalendar());

    readonly selectedDayInfo = computed(() => {
        const d = this.selectedDay();
        return this.calendarDays().find(x => x.day === d) ?? null;
    });

    // Interactive Capsule Profit Bar Chart
    profitBars = signal<ProfitBar[]>([
        { month: 'Mar', heightPct: 58, orders: 14, amountLabel: '₺ 42.500' },
        { month: 'Nis', heightPct: 46, orders: 11, amountLabel: '₺ 31.200' },
        { month: 'May', heightPct: 68, orders: 19, amountLabel: '₺ 58.900' },
        { month: 'Haz', heightPct: 84, orders: 26, amountLabel: '₺ 84.300' },
        { month: 'Tem', heightPct: 52, orders: 15, amountLabel: '₺ 39.800' },
        { month: 'Ağu', heightPct: 64, orders: 21, amountLabel: '₺ 61.400' },
        { month: 'Eyl', heightPct: 72, orders: 23, amountLabel: '₺ 71.100' },
        { month: 'Eki', heightPct: 78, orders: 24, amountLabel: '₺ 76.800' }
    ]);
    activeMonth = signal<string>('Haz');

    readonly activeBar = computed(() => {
        const m = this.activeMonth();
        return this.profitBars().find(b => b.month === m) ?? this.profitBars()[0];
    });

    ngOnInit(): void {
        this.loadDashboardFromSummary();
        this.loadOrdersAndCalendar();
        this.loadOperationalPulse();
        this.copilot.getTodayActionPlan().subscribe(cards => this.aiActionCards.set(cards));
    }

    private loadOperationalPulse(): void {
        forkJoin({
            waybills: this.waybillService.getAll().pipe(catchError(() => of([]))),
            lots: this.lotService.getLots().pipe(catchError(() => of([]))),
            approvals: this.approvalService.getApprovals().pipe(catchError(() => of([]))),
            deals: this.crmService.getAll().pipe(catchError(() => of([]))),
            expenses: this.expenseService.getAll().pipe(catchError(() => of([]))),
            contracts: this.contractService.getAll().pipe(catchError(() => of([]))),
            mrp: this.reorderMrpService.getAll().pipe(catchError(() => of([]))),
            posBatches: this.posSettlementService.getAll().pipe(catchError(() => of([]))),
            taxEntries: this.taxCalendarService.getAll().pipe(catchError(() => of([])))
        }).subscribe(({ waybills, lots, approvals, deals, expenses, contracts, mrp, posBatches, taxEntries }) => {
            const uninv = waybills.filter(w => w.direction !== 'Transfer' && w.status !== 'Invoiced' && w.status !== 'Cancelled').length;
            const sktAlert = lots.filter(l => l.status === 'Expired' || l.status === 'ExpiringSoon').length;
            const pendingApr = approvals.filter(a => a.status === 'Pending').length;
            const crmForecast = Math.round(deals.reduce((s, d) => s + (d.value * d.probability / 100), 0));
            const pendingExp = expenses.filter(e => e.status === 'Pending' || e.status === 'Approved').reduce((s, e) => s + e.amountGross, 0);
            const expContracts = contracts.filter(c => c.status === 'ExpiringSoon' || c.status === 'Expired').length;
            const criticalMrp = mrp.filter(r => evaluateReorder(r).urgency === 'Critical').length;
            const posDueToday = posBatches.filter(b => b.status === 'DueToday').reduce((s, b) => s + b.netAmount, 0);
            const urgentTax = taxEntries.filter(t => t.status !== 'Paid' && daysUntilDue(t.dueDate) <= 7).length;

            this.pulseItems.set([
                { id: 'mrp', label: 'Acil Stok (MRP)', value: `${criticalMrp} SKU`, icon: 'inventory', color: 'var(--cat-red)', route: '/hub/operations', tab: 'reorder-mrp' },
                { id: 'tax', label: 'Vergi & SGK (7 Gün)', value: `${urgentTax} bildirim`, icon: 'event_available', color: 'var(--cat-orange)', route: '/hub/finance-ops', tab: 'tax-calendar' },
                { id: 'posv', label: 'Bugün POS Valör', value: this.formatCurrency(posDueToday), icon: 'credit_score', color: 'var(--cat-lime)', route: '/hub/finance-ops', tab: 'pos-settlement' },
                { id: 'wb', label: 'Faturasız İrsaliye', value: `${uninv} belge`, icon: 'local_shipping', color: 'var(--cat-blue)', route: '/hub/operations', tab: 'waybills' },
                { id: 'lot', label: 'SKT Uyarı Partisi', value: `${sktAlert} lot`, icon: 'qr_code_2', color: 'var(--cat-red)', route: '/hub/operations', tab: 'lot-tracking' },
                { id: 'apr', label: 'Bekleyen Onay', value: `${pendingApr} talep`, icon: 'rule', color: 'var(--cat-orange)', route: '/hub/enterprise', tab: 'approvals' },
                { id: 'crm', label: 'CRM Ciro Tahmini', value: this.formatCurrency(crmForecast), icon: 'view_kanban', color: 'var(--cat-purple)', route: '/hub/commerce', tab: 'crm' },
                { id: 'exp', label: 'Bekleyen Masraf', value: this.formatCurrency(pendingExp), icon: 'request_page', color: 'var(--cat-cyan)', route: '/hub/finance-ops', tab: 'expenses' },
                { id: 'cnt', label: 'Sözleşme Yenileme', value: `${expContracts} kayıt`, icon: 'description', color: 'var(--cat-green)', route: '/hub/commerce', tab: 'contracts' }
            ]);
        });
    }

    selectMonth(month: string): void {
        this.activeMonth.set(month);
    }

    selectDay(day: number): void {
        this.selectedDay.set(day);
    }

    private formatCurrency(n: number): string {
        return '₺' + Math.round(n || 0).toLocaleString('tr-TR');
    }

    private buildBaseCalendar(): CalendarDay[] {
        const now = new Date();
        const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
        return Array.from({ length: Math.min(daysInMonth, 31) }, (_, idx) => ({
            day: idx + 1,
            ringColor: null,
            events: []
        }));
    }

    private loadDashboardFromSummary(): void {
        this.reportService.getDashboardSummary().pipe(
            catchError(() => of(null))
        ).subscribe(summary => {
            if (!summary) return;
            const totalBalance = (summary.totalBankBalance || 0) + (summary.totalCashBalance || 0);

            this.heroTotalSales.set(this.formatCurrency(summary.totalSalesAmount));
            this.heroOrderCount.set((summary.totalOrderCount || 0).toLocaleString('tr-TR'));
            this.heroProductCount.set((summary.totalProductCount || 0).toLocaleString('tr-TR'));
            this.heroCariCount.set((summary.totalActiveCariCount || 0).toLocaleString('tr-TR'));

            this.treasurySummary.set({
                bankBalance: this.formatCurrency(summary.totalBankBalance),
                cashBalance: this.formatCurrency(summary.totalCashBalance),
                totalBalance: this.formatCurrency(totalBalance)
            });

            this.checkNoteSummary.set({
                receivableTotal: this.formatCurrency(summary.overdueReceivables),
                overdueCount: summary.overdueCheckNoteCount || 0
            });

            this.moduleCards.set([
                {
                    id: 'sales',
                    tag: '#Ticaret',
                    title: 'Satış Siparişleri',
                    subtitle: `Toplam sipariş: ${(summary.totalOrderCount || 0).toLocaleString('tr-TR')}`,
                    value: this.formatCurrency(summary.totalSalesAmount),
                    route: '/sales-orders',
                    color: 'var(--cat-blue)',
                    badge: `${summary.totalOrderCount || 0}`,
                    icon: 'shopping_cart'
                },
                {
                    id: 'stock',
                    tag: '#Stok',
                    title: 'Ürünler & Depo',
                    subtitle: 'Aktif stok kalemleri',
                    value: `${(summary.totalProductCount || 0).toLocaleString('tr-TR')} SKU`,
                    route: '/products',
                    color: 'var(--cat-orange)',
                    badge: 'Depo',
                    icon: 'inventory_2'
                },
                {
                    id: 'finance',
                    tag: '#Finans',
                    title: 'Banka & Kasa',
                    subtitle: `Banka: ${this.formatCurrency(summary.totalBankBalance)}`,
                    value: this.formatCurrency(totalBalance),
                    route: '/treasury',
                    color: 'var(--cat-purple)',
                    badge: 'Hazine',
                    icon: 'account_balance_wallet'
                },
                {
                    id: 'pos',
                    tag: '#POS',
                    title: 'Hızlı Satış POS',
                    subtitle: 'Anlık kasa bakiyesi',
                    value: this.formatCurrency(summary.totalCashBalance),
                    route: '/pos',
                    color: 'var(--cat-green)',
                    badge: 'POS',
                    icon: 'point_of_sale'
                },
                {
                    id: 'risk',
                    tag: '#Risk',
                    title: 'Vadesi Geçenler',
                    subtitle: `${summary.overdueCheckNoteCount || 0} gecikmiş çek/senet`,
                    value: this.formatCurrency(summary.overdueReceivables),
                    route: '/checks-bills',
                    color: 'var(--cat-red)',
                    badge: `${summary.overdueCheckNoteCount || 0}`,
                    icon: 'warning_amber'
                },
                {
                    id: 'caris',
                    tag: '#Lojistik',
                    title: 'Alıcı & Tedarikçi',
                    subtitle: 'Aktif cari hesap ağı',
                    value: `${(summary.totalActiveCariCount || 0).toLocaleString('tr-TR')} Cari`,
                    route: '/cari-accounts/buyers',
                    color: 'var(--cat-cyan)',
                    badge: 'Cari',
                    icon: 'groups'
                }
            ]);
        });
    }

    private loadOrdersAndCalendar(): void {
        forkJoin({
            orders: this.salesOrderService.getAll().pipe(catchError(() => of<SalesOrder[]>([]))),
            caris: this.cariService.getAll().pipe(catchError(() => of([]))),
            dueList: this.reportService.getDueList(30).pipe(catchError(() => of<DueListItemDto[]>([]))),
            taxEntries: this.taxCalendarService.getAll().pipe(catchError(() => of([]))),
            posBatches: this.posSettlementService.getAll().pipe(catchError(() => of([])))
        }).subscribe(({ orders, caris, dueList, taxEntries, posBatches }) => {
            const cariMap: Record<string, string> = {};
            caris.forEach(c => cariMap[c.id] = c.name);

            const sorted = [...orders].sort((a, b) =>
                new Date(b.orderDateUtc).getTime() - new Date(a.orderDateUtc).getTime()
            );

            this.recentOrders.set(sorted.slice(0, 6).map(o => ({
                id: o.orderNo || o.id.substring(0, 8),
                customer: cariMap[o.customerCariAccountId] || o.customerCariAccountId.substring(0, 8) + '...',
                amount: this.formatCurrency(o.totalAmount),
                status: this.mapOrderStatus(o.status),
                date: o.orderDateUtc ? o.orderDateUtc.split('T')[0] : '—'
            })));

            // Build calendar events from dueList + tax deadlines + POS value dates + orders
            const days = this.buildBaseCalendar();
            const now = new Date();
            const curYear = now.getFullYear();
            const curMonth = now.getMonth();

            taxEntries.filter(t => t.status !== 'Paid').forEach(tax => {
                const dt = new Date(tax.dueDate);
                if (isNaN(dt.getTime()) || dt.getFullYear() !== curYear || dt.getMonth() !== curMonth) return;
                const slot = days[dt.getDate() - 1];
                if (!slot) return;
                slot.ringColor = 'var(--cat-orange)';
                slot.events.push({
                    title: `${tax.code} · ${tax.authority}`,
                    amount: tax.estimatedAmount > 0 ? this.formatCurrency(tax.estimatedAmount) : 'Beyanname',
                    tag: '#Vergi',
                    color: 'var(--cat-orange)'
                });
            });

            posBatches.filter(b => b.status !== 'Settled').forEach(pos => {
                const dt = new Date(pos.valueDate);
                if (isNaN(dt.getTime()) || dt.getFullYear() !== curYear || dt.getMonth() !== curMonth) return;
                const slot = days[dt.getDate() - 1];
                if (!slot) return;
                if (!slot.ringColor) slot.ringColor = 'var(--cat-lime)';
                slot.events.push({
                    title: `POS Valör · ${pos.bankName}`,
                    amount: this.formatCurrency(pos.netAmount),
                    tag: '#POS',
                    color: 'var(--cat-lime)'
                });
            });

            dueList.forEach(item => {
                const dt = new Date(item.dueDate);
                if (isNaN(dt.getTime())) return;
                const slot = days[dt.getDate() - 1];
                if (!slot) return;
                const color = item.overdueDays > 0 ? 'var(--cat-red)' : 'var(--cat-purple)';
                slot.ringColor = color;
                slot.events.push({
                    title: item.cariName || 'Vade Kaydı',
                    amount: this.formatCurrency(item.openAmount),
                    tag: item.overdueDays > 0 ? '#Risk' : '#Finans',
                    color
                });
            });

            sorted.slice(0, 14).forEach(o => {
                const dt = new Date(o.orderDateUtc);
                if (isNaN(dt.getTime())) return;
                const slot = days[dt.getDate() - 1];
                if (!slot) return;
                const color = o.status === OrderStatus.Approved ? 'var(--cat-green)' : 'var(--cat-blue)';
                if (!slot.ringColor) slot.ringColor = color;
                slot.events.push({
                    title: cariMap[o.customerCariAccountId] || o.orderNo || 'Sipariş',
                    amount: this.formatCurrency(o.totalAmount),
                    tag: '#Ticaret',
                    color
                });
            });

            this.calendarDays.set(days);

            // Build monthly performance bars from real orders if available
            if (orders.length > 0) {
                const monthNames = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
                const now = new Date();
                const buckets: { month: string; total: number; orders: number }[] = [];
                for (let i = 7; i >= 0; i--) {
                    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
                    const mIdx = d.getMonth();
                    const yr = d.getFullYear();
                    const monthOrders = orders.filter(o => {
                        const od = new Date(o.orderDateUtc);
                        return !isNaN(od.getTime()) && od.getMonth() === mIdx && od.getFullYear() === yr;
                    });
                    const total = monthOrders.reduce((acc, cur) => acc + (cur.totalAmount || 0), 0);
                    buckets.push({ month: monthNames[mIdx], total, orders: monthOrders.length });
                }

                const maxTotal = Math.max(...buckets.map(b => b.total), 1);
                const hasRealTotals = buckets.some(b => b.total > 0);
                if (hasRealTotals) {
                    this.profitBars.set(buckets.map(b => ({
                        month: b.month,
                        heightPct: Math.max(28, Math.round((b.total / maxTotal) * 92)),
                        orders: b.orders,
                        amountLabel: this.formatCurrency(b.total)
                    })));
                    const best = [...buckets].sort((a, b) => b.total - a.total)[0];
                    if (best) this.activeMonth.set(best.month);
                }
            }
        });
    }

    private mapOrderStatus(status: OrderStatus): string {
        switch (status) {
            case OrderStatus.Approved: return 'Approved';
            case OrderStatus.Draft: return 'Draft';
            case OrderStatus.Cancelled: return 'Cancelled';
            default: return 'Draft';
        }
    }

    getStatusBadge(status: string): string {
        switch (status) {
            case 'Approved': return 'badge-success';
            case 'Draft': return 'badge-warning';
            case 'Cancelled': return 'badge-danger';
            default: return 'badge-info';
        }
    }

    getStatusLabel(status: string): string {
        switch (status) {
            case 'Approved': return 'Onaylı';
            case 'Draft': return 'Taslak';
            case 'Cancelled': return 'İptal';
            default: return status;
        }
    }
}
