import { Component, HostListener, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { CopilotActionLink, CopilotMessage, ErpCopilotService } from '../../../core/services/erp-copilot.service';

@Component({
    selector: 'app-ai-copilot',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    @if (copilot.isOpen()) {
      <div class="cop-backdrop" (click)="copilot.close()"></div>
      <aside class="cop-drawer" role="dialog" aria-label="Multifo AI ERP Asistanı">
        <div class="cop-head">
          <div class="cop-title-row">
            <div class="cop-orb">
              <span class="material-icons-outlined">auto_awesome</span>
            </div>
            <div>
              <h2>Multifo AI Copilot</h2>
              <p>Tüm ERP modüllerinden canlı analiz · <kbd>Ctrl+I</kbd></p>
            </div>
          </div>
          <div class="cop-head-actions">
            <button type="button" class="cop-icon-btn" title="Sohbeti Temizle" (click)="clearHistory()">
              <span class="material-icons-outlined">delete_sweep</span>
            </button>
            <button type="button" class="cop-icon-btn" title="Kapat (Esc)" (click)="copilot.close()">
              <span class="material-icons-outlined">close</span>
            </button>
          </div>
        </div>

        <div class="cop-prompts">
          <span class="cop-prompts-lbl">Bu ekran için akıllı sorular:</span>
          <div class="cop-chips">
            @for (prompt of contextualPrompts(); track prompt) {
              <button type="button" class="cop-chip" (click)="sendQuery(prompt)">{{ prompt }}</button>
            }
          </div>
        </div>

        <div class="cop-stream">
          @for (m of messages(); track m.id) {
            @if (m.sender === 'user') {
              <div class="cop-msg cop-msg--user">
                <div class="cop-bubble-user">{{ m.text }}</div>
                <small>{{ m.timestamp }}</small>
              </div>
            } @else if (m.reply; as r) {
              <div class="cop-msg cop-msg--ai">
                <div class="cop-card">
                  <div class="cop-card-head">
                    <span class="material-icons-outlined">insights</span>
                    <strong>{{ r.title }}</strong>
                    <span class="cop-time">{{ r.timestamp }}</span>
                  </div>
                  <p class="cop-summary">{{ r.summary }}</p>

                  @if (r.metrics.length > 0) {
                    <div class="cop-metrics">
                      @for (met of r.metrics; track met.label) {
                        <div class="cop-metric" [attr.data-tone]="met.tone">
                          <span>{{ met.label }}</span>
                          <strong>{{ met.value }}</strong>
                        </div>
                      }
                    </div>
                  }

                  @if (r.bullets.length > 0) {
                    <ul class="cop-bullets">
                      @for (b of r.bullets; track b) {
                        <li>{{ b }}</li>
                      }
                    </ul>
                  }

                  @if (r.actions.length > 0) {
                    <div class="cop-actions">
                      @for (act of r.actions; track act.label) {
                        <button type="button" class="cop-act-btn" (click)="navigateAction(act)">
                          <span class="material-icons-outlined">{{ act.icon }}</span>
                          <span>{{ act.label }}</span>
                        </button>
                      }
                    </div>
                  }
                </div>
              </div>
            }
          }

          @if (isThinking()) {
            <div class="cop-thinking">
              <span class="material-icons-outlined cop-spin">sync</span>
              <span>ERP verileri analiz ediliyor...</span>
            </div>
          }
        </div>

        <form class="cop-input-bar" (ngSubmit)="submitInput()">
          <input
            type="text"
            class="cop-input"
            [(ngModel)]="queryInput"
            name="copilotQuery"
            placeholder="Örn: Kritik stokta ne var? Vadesi geçen alacaklar?"
            autocomplete="off" />
          <button type="submit" class="cop-send-btn" [disabled]="isThinking() || !queryInput.trim()">
            <span class="material-icons-outlined">send</span>
          </button>
        </form>
      </aside>
    }
    `,
    styles: [`
      .cop-backdrop {
        position: fixed; inset: 0; background: rgba(6, 9, 15, 0.58);
        backdrop-filter: blur(4px); z-index: 1200;
      }
      .cop-drawer {
        position: fixed; top: 12px; right: 12px; bottom: 12px; width: min(460px, calc(100vw - 24px));
        background: var(--bg-card); border: 1px solid rgba(185, 255, 102, 0.28);
        border-radius: 26px; box-shadow: 0 24px 64px rgba(0, 0, 0, 0.55);
        z-index: 1210; display: flex; flex-direction: column; overflow: hidden;
      }
      .cop-head {
        padding: 16px 18px; border-bottom: 1px solid var(--border-color);
        display: flex; justify-content: space-between; align-items: center; gap: 10px;
        background: linear-gradient(135deg, rgba(185,255,102,0.08), rgba(69,155,190,0.05));
      }
      .cop-title-row { display: flex; align-items: center; gap: 12px; }
      .cop-orb {
        width: 38px; height: 38px; border-radius: 14px;
        background: var(--cat-lime); color: #0b0f17;
        display: grid; place-items: center; box-shadow: 0 0 20px rgba(185, 255, 102, 0.35);
      }
      .cop-head h2 { font-size: 1.02rem; font-weight: 700; margin: 0; color: var(--text-primary); }
      .cop-head p { font-size: 0.72rem; color: var(--text-muted); margin: 2px 0 0; }
      .cop-head kbd {
        background: var(--bg-elevated); border: 1px solid var(--border-color);
        border-radius: 5px; padding: 1px 5px; font-size: 0.68rem; color: var(--primary-400);
      }
      .cop-head-actions { display: flex; gap: 6px; }
      .cop-icon-btn {
        width: 34px; height: 34px; border-radius: 50%; background: var(--bg-elevated);
        border: 1px solid var(--border-color); color: var(--text-secondary);
        display: grid; place-items: center; cursor: pointer;
      }
      .cop-icon-btn:hover { color: var(--text-primary); border-color: var(--cat-lime); }
      .cop-prompts {
        padding: 12px 16px; border-bottom: 1px solid var(--border-color);
        display: flex; flex-direction: column; gap: 8px; background: var(--bg-elevated);
      }
      .cop-prompts-lbl { font-size: 0.7rem; font-weight: 600; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.05em; }
      .cop-chips { display: flex; flex-wrap: wrap; gap: 6px; }
      .cop-chip {
        padding: 5px 10px; border-radius: 999px; font-size: 0.74rem; font-weight: 500;
        background: var(--bg-card); border: 1px solid var(--border-color);
        color: var(--text-secondary); cursor: pointer; transition: all 140ms ease;
      }
      .cop-chip:hover { border-color: var(--cat-lime); color: var(--primary-400); }
      .cop-stream {
        flex: 1; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 14px;
      }
      .cop-msg--user { align-self: flex-end; display: flex; flex-direction: column; align-items: flex-end; gap: 4px; max-width: 85%; }
      .cop-bubble-user {
        background: var(--cat-lime); color: #0b0f17; font-weight: 600; font-size: 0.84rem;
        padding: 9px 14px; border-radius: 18px 18px 4px 18px;
      }
      .cop-msg--user small { font-size: 0.68rem; color: var(--text-muted); }
      .cop-card {
        background: var(--bg-elevated); border: 1px solid var(--border-color);
        border-radius: 20px; padding: 14px 15px; display: flex; flex-direction: column; gap: 10px;
      }
      .cop-card-head { display: flex; align-items: center; gap: 8px; }
      .cop-card-head .material-icons-outlined { font-size: 18px; color: var(--primary-400); }
      .cop-card-head strong { font-size: 0.88rem; color: var(--text-primary); flex: 1; }
      .cop-time { font-size: 0.68rem; color: var(--text-muted); }
      .cop-summary { font-size: 0.8rem; line-height: 1.45; color: var(--text-secondary); margin: 0; }
      .cop-metrics { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
      .cop-metric {
        background: var(--bg-card); border: 1px solid var(--border-color);
        border-left: 3px solid var(--cat-lime); border-radius: 12px; padding: 8px 10px;
        display: flex; flex-direction: column; gap: 2px;
      }
      .cop-metric[data-tone="red"] { border-left-color: var(--cat-red); }
      .cop-metric[data-tone="orange"] { border-left-color: var(--cat-orange); }
      .cop-metric[data-tone="green"] { border-left-color: var(--cat-green); }
      .cop-metric[data-tone="cyan"] { border-left-color: var(--cat-cyan); }
      .cop-metric span { font-size: 0.68rem; color: var(--text-muted); }
      .cop-metric strong { font-size: 0.92rem; color: var(--text-primary); }
      .cop-bullets { margin: 0; padding-left: 16px; display: flex; flex-direction: column; gap: 5px; font-size: 0.77rem; color: var(--text-secondary); }
      .cop-actions { display: flex; flex-wrap: wrap; gap: 6px; padding-top: 4px; }
      .cop-act-btn {
        display: inline-flex; align-items: center; gap: 5px;
        padding: 6px 11px; border-radius: 999px; font-size: 0.74rem; font-weight: 600;
        background: rgba(185, 255, 102, 0.12); border: 1px solid rgba(185, 255, 102, 0.35);
        color: var(--primary-400); cursor: pointer;
      }
      .cop-act-btn:hover { background: var(--cat-lime); color: #0b0f17; }
      .cop-act-btn .material-icons-outlined { font-size: 15px; }
      .cop-thinking { display: flex; align-items: center; gap: 8px; font-size: 0.8rem; color: var(--primary-400); padding: 6px; }
      .cop-spin { animation: copSpin 1s linear infinite; }
      @keyframes copSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      .cop-input-bar {
        padding: 12px 14px; border-top: 1px solid var(--border-color);
        display: flex; gap: 8px; background: var(--bg-card);
      }
      .cop-input {
        flex: 1; background: var(--bg-elevated); border: 1px solid var(--border-color);
        border-radius: 999px; padding: 9px 14px; font-size: 0.84rem; color: var(--text-primary);
      }
      .cop-input:focus { outline: none; border-color: var(--cat-lime); }
      .cop-send-btn {
        width: 40px; height: 40px; border-radius: 50%; border: none;
        background: var(--cat-lime); color: #0b0f17; display: grid; place-items: center; cursor: pointer;
      }
      .cop-send-btn:disabled { opacity: 0.45; cursor: not-allowed; }
    `]
})
export class AiCopilotComponent {
    readonly copilot = inject(ErpCopilotService);
    private router = inject(Router);

    queryInput = '';
    isThinking = signal(false);
    messages = signal<CopilotMessage[]>([]);

    constructor() {
        effect(() => {
            if (this.copilot.isOpen()) {
                const pending = this.copilot.pendingPrompt();
                if (pending) {
                    this.copilot.pendingPrompt.set(null);
                    this.sendQuery(pending);
                } else if (this.messages().length === 0) {
                    this.sendQuery('Bugünün genel KOBİ yönetici özetini çıkar');
                }
            }
        });
    }

    contextualPrompts(): string[] {
        return this.copilot.getContextualPrompts(this.router.url);
    }

    @HostListener('document:keydown', ['$event'])
    onKeydown(event: KeyboardEvent): void {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'i') {
            event.preventDefault();
            this.copilot.toggle();
        } else if (event.key === 'Escape' && this.copilot.isOpen()) {
            this.copilot.close();
        }
    }

    submitInput(): void {
        const q = this.queryInput.trim();
        if (!q || this.isThinking()) return;
        this.queryInput = '';
        this.sendQuery(q);
    }

    sendQuery(query: string): void {
        const now = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
        this.messages.update(list => [...list, { id: `u-${Date.now()}`, sender: 'user', text: query, timestamp: now }]);
        this.isThinking.set(true);
        this.copilot.ask(query).subscribe({
            next: reply => {
                this.messages.update(list => [...list, { id: reply.id, sender: 'assistant', reply, timestamp: reply.timestamp }]);
                this.isThinking.set(false);
            },
            error: () => {
                this.isThinking.set(false);
            }
        });
    }

    navigateAction(act: CopilotActionLink): void {
        this.copilot.close();
        this.router.navigate([act.route], { queryParams: act.queryParams });
    }

    clearHistory(): void {
        this.messages.set([]);
    }
}
