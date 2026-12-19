import { Injectable, signal } from '@angular/core';
import { ModuleKey, SectorId } from './sector-profile.service';

export interface RolePreset {
  id: string;
  name: string;
  desc: string;
  allowedModules: ModuleKey[];
  canViewProfitability: boolean;
}

export interface TeamMemberInvite {
  id: string;
  fullName: string;
  email: string;
  roleName: string;
  allowedModules: ModuleKey[];
  canViewProfitability: boolean;
  status: 'Aktif' | 'Davet Gönderildi';
  invitedAt: string;
}

const STORAGE_KEY = 'multifo_team_roles_v1';

const SECTOR_ROLE_PRESETS: Record<Exclude<SectorId, 'all'>, RolePreset[]> = {
  'bakkal-market': [
    { id: 'r-cashier', name: 'Kasiyer', desc: 'Dokunmatik POS, veresiye girişi ve tartılı barkod; finans/kârlılık kapalı.', allowedModules: ['pos', 'cari'], canViewProfitability: false },
    { id: 'r-stock', name: 'Reyon & Depo Sorumlusu', desc: 'Stok sayımı, SKT raf alarmı ve barkod etiketleme.', allowedModules: ['inventory'], canViewProfitability: false },
    { id: 'r-owner', name: 'İşletme Sahibi / Muhasebe', desc: 'Z-Raporu, e-Arşiv, banka/kasa ve tüm raporlar.', allowedModules: ['pos', 'inventory', 'cari', 'finance', 'einvoice', 'enterprise'], canViewProfitability: true }
  ],
  'hirdavat-nalbur': [
    { id: 'r-counter', name: 'Tezgahtar / Kasiyer', desc: 'Hızlı satış, çoklu birim kesim ve usta emanet çıkışı.', allowedModules: ['pos', 'inventory', 'cari'], canViewProfitability: false },
    { id: 'r-wh', name: 'Depo & Şantiye Sevkiyat', desc: '3D depo raf bulucu, şantiye irsaliyesi ve mal kabul.', allowedModules: ['inventory', 'warehouse3d', 'operations'], canViewProfitability: false },
    { id: 'r-acc', name: 'Ön Muhasebe & Fatura', desc: 'Cari risk, çek/senet, zararına satış radarı ve e-Fatura.', allowedModules: ['cari', 'finance', 'einvoice', 'commerce'], canViewProfitability: true }
  ],
  'oto-tamir-yedek': [
    { id: 'r-advisor', name: 'Servis Danışmanı', desc: 'Plaka araç kabul, ekspertiz ve müşteri onay takibi.', allowedModules: ['afterSales', 'cari', 'commerce'], canViewProfitability: false },
    { id: 'r-tech', name: 'Usta / Teknisyen', desc: 'İş emri, 6 nokta ekspertiz ve 3D yedek parça raf bulucu.', allowedModules: ['afterSales', 'warehouse3d'], canViewProfitability: false },
    { id: 'r-parts', name: 'Yedek Parça & Fatura', desc: 'OEM parça stoğu, satın alma ve e-Fatura kesimi.', allowedModules: ['inventory', 'warehouse3d', 'einvoice', 'finance'], canViewProfitability: true }
  ],
  'boya-insaat': [
    { id: 'r-paint', name: 'Keşif & Renk Uzmanı', desc: 'Boya metraj, RAL/NCS reçeteleri ve teklif hazırlama.', allowedModules: ['inventory', 'commerce'], canViewProfitability: false },
    { id: 'r-ship', name: 'Palet & Şantiye Sevkiyat', desc: '3D depo, tonaj nakliye ve kısmi palet teslimatı.', allowedModules: ['warehouse3d', 'operations'], canViewProfitability: false },
    { id: 'r-fin', name: 'Müteahhit Risk & Finans', desc: 'Şantiye alt-cari limiti, çek/senet ve e-Fatura.', allowedModules: ['cari', 'finance', 'einvoice'], canViewProfitability: true }
  ],
  'hukuk-danismanlik': [
    { id: 'r-lawyer', name: 'Avukat / Stajyer', desc: 'Dava dosyaları, UYAP kesin süre ve saatlik efor kaydı.', allowedModules: ['cari', 'enterprise'], canViewProfitability: false },
    { id: 'r-clerk', name: 'Büro Katibi & Mali İşler', desc: 'Masraf avansı, harç takibi ve e-SMM taslak hazırlığı.', allowedModules: ['cari', 'finance', 'einvoice'], canViewProfitability: false },
    { id: 'r-partner', name: 'Ortak Avukat', desc: 'Tüm müvekkil dosyaları, tahsilat paylaşımı ve finans.', allowedModules: ['cari', 'finance', 'einvoice', 'enterprise'], canViewProfitability: true }
  ],
  'kafe-restoran': [
    { id: 'r-waiter', name: 'Garson / Servis', desc: 'Masa planı, adisyon açma, masa aktarma ve hesap bölme.', allowedModules: ['pos'], canViewProfitability: false },
    { id: 'r-kitchen', name: 'Mutfak / Bar Şefi', desc: 'Canlı KDS mutfak ekranı ve malzeme stok sayımı.', allowedModules: ['inventory'], canViewProfitability: false },
    { id: 'r-mgr', name: 'Kasa & Şube Müdürü', desc: 'Online paket havuzu, vardiya/puantaj ve gün sonu kasa.', allowedModules: ['pos', 'inventory', 'finance', 'einvoice', 'enterprise'], canViewProfitability: true }
  ],
  'klinik-guzellik': [
    { id: 'r-front', name: 'Resepsiyon & Randevu', desc: 'Çakışma kontrollü randevu defteri, kapora ve tahsilat.', allowedModules: ['pos', 'cari'], canViewProfitability: false },
    { id: 'r-spec', name: 'Uzman / Doktor', desc: 'Danışan anamnez notu ve seans paketi düşümü.', allowedModules: ['cari'], canViewProfitability: false },
    { id: 'r-admin', name: 'Klinik Müdürü', desc: 'Uzman prim hakedişi, kasa/banka ve e-Arşiv.', allowedModules: ['pos', 'cari', 'finance', 'einvoice', 'enterprise'], canViewProfitability: true }
  ],
  'tekstil-giyim': [
    { id: 'r-sales', name: 'Mağaza Satış Danışmanı', desc: 'POS kasa, beden matrisi ve hediye çeki/değişim.', allowedModules: ['pos', 'inventory'], canViewProfitability: false },
    { id: 'r-storewh', name: 'Mağaza Depo & Transfer', desc: 'Asorti kabul, askı etiketi ve şube beden transferi.', allowedModules: ['inventory', 'warehouse3d'], canViewProfitability: false },
    { id: 'r-smgr', name: 'Mağaza Müdürü', desc: 'Sezon indirimi, e-ticaret, kasa ve kârlılık.', allowedModules: ['pos', 'inventory', 'commerce', 'finance', 'einvoice'], canViewProfitability: true }
  ],
  'teknik-servis': [
    { id: 'r-desk', name: 'Servis Kabul & Müşteri', desc: 'IMEI arıza kabul, garanti sorgu ve onay SMS gönderimi.', allowedModules: ['afterSales', 'cari', 'pos'], canViewProfitability: false },
    { id: 'r-eng', name: 'Elektronik Teknisyeni', desc: 'Teşhis, 5 aşamalı onarım akışı ve yedek parça talebi.', allowedModules: ['afterSales', 'inventory', 'warehouse3d'], canViewProfitability: false },
    { id: 'r-lead', name: 'Servis Yöneticisi', desc: 'SLA gecikme radarı, net servis kârı ve e-Arşiv.', allowedModules: ['afterSales', 'inventory', 'finance', 'einvoice'], canViewProfitability: true }
  ],
  'toptan-dagitim': [
    { id: 'r-rep', name: 'Saha Plasiyer', desc: 'Bölge rut planı, sıcak satış, tahsilat ve araç deposu.', allowedModules: ['commerce', 'cari'], canViewProfitability: false },
    { id: 'r-load', name: 'Depo Yükleme Sorumlusu', desc: '3D depo, sabah araç yükleme ve palet depozito takibi.', allowedModules: ['inventory', 'warehouse3d', 'operations'], canViewProfitability: false },
    { id: 'r-credit', name: 'Finans & Risk Müdürü', desc: 'Bayi çek/senet limiti, B2B fiyatlar ve e-Fatura.', allowedModules: ['cari', 'commerce', 'finance', 'einvoice'], canViewProfitability: true }
  ],
  'uretim-atolye': [
    { id: 'r-plan', name: 'Üretim & Fason Planlama', desc: 'İş emirleri, BOM reçete, MRP ve fason sanal depo.', allowedModules: ['inventory', 'warehouse3d', 'operations'], canViewProfitability: false },
    { id: 'r-qc', name: 'Kalite Kontrol (KK)', desc: 'Parti kalite onayı, fiilî fire raporu ve revizyon.', allowedModules: ['afterSales', 'operations'], canViewProfitability: false },
    { id: 'r-plant', name: 'Atölye / Fabrika Müdürü', desc: 'Maliyet sapması, makine bakımı, personel ve finans.', allowedModules: ['inventory', 'warehouse3d', 'operations', 'finance', 'einvoice', 'enterprise'], canViewProfitability: true }
  ],
  'eticaret-pazaryeri': [
    { id: 'r-pick', name: 'Depo Toplama & Paketleme', desc: 'Picklist, 3D raf bulucu ve kargo desi etiketleme.', allowedModules: ['inventory', 'warehouse3d', 'operations'], canViewProfitability: false },
    { id: 'r-mp', name: 'Pazaryeri Operasyon', desc: 'Trendyol/HB/N11/Amazon sipariş, buffer stock ve iade.', allowedModules: ['commerce', 'afterSales'], canViewProfitability: true },
    { id: 'r-efin', name: 'E-Ticaret Finans', desc: 'Hakediş/ceza mutabakatı, net kâr ve toplu e-Arşiv.', allowedModules: ['commerce', 'finance', 'einvoice'], canViewProfitability: true }
  ]
};

const DEFAULT_MEMBERS: TeamMemberInvite[] = [
  {
    id: 'tm-1',
    fullName: 'Selin Kaya',
    email: 'selin@isletmem.com.tr',
    roleName: 'Ön Muhasebe & Fatura',
    allowedModules: ['cari', 'finance', 'einvoice'],
    canViewProfitability: true,
    status: 'Aktif',
    invitedAt: '12.12.2026'
  },
  {
    id: 'tm-2',
    fullName: 'Emre Demir',
    email: 'emre@isletmem.com.tr',
    roleName: 'Depo & Sevkiyat Sorumlusu',
    allowedModules: ['inventory', 'warehouse3d', 'operations'],
    canViewProfitability: false,
    status: 'Aktif',
    invitedAt: '15.12.2026'
  }
];

@Injectable({
  providedIn: 'root'
})
export class SectorTeamRolesService {
  readonly members = signal<TeamMemberInvite[]>(this.load());
  /** Canlı "Personel / Kasiyer / Usta / Avukat Gözüyle Gör" rol önizleme durumu */
  readonly activePreviewRole = signal<RolePreset | null>(null);

  startRolePreview(preset: RolePreset): void {
    this.activePreviewRole.set({ ...preset, allowedModules: [...preset.allowedModules] });
  }

  exitRolePreview(): void {
    this.activePreviewRole.set(null);
  }

  isModuleAllowedInPreview(moduleKey: ModuleKey): boolean {
    const preview = this.activePreviewRole();
    if (!preview) return true;
    return preview.allowedModules.includes(moduleKey);
  }

  getPresetsForSector(sectorId: SectorId): RolePreset[] {
    if (sectorId === 'all') {
      return [
        { id: 'r-all-cashier', name: 'Kasiyer / Satış', desc: 'Hızlı satış POS ve cari işlemler; kârlılık kapalı.', allowedModules: ['pos', 'cari'], canViewProfitability: false },
        { id: 'r-all-wh', name: 'Depo & 3D Raf Sorumlusu', desc: 'Ürünler, 3D depo maketi, sayım ve irsaliye.', allowedModules: ['inventory', 'warehouse3d', 'operations'], canViewProfitability: false },
        { id: 'r-all-acc', name: 'Finans & e-Fatura Uzmanı', desc: 'Banka/kasa, çek/senet, e-Fatura ve vergi takvimi.', allowedModules: ['cari', 'finance', 'einvoice'], canViewProfitability: true }
      ];
    }
    return SECTOR_ROLE_PRESETS[sectorId] ?? [];
  }

  inviteMember(fullName: string, email: string, preset: RolePreset): TeamMemberInvite | null {
    const cleanName = fullName.trim();
    const cleanEmail = email.trim();
    if (!cleanName || !cleanEmail) return null;
    const next: TeamMemberInvite = {
      id: 'tm-' + Date.now(),
      fullName: cleanName,
      email: cleanEmail,
      roleName: preset.name,
      allowedModules: [...preset.allowedModules],
      canViewProfitability: preset.canViewProfitability,
      status: 'Davet Gönderildi',
      invitedAt: 'Bugün'
    };
    this.persist([next, ...this.members()]);
    return next;
  }

  removeMember(id: string): void {
    this.persist(this.members().filter(m => m.id !== id));
  }

  private persist(list: TeamMemberInvite[]): void {
    this.members.set(list);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch {
      // ignore
    }
  }

  private load(): TeamMemberInvite[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw) as TeamMemberInvite[];
    } catch {
      // ignore
    }
    return DEFAULT_MEMBERS;
  }
}
