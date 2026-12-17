import { Injectable, signal } from '@angular/core';
import {
  BusinessSectorId,
  InnovativeTool,
  ToolExecutionResult,
  ToolRunRecord
} from './sector-innovations.models';
import { SECTOR_INNOVATIONS_A } from './sector-innovations-catalog-a';
import { SECTOR_INNOVATIONS_B } from './sector-innovations-catalog-b';

const STORAGE_KEY = 'multifo_innovations_v1';
const TRACK_STORAGE_KEY = 'multifo_public_tracks_v1';

export interface PublicTrackRecord {
  code: string;
  sectorLabel: string;
  title: string;
  customer: string;
  status: string;
  progressPct: number;
  updatedAt: string;
  eta: string;
  notes: string;
  steps: { label: string; done: boolean; active?: boolean }[];
}

interface InnovationsPersistedState {
  favorites: string[];
  runs: ToolRunRecord[];
}

const DEFAULT_PUBLIC_TRACKS: Record<string, PublicTrackRecord> = {
  'SRV-8821': {
    code: 'SRV-8821',
    sectorLabel: 'Teknik Servis & Elektronik',
    title: 'iPhone 15 Pro — OLED Ekran & Batarya Değişimi',
    customer: 'Mert D.',
    status: 'Kalite Kontrol & Test Aşamasında',
    progressPct: 78,
    updatedAt: 'Bugün 16:40',
    eta: 'Bugün 18:30',
    notes: 'Orijinal ekran montajı tamamlandı, FaceID ve TrueTone kalibrasyonu başarıyla geçti.',
    steps: [
      { label: 'Cihaz Kabul & IMEI Kaydı', done: true },
      { label: 'Arıza Tespiti & Müşteri Onayı', done: true },
      { label: 'Yedek Parça Montajı', done: true },
      { label: 'Kalite & Kalibrasyon Testi', done: false, active: true },
      { label: 'Teslime Hazır', done: false }
    ]
  },
  'OTO-34ABC192': {
    code: 'OTO-34ABC192',
    sectorLabel: 'Oto Tamir & Yedek Parça',
    title: '34 ABC 192 — Periyodik Bakım + Ön Fren Diski',
    customer: 'Hakan Y.',
    status: 'Lift Üzerinde Onarım Sürüyor',
    progressPct: 65,
    updatedAt: 'Bugün 15:15',
    eta: 'Bugün 17:45',
    notes: 'Müşteri dijital ek iş onayı (₺6.450) alındı. Ön disk ve balata montajı yapılıyor.',
    steps: [
      { label: 'Araç Kabul & 6 Nokta Ekspertiz', done: true },
      { label: 'Dijital Ek İş Onayı Alındı', done: true },
      { label: 'Parça Montajı & Lift İşlemi', done: false, active: true },
      { label: 'Yol Testi & Yıkama', done: false },
      { label: 'Teslime Hazır', done: false }
    ]
  },
  'TY-9481203': {
    code: 'TY-9481203',
    sectorLabel: 'E-Ticaret & Pazaryeri',
    title: 'Sipariş #TY-9481203 — HepsiJet (3 Desi)',
    customer: 'Deniz K. · İzmir',
    status: 'Kargoya Teslim Edildi',
    progressPct: 75,
    updatedAt: 'Bugün 14:20',
    eta: 'Yarın 13:00 - 17:00',
    notes: 'Ürün darbe korumalı kutuda paketlenip transfer merkezine yönlendirildi.',
    steps: [
      { label: 'Sipariş Onaylandı', done: true },
      { label: 'Depoda Toplandı & Paketlendi', done: true },
      { label: 'Kargo Taşımada (HepsiJet)', done: false, active: true },
      { label: 'Teslim Edildi', done: false }
    ]
  },
  'MASA-BAHCE-04': {
    code: 'MASA-BAHCE-04',
    sectorLabel: 'Kafe & Restoran',
    title: 'Masa BAHCE-04 — Canlı QR Menü & Sipariş Durumu',
    customer: 'Bahçe Masa 04',
    status: 'Siparişiniz Mutfakta Hazırlanıyor',
    progressPct: 60,
    updatedAt: 'Az önce',
    eta: '~8 Dakika',
    notes: '2× Flat White, 1× Trüflü Smash Burger bar ve mutfak ekranına iletildi.',
    steps: [
      { label: 'QR Sipariş Alındı', done: true },
      { label: 'Mutfak & Bar Hazırlıyor', done: false, active: true },
      { label: 'Masaya Servis Edildi', done: false }
    ]
  }
};

@Injectable({ providedIn: 'root' })
export class SectorInnovationsService {
  readonly allTools: InnovativeTool[] = [...SECTOR_INNOVATIONS_A, ...SECTOR_INNOVATIONS_B];

  private readonly persisted = signal<InnovationsPersistedState>(this.loadState());
  private readonly customTracks = signal<Record<string, PublicTrackRecord>>(this.loadTracks());

  readonly favorites = () => this.persisted().favorites;
  readonly recentRuns = () => this.persisted().runs;

  getToolsForSector(sectorId: BusinessSectorId): InnovativeTool[] {
    return this.allTools.filter(t => t.sectorId === sectorId).sort((a, b) => a.order - b.order);
  }

  getToolById(toolId: string): InnovativeTool | undefined {
    return this.allTools.find(t => t.id === toolId);
  }

  getDefaultValues(tool: InnovativeTool): Record<string, number | string> {
    const out: Record<string, number | string> = {};
    for (const f of tool.fields) out[f.key] = f.defaultValue;
    return out;
  }

  isFavorite(toolId: string): boolean {
    return this.persisted().favorites.includes(toolId);
  }

  toggleFavorite(toolId: string): void {
    this.persisted.update(curr => {
      const exists = curr.favorites.includes(toolId);
      const favorites = exists
        ? curr.favorites.filter(id => id !== toolId)
        : [toolId, ...curr.favorites];
      const next = { ...curr, favorites };
      this.saveState(next);
      return next;
    });
  }

  recordRun(tool: InnovativeTool, result: ToolExecutionResult): void {
    const primaryKpi = result.kpis[0] ? `${result.kpis[0].label}: ${result.kpis[0].value}` : result.insight.slice(0, 60);
    const entry: ToolRunRecord = {
      id: `run-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      toolId: tool.id,
      toolTitle: tool.title,
      sectorId: tool.sectorId,
      summary: primaryKpi,
      ranAt: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
    };
    this.persisted.update(curr => {
      const runs = [entry, ...curr.runs].slice(0, 30);
      const next = { ...curr, runs };
      this.saveState(next);
      return next;
    });

    if (result.trackCode) {
      this.registerPublicTrack(result.trackCode, {
        code: result.trackCode.toUpperCase(),
        sectorLabel: tool.title,
        title: `${result.trackCode.toUpperCase()} — ${tool.title}`,
        customer: 'Multifo Müşterisi',
        status: 'İşlem Kaydedildi · Aktif Takipte',
        progressPct: 55,
        updatedAt: `Bugün ${entry.ranAt}`,
        eta: 'En kısa sürede bilgilendirileceksiniz',
        notes: result.insight,
        steps: [
          { label: 'Kayıt Oluşturuldu', done: true },
          { label: 'İşlem / Hazırlık Sürecinde', done: false, active: true },
          { label: 'Kalite Kontrol', done: false },
          { label: 'Teslime Hazır', done: false }
        ]
      });
    }
  }

  registerPublicTrack(code: string, record: PublicTrackRecord): void {
    const key = code.trim().toUpperCase();
    if (!key) return;
    this.customTracks.update(curr => {
      const next = { ...curr, [key]: record };
      try { localStorage.setItem(TRACK_STORAGE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  }

  resolveTrackingRecord(rawCode: string): PublicTrackRecord | null {
    const key = (rawCode || '').trim().toUpperCase();
    if (!key) return null;
    const custom = this.customTracks()[key];
    if (custom) return custom;
    if (DEFAULT_PUBLIC_TRACKS[key]) return DEFAULT_PUBLIC_TRACKS[key];
    // Dinamik fallback: SRV- / OTO- / TRZ- / RND- / MASA- / TY- öneki olan geçerli kodlar için canlı örnek kayıt
    if (/^(SRV|OTO|TRZ|RND|MASA|TY)-[A-Z0-9-]{3,}$/.test(key)) {
      const prefix = key.split('-')[0];
      const map: Record<string, { sector: string; status: string }> = {
        SRV: { sector: 'Teknik Servis & Elektronik', status: 'Arıza Tespiti & Parça Hazırlığı' },
        OTO: { sector: 'Oto Tamir & Yedek Parça', status: 'Servis Lift İşleminde' },
        TRZ: { sector: 'Tekstil & Tadilat', status: 'Terzi İşleminde — Teslime Hazırlanıyor' },
        RND: { sector: 'Klinik & Randevu', status: 'Randevunuz Onaylandı ✓' },
        MASA: { sector: 'Kafe & Restoran QR', status: 'Siparişiniz Mutfakta Hazırlanıyor' },
        TY: { sector: 'E-Ticaret Kargo Takip', status: 'Kargo Transfer Merkezinde' }
      };
      const meta = map[prefix] ?? { sector: 'Multifo Takip', status: 'İşlemde' };
      return {
        code: key,
        sectorLabel: meta.sector,
        title: `${key} — Canlı Müşteri Takip Kaydı`,
        customer: 'Değerli Müşterimiz',
        status: meta.status,
        progressPct: 60,
        updatedAt: 'Bugün · Canlı',
        eta: 'Tamamlandığında WhatsApp ile bildirilecektir',
        notes: 'Kaydınız Multifo ERP üzerinden anlık senkronize edilmektedir.',
        steps: [
          { label: 'Kayıt Alındı', done: true },
          { label: meta.status, done: false, active: true },
          { label: 'Teslim / Tamamlandı', done: false }
        ]
      };
    }
    return null;
  }

  getSampleTrackCodes(): { code: string; label: string }[] {
    return [
      { code: 'SRV-8821', label: 'Teknik Servis (iPhone 15 Pro)' },
      { code: 'OTO-34ABC192', label: 'Oto Tamir (34 ABC 192)' },
      { code: 'TY-9481203', label: 'E-Ticaret Kargo (HepsiJet)' },
      { code: 'MASA-BAHCE-04', label: 'Kafe QR Masa (BAHCE-04)' }
    ];
  }

  private loadState(): InnovationsPersistedState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.favorites) && Array.isArray(parsed.runs)) {
          return parsed;
        }
      }
    } catch { /* ignore */ }
    return {
      favorites: ['bkl-01-smart-order', 'etc-01-mp-net-profit', 'srv-01-qr-portal', 'oto-01-qr-track'],
      runs: []
    };
  }

  private saveState(state: InnovationsPersistedState): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch { /* ignore */ }
  }

  private loadTracks(): Record<string, PublicTrackRecord> {
    try {
      const raw = localStorage.getItem(TRACK_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch { /* ignore */ }
    return {};
  }
}
