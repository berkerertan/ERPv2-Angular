import { ChangeDetectionStrategy, Component, computed, HostListener, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { OperationInfoService } from './operation-info.service';
import { getMobilePolicyLabel } from '../../../core/data/operation-guides.data';

@Component({
    selector: 'app-operation-info-overlay',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [CommonModule],
    template: `
        @if (info.isOpen() && info.activeGuide(); as guide) {
            @if (info.isTouchMode()) {
                <div class="op-info-backdrop" (click)="info.closeNow()"></div>
            }
            <aside
                class="op-info-popover"
                [class.is-mobile-sheet]="isMobileSheet()"
                [style.top.px]="isMobileSheet() ? null : position().top"
                [style.left.px]="isMobileSheet() ? null : position().left"
                role="dialog"
                aria-label="Operasyon Kullanım Rehberi"
                (mouseenter)="info.cancelClose()"
                (mouseleave)="info.scheduleClose()">
                <div class="op-info-head">
                    <div class="op-info-title-wrap">
                        <span class="material-icons-outlined op-info-ico">lightbulb</span>
                        <div>
                            <h4>{{ guide.title }}</h4>
                            <span class="op-policy-pill" [attr.data-policy]="guide.mobilePolicy">
                                {{ getPolicyLabel(guide.mobilePolicy) }}
                            </span>
                        </div>
                    </div>
                    <button type="button" class="op-info-close" (click)="info.closeNow()" aria-label="Kapat">
                        <span class="material-icons-outlined">close</span>
                    </button>
                </div>

                <p class="op-info-summary">{{ guide.summary }}</p>

                <div class="op-info-section">
                    <div class="op-info-sec-title">
                        <span class="material-icons-outlined">format_list_numbered</span>
                        Nasıl Kullanılır? (Aşamalar)
                    </div>
                    <ol class="op-info-steps">
                        @for (step of guide.steps; track step) {
                            <li>{{ step }}</li>
                        }
                    </ol>
                </div>

                @if (guide.controls.length) {
                    <div class="op-info-section">
                        <div class="op-info-sec-title">
                            <span class="material-icons-outlined">touch_app</span>
                            Neye Basınca Ne Olur?
                        </div>
                        <ul class="op-info-controls">
                            @for (ctrl of guide.controls; track ctrl.name) {
                                <li><strong>{{ ctrl.name }}:</strong> {{ ctrl.effect }}</li>
                            }
                        </ul>
                    </div>
                }

                <div class="op-info-example">
                    <span class="material-icons-outlined">auto_awesome</span>
                    <p>{{ guide.example }}</p>
                </div>
            </aside>
        }
    `,
    styles: [`
        .op-info-backdrop {
            position: fixed;
            inset: 0;
            background: rgba(11, 15, 23, 0.45);
            backdrop-filter: blur(2px);
            z-index: 9990;
        }

        .op-info-popover {
            position: fixed;
            z-index: 9995;
            width: min(440px, calc(100vw - 24px));
            max-height: min(78vh, 600px);
            overflow-y: auto;
            background: var(--bg-card);
            color: var(--text-primary);
            border: 1.5px solid color-mix(in srgb, var(--primary-500) 55%, var(--border-light));
            border-radius: 18px;
            padding: 16px 18px;
            box-shadow: var(--shadow-xl);
            display: flex;
            flex-direction: column;
            gap: 12px;
            animation: opInfoFade 150ms cubic-bezier(0.22, 1, 0.36, 1);
        }

        .op-info-popover.is-mobile-sheet {
            left: 10px !important;
            right: 10px;
            bottom: 12px;
            top: auto !important;
            width: auto;
            max-height: 82dvh;
            border-radius: 20px;
        }

        @keyframes opInfoFade {
            from { opacity: 0; transform: translateY(4px); }
            to { opacity: 1; transform: translateY(0); }
        }

        .op-info-head {
            display: flex;
            align-items: flex-start;
            justify-content: space-between;
            gap: 10px;
        }

        .op-info-title-wrap {
            display: flex;
            align-items: flex-start;
            gap: 10px;
        }

        .op-info-ico {
            width: 32px;
            height: 32px;
            border-radius: 10px;
            display: grid;
            place-items: center;
            font-size: 18px;
            background: color-mix(in srgb, var(--primary-500) 15%, var(--bg-card));
            color: var(--accent-text);
            flex-shrink: 0;
        }

        .op-info-head h4 {
            margin: 0 0 4px;
            font-size: 0.96rem;
            font-weight: 800;
            color: var(--text-primary);
            line-height: 1.25;
        }

        .op-policy-pill {
            display: inline-block;
            font-size: 0.68rem;
            font-weight: 700;
            padding: 2px 8px;
            border-radius: 999px;
            background: var(--bg-elevated);
            color: var(--text-secondary);
        }

        .op-policy-pill[data-policy="mobile-first"] {
            background: var(--tone-ok-bg);
            color: var(--tone-ok-fg);
        }

        .op-policy-pill[data-policy="mobile-friendly"] {
            background: var(--tone-info-bg);
            color: var(--tone-info-fg);
        }

        .op-policy-pill[data-policy="desktop-only"] {
            background: var(--tone-warn-bg);
            color: var(--tone-warn-fg);
        }

        .op-info-close {
            width: 28px;
            height: 28px;
            border-radius: 8px;
            border: 1px solid var(--border-color);
            background: var(--bg-elevated);
            color: var(--text-secondary);
            display: grid;
            place-items: center;
            cursor: pointer;
            flex-shrink: 0;
        }

        .op-info-close .material-icons-outlined {
            font-size: 16px;
        }

        .op-info-summary {
            margin: 0;
            font-size: 0.82rem;
            line-height: 1.48;
            color: var(--text-secondary);
        }

        .op-info-section {
            display: flex;
            flex-direction: column;
            gap: 6px;
            padding-top: 8px;
            border-top: 1px solid var(--border-color);
        }

        .op-info-sec-title {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            font-size: 0.74rem;
            font-weight: 800;
            text-transform: uppercase;
            letter-spacing: 0.04em;
            color: var(--accent-text);
        }

        .op-info-sec-title .material-icons-outlined {
            font-size: 15px;
        }

        .op-info-steps,
        .op-info-controls {
            margin: 0;
            padding-left: 18px;
            display: flex;
            flex-direction: column;
            gap: 5px;
            font-size: 0.79rem;
            line-height: 1.42;
            color: var(--text-primary);
        }

        .op-info-controls {
            list-style: disc;
        }

        .op-info-controls strong {
            color: var(--text-primary);
        }

        .op-info-example {
            display: flex;
            align-items: flex-start;
            gap: 8px;
            padding: 10px 12px;
            border-radius: 12px;
            background: color-mix(in srgb, var(--primary-500) 11%, var(--bg-card));
            border: 1px solid color-mix(in srgb, var(--primary-500) 35%, var(--border-color));
            font-size: 0.79rem;
            line-height: 1.45;
            color: var(--text-primary);
        }

        .op-info-example .material-icons-outlined {
            font-size: 18px;
            color: var(--accent-text);
            flex-shrink: 0;
            margin-top: 1px;
        }

        .op-info-example p {
            margin: 0;
        }
    `]
})
export class OperationInfoOverlayComponent {
    readonly info = inject(OperationInfoService);

    readonly isMobileSheet = computed(() => {
        if (typeof window === 'undefined') return false;
        return window.innerWidth <= 768;
    });

    readonly position = computed(() => {
        const a = this.info.anchor();
        if (!a || typeof window === 'undefined') return { top: 88, left: 24 };

        const popWidth = Math.min(440, window.innerWidth - 24);
        const estHeight = 420;
        let left = a.left;
        if (left + popWidth > window.innerWidth - 12) {
            left = Math.max(12, window.innerWidth - popWidth - 12);
        }

        let top = a.bottom + 8;
        if (top + estHeight > window.innerHeight - 12 && a.top > estHeight) {
            top = Math.max(12, a.top - estHeight - 8);
        }

        return { top: Math.round(top), left: Math.round(left) };
    });

    @HostListener('document:keydown.escape')
    onEsc(): void {
        if (this.info.isOpen()) {
            this.info.closeNow();
        }
    }

    getPolicyLabel = getMobilePolicyLabel;
}
