import { Component, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ToastService } from '../../core/services/toast.service';

interface AutomationRule {
    id: string;
    name: string;
    trigger: string;
    action: string;
    category: 'Stok' | 'Finans' | 'E-Ticaret' | 'Risk';
    runsCount: number;
    isActive: boolean;
}

@Component({
    selector: 'app-automation-rules',
    standalone: true,
    imports: [CommonModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Akıllı Otomasyon Kuralları<span class="curly">{{ '{' }}{{ activeCount() }} Aktif{{ '}' }}</span></h1>
          <p class="erp-sub">Kodsuz "Eğer → O Zaman" ERP iş akışı otomasyonları ve anlık kural simülatörü</p>
        </div>
      </div>

      <div class="rules-grid">
        @for (r of rules(); track r.id) {
        <div class="rule-card" [class.inactive]="!r.isActive">
          <div class="rule-top">
            <span class="cat-pill">{{ r.category }}</span>
            <button type="button" class="toggle-pill" [class.on]="r.isActive" (click)="toggle(r)">
              {{ r.isActive ? 'Aktif' : 'Pasif' }}
            </button>
          </div>
          <h3>{{ r.name }}</h3>
          <div class="flow-box">
            <div><small>EĞER (Tetikleyici)</small><p>{{ r.trigger }}</p></div>
            <div><small>O ZAMAN (Aksiyon)</small><p style="color:var(--primary-400)">{{ r.action }}</p></div>
          </div>
          <div class="rule-foot">
            <span class="muted-txt">{{ r.runsCount }} kez otomatik çalıştı</span>
            <button type="button" class="btn btn-secondary btn-sm" (click)="testRun(r)">Test Çalıştır ▶</button>
          </div>
        </div>
        }
      </div>
    </div>
    `,
    styles: [`
      .erp-page { max-width: var(--content-max-width); margin: 0 auto; display: flex; flex-direction: column; gap: 18px; }
      .erp-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px; }
      .erp-title { font-size: 1.9rem; font-weight: 700; letter-spacing: -0.03em; }
      .curly { font-family: 'Space Grotesk', sans-serif; font-size: 0.78rem; color: var(--text-muted); vertical-align: super; margin-left: 4px; }
      .erp-sub { font-size: 0.84rem; color: var(--text-muted); margin-top: 2px; }
      .rules-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(340px, 1fr)); gap: 16px; }
      .rule-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; padding: 20px; display: flex; flex-direction: column; gap: 14px; }
      .rule-card.inactive { opacity: 0.65; }
      .rule-top { display: flex; justify-content: space-between; align-items: center; }
      .cat-pill { padding: 3px 10px; border-radius: 999px; background: var(--bg-elevated); font-size: 0.72rem; color: var(--text-secondary); font-weight: 600; }
      .toggle-pill { padding: 4px 12px; border-radius: 999px; font-size: 0.74rem; font-weight: 700; background: var(--bg-elevated); color: var(--text-muted); }
      .toggle-pill.on { background: var(--cat-lime); color: #0b0f17; }
      .rule-card h3 { font-size: 1.04rem; font-weight: 700; }
      .flow-box { background: var(--bg-elevated); border-radius: 16px; padding: 12px 14px; display: flex; flex-direction: column; gap: 10px; }
      .flow-box small { display: block; font-size: 0.68rem; color: var(--text-muted); font-weight: 700; letter-spacing: 0.06em; }
      .flow-box p { font-size: 0.82rem; color: var(--text-primary); margin-top: 2px; }
      .rule-foot { display: flex; justify-content: space-between; align-items: center; }
      .muted-txt { color: var(--text-muted); font-size: 0.74rem; }
    `]
})
export class AutomationRulesComponent {
    private toast = inject(ToastService);

    rules = signal<AutomationRule[]>([
        { id: 'r1', name: 'Kritik Stok Otomatik İkmal',           trigger: 'Herhangi bir ürün kritik seviyenin altına düştüğünde',         action: 'En yüksek puanlı tedarikçiye satın alma taslağı aç + bildirim gönder', category: 'Stok',      runsCount: 42, isActive: true },
        { id: 'r2', name: 'Çek / Senet Vade Hatırlatıcı',         trigger: 'Çek veya senet vadesine 3 gün kaldığında',                     action: 'Tahsilat Planlama listesine ekle ve finans ekibini uyar',              category: 'Finans',    runsCount: 19, isActive: true },
        { id: 'r3', name: 'Pazaryeri İade + e-Gider Pusulası',    trigger: 'Trendyol / Hepsiburada iadesi onaylandığında',                 action: 'Stok miktarını otomatik artır ve e-Gider Pusulası taslağı oluştur',    category: 'E-Ticaret', runsCount: 14, isActive: true },
        { id: 'r4', name: 'Cari Risk Limiti Kalkanı',             trigger: 'Alıcı risk kullanımı %90 üzerine çıktığında',                  action: 'Yeni siparişleri otomatik olarak Yönetici Onay Kuyruğu\'na yönlendir', category: 'Risk',      runsCount: 8,  isActive: true },
        { id: 'r5', name: 'SKT / Lot 30 Gün FEFO Önceliklendirme',trigger: 'Herhangi bir lot partisinde son kullanma tarihine 30 gün kala', action: 'Sevkiyat sırasını FEFO\'ya kilitle ve depo sorumlusuna uyarı düş',     category: 'Stok',      runsCount: 23, isActive: true },
        { id: 'r6', name: 'POS Valör Çözüm Otomatik Mutabakat',   trigger: 'Blokeli POS partisinin valör tarihi bugüne ulaştığında',       action: 'Banka hareketi adayı oluştur ve Hazine ekranında eşleştirme öner',     category: 'Finans',    runsCount: 31, isActive: true },
        { id: 'r7', name: 'B2B VIP Sipariş Hızlı e-İrsaliye',     trigger: 'Platinum/Gold bayi B2B portal siparişi limit içinde onaylandığında', action: 'Otomatik e-İrsaliye taslağı üret ve kargo barkodu sıraya al',      category: 'E-Ticaret', runsCount: 27, isActive: true },
        { id: 'r8', name: 'Evrak & Poliçe Süre Sonu Eskalasyonu', trigger: 'İmza sirküleri, sigorta veya İSG belgesine 15 gün kaldığında', action: 'İdari işler sorumlusuna görev aç ve haftalık hatırlatma başlat',       category: 'Risk',      runsCount: 5,  isActive: false }
    ]);

    readonly activeCount = computed(() => this.rules().filter(r => r.isActive).length);

    toggle(r: AutomationRule): void {
        this.rules.update(list => list.map(x => x.id === r.id ? { ...x, isActive: !x.isActive } : x));
        this.toast.info('Kural Güncellendi', `${r.name} → ${!r.isActive ? 'Aktif' : 'Pasif'}`);
    }

    testRun(r: AutomationRule): void {
        this.rules.update(list => list.map(x => x.id === r.id ? { ...x, runsCount: x.runsCount + 1 } : x));
        this.toast.success('Otomasyon Test Edildi', `"${r.name}" kuralı başarıyla tetiklendi.`);
    }
}
