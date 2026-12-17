import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/guards/auth.guard';
import { adminGuard } from './core/guards/admin.guard';

export const routes: Routes = [
    {
        path: '',
        loadComponent: () => import('./features/landing/landing.component').then(m => m.LandingComponent),
        pathMatch: 'full'
    },
    {
        path: 'setup',
        loadComponent: () => import('./features/setup-wizard/setup-wizard.component').then(m => m.SetupWizardComponent),
        title: 'İşletme Kurulum Sihirbazı | Multifo'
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
        canActivate: [guestGuard]
    },
    {
        path: 'auth/callback',
        loadComponent: () => import('./features/auth/oauth-callback/oauth-callback.component').then(m => m.OAuthCallbackComponent)
    },
    {
        path: 'auth/verify-email',
        loadComponent: () => import('./features/auth/verify-email/verify-email.component').then(m => m.VerifyEmailComponent)
    },
    {
        path: 'auth',
        loadComponent: () => import('./layouts/auth-layout/auth-layout.component').then(m => m.AuthLayoutComponent),
        canActivate: [guestGuard],
        children: [
            {
                path: 'login',
                loadComponent: () => import('./features/auth/login/login.component').then(m => m.LoginComponent)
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
                loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent)
            },
            {
                path: 'sector-studio',
                loadComponent: () => import('./features/sector-studio/sector-studio.component').then(m => m.SectorStudioComponent),
                title: 'Sektör Stüdyosu | Multifo'
            },
            {
                path: 'pos',
                loadComponent: () => import('./features/pos/pos.component').then(m => m.PosComponent)
            },
            {
                path: 'products',
                loadComponent: () => import('./features/products/products.component').then(m => m.ProductsComponent)
            },
            {
                path: 'stock-movements',
                loadComponent: () => import('./features/stock-movements/stock-movements.component').then(m => m.StockMovementsComponent)
            },
            {
                path: 'cari-accounts',
                loadComponent: () => import('./features/cari-accounts/cari-accounts.component').then(m => m.CariAccountsComponent)
            },
            {
                path: 'cari-accounts/buyers',
                loadComponent: () => import('./features/cari-accounts/buyers/buyers.component').then(m => m.BuyersComponent)
            },
            {
                path: 'cari-accounts/buyers/:id',
                loadComponent: () => import('./features/cari-accounts/buyers/detail/buyer-detail.component').then(m => m.BuyerDetailComponent)
            },
            {
                path: 'cari-accounts/suppliers',
                loadComponent: () => import('./features/cari-accounts/suppliers/suppliers.component').then(m => m.SuppliersComponent)
            },
            {
                path: 'cari-accounts/suppliers/:id',
                loadComponent: () => import('./features/cari-accounts/suppliers/detail/supplier-detail.component').then(m => m.SupplierDetailComponent)
            },
            {
                path: 'quotes',
                loadComponent: () => import('./features/quotes/quotes.component').then(m => m.QuotesComponent)
            },
            {
                path: 'sales-orders',
                loadComponent: () => import('./features/sales-orders/sales-orders.component').then(m => m.SalesOrdersComponent)
            },
            {
                path: 'purchase-orders',
                loadComponent: () => import('./features/purchase-orders/purchase-orders.component').then(m => m.PurchaseOrdersComponent)
            },
            {
                path: 'supplier-quotes',
                loadComponent: () => import('./features/supplier-quotes/supplier-quotes.component').then(m => m.SupplierQuotesComponent)
            },
            {
                path: 'companies',
                loadComponent: () => import('./features/companies/companies.component').then(m => m.CompaniesComponent)
            },
            {
                path: 'branches',
                loadComponent: () => import('./features/branches/branches.component').then(m => m.BranchesComponent)
            },
            {
                path: 'warehouses',
                loadComponent: () => import('./features/warehouses/warehouses.component').then(m => m.WarehousesComponent)
            },
            {
                path: 'finance-movements',
                loadComponent: () => import('./features/finance-movements/finance-movements.component').then(m => m.FinanceMovementsComponent)
            },
            {
                path: 'collection-plans',
                loadComponent: () => import('./features/collection-plans/collection-plans.component').then(m => m.CollectionPlansComponent)
            },
            {
                path: 'checks-bills',
                loadComponent: () => import('./features/checks-bills/checks-bills.component').then(m => m.ChecksBillsComponent)
            },
            {
                path: 'treasury',
                loadComponent: () => import('./features/treasury/treasury.component').then(m => m.TreasuryComponent)
            },
            {
                path: 'chart-of-accounts',
                loadComponent: () => import('./features/chart-of-accounts/chart-of-accounts.component').then(m => m.ChartOfAccountsComponent)
            },
            {
                path: 'invoices/efatura',
                loadComponent: () => import('./features/invoices/efatura/invoices-efatura.component').then(m => m.InvoicesEFaturaComponent)
            },
            {
                path: 'invoices/earsiv',
                loadComponent: () => import('./features/invoices/earsiv/invoices-earsiv.component').then(m => m.InvoicesEArsivComponent)
            },
            {
                path: 'reports',
                loadComponent: () => import('./features/reports/reports.component').then(m => m.ReportsComponent)
            },
            {
                path: 'activity-log',
                loadComponent: () => import('./features/activity-log/activity-log.component').then(m => m.ActivityLogComponent)
            },
            {
                path: 'excel-import',
                loadComponent: () => import('./features/excel-import/excel-import.component').then(m => m.ExcelImportComponent)
            },
            {
                path: 'label-print',
                loadComponent: () => import('./features/label-print/label-print.component').then(m => m.LabelPrintComponent)
            },
            {
                path: 'inventory-count',
                loadComponent: () => import('./features/inventory-count/inventory-count.component').then(m => m.InventoryCountComponent)
            },
            {
                path: 'document-scanner',
                loadComponent: () => import('./features/document-scanner/document-scanner.component').then(m => m.DocumentScannerComponent)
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
                path: 'hub/:hubId',
                loadComponent: () => import('./features/hubs/erp-hub.component').then(m => m.ErpHubComponent)
            },
            {
                path: 'profile',
                loadComponent: () => import('./features/profile/profile.component').then(m => m.ProfileComponent)
            }
        ]
    },
    {
        path: '**',
        redirectTo: ''
    }
];

