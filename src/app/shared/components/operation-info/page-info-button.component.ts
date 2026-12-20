import { ChangeDetectionStrategy, Component, ElementRef, inject, Input } from '@angular/core';
import { Router } from '@angular/router';
import { OperationInfoService } from './operation-info.service';

@Component({
    selector: 'app-page-info',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <button
            type="button"
            class="op-info-trigger"
            data-op-info-trigger="true"
            aria-label="Bu operasyon nasıl kullanılır?"
            (mouseenter)="onEnter()"
            (mouseleave)="onLeave()"
            (focus)="onEnter()"
            (blur)="onLeave()"
            (click)="onClick($event)">
            <span class="material-icons-outlined">info</span>
        </button>
    `,
    styles: [`
        :host {
            display: inline-flex;
            align-items: center;
            vertical-align: middle;
            margin-left: 4px;
        }
        .op-info-trigger {
            width: 26px;
            height: 26px;
            border-radius: 999px;
            border: 1px solid color-mix(in srgb, var(--primary-500) 40%, var(--border-light));
            background: color-mix(in srgb, var(--primary-500) 10%, var(--bg-elevated));
            color: var(--accent-text);
            display: inline-grid;
            place-items: center;
            cursor: pointer;
            padding: 0;
            transition: transform 140ms ease, background 140ms ease, border-color 140ms ease;
        }
        .op-info-trigger:hover,
        .op-info-trigger:focus-visible {
            background: color-mix(in srgb, var(--primary-500) 20%, var(--bg-card));
            border-color: var(--primary-500);
            transform: scale(1.06);
            outline: none;
        }
        .op-info-trigger .material-icons-outlined {
            font-size: 16px;
            line-height: 1;
        }
    `]
})
export class PageInfoButtonComponent {
    @Input() route?: string;

    private hostEl = inject(ElementRef<HTMLElement>);
    private router = inject(Router);
    private info = inject(OperationInfoService);

    private targetRoute(): string {
        return this.route || this.router.url;
    }

    onEnter(): void {
        const btn = this.hostEl.nativeElement.querySelector('button') ?? this.hostEl.nativeElement;
        this.info.openOnHover(btn, this.targetRoute());
    }

    onLeave(): void {
        this.info.scheduleClose();
    }

    onClick(event: MouseEvent): void {
        event.stopPropagation();
        const btn = this.hostEl.nativeElement.querySelector('button') ?? this.hostEl.nativeElement;
        this.info.toggleOnClick(btn, this.targetRoute());
    }
}
