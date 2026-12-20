import { Component, HostListener, signal, Injectable } from '@angular/core';
import { CommonModule } from '@angular/common';

@Injectable({ providedIn: 'root' })
export class ConfirmService {
    isOpen = signal(false);
    title = signal('');
    message = signal('');
    confirmText = signal('Onayla');
    cancelText = signal('İptal');
    confirmType = signal<'danger' | 'primary' | 'warning'>('danger');
    private resolveCallback: ((result: boolean) => void) | null = null;

    confirm(options: {
        title: string;
        message: string;
        confirmText?: string;
        cancelText?: string;
        type?: 'danger' | 'primary' | 'warning';
    }): Promise<boolean> {
        this.title.set(options.title);
        this.message.set(options.message);
        this.confirmText.set(options.confirmText || 'Onayla');
        this.cancelText.set(options.cancelText || 'İptal');
        this.confirmType.set(options.type || 'danger');
        this.isOpen.set(true);

        return new Promise<boolean>(resolve => {
            this.resolveCallback = resolve;
        });
    }

    handleResult(result: boolean): void {
        this.isOpen.set(false);
        if (this.resolveCallback) {
            this.resolveCallback(result);
            this.resolveCallback = null;
        }
    }
}

@Component({
    selector: 'app-confirm-dialog',
    standalone: true,
    imports: [CommonModule],
    template: `
    @if (confirmService.isOpen()) {
      <div class="confirm-overlay" (click)="confirmService.handleResult(false)"></div>
      <div class="confirm-dialog" role="dialog" aria-modal="true">
        <div class="confirm-icon" [attr.data-type]="confirmService.confirmType()">
          <span class="material-icons-outlined">
            @switch (confirmService.confirmType()) {
              @case ('danger') { warning_amber }
              @case ('warning') { help_outline }
              @case ('primary') { info }
            }
          </span>
        </div>
        <h3 class="confirm-title">{{ confirmService.title() }}</h3>
        <p class="confirm-message">{{ confirmService.message() }}</p>
        <div class="confirm-actions">
          <button type="button" class="btn btn-secondary confirm-pill" (click)="confirmService.handleResult(false)">
            {{ confirmService.cancelText() }}
          </button>
          <button type="button" class="btn confirm-pill"
            [class.btn-danger]="confirmService.confirmType() === 'danger'"
            [class.btn-primary]="confirmService.confirmType() === 'primary'"
            [class.btn-warning]="confirmService.confirmType() === 'warning'"
            (click)="confirmService.handleResult(true)">
            {{ confirmService.confirmText() }}
          </button>
        </div>
      </div>
    }
  `,
    styles: [`
    .confirm-overlay {
      position: fixed;
      inset: 0;
      background: rgba(6, 9, 14, 0.72);
      backdrop-filter: blur(6px);
      -webkit-backdrop-filter: blur(6px);
      z-index: 10001;
      animation: fadeIn 0.15s ease;
    }

    .confirm-dialog {
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      background: var(--bg-card);
      border: 1px solid var(--border-light);
      border-radius: 26px;
      padding: 28px;
      max-width: 410px;
      width: calc(100% - 32px);
      z-index: 10002;
      text-align: center;
      box-shadow: var(--shadow-xl);
      animation: confirmPop 0.22s cubic-bezier(0.22, 1, 0.36, 1);
    }

    @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
    @keyframes confirmPop {
      from { opacity: 0; transform: translate(-50%, -47%) scale(0.96); }
      to { opacity: 1; transform: translate(-50%, -50%) scale(1); }
    }

    .confirm-icon {
      width: 52px;
      height: 52px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 16px;
    }

    .confirm-icon[data-type="danger"]  { background: var(--cat-red); color: #ffffff; box-shadow: 0 8px 22px rgba(197, 80, 80, 0.35); }
    .confirm-icon[data-type="warning"] { background: var(--cat-orange); color: #ffffff; box-shadow: 0 8px 22px rgba(220, 111, 49, 0.35); }
    .confirm-icon[data-type="primary"] { background: var(--cat-lime); color: #0b0f17; box-shadow: 0 8px 22px rgba(185, 255, 102, 0.3); }

    .confirm-icon .material-icons-outlined { font-size: 24px; }

    .confirm-title {
      font-size: 1.15rem;
      font-weight: 700;
      margin-bottom: 8px;
      color: var(--text-primary);
    }

    .confirm-message {
      font-size: 0.875rem;
      color: var(--text-secondary);
      margin-bottom: 24px;
      line-height: 1.55;
    }

    .confirm-actions {
      display: flex;
      gap: 10px;
      justify-content: center;
    }

    .confirm-pill {
      min-width: 112px;
      border-radius: 9999px;
      padding: 10px 20px;
    }

    .btn-danger {
      background: var(--cat-red);
      color: #ffffff;
    }
    .btn-danger:hover {
      filter: brightness(1.08);
    }
    .btn-warning {
      background: var(--cat-orange);
      color: #ffffff;
    }
    .btn-warning:hover {
      filter: brightness(1.08);
    }
  `]
})
export class ConfirmDialogComponent {
    constructor(public confirmService: ConfirmService) { }

    @HostListener('window:keydown.escape')
    onEscape(): void {
        if (this.confirmService.isOpen()) {
            this.confirmService.handleResult(false);
        }
    }
}
