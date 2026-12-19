import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/guards/auth.guard';
import { adminGuard } from './core/guards/admin.guard';

export const routes: Routes = [
    {
        path: '',
        loadComponent: () => import('./features/landing/landing.component').then(m => m.LandingComponent),
        pathMatch: 'full',
        title: 'Multifo — Çok Fonksiyonlu Kurumsal Yönetim Sistemi'
    },
    {
        path: 'setup',
        loadComponent: () => import('./features/setup-wizard/setup-wizard.component').then(m => m.SetupWizardComponent),
        title: 'İşletme Kurulum Sihirbazı | Multifo'
    },
    {
        path: 'track',
        loadComponent: () => import('./features/public-track/public-track.component').then(m => m.PublicTrackComponent),
        title: 'Canlı Müşteri Takip Portalı | Multifo'
    },
    {
        path: 'track/:code',
        loadComponent: () => import('./features/public-track/public-track.component').then(m => m.PublicTrackComponent),
        title: 'Canlı Müşteri Takip Portalı | Multifo'
    },
    {
        path: 'pay/:code',
        loadComponent: () => import('./features/payment-links/public-pay.component').then(m => m.PublicPayComponent),
        title: 'Güvenli Online Ödeme | Multifo'
    },
    {
        path: 'portal',
        loadComponent: () => import('./features/public-portal/public-portal.component').then(m => m.PublicPortalComponent),
        title: 'B2B Bayi Self-Servis Portalı | Multifo'
    },
    {
        path: 'portal/:cariCode',
        loadComponent: () => import('./features/public-portal/public-portal.component').then(m => m.PublicPortalComponent),
        title: 'B2B Bayi Self-Servis Portalı | Multifo'
    },
    {
        path: 'gizlilik-politikasi',
        loadComponent: () => import('./features/legal/legal-document.component').then(m => m.LegalDocumentComponent),
        data: { legalKey: 'privacy' },
        title: 'Gizlilik Politikası | Multifo'
    },
    {
        path: 'kullanim-kosullari',
        loadComponent: () => import('./features/legal/legal-document.component').then(m => m.LegalDocumentComponent),
        data: { legalKey: 'terms' },
        title: 'Kullanım Koşulları | Multifo'
    },
    {
        path: 'cerez-politikasi',
        loadComponent: () => import('./features/legal/legal-document.component').then(m => m.LegalDocumentComponent),
        data: { legalKey: 'cookies' },
        title: 'Çerez Politikası | Multifo'
    },
    {
        path: 'auth/register',
        loadComponent: () => import('./features/auth/register/register.component').then(m => m.RegisterComponent),
        canActivate: [guestGuard],
        title: 'Kayıt Ol | Multifo'
    },
    {
        path: 'auth/callback',
        loadComponent: () => import('./features/auth/oauth-callback/oauth-callback.component').then(m => m.OAuthCallbackComponent),
        title: 'OAuth Giriş | Multifo'
    },
    {
        path: 'auth/verify-email',
        loadComponent: () => import('./features/auth/verify-email/verify-email.component').then(m => m.VerifyEmailComponent),
        title: 'E-posta Doğrulama | Multifo'
    },
    {
        path: 'auth',
        loadComponent: () => import('./layouts/auth-layout/auth-layout.component').then(m => m.AuthLayoutComponent),
        canActivate: [guestGuard],
        children: [
            {
                path: 'login',
                loadComponent: () => import('./features/auth/login/login.component').then(m => m.LoginComponent),
                title: 'Giriş Yap | Multifo'
            },
            {
                path: '',
                redirectTo: 'login',
                pathMatch: 'full'
            }
        ]
    },
    {
        path: 'admin',
        loadComponent: () => import('./layouts/admin-layout/admin-layout.component').then(m => m.AdminLayoutComponent),
        canActivate: [adminGuard],
        children: [
            {
                path: 'dashboard',
                loadComponent: () => import('./features/admin/admin-dashboard/admin-dashboard.component').then(m => m.AdminDashboardComponent)
            },
            {
                path: 'subscribers',
                loadComponent: () => import('./features/admin/subscribers/subscribers.component').then(m => m.SubscribersComponent)
            },
            {
                path: 'plans',
                loadComponent: () => import('./features/admin/plans/plans.component').then(m => m.PlansComponent)
            },
            {
                path: 'revenue',
                loadComponent: () => import('./features/admin/revenue/revenue.component').then(m => m.RevenueComponent)
            },
            {
                path: 'content',
                loadComponent: () => import('./features/admin/content/landing-content.component').then(m => m.LandingContentComponent)
            },
            {
                path: 'announcements',
                loadComponent: () => import('./features/admin/announcements/announcements.component').then(m => m.AnnouncementsComponent)
            },
            {
                path: 'audit-logs',
                loadComponent: () => import('./features/admin/audit-logs/audit-logs.component').then(m => m.AuditLogsComponent)
            },
            {
                path: 'system-health',
                loadComponent: () => import('./features/admin/system-health/system-health.component').then(m => m.SystemHealthComponent)
            },
            {
                path: 'email-templates',
                loadComponent: () => import('./features/admin/email-templates/email-templates.component').then(m => m.EmailTemplatesComponent)
            },
            {
                path: 'members',
                loadComponent: () => import('./features/admin/members/members.component').then(m => m.MembersComponent)
            },
            {
                path: '',
                redirectTo: 'dashboard',
                pathMatch: 'full'
            }
        ]
    },
    {
        path: '',
        loadComponent: () => import('./layouts/main-layout/main-layout.component').then(m => m.MainLayoutComponent),
        canActivate: [authGuard],
        children: [
            {
                path: 'dashboard',
                loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent),
                title: 'Dashboard | Multifo'
            },
            {
                path: 'sector-studio',
                loadComponent: () => import('./features/sector-studio/sector-studio.component').then(m => m.SectorStudioComponent),
                title: 'Sektör Stüdyosu | Multifo'
            },
            {
                path: 'pos',
                loadComponent: () => import('./features/pos/pos.component').then(m => m.PosComponent),
                title: 'Hızlı Satış (POS) | Multifo'
            },
            {
                path: 'products',
                loadComponent: () => import('./features/products/products.component').then(m => m.ProductsComponent),
                title: 'Ürünler & Stok | Multifo'
            },
            {
                path: 'stock-movements',
                loadComponent: () => import('./features/stock-movements/stock-movements.component').then(m => m.StockMovementsComponent),
                title: 'Stok Hareketleri | Multifo'
            },
            {
                path: 'cari-accounts',
                loadComponent: () => import('./features/cari-accounts/cari-accounts.component').then(m => m.CariAccountsComponent),
                title: 'Cari Hesaplar | Multifo'
            },
            {
                path: 'cari-accounts/buyers',
                loadComponent: () => import('./features/cari-accounts/buyers/buyers.component').then(m => m.BuyersComponent),
                title: 'Alıcılar | Multifo'
            },
            {
                path: 'cari-accounts/buyers/:id',
                loadComponent: () => import('./features/cari-accounts/buyers/detail/buyer-detail.component').then(m => m.BuyerDetailComponent),
                title: 'Alıcı Detay | Multifo'
            },
            {
                path: 'cari-accounts/suppliers',
                loadComponent: () => import('./features/cari-accounts/suppliers/suppliers.component').then(m => m.SuppliersComponent),
                title: 'Tedarikçiler | Multifo'
            },
            {
                path: 'cari-accounts/suppliers/:id',
                loadComponent: () => import('./features/cari-accounts/suppliers/detail/supplier-detail.component').then(m => m.SupplierDetailComponent),
                title: 'Tedarikçi Detay | Multifo'
            },
            {
                path: 'quotes',
                loadComponent: () => import('./features/quotes/quotes.component').then(m => m.QuotesComponent),
                title: 'Teklifler | Multifo'
            },
            {
                path: 'sales-orders',
                loadComponent: () => import('./features/sales-orders/sales-orders.component').then(m => m.SalesOrdersComponent),
                title: 'Satış Siparişleri | Multifo'
            },
            {
                path: 'purchase-orders',
                loadComponent: () => import('./features/purchase-orders/purchase-orders.component').then(m => m.PurchaseOrdersComponent),
                title: 'Satın Alma Siparişleri | Multifo'
            },
            {
                path: 'supplier-quotes',
                loadComponent: () => import('./features/supplier-quotes/supplier-quotes.component').then(m => m.SupplierQuotesComponent),
                title: 'Tedarikçi Teklifleri | Multifo'
            },
            {
                path: 'companies',
                loadComponent: () => import('./features/companies/companies.component').then(m => m.CompaniesComponent),
                title: 'Şirket & Şubeler | Multifo'
            },
            {
                path: 'branches',
                loadComponent: () => import('./features/branches/branches.component').then(m => m.BranchesComponent),
                title: 'Şubeler | Multifo'
            },
            {
                path: 'warehouses',
                loadComponent: () => import('./features/warehouses/warehouses.component').then(m => m.WarehousesComponent),
                title: 'Depolar & 3D Maket | Multifo'
            },
            {
                path: 'finance-movements',
                loadComponent: () => import('./features/finance-movements/finance-movements.component').then(m => m.FinanceMovementsComponent),
                title: 'Finans & Tahsilat | Multifo'
            },
            {
                path: 'collection-plans',
                loadComponent: () => import('./features/collection-plans/collection-plans.component').then(m => m.CollectionPlansComponent),
                title: 'Tahsilat Planlama | Multifo'
            },
            {
                path: 'checks-bills',
                loadComponent: () => import('./features/checks-bills/checks-bills.component').then(m => m.ChecksBillsComponent),
                title: 'Çek & Senet Takibi | Multifo'
            },
            {
                path: 'treasury',
                loadComponent: () => import('./features/treasury/treasury.component').then(m => m.TreasuryComponent),
                title: 'Banka & Kasa | Multifo'
            },
            {
                path: 'chart-of-accounts',
                loadComponent: () => import('./features/chart-of-accounts/chart-of-accounts.component').then(m => m.ChartOfAccountsComponent),
                title: 'Hesap Planı | Multifo'
            },
            {
                path: 'invoices/efatura',
                loadComponent: () => import('./features/invoices/efatura/invoices-efatura.component').then(m => m.InvoicesEFaturaComponent),
                title: 'E-Fatura | Multifo'
            },
            {
                path: 'invoices/earsiv',
                loadComponent: () => import('./features/invoices/earsiv/invoices-earsiv.component').then(m => m.InvoicesEArsivComponent),
                title: 'E-Arşiv Fatura | Multifo'
            },
            {
                path: 'reports',
                loadComponent: () => import('./features/reports/reports.component').then(m => m.ReportsComponent),
                title: 'Raporlar | Multifo'
            },
            {
                path: 'activity-log',
                loadComponent: () => import('./features/activity-log/activity-log.component').then(m => m.ActivityLogComponent),
                title: 'Aktivite Geçmişi | Multifo'
            },
            {
                path: 'excel-import',
                loadComponent: () => import('./features/excel-import/excel-import.component').then(m => m.ExcelImportComponent),
                title: 'Excel Aktarım | Multifo'
            },
            {
                path: 'label-print',
                loadComponent: () => import('./features/label-print/label-print.component').then(m => m.LabelPrintComponent),
                title: 'Etiket Bas | Multifo'
            },
            {
                path: 'inventory-count',
                loadComponent: () => import('./features/inventory-count/inventory-count.component').then(m => m.InventoryCountComponent),
                title: 'Stok Sayımı | Multifo'
            },
            {
                path: 'document-scanner',
                loadComponent: () => import('./features/document-scanner/document-scanner.component').then(m => m.DocumentScannerComponent),
                title: 'Evrak Tarayıcı | Multifo'
            },
            {
                path: 'waybills',
                loadComponent: () => import('./features/waybills/waybills.component').then(m => m.WaybillsComponent)
            },
            {
                path: 'expenses',
                loadComponent: () => import('./features/expenses/expenses.component').then(m => m.ExpensesComponent)
            },
            {
                path: 'production',
                loadComponent: () => import('./features/production/production.component').then(m => m.ProductionComponent)
            },
            {
                path: 'reconciliations',
                loadComponent: () => import('./features/reconciliations/reconciliations.component').then(m => m.ReconciliationsComponent)
            },
            {
                path: 'ecommerce-returns',
                loadComponent: () => import('./features/ecommerce-returns/ecommerce-returns.component').then(m => m.EcommerceReturnsComponent)
            },
            {
                path: 'lot-tracking',
                loadComponent: () => import('./features/lot-tracking/lot-tracking.component').then(m => m.LotTrackingComponent)
            },
            {
                path: 'fx-advisor',
                loadComponent: () => import('./features/fx-advisor/fx-advisor.component').then(m => m.FxAdvisorComponent)
            },
            {
                path: 'hr-assets',
                loadComponent: () => import('./features/hr-assets/hr-assets.component').then(m => m.HrAssetsComponent)
            },
            {
                path: 'crm-pipeline',
                loadComponent: () => import('./features/crm-pipeline/crm-pipeline.component').then(m => m.CrmPipelineComponent)
            },
            {
                path: 'service-warranty',
                loadComponent: () => import('./features/service-warranty/service-warranty.component').then(m => m.ServiceWarrantyComponent)
            },
            {
                path: 'budget-targets',
                loadComponent: () => import('./features/budget-targets/budget-targets.component').then(m => m.BudgetTargetComponent)
            },
            {
                path: 'price-lists',
                loadComponent: () => import('./features/price-lists/price-lists.component').then(m => m.PriceListsComponent)
            },
            {
                path: 'contracts',
                loadComponent: () => import('./features/contracts/contracts.component').then(m => m.ContractsComponent)
            },
            {
                path: 'projects-costing',
                loadComponent: () => import('./features/projects-costing/projects-costing.component').then(m => m.ProjectsCostingComponent)
            },
            {
                path: 'approvals-rbac',
                loadComponent: () => import('./features/approvals-rbac/approvals-rbac.component').then(m => m.ApprovalsRbacComponent)
            },
            {
                path: 'fixed-assets',
                loadComponent: () => import('./features/fixed-assets/fixed-assets.component').then(m => m.FixedAssetsComponent)
            },
            {
                path: 'fleet-management',
                loadComponent: () => import('./features/fleet-management/fleet-management.component').then(m => m.FleetManagementComponent)
            },
            {
                path: 'supplier-scorecard',
                loadComponent: () => import('./features/supplier-scorecard/supplier-scorecard.component').then(m => m.SupplierScorecardComponent)
            },
            {
                path: 'warehouse-map',
                loadComponent: () => import('./features/warehouse-map/warehouse-map.component').then(m => m.WarehouseMapComponent)
            },
            {
                path: 'b2b-portal',
                loadComponent: () => import('./features/b2b-portal/b2b-portal.component').then(m => m.B2bPortalComponent)
            },
            {
                path: 'automation-rules',
                loadComponent: () => import('./features/automation-rules/automation-rules.component').then(m => m.AutomationRulesComponent)
            },
            {
                path: 'open-banking',
                loadComponent: () => import('./features/open-banking/open-banking.component').then(m => m.OpenBankingComponent),
                title: 'Açık Bankacılık & Ekstre | Multifo'
            },
            {
                path: 'payment-links',
                loadComponent: () => import('./features/payment-links/payment-links.component').then(m => m.PaymentLinksComponent),
                title: 'Online Tahsilat Linkleri | Multifo'
            },
            {
                path: 'recurring-invoices',
                loadComponent: () => import('./features/recurring-invoices/recurring-invoices.component').then(m => m.RecurringInvoicesComponent),
                title: 'Tekrarlayan Faturalar | Multifo'
            },
            {
                path: 'fx-tevkifat',
                loadComponent: () => import('./features/fx-tevkifat/fx-tevkifat.component').then(m => m.FxTevkifatComponent),
                title: 'Kur Farkı & KDV Tevkifat | Multifo'
            },
            {
                path: 'smmm-portal',
                loadComponent: () => import('./features/smmm-portal/smmm-portal.component').then(m => m.SmmmPortalComponent),
                title: 'Mali Müşavir & KDV-1 Portalı | Multifo'
            },
            {
                path: 'bulk-pricing',
                loadComponent: () => import('./features/bulk-pricing/bulk-pricing.component').then(m => m.BulkPricingComponent),
                title: 'Toplu Fiyat & Kur Güncelleme | Multifo'
            },
            {
                path: 'einvoice-inbox',
                loadComponent: () => import('./features/einvoice-inbox/einvoice-inbox.component').then(m => m.EInvoiceInboxComponent),
                title: 'Gelen e-Fatura Gelen Kutusu | Multifo'
            },
            {
                path: 'evoucher-center',
                loadComponent: () => import('./features/evoucher-center/evoucher-center.component').then(m => m.EVoucherCenterComponent),
                title: 'e-Gider Pusulası & e-Müstahsil | Multifo'
            },
            {
                path: 'bank-guarantees',
                loadComponent: () => import('./features/bank-guarantees/bank-guarantees.component').then(m => m.BankGuaranteesComponent),
                title: 'Banka Teminat Mektupları | Multifo'
            },
            {
                path: 'consignment-reserve',
                loadComponent: () => import('./features/consignment-reserve/consignment-reserve.component').then(m => m.ConsignmentReserveComponent),
                title: 'Konsinye & Stok Rezervasyon (ATP) | Multifo'
            },
            {
                path: 'landed-cost',
                loadComponent: () => import('./features/landed-cost/landed-cost.component').then(m => m.LandedCostComponent),
                title: 'İthalat Maliyet Dağıtımı | Multifo'
            },
            {
                path: 'late-fee-receipts',
                loadComponent: () => import('./features/late-fee-receipts/late-fee-receipts.component').then(m => m.LateFeeReceiptsComponent),
                title: 'Vade Farkı & Tahsilat Makbuzu | Multifo'
            },
            {
                path: 'stock-costing',
                loadComponent: () => import('./features/stock-costing/stock-costing.component').then(m => m.StockCostingComponent),
                title: 'Stok Maliyetlendirme (FIFO / Ortalama) | Multifo'
            },
            {
                path: 'advanced-invoice-calc',
                loadComponent: () => import('./features/advanced-invoice-calc/advanced-invoice-calc.component').then(m => m.AdvancedInvoiceCalcComponent),
                title: 'Gelişmiş Fatura Vergi & İskonto Motoru | Multifo'
            },
            {
                path: 'general-ledger',
                loadComponent: () => import('./features/general-ledger/general-ledger.component').then(m => m.GeneralLedgerComponent),
                title: 'Genel Muhasebe, Bilanço & TMS 29 | Multifo'
            },
            {
                path: 'payroll-engine',
                loadComponent: () => import('./features/payroll-engine/payroll-engine.component').then(m => m.PayrollEngineComponent),
                title: '12 Aylık Türk SGK Bordro Motoru | Multifo'
            },
            {
                path: 'check-bordro',
                loadComponent: () => import('./features/check-bordro/check-bordro.component').then(m => m.CheckBordroComponent),
                title: 'Resmi Çek / Senet Bordro & Faktoring | Multifo'
            },
            {
                path: 'kist-amortisman',
                loadComponent: () => import('./features/kist-amortisman/kist-amortisman.component').then(m => m.KistAmortismanComponent),
                title: 'Kıst Amortisman & 549 Yenileme Fonu | Multifo'
            },
            {
                path: 'mrp-crp-studio',
                loadComponent: () => import('./features/mrp-crp-studio/mrp-crp-studio.component').then(m => m.MrpCrpStudioComponent),
                title: 'Çok Seviyeli BOM & CRP Kapasite | Multifo'
            },
            {
                path: 'bi-pivot',
                loadComponent: () => import('./features/bi-pivot/bi-pivot.component').then(m => m.BiPivotComponent),
                title: 'Dinamik BI Pivot & KDV İcmali | Multifo'
            },
            {
                path: 'holding-consolidation',
                loadComponent: () => import('./features/holding-consolidation/holding-consolidation.component').then(m => m.HoldingConsolidationComponent),
                title: 'Holding Konsolidasyon & Masraf Dağıtım | Multifo'
            },
            {
                path: 'gib-hardware-bridge',
                loadComponent: () => import('./features/gib-hardware-bridge/gib-hardware-bridge.component').then(m => m.GibHardwareBridgeComponent),
                title: 'GİB UBL-TR XML, ZPL & Offline Köprü | Multifo'
            },
            {
                path: 'pricing-rules-custom',
                loadComponent: () => import('./features/pricing-rules-custom/pricing-rules-custom.component').then(m => m.PricingRulesCustomComponent),
                title: 'Koşullu Fiyatlandırma & Özel Alanlar | Multifo'
            },
            {
                path: 'document-designer',
                loadComponent: () => import('./features/document-designer/document-designer.component').then(m => m.DocumentDesignerComponent),
                title: 'Belge & Form Tasarım Editörü | Multifo'
            },
            {
                path: 'big-data-explorer',
                loadComponent: () => import('./features/big-data-explorer/big-data-explorer.component').then(m => m.BigDataExplorerComponent),
                title: '1M+ Büyük Veri Izgarası & Arama | Multifo'
            },
            {
                path: 'hub/:hubId',
                loadComponent: () => import('./features/hubs/erp-hub.component').then(m => m.ErpHubComponent),
                title: 'Modül Merkezi | Multifo'
            },
            {
                path: 'profile',
                loadComponent: () => import('./features/profile/profile.component').then(m => m.ProfileComponent),
                title: 'Profil & Ayarlar | Multifo'
            }
        ]
    },
    {
        path: '**',
        redirectTo: ''
    }
];

