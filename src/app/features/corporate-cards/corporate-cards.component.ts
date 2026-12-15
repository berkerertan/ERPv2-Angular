import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CorporateCardTx, CorporateCardsService } from '../../core/services/corporate-cards.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
    selector: 'app-corporate-cards',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Şirket Kredi Kartı &amp; Fiş Mutabakatı<span class="curly">{{ '{' }}{{ txs().length }}{{ '}' }}</span></h1>
          <p class="erp-sub">Kurumsal kart harcamaları, yakıt/reklam/bulut giderleri ve muhasebe fiş eşleştirme takibi</p>
        </div>
        <button type="button" class="btn btn-primary" (click)="showModal.set(true)">
          <span class="material-icons-outlined">add</span>
          <span>Yeni Kart Harcaması</span>
        </button>
      </div>

      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-blue)">
          <span class="kpi-lbl">Dönem Toplam Kart Ekstresi</span>
          <strong class="kpi-num">₺{{ totalSpend().toLocaleString('tr-TR') }}</strong>
          <small>{{ txs().length }} kayıtlı işlem</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-red)">
          <span class="kpi-lbl">Fişi Eksik Harcama</span>
          <strong class="kpi-num" style="color: var(--danger)">₺{{ unmatchedAmount().toLocaleString('tr-TR') }}</strong>
          <small>{{ unmatchedCount() }} işlem fiş bekliyor</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-green)">
          <span class="kpi-lbl">Muhasebeleşmeye Hazır</span>
          <strong class="kpi-num" style="color: var(--primary-400)">{{ matchedCount() }} işlem</strong>
          <small>Belgesi eşleştirilmiş harcamalar</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-purple)">
          <span class="kpi-lbl">Fiş Eşleşme Oranı</span>
          <strong class="kpi-num">%{{ matchPct() }}</strong>
          <small>KDV indirimi uyumluluğu</small>
        </div>
      </div>

      <div class="table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Tarih &amp; Kart Hamili</th>
                <th>Üye İşyeri</th>
                <th>Kategori</th>
                <th>Tutar</th>
                <th>Belge / Fiş Durumu</th>
                <th style="text-align:right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              @for (tx of txs(); track tx.id) {
              <tr>
                <td>
                  <div class="strong-txt">{{ tx.cardHolder }}</div>
                  <div class="muted-txt">{{ tx.bankAndLast4 }} · {{ tx.txDate }}</div>
                </td>
                <td class="strong-txt">{{ tx.merchant }}</td>
                <td><span class="pill-chip">{{ tx.category }}</span></td>
                <td class="strong-txt" style="color: var(--primary-400)">₺{{ tx.amount.toLocaleString('tr-TR') }}</td>
                <td>
                  @if (tx.receiptMatched) {
                    <span class="badge badge-success">Fiş Eşleşti · {{ tx.receiptNo }}</span>
                  } @else {
                    <span class="badge badge-danger">Fiş Eksik</span>
                  }
                </td>
                <td style="text-align:right">
                  @if (!tx.receiptMatched) {
                    <button type="button" class="btn btn-primary btn-sm" (click)="match(tx)">Fiş Eşleştir</button>
                  } @else {
                    <span class="muted-txt">Hazır</span>
                  }
                </td>
              </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      @if (showModal()) {
      <div class="overlay" (click)="showModal.set(false)"></div>
      <div class="modal erp-modal">
        <div class="modal-head">
          <h3>Yeni Kurumsal Kart Harcaması</h3>
          <button type="button" class="act-btn" (click)="showModal.set(false)"><span class="material-icons-outlined">close</span></button>
        </div>
        <div class="form-grid">
          <div class="form-group"><label class="form-label">Kart Hamili</label><input class="form-input" [(ngModel)]="draft.cardHolder" /></div>
          <div class="form-group"><label class="form-label">Banka &amp; Son 4 Hane</label><input class="form-input" [(ngModel)]="draft.bankAndLast4" /></div>
          <div class="form-group"><label class="form-label">Üye İşyeri</label><input class="form-input" [(ngModel)]="draft.merchant" /></div>
          <div class="form-group">
            <label class="form-label">Gider Kategorisi</label>
            <select class="form-input" [(ngModel)]="draft.category">
              <option value="Yakıt & Filo">Yakıt &amp; Filo</option>
              <option value="Dijital Reklam">Dijital Reklam</option>
              <option value="Yazılım & Bulut">Yazılım &amp; Bulut</option>
              <option value="Seyahat & Konaklama">Seyahat &amp; Konaklama</option>
              <option value="Temsil & İkram">Temsil &amp; İkram</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">Tutar (₺)</label><input type="number" min="1" class="form-input" [(ngModel)]="draft.amount" /></div>
          <div class="form-group"><label class="form-label">Tarih</label><input type="date" class="form-input" [(ngModel)]="draft.txDate" /></div>
          <div class="form-group"><label class="form-label">Fiş / Fatura No (Opsiyonel)</label><input class="form-input" [(ngModel)]="draft.receiptNo" /></div>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" (click)="showModal.set(false)">İptal</button>
          <button type="button" class="btn btn-primary" (click)="save()">Kaydet</button>
        </div>
      </div>
      }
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
      .kpi-num { font-size: 1.42rem; font-weight: 700; color: var(--text-primary); }
      .kpi-box small { font-size: 0.72rem; color: var(--text-secondary); }
      .table-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; overflow: hidden; }
      .table-responsive { overflow-x: auto; }
      .strong-txt { color: var(--text-primary); font-weight: 600; font-size: 0.85rem; }
      .muted-txt { color: var(--text-muted); font-size: 0.74rem; }
      .pill-chip { padding: 3px 10px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); font-size: 0.76rem; color: var(--text-primary); }
      .act-btn { width: 32px; height: 32px; border-radius: 999px; background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-secondary); display: inline-flex; align-items: center; justify-content: center; }
      .erp-modal { width: 600px; max-width: 94vw; border-radius: 26px; padding: 24px; }
      .modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
      .form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
      .modal-foot { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
      @media (max-width: 900px) { .kpi-strip { grid-template-columns: repeat(2, 1fr); } .form-grid { grid-template-columns: 1fr; } }
    `]
})
export class CorporateCardsComponent implements OnInit {
    private srv = inject(CorporateCardsService);
    private toast = inject(ToastService);

    txs = signal<CorporateCardTx[]>([]);
    showModal = signal(false);

    draft = {
        cardHolder: 'Mert Demir',
        bankAndLast4: 'Garanti · 4821',
        txDate: new Date().toISOString().split('T')[0],
        merchant: '',
        category: 'Yakıt & Filo' as CorporateCardTx['category'],
        amount: 2500,
        receiptNo: ''
    };

    readonly totalSpend = computed(() => this.txs().reduce((s, t) => s + t.amount, 0));
    readonly unmatchedCount = computed(() => this.txs().filter(t => !t.receiptMatched).length);
    readonly unmatchedAmount = computed(() => this.txs().filter(t => !t.receiptMatched).reduce((s, t) => s + t.amount, 0));
    readonly matchedCount = computed(() => this.txs().filter(t => t.receiptMatched).length);
    readonly matchPct = computed(() => this.txs().length ? Math.round((this.matchedCount() / this.txs().length) * 100) : 100);

    ngOnInit(): void {
        this.srv.getAll().subscribe(list => this.txs.set(list));
    }

    match(tx: CorporateCardTx): void {
        this.srv.matchReceipt(tx.id, '').subscribe(updated => {
            if (!updated) return;
            this.txs.update(list => list.map(x => x.id === tx.id ? updated : x));
            this.toast.success('Fiş Eşleştirildi', `${tx.merchant} → ${updated.receiptNo}`);
        });
    }

    save(): void {
        if (!this.draft.merchant.trim() || this.draft.amount <= 0) {
            this.toast.warning('Eksik Bilgi', 'Üye işyeri ve harcama tutarını girin.');
            return;
        }
        this.srv.addTx({ ...this.draft, merchant: this.draft.merchant.trim() }).subscribe(created => {
            this.txs.update(list => [created, ...list]);
            this.showModal.set(false);
            this.toast.success('Harcama Eklendi', `${created.merchant} · ₺${created.amount.toLocaleString('tr-TR')}`);
        });
    }
}
