import { AfterViewInit, Component, computed, ElementRef, inject, OnDestroy, signal, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, Subscription } from 'rxjs';
import { SidebarComponent } from '../../shared/components/sidebar/sidebar.component';
import { HeaderComponent } from '../../shared/components/header/header.component';
import { ToastComponent } from '../../shared/components/toast/toast.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { VersionBadgeComponent } from '../../shared/components/version-badge/version-badge.component';
import { AiCopilotComponent } from '../../shared/components/ai-copilot/ai-copilot.component';
import { OperationInfoOverlayComponent } from '../../shared/components/operation-info/operation-info-overlay.component';
import { OperationInfoService } from '../../shared/components/operation-info/operation-info.service';
import { MobileScrollTopComponent } from '../../shared/components/mobile-scroll-top/mobile-scroll-top.component';
import { SectorTeamRolesService } from '../../core/services/sector-team-roles.service';
import { resolveOperationGuide } from '../../core/data/operation-guides.data';

@Component({
    selector: 'app-main-layout',
    standalone: true,
    imports: [
        CommonModule,
        RouterOutlet,
        RouterLink,
        SidebarComponent,
        HeaderComponent,
        ToastComponent,
        ConfirmDialogComponent,
        VersionBadgeComponent,
        AiCopilotComponent,
        OperationInfoOverlayComponent,
        MobileScrollTopComponent
    ],
    templateUrl: './main-layout.component.html',
    styleUrl: './main-layout.component.css'
})
export class MainLayoutComponent implements AfterViewInit, OnDestroy {
    @ViewChild(SidebarComponent) sidebar!: SidebarComponent;
    @ViewChild('mainContent', { static: true }) mainContent!: ElementRef<HTMLElement>;

    readonly teamRoles = inject(SectorTeamRolesService);
    private router = inject(Router);
    private operationInfo = inject(OperationInfoService);

    readonly currentUrl = signal(this.router.url);
    readonly isMobileViewport = signal(typeof window !== 'undefined' && window.innerWidth <= 768);
    readonly mobileBypassedRoutes = signal<Set<string>>(new Set());

    readonly currentGuide = computed(() => resolveOperationGuide(this.currentUrl()));
    readonly showDesktopOnlyGuard = computed(() => {
        const g = this.currentGuide();
        return this.isMobileViewport()
            && g.mobilePolicy === 'desktop-only'
            && !this.mobileBypassedRoutes().has(g.routePrefix);
    });

    readonly mobileQuickLinks = [
        { route: '/inventory-count', icon: 'fact_check', label: 'Stok Sayımı' },
        { route: '/pos', icon: 'point_of_sale', label: 'Hızlı Satış (POS)' },
        { route: '/products', icon: 'inventory_2', label: 'Ürünler & Stok' },
        { route: '/stock-movements', icon: 'swap_horiz', label: 'Stok Hareketleri' },
        { route: '/dashboard', icon: 'dashboard', label: 'Özet Panel' }
    ];

    private routerSub?: Subscription;
    private observer: MutationObserver | null = null;
    private attachTimer: ReturnType<typeof setTimeout> | null = null;
    private mql: MediaQueryList | null = null;
    private readonly onMediaChange = (e: MediaQueryListEvent) => this.isMobileViewport.set(e.matches);

    constructor() {
        if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
            this.mql = window.matchMedia('(max-width: 768px)');
            this.isMobileViewport.set(this.mql.matches);
            this.mql.addEventListener('change', this.onMediaChange);
        }

        this.routerSub = this.router.events
            .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
            .subscribe(e => {
                this.currentUrl.set(e.urlAfterRedirects);
                this.operationInfo.closeNow();
                this.scheduleTitleInfoAttach();
            });
    }

    ngAfterViewInit(): void {
        this.scheduleTitleInfoAttach();
        if (typeof MutationObserver !== 'undefined' && this.mainContent?.nativeElement) {
            this.observer = new MutationObserver(() => this.scheduleTitleInfoAttach());
            this.observer.observe(this.mainContent.nativeElement, { childList: true, subtree: true });
        }
    }

    ngOnDestroy(): void {
        this.routerSub?.unsubscribe();
        this.observer?.disconnect();
        if (this.attachTimer) clearTimeout(this.attachTimer);
        if (this.mql) this.mql.removeEventListener('change', this.onMediaChange);
    }

    onToggleSidebar(): void {
        this.sidebar.toggleMobile();
    }

    get isSidebarCollapsed(): boolean {
        return this.sidebar?.isCollapsed() ?? false;
    }

    exitRolePreview(): void {
        this.teamRoles.exitRolePreview();
    }

    bypassDesktopOnlyForCurrentRoute(): void {
        const prefix = this.currentGuide().routePrefix;
        this.mobileBypassedRoutes.update(prev => {
            const next = new Set(prev);
            next.add(prefix);
            return next;
        });
    }

    /**
     * Automatically attaches a small hover-triggered (i) info button beside the active page's <h1> title
     * on every operation screen that does not already include an explicit <app-page-info> button.
     */
    private scheduleTitleInfoAttach(): void {
        if (this.attachTimer) clearTimeout(this.attachTimer);
        this.attachTimer = setTimeout(() => this.attachInfoTriggerToTitle(), 40);
    }

    private attachInfoTriggerToTitle(): void {
        const root = this.mainContent?.nativeElement;
        if (!root) return;

        // Find primary page heading (excluding desktop-only guard heading)
        const headings = Array.from(root.querySelectorAll('h1')) as HTMLElement[];
        const targetH1 = headings.find(h => !h.closest('.desktop-only-guard') && h.offsetParent !== null);
        if (!targetH1) return;

        // Already has either explicit <app-page-info> or auto-injected button
        if (targetH1.querySelector('[data-op-info-trigger]')) return;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'op-info-auto-btn';
        btn.setAttribute('data-op-info-trigger', 'auto');
        btn.setAttribute('aria-label', 'Bu operasyon nasıl kullanılır?');
        btn.innerHTML = '<span class="material-icons-outlined">info</span>';

        btn.addEventListener('mouseenter', () => {
            this.operationInfo.openOnHover(btn, this.router.url);
        });
        btn.addEventListener('mouseleave', () => {
            this.operationInfo.scheduleClose();
        });
        btn.addEventListener('focus', () => {
            this.operationInfo.openOnHover(btn, this.router.url);
        });
        btn.addEventListener('blur', () => {
            this.operationInfo.scheduleClose();
        });
        btn.addEventListener('click', (ev: MouseEvent) => {
            ev.stopPropagation();
            this.operationInfo.toggleOnClick(btn, this.router.url);
        });

        targetH1.appendChild(btn);
    }
}
