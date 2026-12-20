import { Injectable, signal } from '@angular/core';
import { OperationGuide, resolveOperationGuide } from '../../../core/data/operation-guides.data';

export interface PopoverAnchor {
    top: number;
    left: number;
    right: number;
    bottom: number;
    width: number;
    height: number;
}

@Injectable({ providedIn: 'root' })
export class OperationInfoService {
    readonly isOpen = signal(false);
    readonly activeGuide = signal<OperationGuide | null>(null);
    readonly anchor = signal<PopoverAnchor | null>(null);
    readonly isTouchMode = signal(false);

    private closeTimer: ReturnType<typeof setTimeout> | null = null;
    private openTimer: ReturnType<typeof setTimeout> | null = null;

    openOnHover(anchorEl: HTMLElement, routeOrUrl: string): void {
        if (this.isTouchMode()) return;
        this.cancelTimers();
        this.openTimer = setTimeout(() => {
            this.showForElement(anchorEl, routeOrUrl, false);
        }, 70);
    }

    toggleOnClick(anchorEl: HTMLElement, routeOrUrl: string): void {
        this.cancelTimers();
        const guide = resolveOperationGuide(routeOrUrl);
        if (this.isOpen() && this.activeGuide()?.routePrefix === guide.routePrefix && this.isTouchMode()) {
            this.closeNow();
            return;
        }
        this.showForElement(anchorEl, routeOrUrl, true);
    }

    scheduleClose(delayMs = 190): void {
        if (this.isTouchMode()) return;
        this.cancelTimers();
        this.closeTimer = setTimeout(() => {
            this.isOpen.set(false);
        }, delayMs);
    }

    cancelClose(): void {
        if (this.closeTimer) {
            clearTimeout(this.closeTimer);
            this.closeTimer = null;
        }
    }

    closeNow(): void {
        this.cancelTimers();
        this.isOpen.set(false);
        this.isTouchMode.set(false);
    }

    private showForElement(anchorEl: HTMLElement, routeOrUrl: string, touchPinned: boolean): void {
        const rect = anchorEl.getBoundingClientRect();
        this.activeGuide.set(resolveOperationGuide(routeOrUrl));
        this.anchor.set({
            top: rect.top,
            left: rect.left,
            right: rect.right,
            bottom: rect.bottom,
            width: rect.width,
            height: rect.height
        });
        this.isTouchMode.set(touchPinned);
        this.isOpen.set(true);
    }

    private cancelTimers(): void {
        if (this.closeTimer) {
            clearTimeout(this.closeTimer);
            this.closeTimer = null;
        }
        if (this.openTimer) {
            clearTimeout(this.openTimer);
            this.openTimer = null;
        }
    }
}
