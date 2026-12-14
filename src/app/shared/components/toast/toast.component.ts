import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ToastService } from '../../../core/services/toast.service';

@Component({
    selector: 'app-toast',
    standalone: true,
    imports: [CommonModule],
    template: `
    <div class="toast-container" role="status" aria-live="polite">
      @for (toast of toastService.toasts(); track toast.id) {
        <div class="toast" [attr.data-type]="toast.type" (click)="toastService.dismiss(toast.id)">
          <div class="toast-icon">
            <span class="material-icons-outlined">
              @switch (toast.type) {
                @case ('success') { check }
                @case ('error') { priority_high }
                @case ('warning') { warning_amber }
                @case ('info') { info_outline }
              }
            </span>
          </div>
          <div class="toast-content">
            <div class="toast-title">{{ toast.title }}</div>
            @if (toast.message) {
              <div class="toast-message">{{ toast.message }}</div>
            }
          </div>
          <button type="button" class="toast-close" aria-label="Kapat" (click)="$event.stopPropagation(); toastService.dismiss(toast.id)">
            <span class="material-icons-outlined">close</span>
          </button>
        </div>
      }
    </div>
  `,
    styles: [`
    .toast-container {
      position: fixed;
      top: calc(var(--header-height) + 14px);
      right: 20px;
      z-index: 10000;
      display: flex;
      flex-direction: column;
      gap: 10px;
      max-width: 390px;
      width: 100%;
      pointer-events: none;
    }

    .toast {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 14px;
      background: rgba(20, 25, 38, 0.92);
      border: 1.5px solid var(--border-light);
      border-radius: 20px;
      box-shadow: 0 14px 36px rgba(0, 0, 0, 0.45);
      animation: toastPopIn 0.26s cubic-bezier(0.22, 1, 0.36, 1) forwards;
      cursor: pointer;
      pointer-events: auto;
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      transition: transform var(--transition-fast), box-shadow var(--transition-fast);
    }

    .toast:hover {
      transform: translateY(-2px);
      box-shadow: 0 18px 40px rgba(0, 0, 0, 0.52);
    }

    :host-context(html.light-mode) .toast {
      background: rgba(255, 255, 255, 0.96);
      box-shadow: 0 12px 30px rgba(16, 21, 34, 0.14);
    }

    @keyframes toastPopIn {
      from { transform: translateX(24px) scale(0.96); opacity: 0; }
      to { transform: translateX(0) scale(1); opacity: 1; }
    }

    /* Color-ringed category borders matching reference system */
    .toast[data-type="success"] { border-color: rgba(185, 255, 102, 0.45); }
    .toast[data-type="error"]   { border-color: rgba(197, 80, 80, 0.55); }
    .toast[data-type="warning"] { border-color: rgba(220, 111, 49, 0.55); }
    .toast[data-type="info"]    { border-color: rgba(69, 155, 190, 0.55); }

    .toast-icon {
      flex-shrink: 0;
      width: 34px;
      height: 34px;
      border-radius: 999px;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .toast[data-type="success"] .toast-icon {
      background: var(--cat-lime);
      color: #0b0f17;
      box-shadow: 0 4px 14px rgba(185, 255, 102, 0.3);
    }
    .toast[data-type="error"] .toast-icon {
      background: var(--cat-red);
      color: #ffffff;
      box-shadow: 0 4px 14px rgba(197, 80, 80, 0.35);
    }
    .toast[data-type="warning"] .toast-icon {
      background: var(--cat-orange);
      color: #ffffff;
      box-shadow: 0 4px 14px rgba(220, 111, 49, 0.35);
    }
    .toast[data-type="info"] .toast-icon {
      background: var(--cat-cyan);
      color: #ffffff;
      box-shadow: 0 4px 14px rgba(69, 155, 190, 0.35);
    }

    .toast-icon .material-icons-outlined { font-size: 18px; font-weight: 700; }

    .toast-content { flex: 1; min-width: 0; }
    .toast-title {
      font-size: 0.84rem;
      font-weight: 600;
      color: var(--text-primary);
      line-height: 1.3;
    }
    .toast-message {
      font-size: 0.76rem;
      color: var(--text-secondary);
      margin-top: 2px;
      line-height: 1.4;
    }

    .toast-close {
      flex-shrink: 0;
      width: 28px;
      height: 28px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 999px;
      background: var(--bg-elevated);
      color: var(--text-muted);
      transition: all var(--transition-fast);
    }

    .toast-close:hover {
      background: var(--bg-hover);
      color: var(--text-primary);
    }

    .toast-close .material-icons-outlined { font-size: 16px; }

    @media (max-width: 480px) {
      .toast-container {
        left: 14px;
        right: 14px;
        max-width: none;
      }
    }
  `]
})
export class ToastComponent {
    constructor(public toastService: ToastService) { }
}
