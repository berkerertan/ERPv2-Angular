import { Component, signal, computed, Output, EventEmitter, inject, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router, RouterModule } from '@angular/router';
import { filter } from 'rxjs/operators';
import { AuthService } from '../../../core/services/auth.service';
import { AppNotification, NotificationService } from '../../../core/services/notification.service';
import { ThemeService } from '../../../core/services/theme.service';
import { ErpCopilotService } from '../../../core/services/erp-copilot.service';
import { SectorId, SectorProfileService } from '../../../core/services/sector-profile.service';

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
    showSectorMenu = signal(false);
    openGroupId = signal<string | null>(null);
    showCommandPalette = signal(false);
    commandQuery = signal('');
    currentUrl = signal('');

    public authService = inject(AuthService);
    public notificationService = inject(NotificationService);
    public themeService = inject(ThemeService);
    public copilotService = inject(ErpCopilotService);
    public sectorService = inject(SectorProfileService);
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
            prefixes: ['/products', '/stock-movements', '/inventory-count', '/label-print', '/hub/operations', '/waybills', '/production', '/lot-tracking', '/warehouse-map'],
            items: [
                { icon: 'inventory_2', label: 'Ürünler', route: '/products', color: 'var(--cat-orange)' },
                { icon: 'swap_horiz', label: 'Stok Hareketleri', route: '/stock-movements', color: 'var(--cat-cyan)' },
                { icon: 'fact_check', label: 'Stok Sayımı', route: '/inventory-count', color: 'var(--cat-green)' },
                { icon: 'local_shipping', label: 'Lojistik, Fason & QR (11 Sekme)', route: '/hub/operations', color: 'var(--cat-blue)' },
                { icon: 'label', label: 'Etiket Bas', route: '/label-print', color: 'var(--cat-purple)' }
            ]
        },
        {
            id: 'trade',
            icon: 'shopping_cart',
            label: 'Ticaret',
            prefixes: ['/pos', '/cari-accounts', '/quotes', '/sales-orders', '/purchase-orders', '/supplier-quotes', '/hub/commerce', '/hub/after-sales', '/ecommerce-returns', '/crm-pipeline', '/service-warranty', '/price-lists', '/contracts', '/supplier-scorecard', '/b2b-portal'],
            items: [
                { icon: 'point_of_sale', label: 'Hızlı Satış (POS)', route: '/pos', color: 'var(--cat-green)' },
                { icon: 'rocket_launch', label: 'CRM, Set & Dış Ticaret (10 Sekme)', route: '/hub/commerce', color: 'var(--cat-purple)' },
                { icon: 'shopping_cart', label: 'Satış Siparişleri & Teklifler', route: '/sales-orders', color: 'var(--cat-blue)' },
                { icon: 'assignment_return', label: 'Satın Alma & Teklifler', route: '/purchase-orders', color: 'var(--cat-orange)' },
                { icon: 'shopping_bag', label: 'Alıcılar & Tedarikçiler', route: '/cari-accounts/buyers', color: 'var(--cat-cyan)' },
                { icon: 'build_circle', label: 'Servis, KK & Tedarik (5 Sekme)', route: '/hub/after-sales', color: 'var(--cat-red)' }
            ]
        },
        {
            id: 'finance',
            icon: 'account_balance_wallet',
            label: 'Finans',
            prefixes: ['/finance-movements', '/collection-plans', '/checks-bills', '/treasury', '/chart-of-accounts', '/invoices', '/hub/finance-ops', '/expenses', '/reconciliations', '/fx-advisor', '/budget-targets'],
            items: [
                { icon: 'account_balance_wallet', label: 'Banka & Kasa', route: '/treasury', color: 'var(--cat-green)' },
                { icon: 'request_page', label: 'Masraf, P&L & Risk (12 Sekme)', route: '/hub/finance-ops', color: 'var(--cat-orange)' },
                { icon: 'payments', label: 'Finans Hareketleri', route: '/finance-movements', color: 'var(--cat-purple)' },
                { icon: 'phone_in_talk', label: 'Tahsilat Planlama', route: '/collection-plans', color: 'var(--cat-cyan)' },
                { icon: 'receipt_long', label: 'Çek / Senet Takibi', route: '/checks-bills', color: 'var(--cat-red)' },
                { icon: 'verified', label: 'E-Fatura & E-Arşiv', route: '/invoices/efatura', color: 'var(--cat-blue)' }
            ]
        },
        {
            id: 'management',
            icon: 'bar_chart',
            label: 'Yönetim',
            prefixes: ['/reports', '/document-scanner', '/excel-import', '/activity-log', '/companies', '/branches', '/warehouses', '/profile', '/hub/enterprise', '/hr-assets', '/projects-costing', '/approvals-rbac', '/fixed-assets', '/fleet-management', '/automation-rules'],
            items: [
                { icon: 'corporate_fare', label: 'Kurumsal Yönetim & Puantaj (12 Sekme)', route: '/hub/enterprise', color: 'var(--cat-purple)' },
                { icon: 'view_in_ar', label: 'Depolar & 3D Maket (Demo)', route: '/warehouses', color: 'var(--cat-lime)' },
                { icon: 'bar_chart', label: 'Raporlar', route: '/reports', color: 'var(--cat-blue)' },
                { icon: 'business', label: 'Şirket & Şubeler', route: '/companies', color: 'var(--cat-orange)' },
                { icon: 'document_scanner', label: 'Evrak Tarayıcı', route: '/document-scanner', color: 'var(--cat-cyan)' },
                { icon: 'upload_file', label: 'Excel Import', route: '/excel-import', color: 'var(--cat-green)' },
                { icon: 'manage_search', label: 'Aktivite Geçmişi', route: '/activity-log', color: 'var(--cat-purple)' }
            ]
        }
    ];

    readonly visibleNavGroups = computed<TopNavGroup[]>(() => {
        return this.navGroups
            .map(group => {
                if (!group.items) return group;
                const filtered = group.items.filter(item => this.sectorService.isRouteEnabled(item.route));
                return { ...group, items: filtered };
            })
            .filter(group => !group.items || group.items.length > 0);
    });

    readonly allCommands = computed(() => {
        const list: { group: string; icon: string; label: string; route: string; color: string }[] = [
            { group: 'Ana Menü', icon: 'grid_view', label: 'Dashboard', route: '/dashboard', color: 'var(--cat-blue)' },
            { group: 'Sektör Stüdyosu', icon: 'hub', label: '12 Sektör Dikey Stüdyosu (Bakkal, Hırdavat, Oto, Hukuk, Kafe...)', route: '/sector-studio', color: 'var(--cat-lime)' },
            { group: 'Lojistik & Üretim', icon: 'local_shipping', label: 'İrsaliye & Sevkiyat', route: '/hub/operations?tab=waybills', color: 'var(--cat-blue)' },
            { group: 'Lojistik & Üretim', icon: 'inventory_2', label: 'Kargo & Sevkiyat Takip Merkezi', route: '/hub/operations?tab=shipment-cargo', color: 'var(--cat-cyan)' },
            { group: 'Lojistik & Üretim', icon: 'swap_horizontal_circle', label: 'Şubeler Arası Depo Transfer', route: '/hub/operations?tab=branch-transfer', color: 'var(--cat-blue)' },
            { group: 'Lojistik & Üretim', icon: 'inventory', label: 'Stok Kritik Seviye & Otomatik MRP', route: '/hub/operations?tab=reorder-mrp', color: 'var(--cat-red)' },
            { group: 'Lojistik & Üretim', icon: 'analytics', label: 'ABC Stok & Ölü Stok Radarı', route: '/hub/operations?tab=abc-stock', color: 'var(--cat-orange)' },
            { group: 'Lojistik & Üretim', icon: 'view_in_ar', label: '3D Depo Maketi & Malzeme Bulucu (Demo)', route: '/warehouses', color: 'var(--cat-green)' },
            { group: 'Lojistik & Üretim', icon: 'qr_code_2', label: 'Seri / Lot / SKT & Varyant', route: '/hub/operations?tab=lot-tracking', color: 'var(--cat-red)' },
            { group: 'Lojistik & Üretim', icon: 'precision_manufacturing', label: 'Üretim & Reçete (BOM)', route: '/hub/operations?tab=production', color: 'var(--cat-purple)' },
            { group: 'Lojistik & Üretim', icon: 'factory', label: 'Fason Üretim & Dış İşçilik', route: '/hub/operations?tab=subcontracting', color: 'var(--cat-cyan)' },
            { group: 'Lojistik & Üretim', icon: 'qr_code_scanner', label: 'Raf, Demirbaş & Lot QR Etiketleri', route: '/hub/operations?tab=asset-qr-labels', color: 'var(--cat-lime)' },
            { group: 'Lojistik & Üretim', icon: 'print', label: 'Resmi Belge Yazdırma (A4)', route: '/hub/operations?tab=print-center', color: 'var(--cat-cyan)' },
            { group: 'Ticaret & Büyüme', icon: 'view_kanban', label: 'CRM & Satış Hunisi', route: '/hub/commerce?tab=crm', color: 'var(--cat-purple)' },
            { group: 'Ticaret & Büyüme', icon: 'military_tech', label: 'Saha Satış (Plasiyer) & Prim Takibi', route: '/hub/commerce?tab=sales-commission', color: 'var(--cat-lime)' },
            { group: 'Ticaret & Büyüme', icon: 'calculate', label: 'Maliyet, Komisyon & Kârlılık Simülatörü', route: '/hub/commerce?tab=margin-pricing', color: 'var(--cat-purple)' },
            { group: 'Ticaret & Büyüme', icon: 'loyalty', label: 'Müşteri Sadakat, Puan & Kupon', route: '/hub/commerce?tab=loyalty-coupons', color: 'var(--cat-lime)' },
            { group: 'Ticaret & Büyüme', icon: 'widgets', label: 'Ürün Paket / Set (Bundle) Yönetimi', route: '/hub/commerce?tab=product-bundles', color: 'var(--cat-orange)' },
            { group: 'Ticaret & Büyüme', icon: 'storefront', label: 'E-Ticaret & İade Merkezi', route: '/hub/commerce?tab=ecommerce', color: 'var(--cat-orange)' },
            { group: 'Ticaret & Büyüme', icon: 'store_mall_directory', label: 'B2B Bayi Portalı', route: '/hub/commerce?tab=b2b', color: 'var(--cat-green)' },
            { group: 'Ticaret & Büyüme', icon: 'public', label: 'İthalat / İhracat & Gümrük Maliyeti', route: '/hub/commerce?tab=import-export', color: 'var(--cat-blue)' },
            { group: 'Ticaret & Büyüme', icon: 'sell', label: 'Fiyat Listeleri & Kampanya', route: '/hub/commerce?tab=price-lists', color: 'var(--cat-blue)' },
            { group: 'Ticaret & Büyüme', icon: 'description', label: 'Sözleşme & Abonelik', route: '/hub/commerce?tab=contracts', color: 'var(--cat-cyan)' },
            { group: 'Finans & Uyum', icon: 'request_page', label: 'Masraf & Giderler', route: '/hub/finance-ops?tab=expenses', color: 'var(--cat-orange)' },
            { group: 'Finans & Uyum', icon: 'assessment', label: 'Gelir Tablosu & Kâr-Zarar (P&L)', route: '/hub/finance-ops?tab=pnl-statement', color: 'var(--cat-lime)' },
            { group: 'Finans & Uyum', icon: 'credit_card', label: 'Şirket Kredi Kartları & Fiş Mutabakatı', route: '/hub/finance-ops?tab=corporate-cards', color: 'var(--cat-purple)' },
            { group: 'Finans & Uyum', icon: 'handshake', label: 'e-Mutabakat & BA/BS', route: '/hub/finance-ops?tab=reconciliations', color: 'var(--cat-blue)' },
            { group: 'Finans & Uyum', icon: 'event_available', label: 'Vergi & SGK Beyanname Takvimi', route: '/hub/finance-ops?tab=tax-calendar', color: 'var(--cat-red)' },
            { group: 'Finans & Uyum', icon: 'account_balance', label: 'Banka Kredi & Leasing Takibi', route: '/hub/finance-ops?tab=loan-leasing', color: 'var(--cat-purple)' },
            { group: 'Finans & Uyum', icon: 'gpp_maybe', label: 'Çek Risk & Cari İstihbarat Skoru', route: '/hub/finance-ops?tab=credit-risk', color: 'var(--cat-red)' },
            { group: 'Finans & Uyum', icon: 'currency_exchange', label: 'Döviz & Mali Müşavir', route: '/hub/finance-ops?tab=fx-advisor', color: 'var(--cat-green)' },
            { group: 'Finans & Uyum', icon: 'track_changes', label: 'Bütçe & Hedef Planlama', route: '/hub/finance-ops?tab=budget', color: 'var(--cat-purple)' },
            { group: 'Finans & Uyum', icon: 'credit_score', label: 'POS Valör & Banka Komisyon', route: '/hub/finance-ops?tab=pos-settlement', color: 'var(--cat-lime)' },
            { group: 'Finans & Uyum', icon: 'trending_up', label: '90 Günlük Nakit Simülatörü', route: '/hub/finance-ops?tab=cash-simulator', color: 'var(--cat-green)' },
            { group: 'Finans & Uyum', icon: 'hourglass_bottom', label: 'Alacak Yaşlandırma Radarı', route: '/hub/finance-ops?tab=aging-radar', color: 'var(--cat-red)' },
            { group: 'Kurumsal Yönetim', icon: 'summarize', label: 'Yönetici Haftalık Özet Brifingi', route: '/hub/enterprise?tab=executive-brief', color: 'var(--cat-lime)' },
            { group: 'Kurumsal Yönetim', icon: 'leaderboard', label: 'Şube Performans & Kârlılık Kıyaslama', route: '/hub/enterprise?tab=branch-benchmark', color: 'var(--cat-green)' },
            { group: 'Kurumsal Yönetim', icon: 'engineering', label: 'Makine Bakım, Kalibrasyon & CMMS', route: '/hub/enterprise?tab=maintenance-cmms', color: 'var(--cat-orange)' },
            { group: 'Kurumsal Yönetim', icon: 'rule', label: 'Onay Akışları & RBAC', route: '/hub/enterprise?tab=approvals', color: 'var(--cat-orange)' },
            { group: 'Kurumsal Yönetim', icon: 'folder_special', label: 'Dijital Evrak & Belge Kasası (DMS)', route: '/hub/enterprise?tab=document-vault', color: 'var(--cat-purple)' },
            { group: 'Kurumsal Yönetim', icon: 'verified_user', label: 'Veri Yedekleme & KVKK', route: '/hub/enterprise?tab=backup-kvkk', color: 'var(--cat-blue)' },
            { group: 'Kurumsal Yönetim', icon: 'auto_awesome', label: 'Akıllı Otomasyon Kuralları', route: '/hub/enterprise?tab=automation', color: 'var(--cat-cyan)' },
            { group: 'Kurumsal Yönetim', icon: 'badge', label: 'Personel, Avans & Zimmet', route: '/hub/enterprise?tab=hr-assets', color: 'var(--cat-purple)' },
            { group: 'Kurumsal Yönetim', icon: 'schedule', label: 'Vardiya, Fazla Mesai & Puantaj', route: '/hub/enterprise?tab=shift-overtime', color: 'var(--cat-cyan)' },
            { group: 'Kurumsal Yönetim', icon: 'assignment', label: 'Proje & İş Maliyeti', route: '/hub/enterprise?tab=projects', color: 'var(--cat-blue)' },
            { group: 'Kurumsal Yönetim', icon: 'domain', label: 'Sabit Kıymet & Amortisman', route: '/hub/enterprise?tab=fixed-assets', color: 'var(--cat-cyan)' },
            { group: 'Kurumsal Yönetim', icon: 'directions_car', label: 'Araç Filosu & Bakım', route: '/hub/enterprise?tab=fleet', color: 'var(--cat-red)' },
            { group: 'Servis & Tedarik', icon: 'build_circle', label: 'Teknik Servis & Garanti', route: '/hub/after-sales?tab=service', color: 'var(--cat-red)' },
            { group: 'Servis & Tedarik', icon: 'support_agent', label: 'Müşteri Destek, Şikayet & SLA', route: '/hub/after-sales?tab=customer-tickets', color: 'var(--cat-orange)' },
            { group: 'Servis & Tedarik', icon: 'fact_check', label: 'Kalite Kontrol & Uygunsuzluk (KK)', route: '/hub/after-sales?tab=quality-control', color: 'var(--cat-cyan)' },
            { group: 'Servis & Tedarik', icon: 'compare_arrows', label: 'Tedarikçi Teklif & İhale Matrisi', route: '/hub/after-sales?tab=rfq-matrix', color: 'var(--cat-blue)' },
            { group: 'Servis & Tedarik', icon: 'workspace_premium', label: 'Tedarikçi Performans Karnesi', route: '/hub/after-sales?tab=scorecard', color: 'var(--cat-green)' }
        ];
        for (const g of this.navGroups) {
            if (!g.items) continue;
            for (const item of g.items) {
                if (item.route.startsWith('/hub/')) continue;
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

    toggleSectorMenu(): void {
        const next = !this.showSectorMenu();
        this.closeMenus();
        this.showSectorMenu.set(next);
    }

    selectSectorProfile(id: SectorId, openStudio = false): void {
        if (id === 'all') {
            this.sectorService.resetToFullDemo();
        } else {
            this.sectorService.setSector(id, true);
        }
        this.closeMenus();
        if (openStudio || id !== 'all') {
            this.router.navigate(['/sector-studio'], id !== 'all' ? { queryParams: { sector: id } } : undefined);
        }
    }

    closeMenus(): void {
        this.showProfileMenu.set(false);
        this.showNotifications.set(false);
        this.showSectorMenu.set(false);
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
