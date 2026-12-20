import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, signal } from '@angular/core';

@Component({
    selector: 'app-mobile-scroll-top',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        @if (visible()) {
            <button
                type="button"
                class="mobile-scroll-top-btn"
                [style.bottom]="'calc(' + bottomOffsetPx() + 'px + env(safe-area-inset-bottom, 0px))'"
                (click)="scrollToTop()"
                aria-label="Sayfa başına dön"
                title="Yukarı Çık">
                <span class="material-icons-outlined">keyboard_arrow_up</span>
            </button>
        }
    `,
    styles: [`
        .mobile-scroll-top-btn {
            display: none;
        }

        @media (max-width: 768px) {
            .mobile-scroll-top-btn {
                position: fixed;
                right: calc(14px + env(safe-area-inset-right, 0px));
                bottom: calc(20px + env(safe-area-inset-bottom, 0px));
                z-index: 150;
                width: 46px;
                height: 46px;
                border-radius: 999px;
                border: 1.5px solid color-mix(in srgb, var(--primary-500) 65%, var(--border-light));
                background: var(--bg-card);
                color: var(--accent-text);
                box-shadow: var(--shadow-lg);
                display: inline-grid;
                place-items: center;
                cursor: pointer;
                padding: 0;
                animation: scrollTopPop 180ms cubic-bezier(0.22, 1, 0.36, 1);
                transition: transform 140ms ease, background 140ms ease;
            }

            /* Dinamik bottomOffsetPx() ile yapışkan alt bar varsa daima 12px üzerinde konumlanır */

            .mobile-scroll-top-btn:active {
                transform: scale(0.93);
                background: color-mix(in srgb, var(--primary-500) 16%, var(--bg-card));
            }

            .mobile-scroll-top-btn .material-icons-outlined {
                font-size: 26px;
                line-height: 1;
            }
        }

        :host-context(html.multifo-modal-open) .mobile-scroll-top-btn,
        :host-context(body.pos-touch-kiosk-active) .mobile-scroll-top-btn {
            display: none !important;
        }

        @keyframes scrollTopPop {
            from { opacity: 0; transform: translateY(10px) scale(0.9); }
            to { opacity: 1; transform: translateY(0) scale(1); }
        }
    `]
})
export class MobileScrollTopComponent implements OnInit, OnDestroy {
    readonly visible = signal(false);
    readonly bottomOffsetPx = signal(20);

    private readonly thresholdPx = 320;
    private rafId: number | null = null;

    private readonly onScroll = () => {
        if (this.rafId !== null) return;
        this.rafId = requestAnimationFrame(() => {
            this.rafId = null;
            this.updateState();
        });
    };

    ngOnInit(): void {
        if (typeof window === 'undefined') return;
        this.updateState();
        window.addEventListener('scroll', this.onScroll, { passive: true });
        window.addEventListener('resize', this.onScroll, { passive: true });
    }

    ngOnDestroy(): void {
        if (typeof window === 'undefined') return;
        window.removeEventListener('scroll', this.onScroll);
        window.removeEventListener('resize', this.onScroll);
        if (this.rafId !== null) {
            cancelAnimationFrame(this.rafId);
            this.rafId = null;
        }
    }

    scrollToTop(): void {
        if (typeof window === 'undefined') return;
        const reduced = typeof window.matchMedia === 'function'
            && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    }

    private updateState(): void {
        const isMobile = window.innerWidth <= 768;
        const shouldShow = isMobile && window.scrollY >= this.thresholdPx;
        if (this.visible() !== shouldShow) {
            this.visible.set(shouldShow);
        }
        if (shouldShow) {
            const stickyBar = document.querySelector('.mobile-action-bar') as HTMLElement | null;
            let nextBottom = 20;
            if (stickyBar && stickyBar.offsetParent !== null) {
                const rect = stickyBar.getBoundingClientRect();
                if (rect.height > 0 && rect.bottom >= window.innerHeight - 40) {
                    nextBottom = Math.ceil(window.innerHeight - rect.top + 12);
                }
            }
            if (this.bottomOffsetPx() !== nextBottom) {
                this.bottomOffsetPx.set(nextBottom);
            }
        }
    }
}
