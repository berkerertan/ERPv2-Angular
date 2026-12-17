import { SectorId } from './sector-profile.service';

export type BusinessSectorId = Exclude<SectorId, 'all'>;

export type ToolCategory =
  | 'ai-tahmin'
  | 'kar-maliyet'
  | 'musteri-qr'
  | 'otomasyon-belge';

export interface ToolField {
  key: string;
  label: string;
  type: 'number' | 'text' | 'select';
  defaultValue: number | string;
  unit?: string;
  min?: number;
  max?: number;
  step?: number;
  options?: { value: string; label: string }[];
}

export interface ToolKpi {
  label: string;
  value: string;
  tone?: 'lime' | 'warn' | 'danger' | 'info' | 'neutral';
}

export interface ToolBridgeLink {
  label: string;
  route: string;
  queryParams?: Record<string, string>;
  icon: string;
}

export interface ToolExecutionResult {
  kpis: ToolKpi[];
  insight: string;
  insightTone: 'lime' | 'warn' | 'danger' | 'info';
  whatsappMessage?: string;
  printTitle?: string;
  printLines?: { label: string; value: string }[];
  csvFilename?: string;
  csvHeaders?: string[];
  csvRows?: (string | number)[][];
  bridge?: ToolBridgeLink;
  trackCode?: string;
}

export interface InnovativeTool {
  id: string;
  sectorId: BusinessSectorId;
  order: number;
  title: string;
  shortDesc: string;
  category: ToolCategory;
  icon: string;
  badge: string;
  fields: ToolField[];
  evaluate: (values: Record<string, number | string>) => ToolExecutionResult;
}

export interface ToolRunRecord {
  id: string;
  toolId: string;
  toolTitle: string;
  sectorId: BusinessSectorId;
  summary: string;
  ranAt: string;
}

export const TOOL_CATEGORY_META: Record<ToolCategory, { label: string; icon: string }> = {
  'ai-tahmin': { label: 'AI & Tahmin', icon: 'auto_awesome' },
  'kar-maliyet': { label: 'Kâr & Maliyet', icon: 'calculate' },
  'musteri-qr': { label: 'Müşteri & QR/WA', icon: 'qr_code_2' },
  'otomasyon-belge': { label: 'Otomasyon & Belge', icon: 'description' }
};

export function num(values: Record<string, number | string>, key: string, fallback = 0): number {
  const n = Number(values[key]);
  return Number.isFinite(n) ? n : fallback;
}

export function str(values: Record<string, number | string>, key: string, fallback = ''): string {
  const v = values[key];
  return v !== undefined && v !== null && String(v).trim() !== '' ? String(v).trim() : fallback;
}

export function tl(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  return `₺${rounded.toLocaleString('tr-TR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export function pct(value: number): string {
  return `%${(Math.round(value * 10) / 10).toLocaleString('tr-TR')}`;
}
