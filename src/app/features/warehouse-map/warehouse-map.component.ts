import { Component, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ToastService } from '../../core/services/toast.service';

interface ShelfSlot {
    code: string;
    aisle: 'A' | 'B' | 'C';
    occupancyPct: number;
    sku: string;
    productName: string;
    qty: number;
    unit: string;
    lotNo: string;
}

@Component({
    selector: 'app-warehouse-map',
    standalone: true,
    imports: [CommonModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">2D Depo Raf &amp; Doluluk Haritası<span class="curly">{{ '{' }}{{ slots().length }} Raf{{ '}' }}</span></h1>
          <p class="erp-sub">A / B / C koridorları canlı doluluk ısı haritası, raf bazlı SKU/Lot inceleme ve hızlı stok takviyesi</p>
        </div>
        <div class="legend">
          <span class="leg"><i style="background:var(--cat-green)"></i> Müsait (&lt;60%)</span>
          <span class="leg"><i style="background:var(--cat-orange)"></i> Yoğun (60–85%)</span>
          <span class="leg"><i style="background:var(--cat-red)"></i> Dolu (&gt;85%)</span>
        </div>
      </div>

      <div class="kpi-strip">
        <div class="kpi-box" style="--accent: var(--cat-lime)">
          <span class="kpi-lbl">Ortalama Depo Doluluğu</span>
          <strong class="kpi-num" style="color:var(--primary-400)">%{{ avgOccupancy() }}</strong>
          <small>Merkez Depo · 3 koridor</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-green)">
          <span class="kpi-lbl">Müsait Raf</span>
          <strong class="kpi-num">{{ availableCount() }}</strong>
          <small>Mal kabul için uygun</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-red)">
          <span class="kpi-lbl">Kapasite Sınırında</span>
          <strong class="kpi-num">{{ fullCount() }}</strong>
          <small>%85 üzeri dolu raf</small>
        </div>
        <div class="kpi-box" style="--accent: var(--cat-cyan)">
          <span class="kpi-lbl">Toplam Raftaki Birim</span>
          <strong class="kpi-num">{{ totalUnits().toLocaleString('tr-TR') }}</strong>
          <small>Barkodlu konum takibi</small>
        </div>
      </div>

      <div class="map-layout">
        <div class="aisles-panel">
          @for (aisle of ['A', 'B', 'C']; track aisle) {
          <div class="aisle-block">
            <div class="aisle-title">Koridor {{ aisle }}</div>
            <div class="shelf-grid">
              @for (slot of slotsByAisle(aisle); track slot.code) {
              <button type="button" class="shelf-cell"
                [class.selected]="selectedCode() === slot.code"
                [attr.data-level]="levelOf(slot.occupancyPct)"
                (click)="selectedCode.set(slot.code)">
                <span class="shelf-code">{{ slot.code }}</span>
                <strong class="shelf-pct">%{{ slot.occupancyPct }}</strong>
                <span class="shelf-sku">{{ slot.sku }}</span>
              </button>
              }
            </div>
          </div>
          }
        </div>

        @if (selectedSlot(); as s) {
        <aside class="inspector-panel">
          <div class="ins-head">
            <span class="code-pill">{{ s.code }}</span>
            <span class="badge" [ngClass]="s.occupancyPct >= 85 ? 'badge-danger' : s.occupancyPct >= 60 ? 'badge-warning' : 'badge-success'">
              %{{ s.occupancyPct }} Dolu
            </span>
          </div>
          <h3>{{ s.productName }}</h3>
          <p class="muted-txt">SKU: {{ s.sku }} · Lot: {{ s.lotNo }}</p>

          <div class="ins-metrics">
            <div><small>Mevcut Miktar</small><strong>{{ s.qty }} {{ s.unit }}</strong></div>
            <div><small>Koridor</small><strong>Koridor {{ s.aisle }}</strong></div>
          </div>

          <div class="ins-actions">
            <button type="button" class="btn btn-secondary btn-sm" (click)="adjustQty(s, -10)">-10 Çıkış</button>
            <button type="button" class="btn btn-primary btn-sm" (click)="adjustQty(s, 10)">+10 Giriş</button>
          </div>
        </aside>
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
      .legend { display: flex; gap: 14px; font-size: 0.76rem; color: var(--text-secondary); flex-wrap: wrap; }
      .leg { display: inline-flex; align-items: center; gap: 6px; }
      .leg i { width: 10px; height: 10px; border-radius: 50%; display: inline-block; }
      .kpi-strip { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
      .kpi-box { background: var(--bg-card); border: 1px solid var(--border-color); border-top: 3px solid var(--accent); border-radius: 20px; padding: 16px 18px; display: flex; flex-direction: column; gap: 4px; }
      .kpi-lbl { font-size: 0.76rem; color: var(--text-muted); }
      .kpi-num { font-size: 1.48rem; font-weight: 700; color: var(--text-primary); }
      .kpi-box small { font-size: 0.72rem; color: var(--text-secondary); }
      .map-layout { display: grid; grid-template-columns: minmax(0, 8fr) minmax(280px, 4fr); gap: 18px; align-items: start; }
      .aisles-panel { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; padding: 20px; display: flex; flex-direction: column; gap: 18px; }
      .aisle-title { font-size: 0.8rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: var(--text-muted); margin-bottom: 10px; }
      .shelf-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
      .shelf-cell { padding: 12px; border-radius: 16px; background: var(--bg-elevated); border: 1.5px solid var(--border-color); display: flex; flex-direction: column; gap: 4px; text-align: left; transition: all 150ms; }
      .shelf-cell[data-level="low"] { border-color: rgba(78,149,106,0.55); }
      .shelf-cell[data-level="mid"] { border-color: rgba(220,111,49,0.65); }
      .shelf-cell[data-level="high"] { border-color: rgba(197,80,80,0.75); }
      .shelf-cell.selected { background: var(--bg-hover); box-shadow: 0 0 0 2px rgba(185,255,102,0.45); transform: translateY(-2px); }
      .shelf-code { font-size: 0.72rem; color: var(--text-muted); font-weight: 600; }
      .shelf-pct { font-size: 1.15rem; color: var(--text-primary); }
      .shelf-sku { font-size: 0.7rem; color: var(--primary-400); font-weight: 600; }
      .inspector-panel { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 24px; padding: 20px; display: flex; flex-direction: column; gap: 14px; }
      .ins-head { display: flex; justify-content: space-between; align-items: center; }
      .code-pill { padding: 3px 10px; border-radius: 999px; background: rgba(185,255,102,0.14); color: var(--primary-400); font-weight: 700; font-size: 0.78rem; }
      .ins-metrics { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; background: var(--bg-elevated); padding: 12px; border-radius: 14px; }
      .ins-metrics small { display: block; font-size: 0.7rem; color: var(--text-muted); }
      .ins-metrics strong { font-size: 1rem; color: var(--text-primary); }
      .ins-actions { display: flex; gap: 8px; }
      .ins-actions .btn { flex: 1; }
      .muted-txt { color: var(--text-muted); font-size: 0.78rem; }
      @media (max-width: 960px) { .map-layout { grid-template-columns: 1fr; } .kpi-strip, .shelf-grid { grid-template-columns: repeat(2, 1fr); } }
    `]
})
export class WarehouseMapComponent {
    private toast = inject(ToastService);

    slots = signal<ShelfSlot[]>([
        { code: 'A-01-01', aisle: 'A', occupancyPct: 92, sku: 'SKU-1042', productName: 'Endüstriyel Matkap Seti 18V',        qty: 92,  unit: 'Set',  lotNo: 'LOT-2026-S019' },
        { code: 'A-01-02', aisle: 'A', occupancyPct: 48, sku: 'SKU-4012', productName: 'Akrilik Dış Cephe Boyası 15L',       qty: 48,  unit: 'Kova', lotNo: 'LOT-2026-A104' },
        { code: 'A-02-01', aisle: 'A', occupancyPct: 76, sku: 'SKU-1189', productName: 'Bakır Kablo 3x2.5mm 100m',           qty: 76,  unit: 'Top',  lotNo: 'LOT-2026-K201' },
        { code: 'A-02-02', aisle: 'A', occupancyPct: 30, sku: 'SKU-3304', productName: 'Pirinç Küresel Vana 1/2',            qty: 120, unit: 'Adet', lotNo: 'LOT-2026-V090' },
        { code: 'A-03-01', aisle: 'A', occupancyPct: 84, sku: 'PHN-001',  productName: 'Apple iPhone 15 Pro 256GB (Kilitli)',qty: 28,  unit: 'Adet', lotNo: 'LOT-2026-IP15' },
        { code: 'A-03-02', aisle: 'A', occupancyPct: 62, sku: 'PHN-002',  productName: 'Samsung Galaxy S24 Ultra 512GB',     qty: 24,  unit: 'Adet', lotNo: 'LOT-2026-S24U' },
        { code: 'B-01-01', aisle: 'B', occupancyPct: 88, sku: 'SKU-9021', productName: 'LED Panel 60x60 40W',                qty: 220, unit: 'Adet', lotNo: 'LOT-2026-M310' },
        { code: 'B-01-02', aisle: 'B', occupancyPct: 55, sku: 'SKU-5510', productName: 'Epoksi Yapıştırıcı 400ml',           qty: 55,  unit: 'Adet', lotNo: 'LOT-2025-K882' },
        { code: 'B-02-01', aisle: 'B', occupancyPct: 22, sku: 'SKU-7741', productName: 'İş Güvenliği Montu',                 qty: 69,  unit: 'Adet', lotNo: 'LOT-2026-T410' },
        { code: 'B-02-02', aisle: 'B', occupancyPct: 68, sku: 'SKU-7742', productName: 'Çelik Burunlu Ayakkabı S3',          qty: 68,  unit: 'Çift', lotNo: 'LOT-2026-T411' },
        { code: 'B-03-01', aisle: 'B', occupancyPct: 79, sku: 'LPT-001',  productName: 'Apple MacBook Pro M3 14" 512GB',     qty: 14,  unit: 'Adet', lotNo: 'LOT-2026-MBP3' },
        { code: 'B-03-02', aisle: 'B', occupancyPct: 44, sku: 'SES-001',  productName: 'Sony WH-1000XM5 ANC Kulaklık',       qty: 36,  unit: 'Adet', lotNo: 'LOT-2026-XM50' },
        { code: 'C-01-01', aisle: 'C', occupancyPct: 95, sku: 'HM-ALU-60',productName: 'Alüminyum Kasa Çerçeve',             qty: 380, unit: 'Adet', lotNo: 'LOT-2026-H112' },
        { code: 'C-01-02', aisle: 'C', occupancyPct: 40, sku: 'HM-DRV-40',productName: 'LED Sürücü 40W',                     qty: 160, unit: 'Adet', lotNo: 'LOT-2026-H115' },
        { code: 'C-02-01', aisle: 'C', occupancyPct: 64, sku: 'HM-SAC-65',productName: 'DKP Sac Pano Gövdesi',               qty: 32,  unit: 'Adet', lotNo: 'LOT-2026-H208' },
        { code: 'C-02-02', aisle: 'C', occupancyPct: 18, sku: 'HM-SIG-32',productName: 'Otomat Sigorta 32A',                 qty: 90,  unit: 'Adet', lotNo: 'LOT-2026-H210' },
        { code: 'C-03-01', aisle: 'C', occupancyPct: 86, sku: 'HM-AKU-12V',productName: '12V 9Ah Kuru Tip UPS Aküsü',        qty: 96,  unit: 'Adet', lotNo: 'LOT-2026-AK90' },
        { code: 'C-03-02', aisle: 'C', occupancyPct: 52, sku: 'STK-0029', productName: 'Endüstriyel Streç Film 23 Mikron',   qty: 110, unit: 'Rulo', lotNo: 'LOT-2026-STR2' }
    ]);

    selectedCode = signal('A-01-01');

    readonly selectedSlot = computed(() => this.slots().find(s => s.code === this.selectedCode()) ?? this.slots()[0]);
    readonly avgOccupancy = computed(() => Math.round(this.slots().reduce((s, x) => s + x.occupancyPct, 0) / this.slots().length));
    readonly availableCount = computed(() => this.slots().filter(s => s.occupancyPct < 60).length);
    readonly fullCount = computed(() => this.slots().filter(s => s.occupancyPct >= 85).length);
    readonly totalUnits = computed(() => this.slots().reduce((s, x) => s + x.qty, 0));

    slotsByAisle(a: string): ShelfSlot[] {
        return this.slots().filter(s => s.aisle === a);
    }

    levelOf(pct: number): string {
        return pct >= 85 ? 'high' : pct >= 60 ? 'mid' : 'low';
    }

    adjustQty(s: ShelfSlot, delta: number): void {
        this.slots.update(list => list.map(x => {
            if (x.code !== s.code) return x;
            const nextQty = Math.max(0, x.qty + delta);
            const nextPct = Math.max(0, Math.min(100, x.occupancyPct + (delta > 0 ? 5 : -5)));
            return { ...x, qty: nextQty, occupancyPct: nextPct };
        }));
        this.toast.success('Raf Güncellendi', `${s.code} (${s.sku}) stok hareketi işlendi.`);
    }
}
