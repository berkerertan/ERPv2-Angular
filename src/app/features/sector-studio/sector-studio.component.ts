import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { SectorId, SectorProfile, SectorProfileService } from '../../core/services/sector-profile.service';
import { CafeTable, SectorStudioService, TextileMatrixRow } from '../../core/services/sector-studio.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-sector-studio',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './sector-studio.component.html',
  styleUrl: './sector-studio.component.css'
})
export class SectorStudioComponent implements OnInit {
  readonly Math = Math;
  public sectorService = inject(SectorProfileService);
  public studio = inject(SectorStudioService);
  private toast = inject(ToastService);
  private route = inject(ActivatedRoute);

  readonly viewingSectorId = signal<Exclude<SectorId, 'all'>>('bakkal-market');

  readonly viewingProfile = computed<SectorProfile>(() => {
    const id = this.viewingSectorId();
    return this.sectorService.sectors.find(s => s.id === id) ?? this.sectorService.sectors[0];
  });

  // 1. Bakkal & Market forms
  newVeresiyeName = '';
  newVeresiyePhone = '';
  newVeresiyeNote = '';
  newVeresiyeAmount = 250;

  readonly totalVeresiye = computed(() =>
    this.studio.state().veresiye.reduce((sum, v) => sum + v.balance, 0)
  );

  // 2. Hırdavat & Nalbur unit converter & emanet
  convUnitType = signal<'rulo' | 'kutu' | 'cuval'>('rulo');
  convPackSize = signal(100);
  convQtySold = signal(35);
  convPackPrice = signal(1850);
  convWastePct = signal(5);

  readonly convResult = computed(() => {
    const pack = Math.max(1, this.convPackSize());
    const qty = Math.max(0, this.convQtySold());
    const waste = Math.max(0, this.convWastePct());
    const effectiveQty = qty * (1 + waste / 100);
    const unitPrice = this.convPackPrice() / pack;
    const totalPrice = Math.round(effectiveQty * unitPrice * 100) / 100;
    const packsUsed = Math.round((effectiveQty / pack) * 100) / 100;
    return { effectiveQty: Math.round(effectiveQty * 10) / 10, unitPrice: Math.round(unitPrice * 100) / 100, totalPrice, packsUsed };
  });

  newEmanetCraftsman = '';
  newEmanetSite = '';
  newEmanetItem = '';
  newEmanetQty = '1 Set';

  // 3. Oto Tamir
  newPlate = '';
  newVehicle = '';
  newKm = 95000;
  newOwner = '';
  newAutoIssue = '';
  newPartsCost = 2800;
  newLaborCost = 1800;
  oemQuery = signal('');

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

  // 4. Boya & İnşaat calculator
  paintAreaM2 = signal(180);
  paintCoats = signal(2);
  paintCoverage = signal(10); // m2 / L
  paintBucketLiters = signal(15);
  paintBucketPrice = signal(2450);

  readonly paintCalc = computed(() => {
    const litersNeeded = Math.ceil((this.paintAreaM2() * this.paintCoats()) / Math.max(1, this.paintCoverage()));
    const buckets = Math.ceil(litersNeeded / Math.max(1, this.paintBucketLiters()));
    const totalCost = buckets * this.paintBucketPrice();
    return { litersNeeded, buckets, totalCost };
  });

  newPaintCustomer = '';
  newPaintProject = '';
  newPaintRal = 'RAL 9010 Saf Beyaz';
  newPaintHex = '#F1F0EA';
  newPaintBase = 'Silikonlu İç Cephe';

  // 5. Hukuk Bürosu
  newCaseNo = '';
  newCaseClient = '';
  newCaseCourt = '';
  newCaseSubject = '';
  newCaseHearing = '18.01.2027';
  newCaseAdvance = 15000;
  newCaseRate = 3500;

  // 6. Kafe & Restoran
  selectedTableId = signal<string>('t1');
  readonly quickCafeMenu = [
    { name: 'Flat White', price: 135 },
    { name: 'Türk Kahvesi', price: 85 },
    { name: 'Tereyağlı Kruvasan', price: 110 },
    { name: 'San Sebastian', price: 195 },
    { name: 'Trüflü Burger', price: 340 },
    { name: 'Ev Yapımı Limonata', price: 95 }
  ];

  readonly selectedTable = computed<CafeTable | undefined>(() =>
    this.studio.state().cafeTables.find(t => t.id === this.selectedTableId())
  );

  // 7. Klinik & Randevu
  newApptTime = '16:00';
  newApptClient = '';
  newApptSpecialist = 'Uzm. Elif Korkmaz';
  newApptService = 'Bakım Seansı';
  newApptSessions = 6;

  // 8. Tekstil & Giyim
  seasonDiscountPct = signal(20);
  readonly sizeKeys: (keyof TextileMatrixRow['sizes'])[] = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

  // 9. Teknik Servis
  newTechImei = '';
  newTechDevice = '';
  newTechCustomer = '';
  newTechIssue = '';
  newTechWarranty = false;
  newTechEstimate = 2200;

  // 11. Üretim & Atölye Cost/Waste simulator
  mfgRawMaterial = signal(420);
  mfgLabor = signal(180);
  mfgOverhead = signal(75);
  mfgWastePct = signal(6);
  mfgTargetMarginPct = signal(32);

  readonly mfgUnitCalc = computed(() => {
    const base = this.mfgRawMaterial() * (1 + this.mfgWastePct() / 100) + this.mfgLabor() + this.mfgOverhead();
    const unitCost = Math.round(base * 100) / 100;
    const margin = Math.min(80, Math.max(5, this.mfgTargetMarginPct()));
    const targetPrice = Math.round((unitCost / (1 - margin / 100)) * 100) / 100;
    return { unitCost, targetPrice, unitProfit: Math.round((targetPrice - unitCost) * 100) / 100 };
  });

  ngOnInit(): void {
    this.route.queryParamMap.subscribe(params => {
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

  // Action handlers
  submitVeresiye(): void {
    if (!this.newVeresiyeName.trim()) return;
    this.studio.addVeresiyeCustomer(this.newVeresiyeName, this.newVeresiyePhone, this.newVeresiyeNote, this.newVeresiyeAmount);
    this.toast.success('Veresiye Kaydedildi', `${this.newVeresiyeName} hesabına ₺${this.newVeresiyeAmount} işlendi.`);
    this.newVeresiyeName = '';
    this.newVeresiyePhone = '';
    this.newVeresiyeNote = '';
    this.newVeresiyeAmount = 250;
  }

  submitEmanet(): void {
    if (!this.newEmanetCraftsman.trim() || !this.newEmanetItem.trim()) return;
    this.studio.addEmanet(this.newEmanetCraftsman, this.newEmanetSite, this.newEmanetItem, this.newEmanetQty);
    this.toast.success('Emanet Kaydedildi', `${this.newEmanetCraftsman} — ${this.newEmanetItem}`);
    this.newEmanetCraftsman = '';
    this.newEmanetSite = '';
    this.newEmanetItem = '';
  }

  submitAutoJob(): void {
    if (!this.newPlate.trim() || !this.newVehicle.trim()) return;
    this.studio.addAutoJob(this.newPlate, this.newVehicle, this.newKm, this.newOwner, this.newAutoIssue, this.newPartsCost, this.newLaborCost);
    this.toast.success('Araç Kabul Edildi', `${this.newPlate.toUpperCase()} iş emri açıldı.`);
    this.newPlate = '';
    this.newVehicle = '';
    this.newOwner = '';
    this.newAutoIssue = '';
  }

  submitPaintFormula(): void {
    if (!this.newPaintCustomer.trim() || !this.newPaintRal.trim()) return;
    this.studio.addPaintFormula(this.newPaintCustomer, this.newPaintProject, this.newPaintRal, this.newPaintHex, this.newPaintBase, this.paintCalc().litersNeeded);
    this.toast.success('Renk Reçetesi Kaydedildi', `${this.newPaintRal} (${this.paintCalc().litersNeeded} L) arşive eklendi.`);
    this.newPaintCustomer = '';
    this.newPaintProject = '';
  }

  submitLegalCase(): void {
    if (!this.newCaseNo.trim() || !this.newCaseClient.trim()) return;
    this.studio.addLegalCase(this.newCaseNo, this.newCaseClient, this.newCaseCourt, this.newCaseSubject, this.newCaseHearing, this.newCaseAdvance, this.newCaseRate);
    this.toast.success('Dava Dosyası Açıldı', `${this.newCaseNo} — ${this.newCaseClient}`);
    this.newCaseNo = '';
    this.newCaseClient = '';
    this.newCaseCourt = '';
    this.newCaseSubject = '';
  }

  tableTotal(t: CafeTable): number {
    return t.items.reduce((s, i) => s + i.qty * i.price, 0);
  }

  closeSelectedTable(): void {
    const tbl = this.selectedTable();
    if (!tbl) return;
    const amount = this.studio.closeCafeTable(tbl.id);
    this.toast.success('Adisyon Kapatıldı', `${tbl.name} hesabı (₺${amount.toLocaleString('tr-TR')}) tahsil edildi.`);
  }

  submitAppointment(): void {
    if (!this.newApptClient.trim()) return;
    this.studio.addAppointment(this.newApptTime, this.newApptClient, this.newApptSpecialist, this.newApptService, this.newApptSessions);
    this.toast.success('Randevu Eklendi', `${this.newApptTime} — ${this.newApptClient}`);
    this.newApptClient = '';
  }

  discountedPrice(price: number): number {
    return Math.round(price * (1 - this.seasonDiscountPct() / 100));
  }

  rowTotalStock(row: TextileMatrixRow): number {
    return Object.values(row.sizes).reduce((a, b) => a + b, 0);
  }

  submitTechTicket(): void {
    if (!this.newTechDevice.trim() || !this.newTechCustomer.trim()) return;
    this.studio.addTechTicket(this.newTechImei, this.newTechDevice, this.newTechCustomer, this.newTechIssue, this.newTechWarranty, this.newTechEstimate);
    this.toast.success('Servis Fişi Açıldı', `${this.newTechDevice} — ${this.newTechCustomer}`);
    this.newTechImei = '';
    this.newTechDevice = '';
    this.newTechCustomer = '';
    this.newTechIssue = '';
  }

  recordQuickOrder(routeId: string, rep: string): void {
    this.studio.recordWholesaleOrder(routeId, 18500);
    this.toast.success('Saha Siparişi İşlendi', `${rep} rutuna +₺18.500 sipariş eklendi.`);
  }
}
