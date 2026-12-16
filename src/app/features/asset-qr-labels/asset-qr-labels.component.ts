import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ToastService } from '../../core/services/toast.service';

interface QrLabelItem {
    id: string;
    kind: 'Raf' | 'Demirbaş' | 'Lot / Parti';
    code: string;
    title: string;
    meta: string;
    selected: boolean;
}

@Component({
    selector: 'app-asset-qr-labels',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="erp-page">
      <div class="erp-head">
        <div>
          <h1 class="erp-title">Raf, Demirbaş &amp; Lot QR Etiket Merkezi</h1>
          <p class="erp-sub">Depo rafları, sabit kıymet demirbaşları ve SKT lot partileri için toplu barkod / QR etiket üretici ve yazdırma</p>
        </div>
        <div class="erp-actions">
          <button type="button" class="btn btn-secondary" (click)="addCustomLabel()">
            <span class="material-icons-outlined">add</span>
            <span>Özel Etiket Ekle</span>
          </button>
          <button type="button" class="btn btn-primary" (click)="printLabels()" [disabled]="selectedLabels().length === 0">
            <span class="material-icons-outlined">print</span>
            <span>Seçilileri Yazdır ({{ selectedLabels().length }})</span>
          </button>
        </div>
      </div>

      <div class="filter-strip">
        <div class="tab-pills">
          <button type="button" class="tab-pill" [class.active]="kindFilter() === 'ALL'" (click)="kindFilter.set('ALL')">Tümü ({{ labels().length }})</button>
          <button type="button" class="tab-pill" [class.active]="kindFilter() === 'Raf'" (click)="kindFilter.set('Raf')">Depo Rafları</button>
          <button type="button" class="tab-pill" [class.active]="kindFilter() === 'Demirbaş'" (click)="kindFilter.set('Demirbaş')">Demirbaşlar</button>
          <button type="button" class="tab-pill" [class.active]="kindFilter() === 'Lot / Parti'" (click)="kindFilter.set('Lot / Parti')">Lot / Parti</button>
        </div>
        <div style="display:flex; gap:8px;">
          <input class="form-input" style="width:160px;" [(ngModel)]="newCode" placeholder="Kod (Örn: B-04-02)" />
          <input class="form-input" style="width:200px;" [(ngModel)]="newTitle" placeholder="Etiket açıklaması" />
        </div>
      </div>

      <div class="label-grid">
        @for (item of filtered(); track item.id) {
        <div class="qr-card" [class.qr-card--selected]="item.selected" (click)="toggleSelect(item.id)">
          <div class="qr-card-top">
            <span class="badge badge-info">{{ item.kind }}</span>
            <input type="checkbox" [checked]="item.selected" (click)="$event.stopPropagation(); toggleSelect(item.id)" />
          </div>
          <div class="qr-visual">
            <svg viewBox="0 0 60 60" width="54" height="54" aria-hidden="true">
              <rect x="2" y="2" width="16" height="16" fill="none" stroke="currentColor" stroke-width="4" />
              <rect x="7" y="7" width="6" height="6" fill="currentColor" />
              <rect x="42" y="2" width="16" height="16" fill="none" stroke="currentColor" stroke-width="4" />
              <rect x="47" y="7" width="6" height="6" fill="currentColor" />
              <rect x="2" y="42" width="16" height="16" fill="none" stroke="currentColor" stroke-width="4" />
              <rect x="7" y="47" width="6" height="6" fill="currentColor" />
              <rect x="24" y="8" width="6" height="6" fill="currentColor" />
              <rect x="24" y="24" width="12" height="12" fill="currentColor" />
              <rect x="42" y="28" width="8" height="8" fill="currentColor" />
              <rect x="28" y="44" width="10" height="10" fill="currentColor" />
              <rect x="46" y="44" width="10" height="10" fill="currentColor" />
            </svg>
            <div class="qr-copy">
              <strong class="qr-code">{{ item.code }}</strong>
              <span class="qr-title">{{ item.title }}</span>
              <small class="qr-meta">{{ item.meta }}</small>
            </div>
          </div>
          <div class="barcode-bars" aria-hidden="true"></div>
        </div>
        }
      </div>
    </div>
    `,
    styles: [`
      .erp-page { max-width: var(--content-max-width); margin: 0 auto; display: flex; flex-direction: column; gap: 18px; }
      .erp-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px; }
      .erp-title { font-size: 1.9rem; font-weight: 700; letter-spacing: -0.03em; }
      .erp-sub { font-size: 0.84rem; color: var(--text-muted); margin-top: 2px; }
      .erp-actions { display: flex; gap: 10px; flex-wrap: wrap; }
      .filter-strip { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; }
      .tab-pills { display: inline-flex; padding: 4px; border-radius: 999px; background: var(--bg-card); border: 1px solid var(--border-color); flex-wrap: wrap; }
      .tab-pill { padding: 7px 14px; border-radius: 999px; font-size: 0.8rem; color: var(--text-secondary); font-weight: 500; }
      .tab-pill.active { background: var(--bg-hover); color: var(--text-primary); font-weight: 600; }
      .label-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 14px; }
      .qr-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 20px; padding: 16px; display: flex; flex-direction: column; gap: 12px; cursor: pointer; transition: border-color 150ms ease; }
      .qr-card--selected { border-color: var(--cat-lime); box-shadow: 0 0 0 1px rgba(185, 255, 102, 0.35); }
      .qr-card-top { display: flex; justify-content: space-between; align-items: center; }
      .qr-visual { display: flex; gap: 12px; align-items: center; color: var(--text-primary); }
      .qr-copy { display: flex; flex-direction: column; gap: 2px; }
      .qr-code { font-family: monospace; font-size: 1rem; color: var(--primary-400); }
      .qr-title { font-size: 0.84rem; font-weight: 600; color: var(--text-primary); }
      .qr-meta { font-size: 0.72rem; color: var(--text-muted); }
      .barcode-bars { height: 18px; border-radius: 4px; background: repeating-linear-gradient(90deg, var(--text-primary) 0 2px, transparent 2px 4px, var(--text-primary) 4px 7px, transparent 7px 9px); opacity: 0.55; }
    `]
})
export class AssetQrLabelsComponent {
    private toast = inject(ToastService);

    kindFilter = signal<'ALL' | QrLabelItem['kind']>('ALL');
    newCode = '';
    newTitle = '';

    labels = signal<QrLabelItem[]>([
        { id: 'lbl-1',  kind: 'Raf',         code: 'A-01-01',     title: 'Merkez Depo · Koridor A Raf 1',          meta: 'El Aletleri & Makine',   selected: true },
        { id: 'lbl-2',  kind: 'Raf',         code: 'B-02-03',     title: 'Merkez Depo · Koridor B Raf 3',          meta: 'Kablo & Aydınlatma',     selected: true },
        { id: 'lbl-3',  kind: 'Demirbaş',    code: 'SK-2024-001', title: 'Linde 2.5T Elektrikli Forklift',         meta: 'Zimmet: Merkez Depo',    selected: true },
        { id: 'lbl-4',  kind: 'Demirbaş',    code: 'ZMT-101',     title: 'Zebra TC21 Barkod El Terminali',         meta: 'S/N: ZBR-9920144',       selected: false },
        { id: 'lbl-5',  kind: 'Lot / Parti', code: 'LOT-2612-A',  title: 'LED Projektör 100W · 50 Adet',           meta: 'Üretim: 2026-12-10',     selected: true },
        { id: 'lbl-6',  kind: 'Lot / Parti', code: 'LOT-2611-C',  title: 'Endüstriyel Streç Film · 90 Rulo',       meta: 'SKT: 2027-11-30',        selected: false },
        { id: 'lbl-7',  kind: 'Raf',         code: 'C-01-01',     title: 'Merkez Depo · Koridor C Raf 1',          meta: 'Üretim Hammaddeleri',    selected: true },
        { id: 'lbl-8',  kind: 'Raf',         code: 'KDK-A-02',    title: 'Kadıköy Şube · Teşhir & Mobil Rafı',     meta: 'Akıllı Telefon & Saat',  selected: false },
        { id: 'lbl-9',  kind: 'Demirbaş',    code: 'SK-2025-014', title: 'CNC Fiber Lazer Kesim Tezgahı 3kW',      meta: 'Üretim Hattı B',         selected: true },
        { id: 'lbl-10', kind: 'Demirbaş',    code: 'SK-2026-015', title: 'Dell PowerEdge R750 ERP Sunucu Kabini',  meta: 'Merkez Sistem Odası',    selected: false },
        { id: 'lbl-11', kind: 'Lot / Parti', code: 'LOT-2026-AK90',title: '12V 9Ah UPS Akü Grubu · 48 Adet',       meta: 'SKT: 2028-09-20',        selected: true },
        { id: 'lbl-12', kind: 'Lot / Parti', code: 'LOT-2026-A104',title: 'Akrilik Dış Cephe Boyası 15L · 40 Kova', meta: 'SKT: 2027-01-05 (FEFO)', selected: true }
    ]);

    readonly filtered = computed(() => {
        const f = this.kindFilter();
        return this.labels().filter(l => f === 'ALL' || l.kind === f);
    });
    readonly selectedLabels = computed(() => this.labels().filter(l => l.selected));

    toggleSelect(id: string): void {
        this.labels.update(list => list.map(l => l.id === id ? { ...l, selected: !l.selected } : l));
    }

    addCustomLabel(): void {
        if (!this.newCode.trim() || !this.newTitle.trim()) {
            this.toast.warning('Eksik Bilgi', 'Etiket kodunu ve açıklamasını girin.');
            return;
        }
        const kind = this.kindFilter() === 'ALL' ? 'Raf' : this.kindFilter();
        this.labels.update(list => [
            { id: `lbl-${Date.now()}`, kind: kind as QrLabelItem['kind'], code: this.newCode.trim().toUpperCase(), title: this.newTitle.trim(), meta: 'Özel Etiket', selected: true },
            ...list
        ]);
        this.newCode = '';
        this.newTitle = '';
        this.toast.success('Etiket Eklendi', 'Yeni QR/Barkod etiketi yazdırma kuyruğuna eklendi.');
    }

    printLabels(): void {
        window.print();
    }
}
