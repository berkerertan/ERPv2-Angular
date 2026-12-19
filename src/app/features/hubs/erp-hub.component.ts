import { Component, Type, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule, NgComponentOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

export interface HubTab {
    id: string;
    label: string;
    icon: string;
    badge?: string;
    loadComponent: () => Promise<Type<unknown>>;
}

interface HubConfig {
    title: string;
    subtitle: string;
    tabs: HubTab[];
}

const HUB_CONFIGS: Record<string, HubConfig> = {
    operations: {
        title: 'Depo, Lojistik & Üretim Merkezi',
        subtitle: 'İrsaliye, kargo takibi, 3D depo maketi, seri/lot/SKT, kritik stok MRP ve KOBİ üretim reçeteleri',
        tabs: [
            { id: 'waybills', label: 'İrsaliye & Sevkiyat', icon: 'local_shipping', loadComponent: () => import('../waybills/waybills.component').then(m => m.WaybillsComponent) },
            { id: 'bulk-pricing', label: 'Toplu Fiyat & Kur', icon: 'price_change', loadComponent: () => import('../bulk-pricing/bulk-pricing.component').then(m => m.BulkPricingComponent) },
            { id: 'consignment-reserve', label: 'Konsinye & Rezervasyon', icon: 'lock', loadComponent: () => import('../consignment-reserve/consignment-reserve.component').then(m => m.ConsignmentReserveComponent) },
            { id: 'landed-cost', label: 'İthalat Maliyet Dağıtımı', icon: 'public', loadComponent: () => import('../landed-cost/landed-cost.component').then(m => m.LandedCostComponent) },
            { id: 'stock-costing', label: 'Stok Maliyet (FIFO/Ort.)', icon: 'calculate', loadComponent: () => import('../stock-costing/stock-costing.component').then(m => m.StockCostingComponent) },
            { id: 'shipment-cargo', label: 'Kargo & Takip', icon: 'inventory_2', loadComponent: () => import('../shipment-cargo/shipment-cargo.component').then(m => m.ShipmentCargoComponent) },
            { id: 'branch-transfer', label: 'Depo Transfer', icon: 'swap_horizontal_circle', loadComponent: () => import('../branch-transfer/branch-transfer.component').then(m => m.BranchTransferComponent) },
            { id: 'reorder-mrp', label: 'Kritik Stok & MRP', icon: 'inventory', loadComponent: () => import('../reorder-mrp/reorder-mrp.component').then(m => m.ReorderMrpComponent) },
            { id: 'abc-stock', label: 'ABC & Ölü Stok', icon: 'analytics', loadComponent: () => import('../abc-stock-analysis/abc-stock-analysis.component').then(m => m.AbcStockAnalysisComponent) },
            { id: 'warehouse-map', label: '3D Depo Maketi', icon: 'view_in_ar', badge: 'DEMO', loadComponent: () => import('../warehouse-map/warehouse-map.component').then(m => m.WarehouseMapComponent) },
            { id: 'lot-tracking', label: 'Seri / Lot / SKT', icon: 'qr_code_2', loadComponent: () => import('../lot-tracking/lot-tracking.component').then(m => m.LotTrackingComponent) },
            { id: 'production', label: 'Üretim & Reçete (BOM)', icon: 'precision_manufacturing', loadComponent: () => import('../production/production.component').then(m => m.ProductionComponent) },
            { id: 'mrp-crp-studio', label: 'Çok Seviyeli BOM & CRP', icon: 'account_tree', loadComponent: () => import('../mrp-crp-studio/mrp-crp-studio.component').then(m => m.MrpCrpStudioComponent) },
            { id: 'subcontracting', label: 'Fason Üretim', icon: 'factory', loadComponent: () => import('../subcontracting/subcontracting.component').then(m => m.SubcontractingComponent) },
            { id: 'asset-qr-labels', label: 'QR / Barkod Etiket', icon: 'qr_code_scanner', loadComponent: () => import('../asset-qr-labels/asset-qr-labels.component').then(m => m.AssetQrLabelsComponent) },
            { id: 'gib-hardware-bridge', label: 'UBL-TR XML, ZPL & Offline', icon: 'code', loadComponent: () => import('../gib-hardware-bridge/gib-hardware-bridge.component').then(m => m.GibHardwareBridgeComponent) },
            { id: 'document-designer', label: 'Belge Tasarım Editörü', icon: 'design_services', loadComponent: () => import('../document-designer/document-designer.component').then(m => m.DocumentDesignerComponent) },
            { id: 'print-center', label: 'Belge Yazdırma (A4)', icon: 'print', loadComponent: () => import('../print-center/print-center.component').then(m => m.PrintCenterComponent) }
        ]
    },
    commerce: {
        title: 'Satış, B2B & Büyüme Merkezi',
        subtitle: 'CRM hunisi, plasiyer primleri, kârlılık simülatörü, e-ticaret iadeleri, B2B bayi portalı ve sözleşmeler',
        tabs: [
            { id: 'crm', label: 'CRM & Satış Hunisi', icon: 'view_kanban', loadComponent: () => import('../crm-pipeline/crm-pipeline.component').then(m => m.CrmPipelineComponent) },
            { id: 'sales-commission', label: 'Plasiyer & Prim', icon: 'military_tech', loadComponent: () => import('../sales-commission/sales-commission.component').then(m => m.SalesCommissionComponent) },
            { id: 'margin-pricing', label: 'Kârlılık Simülatörü', icon: 'calculate', loadComponent: () => import('../margin-pricing/margin-pricing.component').then(m => m.MarginPricingComponent) },
            { id: 'loyalty-coupons', label: 'Sadakat & Kupon', icon: 'loyalty', loadComponent: () => import('../loyalty-coupons/loyalty-coupons.component').then(m => m.LoyaltyCouponsComponent) },
            { id: 'product-bundles', label: 'Paket / Set (Bundle)', icon: 'widgets', loadComponent: () => import('../product-bundles/product-bundles.component').then(m => m.ProductBundlesComponent) },
            { id: 'ecommerce', label: 'E-Ticaret & İade', icon: 'storefront', loadComponent: () => import('../ecommerce-returns/ecommerce-returns.component').then(m => m.EcommerceReturnsComponent) },
            { id: 'b2b', label: 'B2B Bayi Portalı', icon: 'store_mall_directory', loadComponent: () => import('../b2b-portal/b2b-portal.component').then(m => m.B2bPortalComponent) },
            { id: 'import-export', label: 'İthalat / İhracat', icon: 'public', loadComponent: () => import('../import-export/import-export.component').then(m => m.ImportExportComponent) },
            { id: 'price-lists', label: 'Fiyat & Kampanya', icon: 'sell', loadComponent: () => import('../price-lists/price-lists.component').then(m => m.PriceListsComponent) },
            { id: 'pricing-rules-custom', label: 'Fiyat Kuralları & Özel Alan', icon: 'tune', loadComponent: () => import('../pricing-rules-custom/pricing-rules-custom.component').then(m => m.PricingRulesCustomComponent) },
            { id: 'recurring-invoices', label: 'Tekrarlayan Faturalar', icon: 'autorenew', loadComponent: () => import('../recurring-invoices/recurring-invoices.component').then(m => m.RecurringInvoicesComponent) },
            { id: 'contracts', label: 'Sözleşme & Abonelik', icon: 'description', loadComponent: () => import('../contracts/contracts.component').then(m => m.ContractsComponent) }
        ]
    },
    'finance-ops': {
        title: 'Finans, Gider & Uyum Merkezi',
        subtitle: 'Masraf, e-Mutabakat, vergi/SGK takvimi, kredi/leasing, döviz, bütçe, POS valör ve nakit simülatörü',
        tabs: [
            { id: 'open-banking', label: 'Açık Bankacılık', icon: 'account_balance', loadComponent: () => import('../open-banking/open-banking.component').then(m => m.OpenBankingComponent) },
            { id: 'payment-links', label: 'Online Tahsilat Linki', icon: 'add_card', loadComponent: () => import('../payment-links/payment-links.component').then(m => m.PaymentLinksComponent) },
            { id: 'fx-tevkifat', label: 'Kur Farkı & Tevkifat', icon: 'percent', loadComponent: () => import('../fx-tevkifat/fx-tevkifat.component').then(m => m.FxTevkifatComponent) },
            { id: 'smmm-portal', label: 'Mali Müşavir & KDV-1', icon: 'menu_book', loadComponent: () => import('../smmm-portal/smmm-portal.component').then(m => m.SmmmPortalComponent) },
            { id: 'einvoice-inbox', label: 'Gelen e-Fatura (GİB)', icon: 'move_to_inbox', loadComponent: () => import('../einvoice-inbox/einvoice-inbox.component').then(m => m.EInvoiceInboxComponent) },
            { id: 'evoucher-center', label: 'e-Gider & e-Müstahsil', icon: 'sms', loadComponent: () => import('../evoucher-center/evoucher-center.component').then(m => m.EVoucherCenterComponent) },
            { id: 'bank-guarantees', label: 'Teminat Mektupları', icon: 'verified_user', loadComponent: () => import('../bank-guarantees/bank-guarantees.component').then(m => m.BankGuaranteesComponent) },
            { id: 'late-fee-receipts', label: 'Vade Farkı & Makbuz', icon: 'receipt', loadComponent: () => import('../late-fee-receipts/late-fee-receipts.component').then(m => m.LateFeeReceiptsComponent) },
            { id: 'advanced-invoice-calc', label: 'Fatura Vergi & İskonto', icon: 'percent', loadComponent: () => import('../advanced-invoice-calc/advanced-invoice-calc.component').then(m => m.AdvancedInvoiceCalcComponent) },
            { id: 'general-ledger', label: 'Genel Muhasebe & Bilanço', icon: 'balance', loadComponent: () => import('../general-ledger/general-ledger.component').then(m => m.GeneralLedgerComponent) },
            { id: 'bi-pivot', label: 'Dinamik BI Pivot & KDV', icon: 'pivot_table_chart', loadComponent: () => import('../bi-pivot/bi-pivot.component').then(m => m.BiPivotComponent) },
            { id: 'check-bordro', label: 'Çek/Senet Bordro & Faktoring', icon: 'assignment', loadComponent: () => import('../check-bordro/check-bordro.component').then(m => m.CheckBordroComponent) },
            { id: 'expenses', label: 'Masraf & Giderler', icon: 'request_page', loadComponent: () => import('../expenses/expenses.component').then(m => m.ExpensesComponent) },
            { id: 'pnl-statement', label: 'Gelir Tablosu (P&L)', icon: 'assessment', loadComponent: () => import('../pnl-statement/pnl-statement.component').then(m => m.PnlStatementComponent) },
            { id: 'corporate-cards', label: 'Şirket Kartları', icon: 'credit_card', loadComponent: () => import('../corporate-cards/corporate-cards.component').then(m => m.CorporateCardsComponent) },
            { id: 'reconciliations', label: 'e-Mutabakat & BA/BS', icon: 'handshake', loadComponent: () => import('../reconciliations/reconciliations.component').then(m => m.ReconciliationsComponent) },
            { id: 'tax-calendar', label: 'Vergi & SGK Takvimi', icon: 'event_available', loadComponent: () => import('../tax-calendar/tax-calendar.component').then(m => m.TaxCalendarComponent) },
            { id: 'loan-leasing', label: 'Kredi & Leasing', icon: 'account_balance', loadComponent: () => import('../loan-leasing/loan-leasing.component').then(m => m.LoanLeasingComponent) },
            { id: 'credit-risk', label: 'Cari Risk Skoru', icon: 'gpp_maybe', loadComponent: () => import('../credit-risk/credit-risk.component').then(m => m.CreditRiskComponent) },
            { id: 'fx-advisor', label: 'Döviz & Mali Müşavir', icon: 'currency_exchange', loadComponent: () => import('../fx-advisor/fx-advisor.component').then(m => m.FxAdvisorComponent) },
            { id: 'budget', label: 'Bütçe & Hedefler', icon: 'track_changes', loadComponent: () => import('../budget-targets/budget-targets.component').then(m => m.BudgetTargetComponent) },
            { id: 'pos-settlement', label: 'POS Valör & Komisyon', icon: 'credit_score', loadComponent: () => import('../pos-settlement/pos-settlement.component').then(m => m.PosSettlementComponent) },
            { id: 'cash-simulator', label: '90 Gün Nakit Simülatörü', icon: 'trending_up', loadComponent: () => import('../cash-simulator/cash-simulator.component').then(m => m.CashSimulatorComponent) },
            { id: 'aging-radar', label: 'Alacak Yaşlandırma', icon: 'hourglass_bottom', loadComponent: () => import('../aging-radar/aging-radar.component').then(m => m.AgingRadarComponent) }
        ]
    },
    enterprise: {
        title: 'Kurumsal Yönetim & Kaynaklar',
        subtitle: 'Yönetici brifingi, şube performans, bakım CMMS, onay/RBAC, evrak kasası, otomasyon, İK, sabit kıymet, filo ve KVKK',
        tabs: [
            { id: 'executive-brief', label: 'Yönetici Brifingi', icon: 'summarize', loadComponent: () => import('../executive-brief/executive-brief.component').then(m => m.ExecutiveBriefComponent) },
            { id: 'holding-consolidation', label: 'Holding & Masraf Dağıtım', icon: 'account_balance', loadComponent: () => import('../holding-consolidation/holding-consolidation.component').then(m => m.HoldingConsolidationComponent) },
            { id: 'big-data-explorer', label: '1M+ Büyük Veri & Arama', icon: 'speed', loadComponent: () => import('../big-data-explorer/big-data-explorer.component').then(m => m.BigDataExplorerComponent) },
            { id: 'branch-benchmark', label: 'Şube Performans', icon: 'leaderboard', loadComponent: () => import('../branch-benchmark/branch-benchmark.component').then(m => m.BranchBenchmarkComponent) },
            { id: 'approvals', label: 'Onay & Yetki (RBAC)', icon: 'rule', loadComponent: () => import('../approvals-rbac/approvals-rbac.component').then(m => m.ApprovalsRbacComponent) },
            { id: 'document-vault', label: 'Evrak Kasası (DMS)', icon: 'folder_special', loadComponent: () => import('../document-vault/document-vault.component').then(m => m.DocumentVaultComponent) },
            { id: 'automation', label: 'Otomasyon Kuralları', icon: 'auto_awesome', loadComponent: () => import('../automation-rules/automation-rules.component').then(m => m.AutomationRulesComponent) },
            { id: 'hr-assets', label: 'Personel & Zimmet', icon: 'badge', loadComponent: () => import('../hr-assets/hr-assets.component').then(m => m.HrAssetsComponent) },
            { id: 'payroll-engine', label: 'Türk SGK Bordro (12 Ay)', icon: 'payments', loadComponent: () => import('../payroll-engine/payroll-engine.component').then(m => m.PayrollEngineComponent) },
            { id: 'shift-overtime', label: 'Vardiya & Puantaj', icon: 'schedule', loadComponent: () => import('../shift-overtime/shift-overtime.component').then(m => m.ShiftOvertimeComponent) },
            { id: 'projects', label: 'Proje & İş Maliyeti', icon: 'assignment', loadComponent: () => import('../projects-costing/projects-costing.component').then(m => m.ProjectsCostingComponent) },
            { id: 'fixed-assets', label: 'Sabit Kıymetler', icon: 'domain', loadComponent: () => import('../fixed-assets/fixed-assets.component').then(m => m.FixedAssetsComponent) },
            { id: 'kist-amortisman', label: 'Kıst Amortisman & 549 Fon', icon: 'savings', loadComponent: () => import('../kist-amortisman/kist-amortisman.component').then(m => m.KistAmortismanComponent) },
            { id: 'maintenance-cmms', label: 'Makine Bakım (CMMS)', icon: 'engineering', loadComponent: () => import('../maintenance-cmms/maintenance-cmms.component').then(m => m.MaintenanceCmmsComponent) },
            { id: 'fleet', label: 'Araç Filosu', icon: 'directions_car', loadComponent: () => import('../fleet-management/fleet-management.component').then(m => m.FleetManagementComponent) },
            { id: 'backup-kvkk', label: 'Yedekleme & KVKK', icon: 'verified_user', loadComponent: () => import('../backup-kvkk/backup-kvkk.component').then(m => m.BackupKvkkComponent) }
        ]
    },
    'after-sales': {
        title: 'Servis, Destek & Tedarik Kalitesi',
        subtitle: 'Teknik servis/garanti, müşteri destek SLA masası, tedarikçi ihale matrisi ve performans karnesi',
        tabs: [
            { id: 'service', label: 'Teknik Servis & Garanti', icon: 'build_circle', loadComponent: () => import('../service-warranty/service-warranty.component').then(m => m.ServiceWarrantyComponent) },
            { id: 'customer-tickets', label: 'Müşteri Destek & SLA', icon: 'support_agent', loadComponent: () => import('../customer-tickets/customer-tickets.component').then(m => m.CustomerTicketsComponent) },
            { id: 'quality-control', label: 'Kalite Kontrol (KK)', icon: 'fact_check', loadComponent: () => import('../quality-control/quality-control.component').then(m => m.QualityControlComponent) },
            { id: 'rfq-matrix', label: 'İhale & Teklif Matrisi', icon: 'compare_arrows', loadComponent: () => import('../rfq-matrix/rfq-matrix.component').then(m => m.RfqMatrixComponent) },
            { id: 'scorecard', label: 'Tedarikçi Karnesi', icon: 'workspace_premium', loadComponent: () => import('../supplier-scorecard/supplier-scorecard.component').then(m => m.SupplierScorecardComponent) }
        ]
    }
};

@Component({
    selector: 'app-erp-hub',
    standalone: true,
    imports: [CommonModule, NgComponentOutlet, FormsModule],
    template: `
    <div class="hub-shell">
      <div class="hub-bar">
        <div class="hub-bar-copy">
          <div>
            <span class="hub-eyebrow">{{ config().title }}</span>
            <span class="hub-sub"> · {{ config().subtitle }}</span>
          </div>
          @if (config().tabs.length > 5) {
            <div class="hub-search">
              <span class="material-icons-outlined">search</span>
              <input type="text" placeholder="Sekme ara..." [ngModel]="tabQuery()" (ngModelChange)="tabQuery.set($event)" />
            </div>
          }
        </div>

        <nav class="hub-tabs" role="tablist">
          @for (tab of visibleTabs(); track tab.id) {
          <button
            type="button"
            role="tab"
            class="hub-tab"
            [class.active]="activeTabId() === tab.id"
            [attr.aria-selected]="activeTabId() === tab.id"
            (click)="selectTab(tab.id)">
            <span class="material-icons-outlined hub-tab-ico">{{ tab.icon }}</span>
            <span>{{ tab.label }}</span>
            @if (tab.badge) {
              <span class="hub-tab-demo">{{ tab.badge }}</span>
            }
          </button>
          }
        </nav>
      </div>

      <div class="hub-body">
        @if (activeComponent(); as cmp) {
          <ng-container *ngComponentOutlet="cmp"></ng-container>
        } @else {
          <div class="hub-loading" role="status">
            <span class="material-icons-outlined hub-spin">sync</span>
            <span>Modül yükleniyor…</span>
          </div>
        }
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

      .hub-search {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 5px 12px;
        border-radius: 9999px;
        background: var(--bg-elevated);
        border: 1px solid var(--border-color);
      }

      .hub-search .material-icons-outlined {
        font-size: 16px;
        color: var(--text-muted);
      }

      .hub-search input {
        background: transparent;
        border: none;
        outline: none;
        color: var(--text-primary);
        font-size: 0.78rem;
        width: 140px;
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

      .hub-tab-demo {
        font-size: 0.58rem;
        font-weight: 700;
        letter-spacing: 0.05em;
        line-height: 1;
        padding: 2px 5px;
        border-radius: 9999px;
        background: var(--tone-warn-bg);
        color: var(--tone-warn-fg);
        border: 1px solid var(--tone-warn-border);
      }

      .hub-tab.active .hub-tab-demo {
        background: rgba(11, 15, 23, 0.15);
        color: #0b0f17;
        border-color: rgba(11, 15, 23, 0.28);
      }

      .hub-body {
        animation: fadeIn 180ms ease forwards;
      }

      .hub-loading {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 10px;
        padding: 48px 24px;
        border-radius: 24px;
        background: var(--bg-card);
        border: 1px solid var(--border-color);
        color: var(--text-muted);
        font-size: 0.86rem;
      }

      .hub-spin {
        animation: spin 1s linear infinite;
        color: var(--primary-400);
      }

      @keyframes spin {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }
    `]
})
export class ErpHubComponent implements OnInit {
    private route = inject(ActivatedRoute);
    private router = inject(Router);
    private componentCache = new Map<string, Type<unknown>>();
    private loadToken = 0;

    hubKey = signal('operations');
    activeTabId = signal('');
    tabQuery = signal('');
    activeComponent = signal<Type<unknown> | null>(null);

    readonly config = computed(() => HUB_CONFIGS[this.hubKey()] ?? HUB_CONFIGS['operations']);
    readonly visibleTabs = computed(() => {
        const q = this.tabQuery().toLowerCase().trim();
        const tabs = this.config().tabs;
        if (!q) return tabs;
        return tabs.filter(t => t.label.toLowerCase().includes(q) || t.id.toLowerCase().includes(q));
    });
    readonly activeTab = computed(() => {
        const tabs = this.config().tabs;
        return tabs.find(t => t.id === this.activeTabId()) ?? tabs[0];
    });

    ngOnInit(): void {
        this.route.paramMap.subscribe(params => {
            const key = params.get('hubId') || this.route.snapshot.data['hubId'] || 'operations';
            this.hubKey.set(HUB_CONFIGS[key] ? key : 'operations');
            this.tabQuery.set('');
            const qp = this.route.snapshot.queryParamMap.get('tab');
            const validTab = this.config().tabs.find(t => t.id === qp);
            this.activateTab(validTab ? validTab.id : this.config().tabs[0].id);
        });

        this.route.queryParamMap.subscribe(qp => {
            const tab = qp.get('tab');
            if (tab && tab !== this.activeTabId() && this.config().tabs.some(t => t.id === tab)) {
                this.activateTab(tab);
            }
        });
    }

    selectTab(tabId: string): void {
        this.activateTab(tabId);
        this.router.navigate([], {
            relativeTo: this.route,
            queryParams: { tab: tabId },
            queryParamsHandling: 'merge',
            replaceUrl: true
        });
    }

    private activateTab(tabId: string): void {
        this.activeTabId.set(tabId);
        const tab = this.config().tabs.find(t => t.id === tabId) ?? this.config().tabs[0];
        const cacheKey = `${this.hubKey()}:${tab.id}`;
        const cached = this.componentCache.get(cacheKey);
        if (cached) {
            this.activeComponent.set(cached);
            return;
        }
        const token = ++this.loadToken;
        this.activeComponent.set(null);
        tab.loadComponent().then(cmp => {
            this.componentCache.set(cacheKey, cmp);
            if (this.loadToken === token) {
                this.activeComponent.set(cmp);
            }
        });
    }
}
