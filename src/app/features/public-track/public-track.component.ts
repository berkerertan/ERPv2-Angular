import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { PublicTrackRecord, SectorInnovationsService } from '../../core/services/sector-innovations.service';

@Component({
  selector: 'app-public-track',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  template: `
    <div class="track-page">
      <div class="track-shell">
        <header class="track-top">
          <a routerLink="/" class="track-brand">
            <span class="brand-dot"></span>
            <strong>Multifo</strong>
            <span class="brand-sub">Canlı Müşteri Takip Portalı</span>
          </a>
          <div class="track-top-actions">
            <a routerLink="/sector-studio" class="track-link-btn">
              <span class="material-icons-outlined">hub</span>
              Sektör Stüdyosuna Dön
            </a>
          </div>
        </header>

        <section class="track-search-card">
          <div class="track-search-head">
            <span class="track-badge"><span class="material-icons-outlined">qr_code_2</span> 7/24 Self-Servis QR Takip</span>
            <h1>Servis, Araç, Kargo veya Randevu Durumu Sorgula</h1>
            <p>İşletmenizden aldığınız takip kodunu girin; telefon açmadan cihazınızın, aracınızın veya siparişinizin anlık aşamasını görün.</p>
          </div>

          <form class="track-form" (ngSubmit)="search()">
            <span class="material-icons-outlined search-ic">search</span>
            <input
              type="text"
              [(ngModel)]="queryInput"
              name="trackCode"
              placeholder="Örn: SRV-8821, OTO-34ABC192, TY-9481203"
              autocomplete="off" />
            <button type="submit" class="btn-track-lime">Sorgula</button>
          </form>

          <div class="sample-pills">
            <span class="sample-lbl">Hızlı Örnekler:</span>
            @for (s of sampleCodes; track s.code) {
              <button type="button" class="sample-pill" [class.active]="activeCode() === s.code" (click)="selectSample(s.code)">
                <strong>{{ s.code }}</strong>
                <span>{{ s.label }}</span>
              </button>
            }
          </div>
        </section>

        @if (record(); as rec) {
          <section class="track-result-card">
            <div class="res-head">
              <div>
                <div class="res-meta">
                  <span class="code-chip">{{ rec.code }}</span>
                  <span class="sector-chip">{{ rec.sectorLabel }}</span>
                </div>
                <h2>{{ rec.title }}</h2>
                <p class="res-customer">Müşteri / Kayıt: <strong>{{ rec.customer }}</strong> · Son Güncelleme: {{ rec.updatedAt }}</p>
              </div>
              <div class="eta-box">
                <span class="eta-lbl">Tahmini Teslim / Durum</span>
                <strong>{{ rec.eta }}</strong>
              </div>
            </div>

            <div class="progress-wrap">
              <div class="progress-head">
                <span class="status-live"><span class="live-dot"></span> {{ rec.status }}</span>
                <strong>%{{ rec.progressPct }}</strong>
              </div>
              <div class="progress-bar">
                <div class="progress-fill" [style.width.%]="rec.progressPct"></div>
              </div>
            </div>

            <div class="steps-timeline">
              @for (st of rec.steps; track st.label; let idx = $index) {
                <div class="tl-step" [class.done]="st.done" [class.active]="st.active">
                  <div class="tl-node">
                    <span class="material-icons-outlined">
                      {{ st.done ? 'check' : st.active ? 'autorenew' : 'radio_button_unchecked' }}
                    </span>
                  </div>
                  <div class="tl-body">
                    <span class="tl-idx">Adım {{ idx + 1 }}</span>
                    <strong>{{ st.label }}</strong>
                  </div>
                </div>
              }
            </div>

            <div class="notes-box">
              <span class="material-icons-outlined">info</span>
              <div>
                <strong>İşletme Notu</strong>
                <p>{{ rec.notes }}</p>
              </div>
            </div>
          </section>
        } @else if (activeCode()) {
          <section class="track-empty-card">
            <span class="material-icons-outlined">search_off</span>
            <h3>"{{ activeCode() }}" kodu ile kayıt bulunamadı</h3>
            <p>Kodu kontrol edin veya yukarıdaki örnek kodlardan birine tıklayarak canlı takip deneyimini inceleyin.</p>
          </section>
        }
      </div>
    </div>
  `,
  styles: [`
    .track-page {
      min-height: 100vh;
      background: radial-gradient(circle at 12% 10%, rgba(185, 255, 102, 0.08), transparent 36%),
                  radial-gradient(circle at 88% 85%, rgba(69, 155, 190, 0.09), transparent 40%),
                  #0b0f17;
      color: #f1f5f9;
      padding: 28px 20px 64px;
    }
    .track-shell { max-width: 920px; margin: 0 auto; display: flex; flex-direction: column; gap: 20px; }
    .track-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
    .track-brand { display: inline-flex; align-items: center; gap: 10px; text-decoration: none; color: #fff; font-size: 1.05rem; }
    .brand-dot { width: 14px; height: 14px; border-radius: 5px; background: #B9FF66; box-shadow: 0 0 14px rgba(185,255,102,0.5); }
    .brand-sub { font-size: 0.78rem; color: #94a3b8; border-left: 1px solid rgba(255,255,255,0.12); padding-left: 10px; }
    .track-link-btn {
      display: inline-flex; align-items: center; gap: 6px; padding: 8px 14px; border-radius: 999px;
      background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.12); color: #e2e8f0;
      text-decoration: none; font-size: 0.82rem; font-weight: 600;
    }
    .track-link-btn:hover { border-color: #B9FF66; color: #B9FF66; }
    .track-link-btn .material-icons-outlined { font-size: 16px; }

    .track-search-card, .track-result-card, .track-empty-card {
      background: #131926; border: 1px solid rgba(255,255,255,0.09); border-radius: 22px; padding: 26px;
      box-shadow: 0 18px 40px rgba(0,0,0,0.35);
    }
    .track-badge {
      display: inline-flex; align-items: center; gap: 6px; padding: 5px 12px; border-radius: 999px;
      background: rgba(185,255,102,0.12); color: #B9FF66; border: 1px solid rgba(185,255,102,0.3);
      font-size: 0.76rem; font-weight: 700; margin-bottom: 10px;
    }
    .track-badge .material-icons-outlined { font-size: 15px; }
    .track-search-head h1 { margin: 0 0 6px; font-size: 1.55rem; font-weight: 800; letter-spacing: -0.02em; }
    .track-search-head p { margin: 0 0 18px; color: #94a3b8; font-size: 0.9rem; }

    .track-form {
      display: flex; align-items: center; gap: 10px; padding: 8px 8px 8px 16px;
      background: #0c111b; border: 1.5px solid rgba(255,255,255,0.12); border-radius: 16px;
    }
    .track-form:focus-within { border-color: #B9FF66; }
    .search-ic { color: #64748b; font-size: 20px; }
    .track-form input {
      flex: 1; background: transparent; border: none; color: #fff; font-size: 0.96rem;
      font-weight: 600; outline: none; min-width: 0;
    }
    .btn-track-lime {
      background: #B9FF66; color: #0b0f17; border: none; border-radius: 12px; padding: 11px 22px;
      font-weight: 800; font-size: 0.88rem; cursor: pointer;
    }
    .btn-track-lime:hover { filter: brightness(1.06); }

    .sample-pills { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-top: 14px; }
    .sample-lbl { font-size: 0.76rem; color: #64748b; font-weight: 600; }
    .sample-pill {
      display: inline-flex; align-items: center; gap: 6px; padding: 6px 11px; border-radius: 10px;
      background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.08);
      color: #cbd5e1; font-size: 0.76rem; cursor: pointer;
    }
    .sample-pill strong { color: #B9FF66; }
    .sample-pill.active, .sample-pill:hover { border-color: #B9FF66; background: rgba(185,255,102,0.1); }

    .res-head { display: flex; justify-content: space-between; gap: 16px; flex-wrap: wrap; align-items: flex-start; margin-bottom: 20px; }
    .res-meta { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 8px; }
    .code-chip { padding: 4px 10px; border-radius: 8px; background: #B9FF66; color: #0b0f17; font-weight: 800; font-size: 0.78rem; }
    .sector-chip { padding: 4px 10px; border-radius: 8px; background: rgba(69,155,190,0.16); color: #7dd3fc; font-weight: 700; font-size: 0.76rem; }
    .res-head h2 { margin: 0 0 4px; font-size: 1.25rem; }
    .res-customer { margin: 0; font-size: 0.84rem; color: #94a3b8; }
    .eta-box {
      padding: 12px 16px; border-radius: 14px; background: rgba(185,255,102,0.08);
      border: 1px solid rgba(185,255,102,0.28); text-align: right; min-width: 180px;
    }
    .eta-lbl { display: block; font-size: 0.72rem; color: #94a3b8; margin-bottom: 3px; }
    .eta-box strong { color: #B9FF66; font-size: 0.96rem; }

    .progress-wrap { margin-bottom: 22px; }
    .progress-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; font-size: 0.88rem; }
    .status-live { display: inline-flex; align-items: center; gap: 8px; font-weight: 700; color: #fff; }
    .live-dot { width: 9px; height: 9px; border-radius: 50%; background: #B9FF66; box-shadow: 0 0 10px #B9FF66; }
    .progress-bar { height: 10px; border-radius: 999px; background: rgba(255,255,255,0.08); overflow: hidden; }
    .progress-fill { height: 100%; background: linear-gradient(90deg, #459bbe, #B9FF66); border-radius: 999px; transition: width 0.3s ease; }

    .steps-timeline { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; margin-bottom: 20px; }
    .tl-step {
      padding: 12px; border-radius: 14px; background: rgba(255,255,255,0.03);
      border: 1px solid rgba(255,255,255,0.07); display: flex; flex-direction: column; gap: 8px;
    }
    .tl-step.done { border-color: rgba(185,255,102,0.35); background: rgba(185,255,102,0.06); }
    .tl-step.active { border-color: #459bbe; background: rgba(69,155,190,0.12); }
    .tl-node { width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; background: rgba(255,255,255,0.07); }
    .tl-step.done .tl-node { background: #B9FF66; color: #0b0f17; }
    .tl-step.active .tl-node { background: #459bbe; color: #fff; }
    .tl-node .material-icons-outlined { font-size: 16px; }
    .tl-idx { display: block; font-size: 0.7rem; color: #94a3b8; }
    .tl-body strong { font-size: 0.82rem; line-height: 1.3; }

    .notes-box {
      display: flex; gap: 12px; align-items: flex-start; padding: 14px 16px; border-radius: 14px;
      background: rgba(69,155,190,0.1); border: 1px solid rgba(69,155,190,0.28);
    }
    .notes-box .material-icons-outlined { color: #7dd3fc; font-size: 20px; margin-top: 2px; }
    .notes-box strong { display: block; font-size: 0.84rem; margin-bottom: 3px; color: #e2e8f0; }
    .notes-box p { margin: 0; font-size: 0.84rem; color: #cbd5e1; line-height: 1.45; }

    .track-empty-card { text-align: center; padding: 38px 24px; }
    .track-empty-card .material-icons-outlined { font-size: 40px; color: #64748b; margin-bottom: 8px; }
    .track-empty-card h3 { margin: 0 0 6px; }
    .track-empty-card p { margin: 0; color: #94a3b8; font-size: 0.88rem; }
  `]
})
export class PublicTrackComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private innovations = inject(SectorInnovationsService);

  queryInput = 'SRV-8821';
  readonly activeCode = signal<string>('SRV-8821');
  readonly sampleCodes = this.innovations.getSampleTrackCodes();

  readonly record = computed<PublicTrackRecord | null>(() =>
    this.innovations.resolveTrackingRecord(this.activeCode())
  );

  ngOnInit(): void {
    this.route.paramMap.subscribe(params => {
      const code = params.get('code');
      if (code) {
        const clean = code.trim().toUpperCase();
        this.queryInput = clean;
        this.activeCode.set(clean);
      }
    });
  }

  search(): void {
    const clean = this.queryInput.trim().toUpperCase();
    this.activeCode.set(clean);
    if (clean) {
      this.router.navigate(['/track', clean], { replaceUrl: true });
    }
  }

  selectSample(code: string): void {
    this.queryInput = code;
    this.activeCode.set(code);
    this.router.navigate(['/track', code], { replaceUrl: true });
  }
}
