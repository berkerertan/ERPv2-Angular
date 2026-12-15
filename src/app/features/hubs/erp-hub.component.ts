import { Component, Type, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule, NgComponentOutlet } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { WaybillsComponent } from '../waybills/waybills.component';
import { WarehouseMapComponent } from '../warehouse-map/warehouse-map.component';
import { LotTrackingComponent } from '../lot-tracking/lot-tracking.component';
import { ProductionComponent } from '../production/production.component';
import { CrmPipelineComponent } from '../crm-pipeline/crm-pipeline.component';
import { EcommerceReturnsComponent } from '../ecommerce-returns/ecommerce-returns.component';
import { B2bPortalComponent } from '../b2b-portal/b2b-portal.component';
import { PriceListsComponent } from '../price-lists/price-lists.component';
import { ContractsComponent } from '../contracts/contracts.component';
import { ExpensesComponent } from '../expenses/expenses.component';
import { ReconciliationsComponent } from '../reconciliations/reconciliations.component';
import { FxAdvisorComponent } from '../fx-advisor/fx-advisor.component';
import { BudgetTargetComponent } from '../budget-targets/budget-targets.component';
import { ApprovalsRbacComponent } from '../approvals-rbac/approvals-rbac.component';
import { AutomationRulesComponent } from '../automation-rules/automation-rules.component';
import { HrAssetsComponent } from '../hr-assets/hr-assets.component';
import { ProjectsCostingComponent } from '../projects-costing/projects-costing.component';
import { FixedAssetsComponent } from '../fixed-assets/fixed-assets.component';
import { FleetManagementComponent } from '../fleet-management/fleet-management.component';
import { ServiceWarrantyComponent } from '../service-warranty/service-warranty.component';
import { SupplierScorecardComponent } from '../supplier-scorecard/supplier-scorecard.component';
import { CashSimulatorComponent } from '../cash-simulator/cash-simulator.component';
import { BackupKvkkComponent } from '../backup-kvkk/backup-kvkk.component';
import { PrintCenterComponent } from '../print-center/print-center.component';
import { AgingRadarComponent } from '../aging-radar/aging-radar.component';
import { PosSettlementComponent } from '../pos-settlement/pos-settlement.component';
import { ExecutiveBriefComponent } from '../executive-brief/executive-brief.component';
import { ReorderMrpComponent } from '../reorder-mrp/reorder-mrp.component';
import { SalesCommissionComponent } from '../sales-commission/sales-commission.component';
import { TaxCalendarComponent } from '../tax-calendar/tax-calendar.component';
import { LoanLeasingComponent } from '../loan-leasing/loan-leasing.component';
import { ShipmentCargoComponent } from '../shipment-cargo/shipment-cargo.component';
import { RfqMatrixComponent } from '../rfq-matrix/rfq-matrix.component';
import { MarginPricingComponent } from '../margin-pricing/margin-pricing.component';

interface HubTab {
    id: string;
    label: string;
    icon: string;
    component: Type<unknown>;
}

interface HubConfig {
    title: string;
    subtitle: string;
    tabs: HubTab[];
}

const HUB_CONFIGS: Record<string, HubConfig> = {
    operations: {
        title: 'Depo, Lojistik & Üretim Merkezi',
        subtitle: 'İrsaliye, kargo takibi, 2D raf haritası, seri/lot/SKT, kritik stok MRP ve KOBİ üretim reçeteleri',
        tabs: [
            { id: 'waybills', label: 'İrsaliye & Sevkiyat', icon: 'local_shipping', component: WaybillsComponent },
            { id: 'shipment-cargo', label: 'Kargo & Takip', icon: 'package_2', component: ShipmentCargoComponent },
            { id: 'reorder-mrp', label: 'Kritik Stok & MRP', icon: 'inventory', component: ReorderMrpComponent },
            { id: 'warehouse-map', label: '2D Raf Haritası', icon: 'grid_on', component: WarehouseMapComponent },
            { id: 'lot-tracking', label: 'Seri / Lot / SKT', icon: 'qr_code_2', component: LotTrackingComponent },
            { id: 'production', label: 'Üretim & Reçete (BOM)', icon: 'precision_manufacturing', component: ProductionComponent },
            { id: 'print-center', label: 'Belge Yazdırma (A4)', icon: 'print', component: PrintCenterComponent }
        ]
    },
    commerce: {
        title: 'Satış, B2B & Büyüme Merkezi',
        subtitle: 'CRM hunisi, plasiyer primleri, kârlılık simülatörü, e-ticaret iadeleri, B2B bayi portalı ve sözleşmeler',
        tabs: [
            { id: 'crm', label: 'CRM & Satış Hunisi', icon: 'view_kanban', component: CrmPipelineComponent },
            { id: 'sales-commission', label: 'Plasiyer & Prim', icon: 'military_tech', component: SalesCommissionComponent },
            { id: 'margin-pricing', label: 'Kârlılık Simülatörü', icon: 'calculate', component: MarginPricingComponent },
            { id: 'ecommerce', label: 'E-Ticaret & İade', icon: 'storefront', component: EcommerceReturnsComponent },
            { id: 'b2b', label: 'B2B Bayi Portalı', icon: 'store_mall_directory', component: B2bPortalComponent },
            { id: 'price-lists', label: 'Fiyat & Kampanya', icon: 'sell', component: PriceListsComponent },
            { id: 'contracts', label: 'Sözleşme & Abonelik', icon: 'description', component: ContractsComponent }
        ]
    },
    'finance-ops': {
        title: 'Finans, Gider & Uyum Merkezi',
        subtitle: 'Masraf, e-Mutabakat, vergi/SGK takvimi, kredi/leasing, döviz, bütçe, POS valör ve nakit simülatörü',
        tabs: [
            { id: 'expenses', label: 'Masraf & Giderler', icon: 'request_page', component: ExpensesComponent },
            { id: 'reconciliations', label: 'e-Mutabakat & BA/BS', icon: 'handshake', component: ReconciliationsComponent },
            { id: 'tax-calendar', label: 'Vergi & SGK Takvimi', icon: 'event_available', component: TaxCalendarComponent },
            { id: 'loan-leasing', label: 'Kredi & Leasing', icon: 'account_balance', component: LoanLeasingComponent },
            { id: 'fx-advisor', label: 'Döviz & Mali Müşavir', icon: 'currency_exchange', component: FxAdvisorComponent },
            { id: 'budget', label: 'Bütçe & Hedefler', icon: 'track_changes', component: BudgetTargetComponent },
            { id: 'pos-settlement', label: 'POS Valör & Komisyon', icon: 'credit_score', component: PosSettlementComponent },
            { id: 'cash-simulator', label: '90 Gün Nakit Simülatörü', icon: 'trending_up', component: CashSimulatorComponent },
            { id: 'aging-radar', label: 'Alacak Yaşlandırma', icon: 'hourglass_bottom', component: AgingRadarComponent }
        ]
    },
    enterprise: {
        title: 'Kurumsal Yönetim & Kaynaklar',
        subtitle: 'Yönetici brifingi, onay/RBAC, otomasyon, personel/bordro/zimmet, proje maliyeti, sabit kıymet, filo ve KVKK',
        tabs: [
            { id: 'executive-brief', label: 'Yönetici Brifingi', icon: 'summarize', component: ExecutiveBriefComponent },
            { id: 'approvals', label: 'Onay & Yetki (RBAC)', icon: 'rule', component: ApprovalsRbacComponent },
            { id: 'automation', label: 'Otomasyon Kuralları', icon: 'auto_awesome', component: AutomationRulesComponent },
            { id: 'hr-assets', label: 'Personel & Zimmet', icon: 'badge', component: HrAssetsComponent },
            { id: 'projects', label: 'Proje & İş Maliyeti', icon: 'assignment', component: ProjectsCostingComponent },
            { id: 'fixed-assets', label: 'Sabit Kıymetler', icon: 'domain', component: FixedAssetsComponent },
            { id: 'fleet', label: 'Araç Filosu', icon: 'directions_car', component: FleetManagementComponent },
            { id: 'backup-kvkk', label: 'Yedekleme & KVKK', icon: 'verified_user', component: BackupKvkkComponent }
        ]
    },
    'after-sales': {
        title: 'Servis, Garanti & Tedarik Kalitesi',
        subtitle: 'Teknik servis/garanti kayıtları, tedarikçi ihale teklif matrisi ve performans karnesi',
        tabs: [
            { id: 'service', label: 'Teknik Servis & Garanti', icon: 'build_circle', component: ServiceWarrantyComponent },
            { id: 'rfq-matrix', label: 'İhale & Teklif Matrisi', icon: 'compare_arrows', component: RfqMatrixComponent },
            { id: 'scorecard', label: 'Tedarikçi Karnesi', icon: 'workspace_premium', component: SupplierScorecardComponent }
        ]
    }
};

@Component({
    selector: 'app-erp-hub',
    standalone: true,
    imports: [CommonModule, NgComponentOutlet],
    template: `
    <div class="hub-shell">
      <div class="hub-bar">
        <div class="hub-bar-copy">
          <span class="hub-eyebrow">{{ config().title }}</span>
          <span class="hub-sub">{{ config().subtitle }}</span>
        </div>

        <nav class="hub-tabs" role="tablist">
          @for (tab of config().tabs; track tab.id) {
          <button
            type="button"
            role="tab"
            class="hub-tab"
            [class.active]="activeTabId() === tab.id"
            [attr.aria-selected]="activeTabId() === tab.id"
            (click)="selectTab(tab.id)">
            <span class="material-icons-outlined hub-tab-ico">{{ tab.icon }}</span>
            <span>{{ tab.label }}</span>
          </button>
          }
        </nav>
      </div>

      <div class="hub-body">
        <ng-container *ngComponentOutlet="activeTab().component"></ng-container>
      </div>
    </div>
    `,
    styles: [`
      .hub-shell {
        max-width: var(--content-max-width);
        margin: 0 auto;
        display: flex;
        flex-direction: column;
        gap: 20px;
      }

      .hub-bar {
        background: var(--bg-card);
        border: 1px solid var(--border-color);
        border-radius: 24px;
        padding: 14px 18px;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }

      .hub-bar-copy {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 8px;
      }

      .hub-eyebrow {
        font-size: 0.82rem;
        font-weight: 700;
        color: var(--primary-400);
        letter-spacing: 0.02em;
      }

      .hub-sub {
        font-size: 0.76rem;
        color: var(--text-muted);
      }

      .hub-tabs {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }

      .hub-tab {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        padding: 8px 15px;
        border-radius: 9999px;
        background: var(--bg-elevated);
        border: 1px solid var(--border-color);
        color: var(--text-secondary);
        font-size: 0.8rem;
        font-weight: 500;
        transition: all var(--transition-fast);
      }

      .hub-tab:hover {
        background: var(--bg-hover);
        color: var(--text-primary);
      }

      .hub-tab.active {
        background: var(--cat-lime);
        color: #0b0f17;
        border-color: var(--cat-lime);
        font-weight: 600;
        box-shadow: 0 5px 18px rgba(185, 255, 102, 0.25);
      }

      .hub-tab-ico {
        font-size: 16px;
      }

      .hub-body {
        animation: fadeIn 180ms ease forwards;
      }
    `]
})
export class ErpHubComponent implements OnInit {
    private route = inject(ActivatedRoute);
    private router = inject(Router);

    hubKey = signal('operations');
    activeTabId = signal('');

    readonly config = computed(() => HUB_CONFIGS[this.hubKey()] ?? HUB_CONFIGS['operations']);
    readonly activeTab = computed(() => {
        const tabs = this.config().tabs;
        return tabs.find(t => t.id === this.activeTabId()) ?? tabs[0];
    });

    ngOnInit(): void {
        this.route.paramMap.subscribe(params => {
            const key = params.get('hubId') || this.route.snapshot.data['hubId'] || 'operations';
            this.hubKey.set(HUB_CONFIGS[key] ? key : 'operations');
            const qp = this.route.snapshot.queryParamMap.get('tab');
            const validTab = this.config().tabs.find(t => t.id === qp);
            this.activeTabId.set(validTab ? validTab.id : this.config().tabs[0].id);
        });

        this.route.queryParamMap.subscribe(qp => {
            const tab = qp.get('tab');
            if (tab && this.config().tabs.some(t => t.id === tab)) {
                this.activeTabId.set(tab);
            }
        });
    }

    selectTab(tabId: string): void {
        this.activeTabId.set(tabId);
        this.router.navigate([], {
            relativeTo: this.route,
            queryParams: { tab: tabId },
            queryParamsHandling: 'merge',
            replaceUrl: true
        });
    }
}
