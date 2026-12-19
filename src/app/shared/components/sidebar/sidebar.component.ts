import { Component, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { SectorProfileService } from '../../../core/services/sector-profile.service';
import { SectorTeamRolesService } from '../../../core/services/sector-team-roles.service';

interface NavItem {
    icon: string;
    label: string;
    route: string;
    badge?: string;
}

interface NavSection {
    title: string;
    items: NavItem[];
}

interface NavItemWithSection extends NavItem {
    sectionTitle: string;
}

@Component({
    selector: 'app-sidebar',
    standalone: true,
    imports: [CommonModule, RouterModule, FormsModule],
    templateUrl: './sidebar.component.html',
    styleUrl: './sidebar.component.css'
})
export class SidebarComponent {
    public sectorService = inject(SectorProfileService);
    public teamRoles = inject(SectorTeamRolesService);

    isCollapsed = signal(false);
    isMobileOpen = signal(false);
    isHoverExpanded = signal(false);
    searchQuery = signal('');

    private hoverLeaveTimer: ReturnType<typeof setTimeout> | null = null;

    /** Fare sidebar'a girdiğinde — sadece kapalıysa geçici aç */
    onMouseEnter(): void {
        if (!this.isCollapsed()) return;
        if (this.hoverLeaveTimer) {
            clearTimeout(this.hoverLeaveTimer);
            this.hoverLeaveTimer = null;
        }
        this.isHoverExpanded.set(true);
    }

    /** Fare sidebar'dan çıktığında — küçük gecikmeyle kapat */
    onMouseLeave(): void {
        if (!this.isCollapsed()) return;
        this.hoverLeaveTimer = setTimeout(() => {
            this.isHoverExpanded.set(false);
        }, 120);
    }

    readonly quickRailItems: NavItem[] = [
        { icon: 'schedule', label: 'Dashboard', route: '/dashboard' },
        { icon: 'hub', label: 'Sektör Stüdyosu (12)', route: '/sector-studio' },
        { icon: 'point_of_sale', label: 'Hızlı Satış (POS)', route: '/pos' },
        { icon: 'inventory_2', label: 'Ürünler & Stok', route: '/products' },
        { icon: 'view_in_ar', label: 'Depolar & 3D Maket (Demo)', route: '/warehouses', badge: 'DEMO' },
        { icon: 'account_balance_wallet', label: 'Banka & Kasa', route: '/treasury' }
    ];

    readonly visibleQuickRailItems = computed<NavItem[]>(() =>
        this.quickRailItems.filter(item => this.isNavRouteAllowed(item.route))
    );

    navSections: NavSection[] = [
        {
            title: 'Ana Menü',
            items: [
                { icon: 'dashboard', label: 'Dashboard', route: '/dashboard' },
                { icon: 'hub', label: 'Sektör Stüdyosu (12)', route: '/sector-studio' },
                { icon: 'point_of_sale', label: 'Hızlı Satış (POS)', route: '/pos' },
            ]
        },
        {
            title: 'Stok & Operasyon',
            items: [
                { icon: 'inventory_2',   label: 'Ürünler',          route: '/products' },
                { icon: 'view_in_ar',    label: 'Depolar & 3D Maket', route: '/warehouses', badge: 'DEMO' },
                { icon: 'swap_horiz',    label: 'Stok Hareketleri', route: '/stock-movements' },
                { icon: 'fact_check',    label: 'Stok Sayımı',      route: '/inventory-count' },
                { icon: 'local_shipping', label: 'Lojistik, Raf & Üretim (11)', route: '/hub/operations' },
                { icon: 'label',         label: 'Etiket Bas',       route: '/label-print' },
            ]
        },
        {
            title: 'Ticaret & Büyüme',
            items: [
                { icon: 'rocket_launch', label: 'CRM, E-Ticaret & B2B (10)', route: '/hub/commerce' },
                { icon: 'shopping_cart', label: 'Satış Siparişleri', route: '/sales-orders' },
                { icon: 'assignment_return', label: 'Satın Alma & Teklifler', route: '/purchase-orders' },
                { icon: 'shopping_bag', label: 'Alıcılar', route: '/cari-accounts/buyers' },
                { icon: 'local_shipping', label: 'Tedarikçiler', route: '/cari-accounts/suppliers' },
                { icon: 'build_circle', label: 'Servis & Tedarik Karnesi (5)', route: '/hub/after-sales' },
            ]
        },
        {
            title: 'Finans & e-Dönüşüm',
            items: [
                { icon: 'account_balance_wallet', label: 'Banka & Kasa', route: '/treasury' },
                { icon: 'payments', label: 'Finans & Tahsilat', route: '/finance-movements' },
                { icon: 'request_page', label: 'Masraf, Mutabakat & Bütçe (12)', route: '/hub/finance-ops' },
                { icon: 'receipt_long', label: 'Çek / Senet Takibi', route: '/checks-bills' },
                { icon: 'verified', label: 'E-Fatura', route: '/invoices/efatura' },
                { icon: 'inventory', label: 'E-Arşiv', route: '/invoices/earsiv' },
                { icon: 'account_tree', label: 'Hesap Planı', route: '/chart-of-accounts' },
            ]
        },
        {
            title: 'Yönetim & Raporlar',
            items: [
                { icon: 'corporate_fare', label: 'Kurumsal Yönetim & İK (12)', route: '/hub/enterprise' },
                { icon: 'bar_chart', label: 'Raporlar', route: '/reports' },
                { icon: 'business', label: 'Şirket & Şubeler', route: '/companies' },
                { icon: 'document_scanner', label: 'Evrak Tarayıcı & Excel', route: '/document-scanner' },
                { icon: 'manage_accounts', label: 'Profil & Ayarlar', route: '/profile' },
            ]
        }
    ];

    private isNavRouteAllowed(route: string): boolean {
        if (!this.sectorService.isRouteEnabled(route)) return false;
        const preview = this.teamRoles.activePreviewRole();
        if (!preview) return true;
        const cleanRoute = route.split('?')[0];
        if (cleanRoute === '/dashboard' || cleanRoute === '/sector-studio' || cleanRoute === '/profile') {
            return true;
        }
        const ownerMod = this.sectorService.moduleCatalog.find(mod =>
            mod.routes.some(prefix => cleanRoute === prefix || cleanRoute.startsWith(prefix + '/'))
        );
        if (!ownerMod) return preview.canViewProfitability;
        return preview.allowedModules.includes(ownerMod.key);
    }

    /** Aktif işletme profiline ve rol önizlemesine göre süzülmüş menü bölümleri */
    readonly visibleNavSections = computed<NavSection[]>(() => {
        const profile = this.sectorService.activeProfile();
        return this.navSections
            .map(sec => ({
                title: sec.title,
                items: sec.items
                    .filter(item => this.isNavRouteAllowed(item.route))
                    .map(item => {
                        if (item.route === '/sector-studio' && profile.id !== 'all') {
                            return { ...item, icon: profile.icon, label: `${profile.shortName} Stüdyosu` };
                        }
                        if (item.route === '/cari-accounts/buyers' && profile.id !== 'all') {
                            return { ...item, label: profile.customerTerm };
                        }
                        return item;
                    })
            }))
            .filter(sec => sec.items.length > 0);
    });

    /** Arama sorgusu varsa eşleşen menü öğelerini döner, yoksa null (= normal görünüm) */
    readonly filteredNav = computed<NavItemWithSection[] | null>(() => {
        const q = this.searchQuery().toLowerCase().trim();
        if (!q) return null;
        const results: NavItemWithSection[] = [];
        for (const section of this.visibleNavSections()) {
            for (const item of section.items) {
                if (
                    item.label.toLowerCase().includes(q) ||
                    section.title.toLowerCase().includes(q)
                ) {
                    results.push({ ...item, sectionTitle: section.title });
                }
            }
        }
        return results;
    });

    /** Eşleşen kısmı güvenli HTML kaçışıyla <mark> içine sarar */
    highlight(text: string): string {
        const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
        const q = this.searchQuery().trim();
        if (!q) return esc(text);
        const idx = text.toLowerCase().indexOf(q.toLowerCase());
        if (idx === -1) return esc(text);
        return (
            esc(text.slice(0, idx)) +
            `<mark class="nav-highlight">${esc(text.slice(idx, idx + q.length))}</mark>` +
            esc(text.slice(idx + q.length))
        );
    }

    clearSearch(): void {
        this.searchQuery.set('');
    }

    toggleCollapse(): void {
        this.isCollapsed.update(v => !v);
        if (this.isCollapsed()) this.clearSearch();
    }

    toggleMobile(): void {
        this.isMobileOpen.update(v => !v);
    }

    closeMobile(): void {
        this.isMobileOpen.set(false);
        this.clearSearch();
    }
}

