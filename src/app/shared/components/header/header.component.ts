import { Component, signal, computed, Output, EventEmitter, inject, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router, RouterModule } from '@angular/router';
import { filter } from 'rxjs/operators';
import { AuthService } from '../../../core/services/auth.service';
import { AppNotification, NotificationService } from '../../../core/services/notification.service';
import { ThemeService } from '../../../core/services/theme.service';

interface NavSubItem {
    icon: string;
    label: string;
    route: string;
    color?: string;
}

interface TopNavGroup {
    id: string;
    icon: string;
    label: string;
    route?: string;
    prefixes: string[];
    items?: NavSubItem[];
}

@Component({
    selector: 'app-header',
    standalone: true,
    imports: [CommonModule, RouterModule, FormsModule],
    templateUrl: './header.component.html',
    styleUrl: './header.component.css'
})
export class HeaderComponent {
    @Output() toggleSidebar = new EventEmitter<void>();

    showProfileMenu = signal(false);
    showNotifications = signal(false);
    openGroupId = signal<string | null>(null);
    showCommandPalette = signal(false);
    commandQuery = signal('');
    currentUrl = signal('');

    public authService = inject(AuthService);
    public notificationService = inject(NotificationService);
    public themeService = inject(ThemeService);
    private router = inject(Router);

    readonly navGroups: TopNavGroup[] = [
        {
            id: 'dashboard',
            icon: 'grid_view',
            label: 'Dashboard',
            route: '/dashboard',
            prefixes: ['/dashboard']
        },
        {
            id: 'stock',
            icon: 'inventory_2',
            label: 'Stok & Üretim',
            prefixes: ['/products', '/stock-movements', '/inventory-count', '/label-print', '/waybills', '/production', '/lot-tracking', '/warehouse-map'],
            items: [
                { icon: 'inventory_2', label: 'Ürünler', route: '/products', color: 'var(--cat-orange)' },
                { icon: 'swap_horiz', label: 'Stok Hareketleri', route: '/stock-movements', color: 'var(--cat-cyan)' },
                { icon: 'fact_check', label: 'Stok Sayımı', route: '/inventory-count', color: 'var(--cat-green)' },
                { icon: 'grid_on', label: '2D Depo Raf Haritası', route: '/warehouse-map', color: 'var(--cat-lime)' },
                { icon: 'qr_code_2', label: 'Seri / Lot / SKT & Varyant', route: '/lot-tracking', color: 'var(--cat-red)' },
                { icon: 'local_shipping', label: 'İrsaliye & Sevkiyat', route: '/waybills', color: 'var(--cat-blue)' },
                { icon: 'precision_manufacturing', label: 'Üretim & Reçete (BOM)', route: '/production', color: 'var(--cat-purple)' },
                { icon: 'label', label: 'Etiket Bas', route: '/label-print', color: 'var(--cat-orange)' }
            ]
        },
        {
            id: 'trade',
            icon: 'shopping_cart',
            label: 'Ticaret',
            prefixes: ['/pos', '/cari-accounts', '/quotes', '/sales-orders', '/purchase-orders', '/supplier-quotes', '/ecommerce-returns', '/crm-pipeline', '/service-warranty', '/price-lists', '/contracts', '/supplier-scorecard'],
            items: [
                { icon: 'point_of_sale', label: 'Hızlı Satış (POS)', route: '/pos', color: 'var(--cat-green)' },
                { icon: 'store_mall_directory', label: 'B2B Bayi Portalı', route: '/b2b-portal', color: 'var(--cat-lime)' },
                { icon: 'view_kanban', label: 'CRM & Satış Hunisi', route: '/crm-pipeline', color: 'var(--cat-purple)' },
                { icon: 'sell', label: 'Fiyat Listeleri & Kampanya', route: '/price-lists', color: 'var(--cat-blue)' },
                { icon: 'description', label: 'Sözleşme & Abonelik', route: '/contracts', color: 'var(--cat-cyan)' },
                { icon: 'storefront', label: 'E-Ticaret & İade Merkezi', route: '/ecommerce-returns', color: 'var(--cat-orange)' },
                { icon: 'build_circle', label: 'Teknik Servis & Garanti', route: '/service-warranty', color: 'var(--cat-red)' },
                { icon: 'shopping_cart', label: 'Satış Siparişleri', route: '/sales-orders', color: 'var(--cat-blue)' },
                { icon: 'shopping_bag', label: 'Alıcılar', route: '/cari-accounts/buyers', color: 'var(--cat-cyan)' },
                { icon: 'local_shipping', label: 'Tedarikçiler', route: '/cari-accounts/suppliers', color: 'var(--cat-orange)' },
                { icon: 'workspace_premium', label: 'Tedarikçi Karnesi', route: '/supplier-scorecard', color: 'var(--cat-lime)' },
                { icon: 'request_quote', label: 'Teklifler', route: '/quotes', color: 'var(--cat-purple)' },
                { icon: 'assignment_return', label: 'Satın Alma', route: '/purchase-orders', color: 'var(--cat-blue)' },
                { icon: 'price_check', label: 'Tedarikçi Teklifleri', route: '/supplier-quotes', color: 'var(--cat-cyan)' }
            ]
        },
        {
            id: 'finance',
            icon: 'account_balance_wallet',
            label: 'Finans',
            prefixes: ['/finance-movements', '/collection-plans', '/checks-bills', '/treasury', '/chart-of-accounts', '/invoices', '/expenses', '/reconciliations', '/fx-advisor', '/budget-targets'],
            items: [
                { icon: 'payments', label: 'Finans Hareketleri', route: '/finance-movements', color: 'var(--cat-purple)' },
                { icon: 'track_changes', label: 'Bütçe & Hedef Planlama', route: '/budget-targets', color: 'var(--cat-lime)' },
                { icon: 'request_page', label: 'Masraf & Giderler', route: '/expenses', color: 'var(--cat-orange)' },
                { icon: 'handshake', label: 'e-Mutabakat & BA/BS', route: '/reconciliations', color: 'var(--cat-blue)' },
                { icon: 'currency_exchange', label: 'Döviz & Mali Müşavir', route: '/fx-advisor', color: 'var(--cat-green)' },
                { icon: 'phone_in_talk', label: 'Tahsilat Planlama', route: '/collection-plans', color: 'var(--cat-cyan)' },
                { icon: 'receipt_long', label: 'Çek / Senet Takibi', route: '/checks-bills', color: 'var(--cat-red)' },
                { icon: 'account_balance_wallet', label: 'Banka & Kasa', route: '/treasury', color: 'var(--cat-green)' },
                { icon: 'verified', label: 'E-Fatura', route: '/invoices/efatura', color: 'var(--cat-blue)' },
                { icon: 'inventory', label: 'E-Arşiv', route: '/invoices/earsiv', color: 'var(--cat-cyan)' },
                { icon: 'account_tree', label: 'Hesap Planı', route: '/chart-of-accounts', color: 'var(--cat-purple)' }
            ]
        },
        {
            id: 'management',
            icon: 'bar_chart',
            label: 'Rapor & Yönetim',
            prefixes: ['/reports', '/document-scanner', '/excel-import', '/activity-log', '/companies', '/branches', '/warehouses', '/profile', '/hr-assets', '/projects-costing', '/approvals-rbac', '/fixed-assets', '/fleet-management', '/automation-rules'],
            items: [
                { icon: 'bar_chart', label: 'Raporlar', route: '/reports', color: 'var(--cat-blue)' },
                { icon: 'auto_awesome', label: 'Akıllı Otomasyon Kuralları', route: '/automation-rules', color: 'var(--cat-lime)' },
                { icon: 'rule', label: 'Onay Akışları & Yetki (RBAC)', route: '/approvals-rbac', color: 'var(--cat-orange)' },
                { icon: 'assignment', label: 'Proje & İş Maliyeti', route: '/projects-costing', color: 'var(--cat-lime)' },
                { icon: 'domain', label: 'Sabit Kıymet & Amortisman', route: '/fixed-assets', color: 'var(--cat-cyan)' },
                { icon: 'directions_car', label: 'Araç Filosu & Bakım', route: '/fleet-management', color: 'var(--cat-red)' },
                { icon: 'badge', label: 'Personel, Avans & Zimmet', route: '/hr-assets', color: 'var(--cat-purple)' },
                { icon: 'document_scanner', label: 'Evrak Tarayıcı', route: '/document-scanner', color: 'var(--cat-cyan)' },
                { icon: 'upload_file', label: 'Excel Import', route: '/excel-import', color: 'var(--cat-green)' },
                { icon: 'manage_search', label: 'Aktivite Geçmişi', route: '/activity-log', color: 'var(--cat-purple)' },
                { icon: 'business', label: 'Şirketler', route: '/companies', color: 'var(--cat-orange)' },
                { icon: 'store', label: 'Şubeler', route: '/branches', color: 'var(--cat-blue)' },
                { icon: 'warehouse', label: 'Depolar', route: '/warehouses', color: 'var(--cat-orange)' }
            ]
        }
    ];

    readonly allCommands = computed(() => {
        const list: { group: string; icon: string; label: string; route: string; color: string }[] = [
            { group: 'Ana Menü', icon: 'grid_view', label: 'Dashboard', route: '/dashboard', color: 'var(--cat-lime)' }
        ];
        for (const g of this.navGroups) {
            if (!g.items) continue;
            for (const item of g.items) {
                list.push({
                    group: g.label,
                    icon: item.icon,
                    label: item.label,
                    route: item.route,
                    color: item.color || 'var(--cat-blue)'
                });
            }
        }
        list.push({ group: 'Hesap', icon: 'manage_accounts', label: 'Profil & Ayarlar', route: '/profile', color: 'var(--cat-purple)' });
        return list;
    });

    readonly filteredCommands = computed(() => {
        const q = this.commandQuery().toLowerCase().trim();
        const items = this.allCommands();
        if (!q) return items.slice(0, 10);
        return items.filter(i =>
            i.label.toLowerCase().includes(q) || i.group.toLowerCase().includes(q)
        );
    });

    constructor() {
        this.currentUrl.set(this.router.url);
        this.router.events.pipe(
            filter((e): e is NavigationEnd => e instanceof NavigationEnd)
        ).subscribe(e => {
            this.currentUrl.set(e.urlAfterRedirects);
            this.closeMenus();
        });
    }

    @HostListener('document:keydown', ['$event'])
    onKeydown(event: KeyboardEvent): void {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
            event.preventDefault();
            this.toggleCommandPalette();
        } else if (event.key === 'Escape') {
            this.closeMenus();
        }
    }

    isGroupActive(group: TopNavGroup): boolean {
        const url = this.currentUrl();
        return group.prefixes.some(p => url === p || url.startsWith(p + '/'));
    }

    onGroupClick(group: TopNavGroup): void {
        if (group.route && !group.items) {
            this.closeMenus();
            this.router.navigateByUrl(group.route);
            return;
        }
        const next = this.openGroupId() === group.id ? null : group.id;
        this.closeMenus();
        this.openGroupId.set(next);
    }

    toggleCommandPalette(): void {
        const next = !this.showCommandPalette();
        this.closeMenus();
        this.showCommandPalette.set(next);
        this.commandQuery.set('');
    }

    navigateCommand(route: string): void {
        this.closeMenus();
        this.router.navigateByUrl(route);
    }

    toggleProfileMenu(): void {
        const next = !this.showProfileMenu();
        this.closeMenus();
        this.showProfileMenu.set(next);
    }

    toggleNotifications(): void {
        const next = !this.showNotifications();
        this.closeMenus();
        this.showNotifications.set(next);
        if (next) {
            this.notificationService.refresh();
        }
    }

    closeMenus(): void {
        this.showProfileMenu.set(false);
        this.showNotifications.set(false);
        this.openGroupId.set(null);
        this.showCommandPalette.set(false);
    }

    onMenuToggle(): void {
        this.toggleSidebar.emit();
    }

    markAsRead(notification: AppNotification | string): void {
        if (typeof notification === 'string') {
            this.notificationService.markAsRead(notification);
            return;
        }

        this.notificationService.markAsRead(notification);
        this.closeMenus();
        if (notification.link) {
            this.router.navigateByUrl(notification.link);
        }
    }

    markAllAsRead(): void {
        this.notificationService.markAllAsRead();
    }

    clearReadNotifications(): void {
        this.notificationService.clearReadNotifications();
    }

    toggleUnreadOnly(): void {
        this.notificationService.setUnreadOnly(!this.notificationService.showUnreadOnly());
    }

    removeNotification(event: Event, notification: AppNotification): void {
        event.stopPropagation();
        this.notificationService.deleteNotification(notification.id);
    }

    logout(): void {
        this.authService.logout();
    }
}
