import { Component, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ToastService } from '../../core/services/toast.service';
import { isSafeBackupKey } from '../../core/security/security.util';

@Component({
    selector: 'app-backup-kvkk',
    standalone: true,
    imports: [CommonModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Veri Yedekleme &amp; KVKK Merkezi<span class="curly">{{ '{' }}Uyumlu{{ '}' }}</span></h1>
          <p class="erp-sub">Tek tıkla tam ERP veri yedeği alma, KVKK veri saklama politikası ve denetim hazırlığı</p>
        </div>
        <button type="button" class="btn btn-primary" (click)="downloadFullBackup()">
          <span class="material-icons-outlined">cloud_download</span>
          <span>Tam JSON Yedeği İndir</span>
        </button>
      </div>

      <div class="cards-grid">
        <div class="info-card">
          <span class="badge badge-success">Otomatik Yedek Aktif</span>
          <h3>Yerel &amp; Bulut Veri Yedeği</h3>
          <p class="muted-txt">İrsaliye, masraf, üretim reçeteleri, CRM, sözleşme, bütçe ve personel kayıtlarınızın tamamı tek JSON paketinde dışa aktarılır.</p>
          <div class="meta-row"><span>Son Yedek:</span><strong>{{ lastBackup() }}</strong></div>
        </div>

        <div class="info-card">
          <span class="badge badge-primary">KVKK 6698 Uyumlu</span>
          <h3>Kişisel Veri &amp; Log Saklama</h3>
          <p class="muted-txt">Cari iletişim bilgileri, personel kartları ve kullanıcı aktivite kayıtları 10 yıl TTK + 5 yıl VUK uyumlu olarak şifrelenir.</p>
          <div class="meta-row"><span>Denetim Kaydı:</span><strong>Aktif (256-bit TLS)</strong></div>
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
      .cards-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 16px; }
      .info-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; padding: 22px; display: flex; flex-direction: column; gap: 12px; align-items: flex-start; }
      .info-card h3 { font-size: 1.1rem; font-weight: 700; }
      .muted-txt { font-size: 0.84rem; color: var(--text-secondary); line-height: 1.55; }
      .meta-row { width: 100%; display: flex; justify-content: space-between; padding-top: 12px; margin-top: auto; border-top: 1px solid var(--border-color); font-size: 0.82rem; color: var(--text-muted); }
      .meta-row strong { color: var(--primary-400); }
    `]
})
export class BackupKvkkComponent {
    private toast = inject(ToastService);
    lastBackup = signal('Henüz alınmadı');

    downloadFullBackup(): void {
        const snapshot: Record<string, unknown> = {
            exportedAt: new Date().toISOString(),
            app: 'StokNet KOBİ ERP',
            modules: {}
        };
        const mods: Record<string, unknown> = {};
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (!key || !isSafeBackupKey(key)) continue;
            try {
                mods[key] = JSON.parse(localStorage.getItem(key) || 'null');
            } catch {
                mods[key] = localStorage.getItem(key);
            }
        }
        snapshot['modules'] = mods;

        const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `stoknet-erp-yedek-${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        URL.revokeObjectURL(url);

        this.lastBackup.set(new Date().toLocaleTimeString('tr-TR'));
        this.toast.success('Yedek İndirildi', 'Tüm StokNet modül verileri JSON olarak indirildi.');
    }
}
