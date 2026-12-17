import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { SectorId, SectorProfile, SectorProfileService } from '../../core/services/sector-profile.service';
import {
  AutoChecklist,
  AutoJobOrder,
  CafeTable,
  ClinicAppointment,
  EmanetRecord,
  LegalCaseFile,
  SectorStudioService,
  TechRepairTicket,
  TextileMatrixRow,
  VeresiyeEntry,
  WorkshopJob
} from '../../core/services/sector-studio.service';
import {
  AutoApprovalRecord,
  HardwarePriceWatchItem,
  SectorPainkillersService,
  UnbilledSiteWaybill
} from '../../core/services/sector-painkillers.service';
import { ToastService } from '../../core/services/toast.service';
import { buildSafeCsv, escapeHtml } from '../../core/security/security.util';
import { SectorInnovationsHubComponent } from './sector-innovations-hub.component';

@Component({
  selector: 'app-sector-studio',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, SectorInnovationsHubComponent],
  templateUrl: './sector-studio.component.html',
  styleUrl: './sector-studio.component.css'
})
export class SectorStudioComponent implements OnInit {
  readonly Math = Math;
  public sectorService = inject(SectorProfileService);
  public studio = inject(SectorStudioService);
  public pk = inject(SectorPainkillersService);
  private toast = inject(ToastService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  // ---- Pain-killer form signals ----
  zExpected = signal(51200);
  zCash = signal(20400);
  zCard = signal(22100);
  zMealCard = signal(6300);
  zCredit = signal(2400);

  readonly zLiveDiff = computed(() =>
    Math.round(((this.zCash() + this.zCard() + this.zMealCard() + this.zCredit()) - this.zExpected()) * 100) / 100
  );

  hwHikeCategory = signal<HardwarePriceWatchItem['category'] | 'Tümü'>('Kablo');
  hwHikePct = signal(12);

  readonly hwLossCount = computed(() =>
    this.pk.state().hardwarePriceWatch.filter(i => i.salePrice < i.cost * (1 + i.minMarginPct / 100)).length
  );

  distCollected = signal(180000);
  distExpenses = signal(12500);
  distFeePct = signal(15);

  readonly execDistribution = computed(() =>
    this.pk.distributeExecutionCollection(this.distCollected(), this.distExpenses(), this.distFeePct())
  );

  readonly viewingSectorId = signal<Exclude<SectorId, 'all'>>('bakkal-market');
  readonly studioView = signal<'innovations' | 'operations'>('innovations');

  readonly viewingProfile = computed<SectorProfile>(() => {
    const id = this.viewingSectorId();
    return this.sectorService.sectors.find(s => s.id === id) ?? this.sectorService.sectors[0];
  });

  // =======================================================
  // 1. BAKKAL & MARKET
  // =======================================================
  newVeresiyeName = '';
  newVeresiyePhone = '';
  newVeresiyeNote = '';
  newVeresiyeAmount = 250;
  newVeresiyeLimit = 3000;
  scaleBarcodeInput = signal('2800102006504');

  readonly scaleDecoded = computed(() =>
    this.studio.decodeEan13ScaleBarcode(this.scaleBarcodeInput())
  );

  readonly totalVeresiye = computed(() =>
    this.studio.state().veresiye.reduce((sum, v) => sum + v.balance, 0)
  );

  readonly overLimitVeresiyeCount = computed(() =>
    this.studio.state().veresiye.filter(v => v.balance > v.creditLimit).length
  );

  readonly totalSktWasteLoss = computed(() =>
    this.studio.state().sktAlerts
      .filter(a => a.writtenOff)
      .reduce((sum, a) => sum + a.qty * a.unitCost, 0)
  );

  // =======================================================
  // 2. HIRDAVAT & NALBUR
  // =======================================================
  convUnitType = signal<'rulo' | 'kutu' | 'cuval'>('rulo');
  convItemLabel = signal('3x2.5 NYM Kablo');
  convPackSize = signal(100);
  convQtySold = signal(35);
  convPackPrice = signal(1850);
  convWastePct = signal(5);
  fxRateBoostPct = signal(8);
  cutQuoteLines = signal<{ label: string; qty: number; unit: string; total: number }[]>([
    { label: 'PPRC 25mm Boru (4m Boy)', qty: 18, unit: 'Metre', total: 1240 }
  ]);

  readonly convResult = computed(() => {
    const pack = Math.max(1, this.convPackSize());
    const qty = Math.max(0, this.convQtySold());
    const waste = Math.max(0, this.convWastePct());
    const effectiveQty = qty * (1 + waste / 100);
    const unitPrice = this.convPackPrice() / pack;
    const totalPrice = Math.round(effectiveQty * unitPrice * 100) / 100;
    const packsUsed = Math.round((effectiveQty / pack) * 100) / 100;
    const fxBoostedTotal = Math.round(totalPrice * (1 + this.fxRateBoostPct() / 100) * 100) / 100;
    return {
      effectiveQty: Math.round(effectiveQty * 10) / 10,
      unitPrice: Math.round(unitPrice * 100) / 100,
      totalPrice,
      fxBoostedTotal,
      packsUsed
    };
  });

  readonly cutQuoteTotal = computed(() =>
    this.cutQuoteLines().reduce((s, l) => s + l.total, 0)
  );

  newEmanetCraftsman = '';
  newEmanetSite = '';
  newEmanetItem = '';
  newEmanetQty = '1 Set';
  newEmanetDeposit = 1000;
  newEmanetDailyRent = 250;

  // =======================================================
  // 3. OTO TAMİR & YEDEK PARÇA
  // =======================================================
  newPlate = '';
  newVehicle = '';
  newKm = 95000;
  newOwner = '';
  newAutoIssue = '';
  newAutoTech = 'Mustafa Usta';
  newPartsCost = 2800;
  newLaborCost = 1800;
  oemQuery = signal('');
  selectedAutoJobId = signal<string>('aj1');

  readonly checklistKeys: { key: keyof AutoChecklist; label: string }[] = [
    { key: 'fren', label: 'Fren' },
    { key: 'lastik', label: 'Lastik' },
    { key: 'aku', label: 'Akü' },
    { key: 'yag', label: 'Yağ' },
    { key: 'klima', label: 'Klima' },
    { key: 'aydinlatma', label: 'Aydınlatma' }
  ];

  readonly oemCatalog = [
    { oem: '03L198119F', name: 'Triger Kayış & Devirdaim Seti (1.6 TDI)', alt: 'INA 530 0550 32 / Gates KP25649XS', shelf: 'A2-K3', origPrice: 8900, altPrice: 6150, stock: 7 },
    { oem: '1K0698151F', name: 'Ön Fren Balata Takımı (VAG Grubu)', alt: 'Bosch 0 986 494 019 / Ferodo FDB1635', shelf: 'B1-K2', origPrice: 3400, altPrice: 1890, stock: 19 },
    { oem: '7701477028', name: 'Debriyaj Baskı Balata + Bilya (1.5 dCi)', alt: 'LuK 623 3241 09 / Valeo 826818', shelf: 'C1-K4', origPrice: 11200, altPrice: 7850, stock: 4 },
    { oem: '90915-YZZE1', name: 'Yağ Filtresi & 5W-30 5L Bakım Kiti', alt: 'Mann W68/3 + Castrol Edge 5W-30', shelf: 'A1-K1', origPrice: 2450, altPrice: 1790, stock: 34 }
  ];

  readonly filteredOem = computed(() => {
    const q = this.oemQuery().trim().toLowerCase();
    if (!q) return this.oemCatalog;
    return this.oemCatalog.filter(x =>
      x.oem.toLowerCase().includes(q) || x.name.toLowerCase().includes(q) || x.alt.toLowerCase().includes(q)
    );
  });

  // =======================================================
  // 4. BOYA & İNŞAAT MALZEMELERİ
  // =======================================================
  paintAreaM2 = signal(180);
  paintCoats = signal(2);
  paintCoverage = signal(10);
  paintBucketLiters = signal(15);
  paintBucketPrice = signal(2450);
  logisticsPallets = signal(6);
  logisticsKgPerPallet = signal(850);

  readonly paintCalc = computed(() => {
    const area = Math.max(1, this.paintAreaM2());
    const litersNeeded = Math.ceil((area * this.paintCoats()) / Math.max(1, this.paintCoverage()));
    const buckets = Math.ceil(litersNeeded / Math.max(1, this.paintBucketLiters()));
    const primerLiters = Math.ceil(area / 12);
    const puttyKg = Math.ceil(area * 0.45);
    const paintCost = buckets * this.paintBucketPrice();
    const primerCost = Math.ceil(primerLiters / 15) * 1180;
    const puttyCost = Math.ceil(puttyKg / 25) * 420;
    const totalCost = paintCost + primerCost + puttyCost;
    return { litersNeeded, buckets, primerLiters, puttyKg, paintCost, totalCost };
  });

  readonly tonnagePlan = computed(() => {
    const totalKg = Math.max(1, this.logisticsPallets()) * Math.max(50, this.logisticsKgPerPallet());
    const tons = Math.round((totalKg / 1000) * 100) / 100;
    let vehicle = 'Panelvan / Doblo (≤1.2 Ton)';
    let freightCost = 1450;
    if (tons > 15) { vehicle = 'TIR / Dorse (24 Ton)'; freightCost = 14800; }
    else if (tons > 6) { vehicle = '10 Teker Kamyon (15 Ton)'; freightCost = 8900; }
    else if (tons > 1.2) { vehicle = 'Açık Kasa Kamyonet (6 Ton)'; freightCost = 3650; }
    return { totalKg, tons, vehicle, freightCost };
  });

  newPaintCustomer = '';
  newPaintProject = '';
  newPaintRal = 'RAL 9010 Saf Beyaz';
  newPaintHex = '#F1F0EA';
  newPaintBase = 'Silikonlu İç Cephe';

  // =======================================================
  // 5. HUKUK & DANIŞMANLIK BÜROSU
  // =======================================================
  newCaseNo = '';
  newCaseClient = '';
  newCaseCourt = '';
  newCaseSubject = '';
  newCaseHearing = '18.01.2027';
  newCaseAdvance = 15000;
  newCaseRate = 3500;

  esmmClientName = signal('Atlas Lojistik A.Ş.');
  esmmGrossFee = signal(49000);
  esmmCorporate = signal(true);

  readonly esmmCalc = computed(() =>
    this.studio.calculateEsmm(this.esmmGrossFee(), this.esmmCorporate())
  );

  execPrincipal = signal(250000);
  execDays = signal(180);
  execAnnualRate = signal(24);

  readonly execCalc = computed(() => {
    const principal = Math.max(0, this.execPrincipal());
    const interest = Math.round((principal * (this.execAnnualRate() / 100) * (Math.max(0, this.execDays()) / 365)) * 100) / 100;
    const attorneyFee = Math.round(Math.max(18000, principal * 0.16) * 100) / 100;
    const total = Math.round((principal + interest + attorneyFee) * 100) / 100;
    return { interest, attorneyFee, total };
  });

  // =======================================================
  // 6. KAFE & RESTORAN
  // =======================================================
  selectedTableId = signal<string>('t1');
  splitGuests = signal(2);
  transferTargetId = signal<string>('t2');

  readonly quickCafeMenu = [
    { name: 'Flat White', price: 135, cost: 32 },
    { name: 'Türk Kahvesi', price: 85, cost: 14 },
    { name: 'Tereyağlı Kruvasan', price: 110, cost: 38 },
    { name: 'San Sebastian', price: 195, cost: 62 },
    { name: 'Trüflü Burger', price: 340, cost: 132 },
    { name: 'Ev Yapımı Limonata', price: 95, cost: 18 }
  ];

  readonly selectedTable = computed<CafeTable | undefined>(() =>
    this.studio.state().cafeTables.find(t => t.id === this.selectedTableId())
  );

  // =======================================================
  // 7. KLİNİK, KUAFÖR & RANDEVU
  // =======================================================
  newApptTime = '16:00';
  newApptClient = '';
  newApptSpecialist = 'Uzm. Elif Korkmaz';
  newApptService = 'Bakım Seansı';
  newApptSessions = 6;
  newApptFee = 1900;
  newApptNote = '';

  readonly specialistPayouts = computed(() => {
    const map = new Map<string, { specialist: string; count: number; revenue: number; payout: number }>();
    for (const ap of this.studio.state().appointments) {
      const cur = map.get(ap.specialist) ?? { specialist: ap.specialist, count: 0, revenue: 0, payout: 0 };
      cur.count += 1;
      cur.revenue += ap.fee;
      cur.payout += Math.round(ap.fee * (ap.commissionPct / 100));
      map.set(ap.specialist, cur);
    }
    return Array.from(map.values());
  });

  // =======================================================
  // 8. TEKSTİL, GİYİM & MAĞAZA
  // =======================================================
  seasonDiscountPct = signal(20);
  readonly sizeKeys: (keyof TextileMatrixRow['sizes'])[] = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
  newVoucherCustomer = '';
  newVoucherAmount = 1000;

  readonly criticalTextileSizes = computed(() => {
    const alerts: { sku: string; model: string; color: string; size: string; qty: number }[] = [];
    for (const row of this.studio.state().textileMatrix) {
      for (const sz of this.sizeKeys) {
        if (row.sizes[sz] <= 2) {
          alerts.push({ sku: row.sku, model: row.model, color: row.color, size: sz, qty: row.sizes[sz] });
        }
      }
    }
    return alerts;
  });

  // =======================================================
  // 9. TEKNİK SERVİS & ELEKTRONİK
  // =======================================================
  newTechImei = '';
  newTechDevice = '';
  newTechCustomer = '';
  newTechIssue = '';
  newTechTechnician = 'Kerem T.';
  newTechWarranty = false;
  newTechPartCost = 900;
  newTechEstimate = 2200;
  imeiLookupQuery = signal('');

  readonly filteredTechTickets = computed(() => {
    const q = this.imeiLookupQuery().trim().toLowerCase();
    const list = this.studio.state().techTickets;
    if (!q) return list;
    return list.filter(t =>
      t.imei.toLowerCase().includes(q) || t.device.toLowerCase().includes(q) || t.customer.toLowerCase().includes(q)
    );
  });

  readonly totalTechNetProfit = computed(() =>
    this.studio.state().techTickets.reduce((s, t) => s + (t.warranty ? -t.partCost : t.estimate - t.partCost), 0)
  );

  // =======================================================
  // 11. ÜRETİM & ATÖLYE
  // =======================================================
  mfgRawMaterial = signal(420);
  mfgLabor = signal(180);
  mfgOverhead = signal(75);
  mfgWastePct = signal(6);
  mfgActualWastePct = signal(9);
  mfgTargetMarginPct = signal(32);

  newJobOrderNo = '';
  newJobProduct = '';
  newJobStation = 'CNC Lazer & Abkant';
  newJobQty = 50;
  newJobDue = '29.12.2026';

  readonly mfgUnitCalc = computed(() => {
    const stdCost = Math.round((this.mfgRawMaterial() * (1 + this.mfgWastePct() / 100) + this.mfgLabor() + this.mfgOverhead()) * 100) / 100;
    const actualCost = Math.round((this.mfgRawMaterial() * (1 + this.mfgActualWastePct() / 100) + this.mfgLabor() + this.mfgOverhead()) * 100) / 100;
    const wasteVariance = Math.round((actualCost - stdCost) * 100) / 100;
    const margin = Math.min(80, Math.max(5, this.mfgTargetMarginPct()));
    const targetPrice = Math.round((actualCost / (1 - margin / 100)) * 100) / 100;
    return { stdCost, actualCost, wasteVariance, targetPrice, unitProfit: Math.round((targetPrice - actualCost) * 100) / 100 };
  });

  // =======================================================
  // 12. E-TİCARET & PAZARYERİ
  // =======================================================
  boxW = signal(32);
  boxL = signal(24);
  boxH = signal(16);

  readonly desiComparison = computed(() =>
    this.studio.compareShippingDesi(this.boxW(), this.boxL(), this.boxH())
  );

  readonly marketplaceKpis = computed(() => {
    const orders = this.studio.state().marketplaceOrders;
    let totalNet = 0;
    let returnLoss = 0;
    let pendingCount = 0;
    for (const o of orders) {
      const net = this.studio.computeMarketplaceNet(o).netProfit;
      if (o.status === 'İade') returnLoss += Math.abs(net);
      else totalNet += net;
      if (o.status === 'Yeni') pendingCount += 1;
    }
    return { totalNet: Math.round(totalNet), returnLoss: Math.round(returnLoss), pendingCount };
  });

  ngOnInit(): void {
    this.route.queryParamMap.subscribe(params => {
      const qView = params.get('view');
      if (qView === 'operations' || qView === 'innovations') {
        this.studioView.set(qView);
      }
      const qSector = params.get('sector') as SectorId | null;
      if (qSector && qSector !== 'all' && this.sectorService.sectors.some(s => s.id === qSector)) {
        this.viewingSectorId.set(qSector);
        return;
      }
      const active = this.sectorService.activeSectorId();
      if (active !== 'all') {
        this.viewingSectorId.set(active);
      }
    });
  }

  selectViewingSector(id: SectorId): void {
    if (id === 'all') {
      this.sectorService.setSector('all');
      this.toast.success('Full Demo Modu', '50+ ortak modül ve 12 sektörün tamamı aktif.');
      return;
    }
    this.viewingSectorId.set(id);
  }

  applySectorToWorkspace(): void {
    const id = this.viewingSectorId();
    this.sectorService.setSector(id);
    this.toast.success('Çalışma Alanı Uyarlandı', `Menü ve modüller "${this.viewingProfile().name}" profiline göre yapılandırıldı.`);
  }

  enableAllDemoModules(): void {
    this.sectorService.setSector('all');
    this.toast.success('Tümü Açık (Full Demo)', 'Tüm 50+ ortak ERP modülü ve 12 sektör stüdyosu açıldı.');
  }

  // ---- Shared Safe Utilities ----
  copyText(text: string, label: string): void {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    this.toast.success('Panoya Kopyalandı', label);
  }

  private downloadCsv(filename: string, headers: string[], rows: unknown[][]): void {
    const csv = buildSafeCsv(headers, rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    this.toast.success('CSV İndirildi', filename);
  }

  private openSafePrint(title: string, bodyHtml: string): void {
    const win = window.open('', '_blank', 'width=820,height=720,noopener,noreferrer');
    if (!win) {
      this.toast.warning('Yazdırma Engellendi', 'Tarayıcı açılır pencere iznini etkinleştirin.');
      return;
    }
    win.opener = null;
    win.document.write(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
      <style>
        body { font-family: Arial, sans-serif; color: #111827; padding: 24px; line-height: 1.45; }
        h1 { font-size: 18px; margin: 0 0 6px; border-bottom: 2px solid #111827; padding-bottom: 6px; }
        .meta { font-size: 12px; color: #4b5563; margin-bottom: 14px; }
        table { width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 13px; }
        th, td { border: 1px solid #d1d5db; padding: 7px 9px; text-align: left; }
        th { background: #f3f4f6; }
        .tot { font-weight: 700; font-size: 15px; text-align: right; margin-top: 12px; }
        .sign { display: flex; justify-content: space-between; margin-top: 40px; font-size: 12px; }
      </style></head><body>${bodyHtml}<script>window.print();</script></body></html>`);
    win.document.close();
  }

  // ---- 1. Bakkal & Market Actions ----
  submitVeresiye(): void {
    if (!this.newVeresiyeName.trim()) return;
    this.studio.addVeresiyeCustomer(this.newVeresiyeName, this.newVeresiyePhone, this.newVeresiyeNote, this.newVeresiyeAmount, this.newVeresiyeLimit);
    this.toast.success('Veresiye Kaydedildi', `${this.newVeresiyeName} hesabına ₺${this.newVeresiyeAmount} işlendi.`);
    this.newVeresiyeName = '';
    this.newVeresiyePhone = '';
    this.newVeresiyeNote = '';
    this.newVeresiyeAmount = 250;
  }

  copyVeresiyeReminder(v: VeresiyeEntry): void {
    const msg = `Merhaba ${v.customer}, Multifo Market açık hesap bakiyeniz ₺${v.balance.toLocaleString('tr-TR')} (Son işlem: ${v.lastNote}). İyi günler dileriz.`;
    this.copyText(msg, `${v.customer} WhatsApp/SMS hatırlatma metni`);
  }

  printVeresiyeStatement(): void {
    const rows = this.studio.state().veresiye.map(v =>
      `<tr><td>${escapeHtml(v.customer)}</td><td>${escapeHtml(v.phone)}</td><td>${escapeHtml(v.lastNote)}</td><td>₺${escapeHtml(v.balance.toLocaleString('tr-TR'))}</td></tr>`
    ).join('');
    this.openSafePrint('Multifo Veresiye Ekstresi', `
      <h1>MULTIFO — MAHALLE VERESİYE DEFTERİ ÖZETİ</h1>
      <div class="meta">Tarih: ${escapeHtml(new Date().toLocaleDateString('tr-TR'))}</div>
      <table><thead><tr><th>Müşteri</th><th>Telefon</th><th>Son Not</th><th>Bakiye</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="tot">Toplam Açık Veresiye: ₺${escapeHtml(this.totalVeresiye().toLocaleString('tr-TR'))}</div>
    `);
  }

  exportVeresiyeCsv(): void {
    this.downloadCsv(
      'multifo-veresiye-defteri.csv',
      ['Müşteri', 'Telefon', 'Son İşlem', 'Bakiye (TL)', 'Kredi Limiti (TL)', 'Güncelleme'],
      this.studio.state().veresiye.map(v => [v.customer, v.phone, v.lastNote, v.balance, v.creditLimit, v.updatedAt])
    );
  }

  // ---- 2. Hırdavat & Nalbur Actions ----
  addCutToQuote(): void {
    const res = this.convResult();
    const unitMap = { rulo: 'Metre', kutu: 'Adet', cuval: 'Kg' };
    this.cutQuoteLines.update(list => [
      ...list,
      { label: this.convItemLabel().trim() || 'Kesim Kalemi', qty: res.effectiveQty, unit: unitMap[this.convUnitType()], total: res.totalPrice }
    ]);
    this.toast.success('Teklif Sepetine Eklendi', `${this.convItemLabel()} — ₺${res.totalPrice}`);
  }

  printHardwareQuote(): void {
    const subtotal = this.cutQuoteTotal();
    const kdv = Math.round(subtotal * 0.20 * 100) / 100;
    const rows = this.cutQuoteLines().map(l =>
      `<tr><td>${escapeHtml(l.label)}</td><td>${escapeHtml(l.qty)} ${escapeHtml(l.unit)}</td><td>₺${escapeHtml(l.total.toLocaleString('tr-TR'))}</td></tr>`
    ).join('');
    this.openSafePrint('Multifo Hırdavat Şantiye Teklifi', `
      <h1>MULTIFO — HIRDAVAT &amp; ŞANTİYE KESİM TEKLİFİ</h1>
      <div class="meta">Tarih: ${escapeHtml(new Date().toLocaleDateString('tr-TR'))} · Geçerlilik: 7 Gün</div>
      <table><thead><tr><th>Malzeme</th><th>Miktar (Fire Dahil)</th><th>Tutar</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="tot">Ara Toplam: ₺${escapeHtml(subtotal.toLocaleString('tr-TR'))} · KDV (%20): ₺${escapeHtml(kdv.toLocaleString('tr-TR'))} · GENEL TOPLAM: ₺${escapeHtml((subtotal + kdv).toLocaleString('tr-TR'))}</div>
    `);
  }

  submitEmanet(): void {
    if (!this.newEmanetCraftsman.trim() || !this.newEmanetItem.trim()) return;
    this.studio.addEmanet(this.newEmanetCraftsman, this.newEmanetSite, this.newEmanetItem, this.newEmanetQty, this.newEmanetDeposit, this.newEmanetDailyRent);
    this.toast.success('Emanet Kaydedildi', `${this.newEmanetCraftsman} — ${this.newEmanetItem}`);
    this.newEmanetCraftsman = '';
    this.newEmanetSite = '';
    this.newEmanetItem = '';
  }

  printEmanetSlip(e: EmanetRecord): void {
    const rentTotal = e.dailyRent * e.daysOut;
    this.openSafePrint('Emanet Teslim Tutanağı', `
      <h1>MULTIFO — USTA &amp; ŞANTİYE EMANET TESLİM TUTANAĞI</h1>
      <table>
        <tr><th>Teslim Alan Usta / Ekip</th><td>${escapeHtml(e.craftsman)}</td></tr>
        <tr><th>Şantiye</th><td>${escapeHtml(e.site)}</td></tr>
        <tr><th>Malzeme / Makine</th><td>${escapeHtml(e.item)} (${escapeHtml(e.qty)})</td></tr>
        <tr><th>Alınan Depozito</th><td>₺${escapeHtml(e.deposit.toLocaleString('tr-TR'))}</td></tr>
        <tr><th>Kira Hesabı</th><td>${escapeHtml(e.daysOut)} gün × ₺${escapeHtml(e.dailyRent)} = ₺${escapeHtml(rentTotal.toLocaleString('tr-TR'))}</td></tr>
      </table>
      <div class="sign"><span>Teslim Eden: _______________</span><span>Teslim Alan (${escapeHtml(e.craftsman)}): _______________</span></div>
    `);
  }

  // ---- 3. Oto Tamir Actions ----
  submitAutoJob(): void {
    if (!this.newPlate.trim() || !this.newVehicle.trim()) return;
    this.studio.addAutoJob(this.newPlate, this.newVehicle, this.newKm, this.newOwner, this.newAutoIssue, this.newPartsCost, this.newLaborCost, this.newAutoTech);
    this.toast.success('Araç Kabul Edildi', `${this.newPlate.toUpperCase()} iş emri açıldı.`);
    this.newPlate = '';
    this.newVehicle = '';
    this.newOwner = '';
    this.newAutoIssue = '';
  }

  addOemPartToSelectedJob(partName: string, price: number): void {
    const targetId = this.selectedAutoJobId() || this.studio.state().autoJobs[0]?.id;
    if (!targetId) return;
    this.studio.addPartToAutoJob(targetId, partName, price);
    this.toast.success('Parça İş Emrine Eklendi', `${partName} (+₺${price.toLocaleString('tr-TR')})`);
  }

  copyAutoWhatsapp(job: AutoJobOrder): void {
    const total = job.partsCost + job.laborCost;
    const msg = `Sayın ${job.owner}, ${job.plate} plakalı ${job.vehicle} aracınızın durumu: "${job.stage}". İşlem: ${job.issue}. Toplam tutar: ₺${total.toLocaleString('tr-TR')} (+KDV). Multifo Oto Servis.`;
    this.copyText(msg, `${job.plate} müşteri WhatsApp mesajı`);
  }

  printAutoJobOrder(job: AutoJobOrder): void {
    const total = job.partsCost + job.laborCost;
    const kdv = Math.round(total * 0.20);
    const checks = this.checklistKeys.map(c => `${c.label}: ${job.checklist[c.key] ? 'OK' : 'BAKIM GEREKLİ'}`).join(' · ');
    this.openSafePrint(`Servis İş Emri — ${job.plate}`, `
      <h1>MULTIFO OTO SERVİS — ARAÇ KABUL &amp; İŞ EMRİ</h1>
      <table>
        <tr><th>Plaka / Araç</th><td>${escapeHtml(job.plate)} — ${escapeHtml(job.vehicle)}</td><th>Giriş KM</th><td>${escapeHtml(job.km.toLocaleString('tr-TR'))} km</td></tr>
        <tr><th>Araç Sahibi</th><td>${escapeHtml(job.owner)}</td><th>Atanan Usta</th><td>${escapeHtml(job.technician)}</td></tr>
        <tr><th>Yapılan İşlem</th><td colspan="3">${escapeHtml(job.issue)}</td></tr>
        <tr><th>Giriş Ekspertiz</th><td colspan="3">${escapeHtml(checks)}</td></tr>
      </table>
      <div class="tot">Parça: ₺${escapeHtml(job.partsCost.toLocaleString('tr-TR'))} + İşçilik: ₺${escapeHtml(job.laborCost.toLocaleString('tr-TR'))} + KDV (%20): ₺${escapeHtml(kdv.toLocaleString('tr-TR'))} = ₺${escapeHtml((total + kdv).toLocaleString('tr-TR'))}</div>
      <div class="sign"><span>Servis Danışmanı: _______________</span><span>Müşteri Onayı: _______________</span></div>
    `);
  }

  // ---- 4. Boya & İnşaat Actions ----
  submitPaintFormula(): void {
    if (!this.newPaintCustomer.trim() || !this.newPaintRal.trim()) return;
    this.studio.addPaintFormula(this.newPaintCustomer, this.newPaintProject, this.newPaintRal, this.newPaintHex, this.newPaintBase, this.paintCalc().litersNeeded);
    this.toast.success('Renk Reçetesi Kaydedildi', `${this.newPaintRal} (${this.paintCalc().litersNeeded} L) arşive eklendi.`);
    this.newPaintCustomer = '';
    this.newPaintProject = '';
  }

  printPaintDiscovery(): void {
    const c = this.paintCalc();
    const t = this.tonnagePlan();
    this.openSafePrint('Boya & İnşaat Keşif Formu', `
      <h1>MULTIFO — ŞANTİYE BOYA METRAJ &amp; KEŞİF TEKLİFİ</h1>
      <table>
        <tr><th>Toplam Yüzey / Kat</th><td>${escapeHtml(this.paintAreaM2())} m² × ${escapeHtml(this.paintCoats())} Kat</td></tr>
        <tr><th>Boya İhtiyacı</th><td>${escapeHtml(c.litersNeeded)} L (${escapeHtml(c.buckets)} Kova) — ₺${escapeHtml(c.paintCost.toLocaleString('tr-TR'))}</td></tr>
        <tr><th>Astar + Macun Paket</th><td>${escapeHtml(c.primerLiters)} L Astar + ${escapeHtml(c.puttyKg)} kg Macun</td></tr>
        <tr><th>Önerilen Nakliye</th><td>${escapeHtml(t.tons)} Ton → ${escapeHtml(t.vehicle)} (₺${escapeHtml(t.freightCost.toLocaleString('tr-TR'))})</td></tr>
      </table>
      <div class="tot">Paket Malzeme Toplamı: ₺${escapeHtml(c.totalCost.toLocaleString('tr-TR'))} (+KDV)</div>
    `);
  }

  // ---- 5. Hukuk & Danışmanlık Actions ----
  submitLegalCase(): void {
    if (!this.newCaseNo.trim() || !this.newCaseClient.trim()) return;
    this.studio.addLegalCase(this.newCaseNo, this.newCaseClient, this.newCaseCourt, this.newCaseSubject, this.newCaseHearing, this.newCaseAdvance, this.newCaseRate);
    this.toast.success('Dava Dosyası Açıldı', `${this.newCaseNo} — ${this.newCaseClient}`);
    this.newCaseNo = '';
    this.newCaseClient = '';
    this.newCaseCourt = '';
    this.newCaseSubject = '';
  }

  loadCaseIntoEsmm(c: LegalCaseFile): void {
    this.esmmClientName.set(c.client);
    this.esmmGrossFee.set(c.hoursLogged * c.hourlyRate);
    this.toast.info('e-SMM Hesaplayıcıya Aktarıldı', `${c.client} — Brüt ₺${(c.hoursLogged * c.hourlyRate).toLocaleString('tr-TR')}`);
  }

  copyLegalAdvanceSummary(c: LegalCaseFile): void {
    const remaining = c.advanceAmount - c.spentExpense;
    const msg = `Sayın ${c.client}, ${c.caseNo} (${c.court}) dosyanızın masraf avansı özeti: Alınan Avans ₺${c.advanceAmount.toLocaleString('tr-TR')}, Harcanan Harç/Gider ₺${c.spentExpense.toLocaleString('tr-TR')}, Kalan Avans ₺${remaining.toLocaleString('tr-TR')}. Sonraki duruşma: ${c.hearingDate}.`;
    this.copyText(msg, `${c.caseNo} müvekkil avans özeti`);
  }

  printEsmmDraft(): void {
    const e = this.esmmCalc();
    this.openSafePrint('e-Serbest Meslek Makbuzu Taslağı', `
      <h1>MULTIFO HUKUK — e-SERBEST MESLEK MAKBUZU (e-SMM) TASLAĞI</h1>
      <div class="meta">Müvekkil: ${escapeHtml(this.esmmClientName())} · Tip: ${this.esmmCorporate() ? 'Kurumsal (%20 Stopajlı)' : 'Bireysel (%0 Stopaj)'}</div>
      <table>
        <tr><th>Brüt Vekalet Ücreti</th><td>₺${escapeHtml(e.grossFee.toLocaleString('tr-TR'))}</td></tr>
        <tr><th>Gelir Vergisi Stopajı (${this.esmmCorporate() ? '%20' : '%0'})</th><td>-₺${escapeHtml(e.withholdingTax.toLocaleString('tr-TR'))}</td></tr>
        <tr><th>Net Ücret</th><td>₺${escapeHtml(e.netBeforeVat.toLocaleString('tr-TR'))}</td></tr>
        <tr><th>KDV (%20)</th><td>+₺${escapeHtml(e.vatAmount.toLocaleString('tr-TR'))}</td></tr>
      </table>
      <div class="tot">TAHSİL EDİLECEK TOPLAM: ₺${escapeHtml(e.totalCollectible.toLocaleString('tr-TR'))}</div>
    `);
  }

  // ---- 6. Kafe & Restoran Actions ----
  tableTotal(t: CafeTable): number {
    return t.items.reduce((s, i) => s + i.qty * i.price, 0);
  }

  splitPerGuest(t: CafeTable): number {
    const guests = Math.max(1, this.splitGuests());
    return Math.round((this.tableTotal(t) / guests) * 100) / 100;
  }

  transferSelectedTable(): void {
    const tbl = this.selectedTable();
    if (!tbl) return;
    if (this.studio.transferCafeTable(tbl.id, this.transferTargetId())) {
      this.selectedTableId.set(this.transferTargetId());
      this.toast.success('Masa Aktarıldı', `${tbl.name} adisyonu hedef masaya taşındı.`);
    }
  }

  printCafeBill(tbl: CafeTable): void {
    const rows = tbl.items.map(i =>
      `<tr><td>${escapeHtml(i.name)}</td><td>${escapeHtml(i.qty)}</td><td>₺${escapeHtml((i.qty * i.price).toLocaleString('tr-TR'))}</td></tr>`
    ).join('');
    this.openSafePrint(`Adisyon — ${tbl.name}`, `
      <h1>MULTIFO KAFE — MASA ADİSYON FİŞİ (${escapeHtml(tbl.name)})</h1>
      <table><thead><tr><th>Ürün</th><th>Ad.</th><th>Tutar</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="tot">TOPLAM: ₺${escapeHtml(this.tableTotal(tbl).toLocaleString('tr-TR'))} (KDV Dahil)</div>
    `);
  }

  closeSelectedTable(): void {
    const tbl = this.selectedTable();
    if (!tbl) return;
    const amount = this.studio.closeCafeTable(tbl.id);
    this.toast.success('Adisyon Kapatıldı', `${tbl.name} hesabı (₺${amount.toLocaleString('tr-TR')}) tahsil edildi.`);
  }

  // ---- 7. Klinik & Randevu Actions (with Double-Booking Conflict Guard) ----
  submitAppointment(): void {
    if (!this.newApptClient.trim()) return;
    if (this.pk.hasSpecialistSlotConflict(this.studio.state().appointments, this.newApptSpecialist, this.newApptTime)) {
      this.toast.error('Çift Rezervasyon Engellendi', `${this.newApptSpecialist} için saat ${this.newApptTime} dolu! Farklı bir saat seçin.`);
      return;
    }
    this.studio.addAppointment(this.newApptTime, this.newApptClient, this.newApptSpecialist, this.newApptService, this.newApptSessions, this.newApptFee, this.newApptNote);
    this.toast.success('Randevu Eklendi', `${this.newApptTime} — ${this.newApptClient}`);
    this.newApptClient = '';
    this.newApptNote = '';
  }

  copyClinicReminder(ap: ClinicAppointment): void {
    const msg = `Sayın ${ap.client}, bugün saat ${ap.time} için ${ap.specialist} ile "${ap.service}" randevunuzu hatırlatırız. Kalan paket hakkınız: ${ap.remainingSessions}/${ap.totalSessions}.`;
    this.copyText(msg, `${ap.client} randevu hatırlatması`);
  }

  // ---- 8. Tekstil & Giyim Actions ----
  discountedPrice(price: number): number {
    return Math.round(price * (1 - this.seasonDiscountPct() / 100));
  }

  rowTotalStock(row: TextileMatrixRow): number {
    return Object.values(row.sizes).reduce((a, b) => a + b, 0);
  }

  submitGiftVoucher(): void {
    const v = this.studio.createGiftVoucher(this.newVoucherCustomer, this.newVoucherAmount);
    if (!v) return;
    this.toast.success('Hediye Çeki Oluşturuldu', `${v.code} — ₺${v.amount}`);
    this.newVoucherCustomer = '';
  }

  printTextileTags(): void {
    const cards = this.studio.state().textileMatrix.map(r =>
      `<tr><td>${escapeHtml(r.sku)}</td><td>${escapeHtml(r.model)} (${escapeHtml(r.color)})</td><td>₺${escapeHtml(r.price)}</td><td><b>₺${escapeHtml(this.discountedPrice(r.price))}</b> (%${escapeHtml(this.seasonDiscountPct())} İnd.)</td></tr>`
    ).join('');
    this.openSafePrint('Tekstil Askı & Sezon Etiketleri', `
      <h1>MULTIFO TEKSTİL — SEZON ASKI ETİKET LİSTESİ</h1>
      <table><thead><tr><th>SKU</th><th>Model &amp; Renk</th><th>Etiket Fiyatı</th><th>Sezon İndirimli</th></tr></thead><tbody>${cards}</tbody></table>
    `);
  }

  // ---- 9. Teknik Servis Actions ----
  submitTechTicket(): void {
    if (!this.newTechDevice.trim() || !this.newTechCustomer.trim()) return;
    this.studio.addTechTicket(this.newTechImei, this.newTechDevice, this.newTechCustomer, this.newTechIssue, this.newTechWarranty, this.newTechEstimate, this.newTechPartCost, this.newTechTechnician);
    this.toast.success('Servis Fişi Açıldı', `${this.newTechDevice} — ${this.newTechCustomer}`);
    this.newTechImei = '';
    this.newTechDevice = '';
    this.newTechCustomer = '';
    this.newTechIssue = '';
  }

  copyTechApprovalSms(tk: TechRepairTicket): void {
    const msg = `Sayın ${tk.customer}, ${tk.device} (${tk.imei}) cihazınızın arıza tespiti tamamlandı: "${tk.issue}". Onarım tutarı: ${tk.warranty ? 'GARANTİ KAPSAMINDA (₺0)' : '₺' + tk.estimate.toLocaleString('tr-TR')}. Onayınızla işleme başlıyoruz.`;
    this.copyText(msg, `${tk.device} müşteri onay SMS metni`);
  }

  printTechReceipt(tk: TechRepairTicket): void {
    this.openSafePrint(`Servis Kabul Formu — ${tk.imei}`, `
      <h1>MULTIFO TEKNİK SERVİS — CİHAZ KABUL &amp; TESLİM TUTANAĞI</h1>
      <table>
        <tr><th>Cihaz / Model</th><td>${escapeHtml(tk.device)}</td><th>IMEI / Seri No</th><td>${escapeHtml(tk.imei)}</td></tr>
        <tr><th>Müşteri</th><td>${escapeHtml(tk.customer)} (${escapeHtml(tk.phone)})</td><th>Teknisyen</th><td>${escapeHtml(tk.technician)}</td></tr>
        <tr><th>Arıza Beyanı</th><td colspan="3">${escapeHtml(tk.issue)}</td></tr>
        <tr><th>Garanti / Teklif</th><td colspan="3">${tk.warranty ? 'Garanti Kapsamında (₺0)' : 'Tahmini Tutar: ₺' + escapeHtml(tk.estimate.toLocaleString('tr-TR'))} · Aşama: ${escapeHtml(tk.stage)}</td></tr>
      </table>
      <div class="sign"><span>Teslim Alan Servis: _______________</span><span>Cihaz Sahibi: _______________</span></div>
    `);
  }

  // ---- 10. Toptan Dağıtım Actions ----
  recordQuickOrder(routeId: string, rep: string): void {
    this.studio.recordWholesaleOrder(routeId, 18500);
    this.toast.success('Saha Siparişi İşlendi', `${rep} rutuna +₺18.500 sipariş eklendi.`);
  }

  recordQuickCollection(routeId: string, rep: string, method: 'cash' | 'check'): void {
    const amt = method === 'cash' ? 12500 : 25000;
    this.studio.recordWholesaleCollection(routeId, amt, method);
    this.toast.success('Saha Tahsilatı İşlendi', `${rep}: +₺${amt.toLocaleString('tr-TR')} (${method === 'cash' ? 'Nakit' : 'Çek'})`);
  }

  exportWholesaleCsv(): void {
    this.downloadCsv(
      'multifo-plasiyer-rut-ozeti.csv',
      ['Plasiyer', 'Bölge', 'Gün', 'Ziyaret', 'Hedef (TL)', 'Gerçekleşen (TL)', 'Nakit Tahsilat', 'Çek Tahsilat', 'Emanet Palet'],
      this.studio.state().wholesaleRoutes.map(r => [r.rep, r.region, r.visitDay, `${r.stopsDone}/${r.stopsPlanned}`, r.targetAmount, r.achievedAmount, r.collectedCash, r.collectedCheck, r.palletDepositCount])
    );
  }

  // ---- 11. Üretim & Atölye Actions ----
  submitWorkshopJob(): void {
    if (!this.newJobProduct.trim()) return;
    this.studio.addWorkshopJob(this.newJobOrderNo, this.newJobProduct, this.newJobStation, this.newJobQty, this.newJobDue);
    this.toast.success('Üretim İş Emri Açıldı', `${this.newJobProduct} (${this.newJobQty} adet)`);
    this.newJobOrderNo = '';
    this.newJobProduct = '';
  }

  printWorkshopCard(j: WorkshopJob): void {
    this.openSafePrint(`İş Emri Kartı — ${j.orderNo}`, `
      <h1>MULTIFO ÜRETİM — ATÖLYE İŞ EMRİ KARTI (${escapeHtml(j.orderNo)})</h1>
      <table>
        <tr><th>Ürün / Parça</th><td>${escapeHtml(j.product)}</td><th>Adet</th><td>${escapeHtml(j.qty)}</td></tr>
        <tr><th>İstasyon / Fason</th><td>${escapeHtml(j.station)}</td><th>Termin</th><td>${escapeHtml(j.dueDate)}</td></tr>
        <tr><th>İlerleme</th><td>%${escapeHtml(j.progress)}</td><th>Kalite Kontrol</th><td>${escapeHtml(j.qcStatus)}</td></tr>
      </table>
      <div class="sign"><span>Üretim Sorumlusu: _______________</span><span>Kalite Kontrol Onayı: _______________</span></div>
    `);
  }

  // ---- 12. E-Ticaret & Pazaryeri Actions ----
  printPicklist(): void {
    const pending = this.studio.state().marketplaceOrders.filter(o => o.status === 'Yeni' || o.status === 'Paketlendi');
    const rows = pending.map(o =>
      `<tr><td><b>${escapeHtml(o.shelf)}</b></td><td>${escapeHtml(o.sku)}</td><td>${escapeHtml(o.product)}</td><td>${escapeHtml(o.channel)} · ${escapeHtml(o.orderNo)}</td><td>[  ] Toplandı</td></tr>`
    ).join('');
    this.openSafePrint('E-Ticaret Depo Toplama Listesi (Picklist)', `
      <h1>MULTIFO E-TİCARET — DEPO TOPLAMA LİSTESİ (PICKLIST)</h1>
      <div class="meta">Hazırlanacak Sipariş Sayısı: ${escapeHtml(pending.length)}</div>
      <table><thead><tr><th>Raf</th><th>SKU</th><th>Ürün</th><th>Kanal / Sipariş</th><th>Kontrol</th></tr></thead><tbody>${rows}</tbody></table>
    `);
  }

  exportMarketplaceCsv(): void {
    this.downloadCsv(
      'multifo-pazaryeri-net-kar.csv',
      ['Sipariş No', 'Kanal', 'SKU', 'Ürün', 'Satış', 'Alış', 'Komisyon %', 'Kargo', 'Net Kâr', 'Durum'],
      this.studio.state().marketplaceOrders.map(o => {
        const net = this.studio.computeMarketplaceNet(o);
        return [o.orderNo, o.channel, o.sku, o.product, o.salePrice, o.costPrice, o.commissionPct, o.shippingCost, net.netProfit, o.status];
      })
    );
  }

  // ---- Pain-Killer & Core ERP Bridge Handlers ----
  saveZReport(): void {
    const rec = this.pk.closeZReport(this.zExpected(), this.zCash(), this.zCard(), this.zMealCard(), this.zCredit());
    const status = rec.diff === 0 ? 'Kasa tam mutabık!' : `Fark: ₺${rec.diff.toLocaleString('tr-TR')}`;
    this.toast.success('Gün Sonu Z-Raporu Kaydedildi', status);
  }

  triggerHardwareSupplierHike(): void {
    this.pk.applySupplierHike(this.hwHikeCategory(), this.hwHikePct());
    this.toast.warning('Tedarikçi Zammı İşlendi', `${this.hwHikeCategory()} grubuna +%${this.hwHikePct()} maliyet zammı simüle edildi; ${this.hwLossCount()} ürün marj altına düştü.`);
  }

  fixHardwareLosses(): void {
    const count = this.pk.autoFixHardwareLossPrices();
    this.toast.success('Zararına Satış Engellendi', `${count} ürünün satış fiyatı hedef kâr marjına çekildi.`);
  }

  invoiceSiteWaybill(w: UnbilledSiteWaybill): void {
    this.pk.markWaybillInvoiced(w.id);
    this.pk.queueErpBridgeDraft({
      sourceSector: 'Hırdavat & Nalbur',
      target: 'efatura',
      customer: w.contractor,
      description: `${w.waybillNo} — ${w.site}`,
      amount: w.amount
    });
    this.toast.success('e-Fatura Taslağı Oluşturuldu', `${w.waybillNo} (₺${w.amount.toLocaleString('tr-TR')}) e-Fatura ekranına aktarılıyor...`);
    this.router.navigate(['/invoices/efatura']);
  }

  invoiceAutoApproval(a: AutoApprovalRecord): void {
    this.pk.markAutoApprovalInvoiced(a.id);
    this.pk.queueErpBridgeDraft({
      sourceSector: 'Oto Tamir & Yedek Parça',
      target: 'efatura',
      customer: `${a.owner} (${a.plate})`,
      description: a.extraWorkDesc,
      amount: a.extraAmount
    });
    this.toast.success('Servis Faturası Hazır', `${a.plate} onaylı iş emri e-Fatura modülüne aktarılıyor...`);
    this.router.navigate(['/invoices/efatura']);
  }

  applyAssortmentToRow(row: TextileMatrixRow): void {
    // Standart toptan asorti serisi: 1S + 2M + 2L + 1XL = 6 parça
    this.studio.adjustTextileSize(row.id, 'S', 1);
    this.studio.adjustTextileSize(row.id, 'M', 2);
    this.studio.adjustTextileSize(row.id, 'L', 2);
    this.studio.adjustTextileSize(row.id, 'XL', 1);
    this.toast.success('Asorti Paket Eklendi', `${row.model}: +1S, +2M, +2L, +1XL (6 parça) matrise işlendi.`);
  }

  bridgeToPos(customer: string, description: string, amount: number): void {
    this.pk.queueErpBridgeDraft({ sourceSector: this.viewingProfile().name, target: 'pos', customer, description, amount });
    this.toast.success('Kasa Moduna Aktarıldı', `${customer} — ₺${amount.toLocaleString('tr-TR')}`);
    this.router.navigate(['/pos']);
  }

  bridgeToEArsiv(customer: string, description: string, amount: number): void {
    this.pk.queueErpBridgeDraft({ sourceSector: this.viewingProfile().name, target: 'earsiv', customer, description, amount });
    this.toast.success('e-Arşiv Taslağı Hazır', `${customer} — ₺${amount.toLocaleString('tr-TR')} e-Arşiv ekranına aktarılıyor...`);
    this.router.navigate(['/invoices/earsiv']);
  }
}
