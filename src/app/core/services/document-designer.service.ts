import { Injectable, signal } from '@angular/core';
import { escapeHtml } from '../security/security.util';

const STORAGE_KEY = 'multifo_doc_designer_v1';

export type DocTemplateType = 'invoice' | 'waybill' | 'bordro' | 'label';

export interface DocBlock {
  id: string;
  label: string;
  icon: string;
  visible: boolean;
}

export interface DocDesignConfig {
  id: string;
  name: string;
  type: DocTemplateType;
  accentColor: string;
  watermark: '' | 'TASLAK' | 'ASLI GİBİDİR' | 'ÖDENDİ';
  showQr: boolean;
  companyTitle: string;
  companyMeta: string;
  ibanText: string;
  footerNote: string;
  blocks: DocBlock[];
}

const DEFAULT_BLOCKS: DocBlock[] = [
  { id: 'header', label: 'Firma Başlığı & Logo Alanı', icon: 'business', visible: true },
  { id: 'party', label: 'Cari / Alıcı & VKN Bilgi Kutusu', icon: 'badge', visible: true },
  { id: 'lines', label: 'Kalem / Hareket Tablosu', icon: 'table_chart', visible: true },
  { id: 'totals', label: 'Matrah, KDV & Genel Toplam Özeti', icon: 'calculate', visible: true },
  { id: 'bank', label: 'Banka IBAN & Online Ödeme QR', icon: 'qr_code_2', visible: true },
  { id: 'signatures', label: 'Teslim Eden / Teslim Alan İmza & Kaşe', icon: 'draw', visible: true }
];

export const DEFAULT_DOC_TEMPLATES: Record<DocTemplateType, DocDesignConfig> = {
  invoice: {
    id: 'tpl-invoice',
    name: 'Standart e-Fatura (A4)',
    type: 'invoice',
    accentColor: '#111827',
    watermark: '',
    showQr: true,
    companyTitle: 'MULTİFO TİCARET & TEKNOLOJİ A.Ş.',
    companyMeta: 'VKN: 6140829104 · İstanbul Ticaret Sicil No: 418920 · mersis: 0614082910400001',
    ibanText: 'TR42 0006 2000 4120 0006 2984 11 (Garanti BBVA · TRY)',
    footerNote: 'İşbu fatura GİB UBL-TR 1.2 standartlarında düzenlenmiştir. 8 gün içinde itiraz edilmeyen fatura kabul edilmiş sayılır.',
    blocks: DEFAULT_BLOCKS.map(b => ({ ...b }))
  },
  waybill: {
    id: 'tpl-waybill',
    name: 'Sevk İrsaliyesi (A4)',
    type: 'waybill',
    accentColor: '#0f766e',
    watermark: 'ASLI GİBİDİR',
    showQr: true,
    companyTitle: 'MULTİFO LOJİSTİK & DEPO LTD. ŞTİ.',
    companyMeta: 'VKN: 6140829355 · Gebze Lojistik Üssü · Plaka: 34 MLT 2026',
    ibanText: 'Sevk Adresi: İkitelli OSB Mah. 14. Cad. No:8 Başakşehir / İstanbul',
    footerNote: 'Mallar eksiksiz, hasarsız ve mühürlü olarak teslim alınmıştır.',
    blocks: DEFAULT_BLOCKS.map(b => ({ ...b, visible: b.id !== 'totals' }))
  },
  bordro: {
    id: 'tpl-bordro',
    name: 'Resmi Çek / Senet Bordrosu (A4)',
    type: 'bordro',
    accentColor: '#1e3a8a',
    watermark: '',
    showQr: false,
    companyTitle: 'MULTİFO FİNANS & HAZİNE YÖNETİMİ',
    companyMeta: 'VKN: 6140829104 · Çek/Senet Giriş-Ciro-Tahsil Resmi Bordrosu',
    ibanText: 'Ağırlıklı Ortalama Vade: 48 Gün · Toplam Evrak: 3 Adet',
    footerNote: 'Yukarıda dökümü yazılı kıymetli evraklar karşılığında cari hesaba alacak/borç kaydedilmiştir.',
    blocks: DEFAULT_BLOCKS.map(b => ({ ...b, visible: b.id !== 'bank' }))
  },
  label: {
    id: 'tpl-label',
    name: 'Depo Raf & Kargo Etiketi (100×60mm)',
    type: 'label',
    accentColor: '#18181b',
    watermark: '',
    showQr: true,
    companyTitle: 'MULTİFO WMS · 3D DEPO',
    companyMeta: 'KOR-B / RAF-04 / KAT-2 · SKT: 12/2027',
    ibanText: 'SKU: ELK-325-NYM · LOT: L2026-12',
    footerNote: 'ZPL-II & Termal Yazıcı Uyumlu Etiket',
    blocks: DEFAULT_BLOCKS.map(b => ({ ...b, visible: ['header', 'party', 'bank'].includes(b.id) }))
  }
};

@Injectable({ providedIn: 'root' })
export class DocumentDesignerService {
  readonly savedTemplates = signal<DocDesignConfig[]>(this.load());

  reorderBlocks(blocks: DocBlock[], fromIdx: number, toIdx: number): DocBlock[] {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= blocks.length || toIdx >= blocks.length) {
      return [...blocks];
    }
    const copy = blocks.map(b => ({ ...b }));
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    return copy;
  }

  saveTemplate(config: DocDesignConfig): DocDesignConfig {
    const clean: DocDesignConfig = {
      ...config,
      id: `tpl-${Date.now()}`,
      name: config.name.trim() || 'Özel Belge Şablonu',
      blocks: config.blocks.map(b => ({ ...b }))
    };
    const next = [clean, ...this.savedTemplates()].slice(0, 12);
    this.savedTemplates.set(next);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
    return clean;
  }

  deleteTemplate(id: string): void {
    const next = this.savedTemplates().filter(t => t.id !== id);
    this.savedTemplates.set(next);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  }

  buildPrintableHtml(cfg: DocDesignConfig): string {
    const safeColor = /^#[0-9a-fA-F]{3,8}$/.test(cfg.accentColor) ? cfg.accentColor : '#111827';
    const visible = cfg.blocks.filter(b => b.visible);
    const sections = visible.map(b => {
      if (b.id === 'header') {
        return `<div style="border-bottom:3px solid ${safeColor};padding-bottom:12px;margin-bottom:16px;display:flex;justify-content:space-between;align-items:center;">
          <div>
            <h1 style="margin:0;font-size:20px;color:${safeColor};">${escapeHtml(cfg.companyTitle)}</h1>
            <div style="font-size:12px;color:#4b5563;margin-top:4px;">${escapeHtml(cfg.companyMeta)}</div>
          </div>
          <div style="text-align:right;font-size:12px;">
            <strong>${escapeHtml(cfg.name)}</strong><br/>Tarih: 19.12.2026<br/>Belge No: MLT2026000001842
          </div>
        </div>`;
      }
      if (b.id === 'party') {
        return `<div style="border:1px solid #d1d5db;border-radius:8px;padding:10px 14px;margin-bottom:14px;font-size:12px;">
          <strong>SAYIN: ANADOLU TEKNOLOJİ &amp; DAĞITIM A.Ş.</strong><br/>
          VKN: 3210987654 · Ümraniye Vergi Dairesi · İstanbul
        </div>`;
      }
      if (b.id === 'lines') {
        return `<table style="width:100%;border-collapse:collapse;margin-bottom:14px;font-size:12px;">
          <thead>
            <tr style="background:${safeColor};color:#fff;">
              <th style="padding:7px;text-align:left;">Kod / Açıklama</th>
              <th style="padding:7px;text-align:right;">Miktar</th>
              <th style="padding:7px;text-align:right;">Birim Fiyat</th>
              <th style="padding:7px;text-align:right;">Tutar</th>
            </tr>
          </thead>
          <tbody>
            <tr style="border-bottom:1px solid #e5e7eb;"><td style="padding:7px;">CNC Kontrol Panosu (Tip-A)</td><td style="padding:7px;text-align:right;">4 Adet</td><td style="padding:7px;text-align:right;">₺18.500,00</td><td style="padding:7px;text-align:right;">₺74.000,00</td></tr>
            <tr style="border-bottom:1px solid #e5e7eb;"><td style="padding:7px;">3x2.5mm NYM Bakır Kablo</td><td style="padding:7px;text-align:right;">10 Top</td><td style="padding:7px;text-align:right;">₺2.829,00</td><td style="padding:7px;text-align:right;">₺28.290,00</td></tr>
          </tbody>
        </table>`;
      }
      if (b.id === 'totals') {
        return `<div style="display:flex;justify-content:flex-end;margin-bottom:14px;">
          <table style="width:260px;font-size:12px;border-collapse:collapse;">
            <tr><td style="padding:4px 0;">Ara Toplam</td><td style="text-align:right;">₺102.290,00</td></tr>
            <tr><td style="padding:4px 0;">KDV (%20)</td><td style="text-align:right;">₺20.458,00</td></tr>
            <tr style="border-top:2px solid ${safeColor};font-weight:700;font-size:14px;"><td style="padding:6px 0;">GENEL TOPLAM</td><td style="text-align:right;">₺122.748,00</td></tr>
          </table>
        </div>`;
      }
      if (b.id === 'bank') {
        return `<div style="background:#f9fafb;border:1px dashed #9ca3af;border-radius:8px;padding:10px 14px;margin-bottom:14px;font-size:12px;">
          <strong>Ödeme / Banka Bilgisi:</strong> ${escapeHtml(cfg.ibanText)}
          ${cfg.showQr ? '<div style="margin-top:4px;color:#374151;">[GİB e-Belge &amp; Online Tahsilat QR Doğrulama Kodu Aktif]</div>' : ''}
        </div>`;
      }
      return `<div style="display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:22px;padding-top:14px;border-top:1px solid #e5e7eb;font-size:12px;">
        <div><strong>Teslim Eden / Kaşe &amp; İmza</strong><div style="height:44px;"></div></div>
        <div><strong>Teslim Alan / Kaşe &amp; İmza</strong><div style="height:44px;"></div></div>
      </div>`;
    }).join('');

    const watermarkHtml = cfg.watermark
      ? `<div style="position:fixed;top:42%;left:18%;font-size:64px;font-weight:800;color:rgba(0,0,0,0.06);transform:rotate(-28deg);pointer-events:none;">${escapeHtml(cfg.watermark)}</div>`
      : '';

    return `<!doctype html><html lang="tr"><head><meta charset="utf-8"/><title>${escapeHtml(cfg.name)}</title>
      <style>body{font-family:Segoe UI,Arial,sans-serif;color:#111827;margin:28px;}</style>
      </head><body>${watermarkHtml}${sections}
      <p style="margin-top:18px;font-size:11px;color:#6b7280;border-top:1px solid #e5e7eb;padding-top:8px;">${escapeHtml(cfg.footerNote)}</p>
      </body></html>`;
  }

  private load(): DocDesignConfig[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch { /* ignore */ }
    return [
      { ...DEFAULT_DOC_TEMPLATES.invoice, blocks: DEFAULT_DOC_TEMPLATES.invoice.blocks.map(b => ({ ...b })) },
      { ...DEFAULT_DOC_TEMPLATES.waybill, blocks: DEFAULT_DOC_TEMPLATES.waybill.blocks.map(b => ({ ...b })) }
    ];
  }
}
