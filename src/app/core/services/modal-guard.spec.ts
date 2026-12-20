import { TestBed } from '@angular/core/testing';
import { ModalGuardService } from './modal-guard.service';

describe('ModalGuardService (Arka Plan Kilidi & Aksiyon Buton Parıltısı)', () => {
  let service: ModalGuardService;

  beforeEach(() => {
    document.body.innerHTML = '';
    document.body.className = '';
    document.documentElement.className = '';
    TestBed.configureTestingModule({});
    service = TestBed.inject(ModalGuardService);
    service.init();
  });

  afterEach(() => {
    service.destroy();
    document.body.innerHTML = '';
  });

  it('pop-up (Ctrl+K veya modal) açıldığında arka plan kaydırmasını kilitler ve kapanınca açar', () => {
    expect(document.body.classList.contains('multifo-modal-open')).toBe(false);

    const overlay = document.createElement('div');
    overlay.className = 'cmd-overlay';
    overlay.innerHTML = `<div class="cmd-dialog"><button class="cmd-esc">ESC</button></div>`;
    document.body.appendChild(overlay);
    service.syncScrollLock();

    expect(document.body.classList.contains('multifo-modal-open')).toBe(true);
    expect(service.findActiveModal()?.dialog.classList.contains('cmd-dialog')).toBe(true);

    overlay.remove();
    service.syncScrollLock();
    expect(document.body.classList.contains('multifo-modal-open')).toBe(false);
  });

  it('fare pop-up dışındayken wheel kaydırmasını engeller (arka plan hareket etmez)', () => {
    const bg = document.createElement('div');
    bg.id = 'bg-area';
    const overlay = document.createElement('div');
    overlay.className = 'cmd-overlay';
    overlay.innerHTML = `<div class="cmd-dialog"><button class="cmd-esc">ESC</button></div>`;
    document.body.appendChild(bg);
    document.body.appendChild(overlay);
    service.syncScrollLock();

    const wheelEv = new WheelEvent('wheel', { deltaY: 120, cancelable: true, bubbles: true });
    overlay.dispatchEvent(wheelEv);
    expect(wheelEv.defaultPrevented).toBe(true);
  });

  it('alakasız alana (pop-up dışına) tıklandığında tıklamayı durdurur ve İptal/Ekle/Sil butonlarını hafifçe vurgular', () => {
    let backdropClicked = false;
    const overlay = document.createElement('div');
    overlay.className = 'overlay';
    overlay.addEventListener('click', () => { backdropClicked = true; });

    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.innerHTML = `
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary">İptal</button>
        <button type="button" class="btn btn-primary">Ekle</button>
      </div>
    `;
    document.body.appendChild(overlay);
    document.body.appendChild(modal);
    service.syncScrollLock();

    const clickEv = new MouseEvent('click', { bubbles: true, cancelable: true });
    overlay.dispatchEvent(clickEv);

    expect(clickEv.defaultPrevented).toBe(true);
    expect(backdropClicked).toBe(false);

    const buttons = modal.querySelectorAll('button');
    expect(buttons[0].classList.contains('multifo-action-hint')).toBe(true);
    expect(buttons[1].classList.contains('multifo-action-hint')).toBe(true);
  });
});
