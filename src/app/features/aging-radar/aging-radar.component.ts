import { Component, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ToastService } from '../../core/services/toast.service';

interface AgingAccount {
    id: string;
    cariName: string;
    phone: string;
    bucket0_30: number;
    bucket31_60: number;
    bucket61_90: number;
    bucket90Plus: number;
    reminded: boolean;
}

@Component({
    selector: 'app-aging-radar',
    standalone: true,
    imports: [CommonModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Alacak Yaşlandırma &amp; Tahsilat Radarı<span class="curly">{{ '{' }}0–90+ Gün{{ '}' }}</span></h1>
          <p class="erp-sub">Vade kovalarına göre açık alacak analizi ve tek tıkla WhatsApp / E-Posta tahsilat hatırlatması</p>
        </div>
      </div>

      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-green)">
          <span class="kpi-lbl">0–30 Gün (Güncel)</span>
          <strong class="kpi-num">₺{{ sumBucket('bucket0_30').toLocaleString('tr-TR') }}</strong>
          <small>Normal vade aralığı</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-cyan)">
          <span class="kpi-lbl">31–60 Gün</span>
          <strong class="kpi-num">₺{{ sumBucket('bucket31_60').toLocaleString('tr-TR') }}</strong>
          <small>İlk hatırlatma önerilir</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-orange)">
          <span class="kpi-lbl">61–90 Gün</span>
          <strong class="kpi-num">₺{{ sumBucket('bucket61_90').toLocaleString('tr-TR') }}</strong>
          <small>Yakın takip gerekli</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-red)">
          <span class="kpi-lbl">90+ Gün (Kritik Risk)</span>
          <strong class="kpi-num" style="color:var(--danger)">₺{{ sumBucket('bucket90Plus').toLocaleString('tr-TR') }}</strong>
          <small>Blokaj / hukuki takip</small>
        </div>
      </div>

      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Cari Unvan</th>
                <th>0–30 Gün</th>
                <th>31–60 Gün</th>
                <th>61–90 Gün</th>
                <th>90+ Gün</th>
                <th>Toplam Açık</th>
                <th style="text-align:right">Hatırlatma</th>
              </tr>
            </thead>
            <tbody>
              @for (a of accounts(); track a.id) {
              <tr>
                <td>
                  <div class="strong-txt">{{ a.cariName }}</div>
                  <div class="muted-txt">{{ a.phone }}</div>
                </td>
                <td>₺{{ a.bucket0_30.toLocaleString('tr-TR') }}</td>
                <td>₺{{ a.bucket31_60.toLocaleString('tr-TR') }}</td>
                <td style="color:var(--warning)">₺{{ a.bucket61_90.toLocaleString('tr-TR') }}</td>
                <td style="color:var(--danger); font-weight:700">₺{{ a.bucket90Plus.toLocaleString('tr-TR') }}</td>
                <td class="strong-txt" style="color:var(--primary-400)">₺{{ totalOf(a).toLocaleString('tr-TR') }}</td>
                <td style="text-align:right">
                  <button type="button" class="btn btn-sm" [ngClass]="a.reminded ? 'btn-secondary' : 'btn-primary'" (click)="copyReminder(a)">
                    <span class="material-icons-outlined">{{ a.reminded ? 'check' : 'send' }}</span>
                    <span>{{ a.reminded ? 'Hatırlatıldı' : 'Mesaj Kopyala' }}</span>
                  </button>
                </td>
              </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
    `,
    styles: [`
      .erp-page { max-width: var(--content-max-width); margin: 0 auto; display: flex; flex-direction: column; gap: 18px; }
      .erp-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px; }
      .erp-title { font-size: 1.9rem; font-weight: 700; letter-spacing: -0.03em; }
      .curly { font-family: 'Space Grotesk', sans-serif; font-size: 0.78rem; color: var(--text-muted); vertical-align: super; margin-left: 4px; }
      .erp-sub { font-size: 0.84rem; color: var(--text-muted); margin-top: 2px; }
      .kpi-strip { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
      .kpi-box { background: var(--bg-card); border: 1px solid var(--border-color); border-top: 3px solid var(--accent); border-radius: 20px; padding: 16px 18px; display: flex; flex-direction: column; gap: 4px; }
      .kpi-lbl { font-size: 0.76rem; color: var(--text-muted); }
      .kpi-num { font-size: 1.48rem; font-weight: 700; color: var(--text-primary); }
      .kpi-box small { font-size: 0.72rem; color: var(--text-secondary); }
      .table-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; overflow: hidden; }
      .table-responsive { overflow-x: auto; }
      .strong-txt { color: var(--text-primary); font-weight: 600; }
      .muted-txt { color: var(--text-muted); font-size: 0.74rem; }
      @media (max-width: 900px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } }
    `]
})
export class AgingRadarComponent {
    private toast = inject(ToastService);

    accounts = signal<AgingAccount[]>([
        { id: 'ag-1',  cariName: 'Anadolu Teknik A.Ş.',                  phone: '+90 212 444 01 90', bucket0_30: 148500, bucket31_60: 42000,  bucket61_90: 0,      bucket90Plus: 0,     reminded: false },
        { id: 'ag-2',  cariName: 'Marmara Yapı Market',                  phone: '+90 216 555 20 10', bucket0_30: 120000, bucket31_60: 65000,  bucket61_90: 30900,  bucket90Plus: 0,     reminded: false },
        { id: 'ag-3',  cariName: 'Ege Otomasyon San. Tic.',              phone: '+90 232 456 78 90', bucket0_30: 0,      bucket31_60: 14400,  bucket61_90: 12000,  bucket90Plus: 13000, reminded: false },
        { id: 'ag-4',  cariName: 'Kuzey Lojistik Ltd.',                  phone: '+90 312 310 22 40', bucket0_30: 62300,  bucket31_60: 0,      bucket61_90: 0,      bucket90Plus: 0,     reminded: true },
        { id: 'ag-5',  cariName: 'Teknosa İç ve Dış Ticaret A.Ş.',      phone: '+90 850 200 96 00', bucket0_30: 463993, bucket31_60: 197495, bucket61_90: 0,      bucket90Plus: 0,     reminded: false },
        { id: 'ag-6',  cariName: 'Amazon Türkiye Perakende Ltd. Şti.',   phone: '+90 800 300 30 00', bucket0_30: 851149, bucket31_60: 300000, bucket61_90: 536978, bucket90Plus: 0,     reminded: false },
        { id: 'ag-7',  cariName: 'Vatan Bilgisayar Ticaret A.Ş.',        phone: '+90 850 484 28 84', bucket0_30: 0,      bucket31_60: 0,      bucket61_90: 36939,  bucket90Plus: 90000, reminded: false },
        { id: 'ag-8',  cariName: 'ÇiçekSepeti E-Ticaret A.Ş.',          phone: '+90 850 222 34 34', bucket0_30: 281954, bucket31_60: 218027, bucket61_90: 131973, bucket90Plus: 0,     reminded: true },
        { id: 'ag-9',  cariName: 'Media Markt Turkey A.Ş.',              phone: '+90 850 333 55 55', bucket0_30: 140000, bucket31_60: 85583,  bucket61_90: 60000,  bucket90Plus: 0,     reminded: false },
        { id: 'ag-10', cariName: 'Turkcell Teknoloji A.Ş.',              phone: '+90 532 532 00 00', bucket0_30: 210000, bucket31_60: 119957, bucket61_90: 50000,  bucket90Plus: 0,     reminded: true }
    ]);

    sumBucket(key: 'bucket0_30' | 'bucket31_60' | 'bucket61_90' | 'bucket90Plus'): number {
        return this.accounts().reduce((s, a) => s + a[key], 0);
    }

    totalOf(a: AgingAccount): number {
        return a.bucket0_30 + a.bucket31_60 + a.bucket61_90 + a.bucket90Plus;
    }

    copyReminder(a: AgingAccount): void {
        const overdue = a.bucket31_60 + a.bucket61_90 + a.bucket90Plus;
        const msg = `Sayın ${a.cariName}, açık cari bakiyeniz ₺${this.totalOf(a).toLocaleString('tr-TR')} (vadesi geçen: ₺${overdue.toLocaleString('tr-TR')}) olup ödeme planınızı paylaşmanızı rica ederiz. — Multifo Finans`;
        navigator.clipboard?.writeText(msg).catch(() => { /* ignore */ });
        this.accounts.update(list => list.map(x => x.id === a.id ? { ...x, reminded: true } : x));
        this.toast.success('Hatırlatma Kopyalandı', `${a.cariName} için tahsilat mesajı panoya kopyalandı.`);
    }
}
