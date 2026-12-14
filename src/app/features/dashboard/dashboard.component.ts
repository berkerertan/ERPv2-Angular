import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { ReportService, DueListItemDto } from '../../core/services/report.service';
import { SalesOrderService } from '../../core/services/sales-order.service';
import { CariAccountService } from '../../core/services/cari-account.service';
import { SalesOrder, OrderStatus } from '../../core/models/sales-order.model';
import { catchError, forkJoin, of } from 'rxjs';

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
            dueList: this.reportService.getDueList(30).pipe(catchError(() => of<DueListItemDto[]>([])))
        }).subscribe(({ orders, caris, dueList }) => {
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

            // Build calendar events from dueList + orders
            const days = this.buildBaseCalendar();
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
