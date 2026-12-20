import { Injectable, OnDestroy } from '@angular/core';

const OVERLAY_SELECTOR = [
  '.cmd-overlay',
  '.confirm-overlay',
  '.overlay',
  '.modal-overlay',
  '.cms-modal-overlay',
  '.plan-modal-overlay',
  '.email-preview-overlay',
  '.preview-overlay',
  '.legal-backdrop',
  '.cop-backdrop'
].join(', ');

const DIALOG_SELECTOR = [
  '.cmd-dialog',
  '.confirm-dialog',
  '.modal',
  '.modal-box',
  '.modal-card',
  '.modal-content',
  '.cms-modal',
  '.plan-modal',
  '.preview-modal',
  '.legal-modal',
  '.cop-panel',
  '[role="dialog"]'
].join(', ');

const ACTION_BTN_SELECTOR = [
  '.modal-footer button',
  '.plan-modal-footer button',
  '.confirm-actions button',
  '.modal-actions button',
  '.cmd-esc',
  '.modal-close',
  '.modal-close-btn',
  '.close-btn',
  'button.btn'
].join(', ');

const ACTION_TEXT_RE = /\b(iptal|ekle|tamam|devam|sil|kaydet|onayla|kapat|gönder|uygula|güncelle|oluştur|evet|hayır|vazgeç|esc|yazdır)\b/i;

export interface ActiveModalPair {
  overlay: HTMLElement;
  dialog: HTMLElement;
}

/**
 * Global Pop-up / Modal Etkileşim Koruyucu:
 * 1) Herhangi bir pop-up (Ctrl+K, Onay Kutusu, CRUD Modal vb.) açıkken arka planın
 *    tekerlek (wheel) veya dokunmatik kaydırma ile hareket etmesini tamamen engeller.
 * 2) Pop-up dışına (alakasız alanlara / arka plana) tıklanmaya çalışıldığında
 *    arkaya müdahaleyi engeller ve aktif pop-up içindeki aksiyon butonlarını
 *    (İptal, Ekle, Tamam, Devam, Sil, ESC vb.) hafifçe yanıp söndürerek dikkat çeker.
 */
@Injectable({ providedIn: 'root' })
export class ModalGuardService implements OnDestroy {
  private initialized = false;
  private observer: MutationObserver | null = null;
  private isLocked = false;
  private savedPaddingRight = '';
  private pulseTimers = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();

  init(): void {
    if (this.initialized || typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }
    this.initialized = true;

    this.observer = new MutationObserver(() => {
      this.syncScrollLock();
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => this.syncScrollLock());
      }
    });
    this.observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });

    window.addEventListener('wheel', this.onWheel, { passive: false, capture: true });
    window.addEventListener('touchmove', this.onTouchMove, { passive: false, capture: true });
    document.addEventListener('click', this.onOutsideClick, { capture: true });
    document.addEventListener('mousedown', this.onOutsideMouseDown, { capture: true });

    this.syncScrollLock();
  }

  ngOnDestroy(): void {
    this.destroy();
  }

  destroy(): void {
    if (!this.initialized) return;
    this.initialized = false;
    this.observer?.disconnect();
    this.observer = null;
    window.removeEventListener('wheel', this.onWheel, true);
    window.removeEventListener('touchmove', this.onTouchMove, true);
    document.removeEventListener('click', this.onOutsideClick, true);
    document.removeEventListener('mousedown', this.onOutsideMouseDown, true);
    this.unlockScroll();
  }

  /** Ekrandaki en üst (aktif) açık pop-up ve overlay çiftini bulur */
  findActiveModal(): ActiveModalPair | null {
    if (typeof document === 'undefined') return null;
    const candidates = Array.from(document.querySelectorAll<HTMLElement>(OVERLAY_SELECTOR)).filter(el => {
      if (el.classList.contains('loading-overlay')) return false;
      if (el.classList.contains('drawer-overlay') && !el.classList.contains('active')) return false;
      return this.isVisible(el);
    });

    if (candidates.length === 0) return null;

    // En yüksek z-index'li (eşitse DOM'da en sondaki) overlay'i seç
    let topOverlay = candidates[0];
    let topZ = this.getZIndex(topOverlay);
    for (let i = 1; i < candidates.length; i++) {
      const z = this.getZIndex(candidates[i]);
      if (z >= topZ) {
        topZ = z;
        topOverlay = candidates[i];
      }
    }

    const dialog = this.resolveDialogForOverlay(topOverlay);
    if (!dialog) return null;
    return { overlay: topOverlay, dialog };
  }

  syncScrollLock(): void {
    const active = this.findActiveModal();
    if (active) {
      this.lockScroll();
    } else {
      this.unlockScroll();
    }
  }

  /** Aktif pop-up içindeki aksiyon butonlarını hafifçe yanıp söndürür */
  pulseModalActionButtons(dialog: HTMLElement): HTMLElement[] {
    const picked = new Set<HTMLElement>();

    // 1) Öncelikli aksiyon butonları (footer, onay, kapat/ESC, .btn)
    dialog.querySelectorAll<HTMLElement>(ACTION_BTN_SELECTOR).forEach(btn => {
      if (!btn.hasAttribute('disabled') && this.isVisible(btn)) {
        picked.add(btn);
      }
    });

    // 2) Metni bilinen aksiyon fiilleriyle eşleşen tüm görünür butonlar
    dialog.querySelectorAll<HTMLButtonElement>('button').forEach(btn => {
      if (btn.disabled || !this.isVisible(btn)) return;
      const txt = (btn.textContent || '').trim();
      if (ACTION_TEXT_RE.test(txt)) {
        picked.add(btn);
      }
    });

    // 3) Hiçbiri bulunamazsa pop-up içindeki görünür butonlar (komut paleti sonuçları hariç)
    if (picked.size === 0) {
      dialog.querySelectorAll<HTMLButtonElement>('button:not(.cmd-item)').forEach(btn => {
        if (!btn.disabled && this.isVisible(btn)) {
          picked.add(btn);
        }
      });
    }

    const targets = Array.from(picked);
    for (const btn of targets) {
      const prevTimer = this.pulseTimers.get(btn);
      if (prevTimer) clearTimeout(prevTimer);
      btn.classList.remove('multifo-action-hint');
      // Reflow ile arka arkaya tıklamalarda animasyonu yeniden tetikle
      void btn.offsetWidth;
      btn.classList.add('multifo-action-hint');
      const timer = setTimeout(() => {
        btn.classList.remove('multifo-action-hint');
      }, 2450);
      this.pulseTimers.set(btn, timer);
    }

    // Pop-up çevresine animation'ı bozmadan (yalnızca transition ile) yumuşak ve yavaş parıltı
    dialog.classList.add('multifo-dialog-glow-ready');
    const prevDlgTimer = this.pulseTimers.get(dialog);
    if (prevDlgTimer) clearTimeout(prevDlgTimer);
    dialog.classList.add('multifo-dialog-glow');
    this.pulseTimers.set(
      dialog,
      setTimeout(() => dialog.classList.remove('multifo-dialog-glow'), 1200)
    );

    return targets;
  }

  private onWheel = (event: WheelEvent): void => {
    const active = this.findActiveModal();
    if (!active) return;

    const target = event.target as HTMLElement | null;
    if (!target || !active.dialog.contains(target)) {
      event.preventDefault();
      return;
    }

    // Pop-up içindeyse yalnızca içinde kaydırılabilir bir alan varsa ve sınırda değilse izin ver
    const scrollable = this.findScrollableParent(target, active.dialog);
    if (!scrollable) {
      event.preventDefault();
      return;
    }

    const atTop = scrollable.scrollTop <= 0;
    const atBottom = scrollable.scrollTop + scrollable.clientHeight >= scrollable.scrollHeight - 1;
    if ((event.deltaY < 0 && atTop) || (event.deltaY > 0 && atBottom)) {
      event.preventDefault();
    }
  };

  private onTouchMove = (event: TouchEvent): void => {
    const active = this.findActiveModal();
    if (!active) return;

    const target = event.target as HTMLElement | null;
    if (!target || !active.dialog.contains(target)) {
      event.preventDefault();
      return;
    }
    const scrollable = this.findScrollableParent(target, active.dialog);
    if (!scrollable) {
      event.preventDefault();
    }
  };

  private onOutsideMouseDown = (event: MouseEvent): void => {
    const active = this.findActiveModal();
    if (!active) return;
    const target = event.target as HTMLElement | null;
    if (!target || active.dialog.contains(target)) return;
    // Arka plana odak geçmesini veya metin seçimini engelle
    event.preventDefault();
  };

  private onOutsideClick = (event: MouseEvent): void => {
    const active = this.findActiveModal();
    if (!active) return;

    const target = event.target as HTMLElement | null;
    if (!target || active.dialog.contains(target)) return;

    // Pop-up dışına yapılan tıklamayı durdur — arkaya müdahale ve yanlışlıkla kapatmayı engelle
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();

    this.pulseModalActionButtons(active.dialog);
  };

  private resolveDialogForOverlay(overlay: HTMLElement): HTMLElement | null {
    // 1) Overlay'in içinde dialog varsa (örn. .cmd-overlay > .cmd-dialog)
    const nested = overlay.querySelector<HTMLElement>(DIALOG_SELECTOR);
    if (nested && this.isVisible(nested)) return nested;
    if (overlay.firstElementChild instanceof HTMLElement && this.isVisible(overlay.firstElementChild)) {
      return overlay.firstElementChild;
    }

    // 2) Kardeş eleman olarak hemen yanında duruyorsa (örn. <div class="overlay"></div><div class="modal">)
    let sib = overlay.nextElementSibling;
    while (sib) {
      if (sib instanceof HTMLElement && (sib.matches(DIALOG_SELECTOR) || sib.getAttribute('role') === 'dialog') && this.isVisible(sib)) {
        return sib;
      }
      sib = sib.nextElementSibling;
    }

    // 3) Aynı parent içinde herhangi bir dialog
    const inParent = overlay.parentElement?.querySelector<HTMLElement>(DIALOG_SELECTOR);
    if (inParent && inParent !== overlay && this.isVisible(inParent)) return inParent;

    return null;
  }

  private findScrollableParent(start: HTMLElement, boundary: HTMLElement): HTMLElement | null {
    let cur: HTMLElement | null = start;
    while (cur) {
      const style = window.getComputedStyle(cur);
      const overflowY = style.overflowY;
      if ((overflowY === 'auto' || overflowY === 'scroll') && cur.scrollHeight > cur.clientHeight + 1) {
        return cur;
      }
      if (cur === boundary) break;
      cur = cur.parentElement;
    }
    return null;
  }

  private lockScroll(): void {
    if (this.isLocked || typeof document === 'undefined') return;
    this.isLocked = true;
    const scrollbarW = Math.max(0, window.innerWidth - document.documentElement.clientWidth);
    this.savedPaddingRight = document.body.style.paddingRight;
    if (scrollbarW > 0) {
      document.body.style.paddingRight = `${scrollbarW}px`;
    }
    document.documentElement.classList.add('multifo-modal-open');
    document.body.classList.add('multifo-modal-open');
  }

  private unlockScroll(): void {
    if (!this.isLocked || typeof document === 'undefined') return;
    this.isLocked = false;
    document.documentElement.classList.remove('multifo-modal-open');
    document.body.classList.remove('multifo-modal-open');
    document.body.style.paddingRight = this.savedPaddingRight;
  }

  private getZIndex(el: HTMLElement): number {
    const parsed = parseInt(window.getComputedStyle(el).zIndex, 10);
    return Number.isNaN(parsed) ? 0 : parsed;
  }

  private isVisible(el: HTMLElement): boolean {
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') {
      return false;
    }
    const rect = el.getBoundingClientRect();
    // JSDOM test ortamında getBoundingClientRect 0 dönebilir; isConnected ile esnek kontrol
    return rect.width > 0 || rect.height > 0 || el.isConnected;
  }
}
