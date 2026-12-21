/**
 * demo.interceptor.ts
 * Demo kullanıcısı (userName === 'demo') için tüm API isteklerini keser
 * ve backend'e istek atmadan mock veri döner.
 */

import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import {
    DEMO_PRODUCTS, DEMO_CARIS, DEMO_BUYERS, DEMO_SUPPLIERS,
    DEMO_SALES_ORDERS, DEMO_PURCHASE_ORDERS,
    DEMO_STOCK_MOVEMENTS, DEMO_FINANCE_MOVEMENTS,
    DEMO_EFATURA_INVOICES, DEMO_EARSIV_INVOICES, DEMO_ALL_INVOICES,
    DEMO_COMPANY, DEMO_BRANCHES, DEMO_WAREHOUSES, DEMO_WH_ID, DEMO_WH2_ID, DEMO_WH3_ID,
    DEMO_SALES_REPORT, DEMO_PURCHASES_REPORT, DEMO_STOCK_REPORT,
    DEMO_CARI_BALANCES, DEMO_CARI_AGING, DEMO_INCOME_EXPENSE,
    DEMO_CASH_FLOW, DEMO_DUE_LIST,
    DEMO_PRODUCT_PROFITABILITY, DEMO_CUSTOMER_PROFITABILITY, DEMO_BRANCH_PROFITABILITY,
    DEMO_ACTIVITY_LOGS, DEMO_ACTIVITY_SUMMARY,
    DEMO_MY_ACTIVITY_LOGS, DEMO_MY_ACTIVITY_SUMMARY,
    DEMO_PLATFORM_TENANTS, DEMO_PLATFORM_OVERVIEW,
    DEMO_QUOTES,
    DEMO_CHECK_NOTES,
    DEMO_BANK_ACCOUNTS, DEMO_BANK_TRANSACTIONS,
    DEMO_CASH_ACCOUNTS, DEMO_CASH_TRANSACTIONS,
    DEMO_CHART_OF_ACCOUNTS,
    DEMO_CARI_DEBT_ITEMS, DEMO_BUYER_EXTRA,
    DEMO_DASHBOARD_SUMMARY,
    DEMO_POS_CARTS,
    DEMO_CRITICAL_STOCK_ALERTS,
    DEMO_INVENTORY_COUNT_SESSIONS,
    DEMO_JOURNAL_ENTRIES,
    DEMO_NOTIFICATIONS,
    DEMO_ANNOUNCEMENTS,
    DEMO_BUYER_RISK_SUMMARY,
    DEMO_HR_PAYROLL_PERIODS,
    DEMO_HR_LEAVE_OVERVIEW,
    DEMO_FIXED_ASSET_RECONCILIATION,
} from '../mock/demo-data';
import { InvoiceType } from '../models/invoice.model';
import { InventoryCountSessionStatus, StockMovementReason, StockMovementType } from '../models/stock-movement.model';
import { JournalEntryStatus } from '../models/accounting.model';
import { environment } from '../../../environments/environment';

// ── Demo / Yerel Kurulum Önizleme kullanıcı kontrolü ───────────────────────────
const demoCariStatus = new Map<string, boolean>();

function isDemoUser(): boolean {
    try {
        const token = localStorage.getItem('multifo_token');
        if (token === 'demo-local-jwt-token') return true;
        const u = localStorage.getItem('multifo_user');
        return !!u && JSON.parse(u)?.userName === 'demo';
    } catch { return false; }
}

// ── Sahte UUID döndürür (create işlemleri için) ───────────────────────────────
let _mockSeq = 900;
function newMockId(): string {
    return `99999999-0000-0000-0000-${String(++_mockSeq).padStart(12, '0')}`;
}

// ── Yardımcı: 200 OK yanıtı ───────────────────────────────────────────────────
const ok = (body: unknown) => of(new HttpResponse({ status: 200, body }));

// ── Yardımcı: 204 No Content ──────────────────────────────────────────────────
const noContent = () => of(new HttpResponse<null>({ status: 204, body: null }));
const demoCashMatches = new Map<string, string>();

// ── Yardımcı: path çıkar ─────────────────────────────────────────────────────
function getPath(url: string): string {
    try { return new URL(url).pathname; }
    catch { return url; }
}

// ═════════════════════════════════════════════════════════════════════════════
// ANA INTERCEPTOR
// ═════════════════════════════════════════════════════════════════════════════
export const demoInterceptor: HttpInterceptorFn = (req, next) => {
    // Üretim derlemesinde yerel mock interceptor asla devreye girmez
    if (environment.production || !isDemoUser()) return next(req);

    // Auth endpoint'leri: login/logout/refresh backend'e gider; profil okuma/tercih uçları demo modda 500 üretmemesi için karşılanır
    const url = req.url;
    const path   = getPath(url);
    const method = req.method.toUpperCase();
    if (url.includes('/api/Auth') || url.includes('/api/auth')) {
        const lowerPath = path.toLowerCase();
        if (lowerPath.endsWith('/auth/me') && method === 'GET') {
            let stored: any = {};
            try { stored = JSON.parse(localStorage.getItem('multifo_user') || '{}'); } catch { /* ignore */ }
            return ok({
                id: stored.id || 'demo-user-0001',
                userName: stored.userName || 'demo',
                email: stored.email || 'demo@multifo.com.tr',
                role: stored.role || 'Admin',
                tenantId: stored.tenantId || 'demo-tenant-0001',
                tenantName: stored.tenantName || 'Multifo Demo İşletmesi',
                subscriptionPlan: 'Enterprise',
                subscriptionStatus: 'Active',
                createdAt: '2026-01-15T09:00:00Z'
            });
        }
        if (lowerPath.endsWith('/auth/2fa/status') && method === 'GET') {
            return ok({ enabled: false });
        }
        if (lowerPath.endsWith('/auth/notification-preferences')) {
            if (method === 'GET') {
                return ok({
                    emailInvoice: true, emailPayment: true, emailReminder: true,
                    emailMarketing: false, pushEnabled: true, pushOrderStatus: true, pushStockAlert: true
                });
            }
            return ok(req.body ?? { ok: true });
        }
        if (lowerPath.endsWith('/auth/sessions') && method === 'GET') {
            return ok([
                { id: 'sess-current', device: 'Chrome · Windows 11', ipAddress: '127.0.0.1', lastActiveAt: new Date().toISOString(), isCurrent: true }
            ]);
        }
        return next(req);
    }
    if (url.toLowerCase().includes('/api/documentscanner')) return next(req);

    // ── SABİT KIYMET MUTABAKAT & BORDRO / İZİN DEMO UÇLARI ───────────────────
    if (path === '/api/fixed-assets/reconciliation') {
        return ok(DEMO_FIXED_ASSET_RECONCILIATION);
    }
    if (path.startsWith('/api/payroll')) {
        if (path.endsWith('/access')) return noContent();
        if (method === 'PUT') {
            const b: any = req.body ?? {};
            const gross = Number(b.grossAmount ?? 60000);
            const ded   = Number(b.deductions ?? 13800);
            return ok({ id: newMockId(), period: b.period ?? '2026-12', grossAmount: gross, deductions: ded, netAmount: Math.max(0, gross - ded) });
        }
        return ok(DEMO_HR_PAYROLL_PERIODS);
    }
    if (path.includes('/hr-assets/employees/') && path.includes('/leave')) {
        if (method === 'GET') return ok(DEMO_HR_LEAVE_OVERVIEW);
        return ok({ ok: true });
    }

    // ── BİLDİRİMLER & DUYURULAR ──────────────────────────────────────────────
    if (path.startsWith('/api/notifications')) {
        if (method === 'GET') return ok(DEMO_NOTIFICATIONS);
        return noContent();
    }
    if (path.startsWith('/api/announcements') || path.startsWith('/api/platform-admin/announcements')) {
        if (method === 'POST') return ok(`"${newMockId()}"`);
        if (method === 'PUT' || method === 'DELETE') return noContent();
        const seg = path.split('/').pop();
        if (seg && seg !== 'announcements') {
            return ok(DEMO_ANNOUNCEMENTS.find(a => a.id === seg) ?? DEMO_ANNOUNCEMENTS[0]);
        }
        return ok(DEMO_ANNOUNCEMENTS);
    }

    // Yeni KOBİ ERP modülleri (yerel seed + localStorage fallback'li servisler)
    const localSeedPrefixes = [
        '/waybills', '/expenses', '/production', '/reconciliations',
        '/ecommerce', '/lot-tracking', '/fx-advisor', '/hr-assets',
        '/crm/deals', '/service-tickets', '/budget-targets',
        '/price-lists', '/contracts', '/projects-costing',
        '/approvals', '/fixed-assets', '/fleet', '/suppliers/scorecard',
        '/pos-settlement', '/reorder-mrp', '/sales-commission', '/tax-calendar',
        '/loan-leasing', '/shipments', '/rfq-matrix', '/document-vault', '/customer-tickets',
        '/loyalty', '/branch-transfers', '/credit-risk', '/quality-control',
        '/subcontracting', '/abc-stock', '/import-export', '/corporate-cards',
        '/branch-benchmark', '/maintenance-cmms',
        '/shift-overtime', '/product-bundles', '/pnl-statement'
    ];
    if (localSeedPrefixes.some(p => path === p || path.startsWith(p + '/') || path.startsWith('/api' + p))) {
        return throwError(() => ({ status: 0, message: 'demo-local-fallback' }));
    }

    if (path.startsWith('/api/supplier-quote-requests')) {
        if (method === 'POST' && path.endsWith('/convert-selected-offer')) {
            return ok({ purchaseOrderId: newMockId(), orderNo: `AS-2026-${String(++_mockSeq).padStart(3, '0')}` });
        }
        if (method === 'POST' && path.endsWith('/select-offer')) return noContent();
        if (method === 'PUT' && path.includes('/offers/')) return noContent();
        if (method === 'POST') return ok(`"${newMockId()}"`);
        const reqId = path.replace('/api/supplier-quote-requests/', '').split('/')[0];
        if (reqId && reqId !== 'api' && reqId !== 'supplier-quote-requests') {
            const found = buildDemoSupplierQuoteRequests().find(x => x.id === reqId);
            return ok(found ?? buildDemoSupplierQuoteRequests()[0]);
        }
        return ok(buildDemoSupplierQuoteRequestList());
    }

    if (path.startsWith('/api/collection-plans')) {
        if (method === 'POST') {
            if (path.endsWith('/upsert')) return ok(`"${newMockId()}"`);
            return noContent();
        }
        if (path.endsWith('/dashboard')) return ok(buildDemoCollectionPlanDashboard());
    }

    // ── Yazma işlemleri — genel fallback ─────────────────────────────────────
    if (method === 'DELETE' || method === 'PUT' || method === 'PATCH') {
        return noContent();
    }

    // ── ÜRÜNLER ───────────────────────────────────────────────────────────────
    if (path.startsWith('/api/products')) {
        if (path === '/api/products/suggest' || path.includes('/suggest')) {
            const q = (req.params.get('q') || '').toLowerCase();
            const hits = DEMO_PRODUCTS
                .filter(p => !q || p.name.toLowerCase().includes(q) || (p.code ?? '').toLowerCase().includes(q))
                .slice(0, 10)
                .map(p => ({ id: p.id, code: p.code, name: p.name, label: p.name, subtitle: p.brand }));
            return ok(hits);
        }
        if (method === 'POST') return ok(`"${newMockId()}"`);
        // GET /api/products/:id
        const idSeg = path.replace('/api/products/', '').split('/')[0];
        if (idSeg && idSeg !== 'bulk-price-update' && idSeg !== 'bulk-stock-update') {
            const found = DEMO_PRODUCTS.find(p => p.id === idSeg);
            return ok(found ?? DEMO_PRODUCTS[0]);
        }
        return ok(DEMO_PRODUCTS);
    }

    // ── CARİ HESAPLAR ─────────────────────────────────────────────────────────
    if (path.startsWith('/api/cari-accounts/import-cards') || path.endsWith('/buyer-activity') || path.endsWith('/balance-reconciliation') || path.endsWith('/balance-history')) return next(req);

    if (path.startsWith('/api/cari-accounts')) {
        const statusParam = req.params.get('isActive');
        if (method === 'PUT' && path.endsWith('/status')) {
            const id = path.split('/').slice(-2)[0];
            demoCariStatus.set(id, (req.body as {isActive: boolean}).isActive);
            return ok(null);
        }
        const list = (accounts: typeof DEMO_CARIS) => {
            const q = (req.params.get('q') || '').toLocaleLowerCase('tr');
            const page = Number(req.params.get('page') || 1);
            const pageSize = Number(req.params.get('pageSize') || 50);
            return accounts.map(account => ({
                ...account, isActive: demoCariStatus.get(account.id) ?? true
            })).filter(account => (!statusParam || String(account.isActive) === statusParam) &&
                [account.name, account.code].some(value => value.toLocaleLowerCase('tr').includes(q)))
                .slice((page - 1) * pageSize, page * pageSize);
        };
        // Buyer Risk Summary (Bildirimler & Alıcı Risk Paneli)
        if (path.includes('/buyers/risk-summary')) {
            const limit = parseInt(req.params.get('limit') || '20', 10) || 20;
            const page = parseInt(req.params.get('page') || '1', 10) || 1;
            const q = (req.params.get('q') || '').toLocaleLowerCase('tr');
            const severity = req.params.get('severity');
            const items = DEMO_BUYERS.map(buyer => {
                const risk = DEMO_BUYER_RISK_SUMMARY.items.find(item => item.cariAccountId === buyer.id);
                return {
                    cariAccountId: buyer.id, cariAccountCode: buyer.code || '', cariAccountName: buyer.name,
                    currentBalance: buyer.currentBalance, riskLimit: buyer.riskLimit, maturityDays: buyer.maturityDays,
                    overdueAmount: 0, maxOverdueDays: 0, riskUsageRate: 0, severity: 'stable' as const,
                    ...risk, ...DEMO_BUYER_EXTRA[buyer.id], type: buyer.type, supplierLeadTimeDays: 0, isActive: demoCariStatus.get(buyer.id) ?? true
                };
            }).filter(item => (!statusParam || String(item.isActive) === statusParam) && (!severity || item.severity === severity) &&
                [item.cariAccountCode, item.cariAccountName, item.phone || ''].some(value => value.toLocaleLowerCase('tr').includes(q)));
            return ok({
                ...DEMO_BUYER_RISK_SUMMARY,
                items: items.slice((page - 1) * limit, page * limit),
                filteredBuyerCount: items.length, page, hasMore: page * limit < items.length
            });
        }
        // Suggest endpoints
        if (path.includes('/buyers/suggest'))    { return ok(suggestCari(DEMO_BUYERS,    req.params.get('q'))); }
        if (path.includes('/suppliers/suggest')) { return ok(suggestCari(DEMO_SUPPLIERS, req.params.get('q'))); }
        if (path.includes('/suggest'))           { return ok(suggestCari(DEMO_CARIS,     req.params.get('q'))); }

        if (path.endsWith('/buyers'))    return ok(list(DEMO_BUYERS));
        if (path.endsWith('/suppliers')) return ok(list(DEMO_SUPPLIERS));

        if (method === 'POST') return ok(`"${newMockId()}"`);

        // /api/cari-accounts/:id/details
        if (path.includes('/details')) {
            const cariId = path.split('/').slice(-2)[0];
            const account = DEMO_CARIS.find(c => c.id === cariId) ?? DEMO_CARIS[0];
            const extra   = DEMO_BUYER_EXTRA[account.id];
            const items   = DEMO_CARI_DEBT_ITEMS[account.id] ?? [];
            return ok({ account: { ...account, ...(extra ?? {}) }, items });
        }
        // /api/cari-accounts/:id/debt-items
        if (path.includes('/debt-items')) {
            const cariId = path.split('/').slice(-2)[0];
            if (method === 'GET') return ok(DEMO_CARI_DEBT_ITEMS[cariId] ?? []);
            return ok(`"${newMockId()}"`);
        }
        // /api/cari-accounts/import-buyers-batch (POST via FormData)
        if (path.includes('/import-buyers-batch') && method === 'POST') {
            return ok({
                totalFileCount: 1, totalCreatedCount: 12, totalFailedCount: 0,
                files: [{ fileName: 'demo_import.xlsx', createdCount: 12, failedCount: 0, errors: [] }]
            });
        }
        // /api/cari-accounts/:id/import-excel
        if (path.includes('/import-excel') && method === 'POST') {
            return ok({ createdCount: 8, failedCount: 0, errors: [] });
        }
        // /api/cari-accounts/:id
        const cariId = path.replace('/api/cari-accounts/', '').split('/')[0];
        if (cariId) {
            const found = DEMO_CARIS.find(c => c.id === cariId);
            if (found) return ok(found);
        }
        // /api/cari-accounts (list)
        return ok(DEMO_CARIS);
    }

    // ── SATIŞ SİPARİŞLERİ ────────────────────────────────────────────────────
    if (path.startsWith('/api/sales-orders')) {
        if (method === 'POST') {
            if (path.includes('/approve') || path.includes('/cancel')) return noContent();
            return ok(`"${newMockId()}"`);
        }
        const soId = path.replace('/api/sales-orders/', '').split('/')[0];
        if (soId) {
            const found = DEMO_SALES_ORDERS.find(s => s.id === soId);
            return ok(found ?? DEMO_SALES_ORDERS[0]);
        }
        return ok(DEMO_SALES_ORDERS);
    }

    // ── SATIN ALMA SİPARİŞLERİ ───────────────────────────────────────────────
    if (path.startsWith('/api/purchase-orders')) {
        if (path.includes('/by-number')) {
            const orderNo = (req.params.get('orderNo') || '').trim();
            const found = DEMO_PURCHASE_ORDERS.find(p => p.orderNo === orderNo);
            if (!found) {
                return throwError(() => ({ status: 404, message: 'not-found' }));
            }
            return ok({ id: found.id, supplierCariAccountId: found.supplierCariAccountId, warehouseId: found.warehouseId });
        }
        if (path.includes('/recommendations/history')) {
            return ok([]);
        }
        if (path.includes('/recommendations')) {
            const warehouseId = req.params.get('warehouseId') || DEMO_WH_ID;
            const criticalItems = DEMO_CRITICAL_STOCK_ALERTS.slice(0, 5).map((a, idx) => {
                const prod = DEMO_PRODUCTS.find(pr => pr.id === a.productId) ?? DEMO_PRODUCTS[idx];
                const sup = DEMO_SUPPLIERS[idx % DEMO_SUPPLIERS.length];
                const recQty = Math.max(4, a.missingQuantity * 2);
                const price = prod.lastPurchasePrice || 15000;
                return {
                    productId: prod.id,
                    productCode: prod.code,
                    productName: prod.name,
                    barcode: prod.barcodeEan13 || '',
                    unit: prod.unit,
                    suggestedSupplierCariAccountId: sup.id,
                    suggestedSupplierName: sup.name,
                    onHandQuantity: a.currentQuantity,
                    incomingDraftQuantity: 0,
                    availableQuantity: a.currentQuantity,
                    averageDailySales: Number((1.2 + idx * 0.4).toFixed(1)),
                    daysOfCover: Math.max(1, Math.round(a.currentQuantity / (1.2 + idx * 0.4))),
                    supplierLeadTimeDays: 4 + idx,
                    planningDays: 14,
                    criticalStockLevel: a.criticalStockLevel,
                    minimumStockLevel: prod.minimumStockLevel,
                    maximumStockLevel: prod.minimumStockLevel * 3,
                    targetStockLevel: prod.minimumStockLevel * 2,
                    recommendedOrderQuantity: recQty,
                    suggestedUnitPrice: price,
                    estimatedCost: recQty * price,
                    isCritical: true,
                    recommendationReason: `Stok kritik seviyenin (${a.criticalStockLevel}) altında; tedarik süresi ${4 + idx} gün.`
                };
            });
            const groupMap = new Map<string, any>();
            for (const it of criticalItems) {
                const key = it.suggestedSupplierCariAccountId || 'none';
                const prev = groupMap.get(key) ?? {
                    supplierCariAccountId: it.suggestedSupplierCariAccountId,
                    supplierName: it.suggestedSupplierName || 'Genel Tedarikçi',
                    supplierLeadTimeDays: it.supplierLeadTimeDays,
                    itemCount: 0,
                    totalRecommendedQuantity: 0,
                    totalEstimatedCost: 0
                };
                prev.itemCount += 1;
                prev.totalRecommendedQuantity += it.recommendedOrderQuantity;
                prev.totalEstimatedCost += it.estimatedCost;
                groupMap.set(key, prev);
            }
            return ok({
                warehouseId,
                supplierCariAccountId: req.params.get('supplierCariAccountId') || null,
                analysisDays: Number(req.params.get('analysisDays') || 30),
                coverageDays: Number(req.params.get('coverageDays') || 14),
                summary: {
                    totalItems: criticalItems.length,
                    criticalItems: criticalItems.length,
                    totalRecommendedQuantity: criticalItems.reduce((sum, x) => sum + x.recommendedOrderQuantity, 0),
                    totalEstimatedCost: criticalItems.reduce((sum, x) => sum + x.estimatedCost, 0),
                },
                supplierGroups: Array.from(groupMap.values()),
                items: criticalItems,
            });
        }
        if (method === 'POST') {
            if (path.includes('/approve') || path.includes('/cancel')) return noContent();
            return ok(`"${newMockId()}"`);
        }
        const poId = path.replace('/api/purchase-orders/', '').split('/')[0];
        if (poId) {
            const found = DEMO_PURCHASE_ORDERS.find(p => p.id === poId);
            return ok(found ?? DEMO_PURCHASE_ORDERS[0]);
        }
        return ok(DEMO_PURCHASE_ORDERS);
    }

    // ── STOK HAREKETLERİ ─────────────────────────────────────────────────────
    if (path.startsWith('/api/stock-movements')) {
        if (path.includes('/transfer')) {
            return ok({
                outMovementId: newMockId(),
                inMovementId: newMockId(),
                referenceNo: path.includes('/reverse') ? `TRF-REV-${String(++_mockSeq).slice(-3)}` : `TRF-${String(++_mockSeq).slice(-3)}`,
                movementDateUtc: new Date().toISOString()
            });
        }
        if (path.includes('/inventory-count-sessions')) {
            if (method === 'POST') {
                const body: any = req.body ?? {};
                const id = newMockId();
                const wh = DEMO_WAREHOUSES.find(w => w.id === body.warehouseId);
                DEMO_INVENTORY_COUNT_SESSIONS.unshift({
                    id,
                    warehouseId: body.warehouseId || DEMO_WH_ID,
                    warehouseName: wh?.name || 'Merkez Ana Depo',
                    status: InventoryCountSessionStatus.Open,
                    referenceNo: body.referenceNo || `SYM-2026-${String(++_mockSeq).slice(-3)}`,
                    notes: body.notes || '',
                    locationCode: body.locationCode || '',
                    startedByUserId: 'demo-user',
                    startedByUserName: 'demo',
                    startedAtUtc: new Date().toISOString(),
                    completedAtUtc: undefined,
                    submittedItems: 0,
                    appliedItems: 0,
                    skippedItems: 0,
                    totalIncreaseQuantity: 0,
                    totalDecreaseQuantity: 0,
                    items: [],
                });
                return ok(id);
            }
            const seg = path.split('/inventory-count-sessions/')[1]?.split('/')[0];
            if (seg) {
                const cleanSeg = decodeURIComponent(seg).replace(/^"|"$/g, '');
                const found = DEMO_INVENTORY_COUNT_SESSIONS.find(s => s.id === cleanSeg);
                return ok(found ?? DEMO_INVENTORY_COUNT_SESSIONS[0]);
            }
            const wh = req.params.get('warehouseId');
            const includeCompleted = req.params.get('includeCompleted') !== 'false';
            let list = wh ? DEMO_INVENTORY_COUNT_SESSIONS.filter(s => s.warehouseId === wh) : [...DEMO_INVENTORY_COUNT_SESSIONS];
            if (!includeCompleted) {
                list = list.filter(s => s.status === InventoryCountSessionStatus.Open);
            }
            return ok(list);
        }
        if (path.endsWith('/inventory-count') && method === 'POST') {
            const body: any = req.body ?? {};
            const wh = DEMO_WAREHOUSES.find(w => w.id === body.warehouseId);
            const warehouseId = body.warehouseId || DEMO_WH_ID;
            const warehouseName = wh?.name || 'Merkez Ana Depo';
            const rawItems: Array<{ productId: string; countedQuantity: number; reasonCode?: string; note?: string }> = Array.isArray(body.items) ? body.items : [];
            const nowIso = new Date().toISOString();
            const referenceNo = body.referenceNo || `SYM-2026-${String(++_mockSeq).slice(-3)}`;
            let appliedItems = 0;
            let skippedItems = 0;
            let totalIncreaseQuantity = 0;
            let totalDecreaseQuantity = 0;
            let totalOverValue = 0;
            let totalShortValue = 0;
            const sessionItems: any[] = [];
            for (const reqItem of rawItems) {
                const stockRow = DEMO_STOCK_REPORT.find(r => r.productId === reqItem.productId && r.warehouseName === warehouseName);
                if (!stockRow) { skippedItems++; continue; }
                const prevBalance = stockRow.balance;
                const counted = Math.max(0, Number(reqItem.countedQuantity) || 0);
                const diff = Math.round((counted - prevBalance) * 1000) / 1000;
                const unitCost = prevBalance > 0 ? stockRow.totalValue / prevBalance : (DEMO_PRODUCTS.find(p => p.id === stockRow.productId)?.lastPurchasePrice ?? 0);
                if (diff !== 0) {
                    appliedItems++;
                    const absDiff = Math.abs(diff);
                    const val = Math.round(absDiff * unitCost * 100) / 100;
                    if (diff > 0) {
                        totalIncreaseQuantity = Math.round((totalIncreaseQuantity + diff) * 1000) / 1000;
                        totalOverValue = Math.round((totalOverValue + val) * 100) / 100;
                    } else {
                        totalDecreaseQuantity = Math.round((totalDecreaseQuantity + absDiff) * 1000) / 1000;
                        totalShortValue = Math.round((totalShortValue + val) * 100) / 100;
                    }
                    stockRow.balance = counted;
                    stockRow.totalValue = Math.round(counted * unitCost * 100) / 100;
                    (DEMO_STOCK_MOVEMENTS as any[]).unshift({
                        id: newMockId(),
                        warehouseId,
                        productId: stockRow.productId,
                        type: diff > 0 ? StockMovementType.In : StockMovementType.Out,
                        reason: StockMovementReason.InventoryAdjustment,
                        reasonNote: reqItem.note || reqItem.reasonCode || 'Fiziksel stok sayım farkı',
                        quantity: absDiff,
                        unitPrice: Math.round(unitCost * 100) / 100,
                        movementDateUtc: nowIso,
                        referenceNo,
                    });
                }
                sessionItems.push({
                    id: newMockId(),
                    productId: stockRow.productId,
                    productCode: stockRow.productId.slice(-6).toUpperCase(),
                    productName: stockRow.productName,
                    barcode: stockRow.barcode,
                    unit: stockRow.unit,
                    locationCode: body.locationCode || '-',
                    countedByUserName: 'demo',
                    systemQuantity: prevBalance,
                    countedQuantity: counted,
                    differenceQuantity: diff,
                    countedAtUtc: nowIso,
                });
            }
            if (totalOverValue > 0 || totalShortValue > 0) {
                const lines: any[] = [];
                if (totalOverValue > 0) {
                    lines.push({ id: newMockId(), chartOfAccountId: 'coa-153', chartOfAccountCode: '153', chartOfAccountName: 'Ticari Mallar', debit: totalOverValue, credit: 0, description: `${referenceNo} Sayım Fazlası Girişi` });
                    lines.push({ id: newMockId(), chartOfAccountId: 'coa-397', chartOfAccountCode: '397', chartOfAccountName: 'Sayım ve Tesellüm Fazlaları', debit: 0, credit: totalOverValue, description: `${referenceNo} Sayım Fazlası` });
                }
                if (totalShortValue > 0) {
                    lines.push({ id: newMockId(), chartOfAccountId: 'coa-197', chartOfAccountCode: '197', chartOfAccountName: 'Sayım ve Tesellüm Noksanları', debit: totalShortValue, credit: 0, description: `${referenceNo} Sayım Noksanı` });
                    lines.push({ id: newMockId(), chartOfAccountId: 'coa-153', chartOfAccountCode: '153', chartOfAccountName: 'Ticari Mallar', debit: 0, credit: totalShortValue, description: `${referenceNo} Sayım Noksanı Çıkışı` });
                }
                const total = Math.round((totalOverValue + totalShortValue) * 100) / 100;
                (DEMO_JOURNAL_ENTRIES as any[]).unshift({
                    id: newMockId(),
                    voucherNo: `YEV-${referenceNo}`,
                    entryDateUtc: nowIso,
                    status: JournalEntryStatus.Posted,
                    description: `${warehouseName} Stok Sayım Farkı Mahsubu (${referenceNo})`,
                    totalDebit: total,
                    totalCredit: total,
                    createdAtUtc: nowIso,
                    lines,
                });
            }
            const sessionId = body.sessionId || newMockId();
            const existingSession = DEMO_INVENTORY_COUNT_SESSIONS.find(s => s.id === sessionId);
            if (existingSession) {
                existingSession.status = InventoryCountSessionStatus.Applied;
                existingSession.referenceNo = referenceNo;
                existingSession.notes = body.notes || existingSession.notes;
                existingSession.locationCode = body.locationCode || existingSession.locationCode;
                existingSession.completedAtUtc = nowIso;
                existingSession.submittedItems = rawItems.length;
                existingSession.appliedItems = appliedItems;
                existingSession.skippedItems = skippedItems;
                existingSession.totalIncreaseQuantity = totalIncreaseQuantity;
                existingSession.totalDecreaseQuantity = totalDecreaseQuantity;
                existingSession.items = sessionItems;
            } else {
                DEMO_INVENTORY_COUNT_SESSIONS.unshift({
                    id: sessionId,
                    warehouseId,
                    warehouseName,
                    status: InventoryCountSessionStatus.Applied,
                    referenceNo,
                    notes: body.notes || '',
                    locationCode: body.locationCode || '',
                    startedByUserId: 'demo-user',
                    startedByUserName: 'demo',
                    startedAtUtc: nowIso,
                    completedAtUtc: nowIso,
                    submittedItems: rawItems.length,
                    appliedItems,
                    skippedItems,
                    totalIncreaseQuantity,
                    totalDecreaseQuantity,
                    items: sessionItems,
                });
            }
            return ok({ sessionId, referenceNo, submittedItems: rawItems.length, appliedItems, skippedItems, totalIncreaseQuantity, totalDecreaseQuantity });
        }
        if (method === 'POST') return ok(`"${newMockId()}"`);
        if (path.includes('/balance')) {
            const warehouseId = req.params.get('warehouseId');
            const warehouseName = DEMO_WAREHOUSES.find(w => w.id === warehouseId)?.name;
            const balances = warehouseId
                ? DEMO_STOCK_REPORT.filter(row => row.warehouseName === warehouseName)
                : DEMO_STOCK_REPORT;
            return ok(balances.map(s => ({
                productId: s.productId, productName: s.productName,
                barcode: s.barcode, warehouseName: s.warehouseName,
                balance: s.balance, unit: s.unit, totalValue: s.totalValue,
            })));
        }
        if (path.includes('/critical-alerts')) {
            const wh = req.params.get('warehouseId');
            const list = wh ? DEMO_CRITICAL_STOCK_ALERTS.filter(a => a.warehouseId === wh) : DEMO_CRITICAL_STOCK_ALERTS;
            return ok(list);
        }
        if (path.includes('/transfer'))        return ok({ outMovementId: newMockId(), inMovementId: newMockId() });
        return ok(DEMO_STOCK_MOVEMENTS);
    }

    // ── FİNANS HAREKETLERİ ───────────────────────────────────────────────────
    if (path.startsWith('/api/finance-movements')) {
        if (method === 'POST') return ok(`"${newMockId()}"`);
        return ok(DEMO_FINANCE_MOVEMENTS);
    }

    // ── FATURALAR ─────────────────────────────────────────────────────────────
    if (path.startsWith('/api/invoices')) {
        // Yeni liste endpoint'leri
        if (path.endsWith('/e-fatura')) return ok(DEMO_EFATURA_INVOICES.map(toListDto));
        if (path.endsWith('/e-arsiv'))  return ok(DEMO_EARSIV_INVOICES.map(toListDto));

        if (path.includes('/summary')) {
            const invType = req.params.get('invoiceType');
            const list = invType === String(InvoiceType.EFatura) ? DEMO_EFATURA_INVOICES
                       : invType === String(InvoiceType.EArsiv)  ? DEMO_EARSIV_INVOICES
                       : DEMO_ALL_INVOICES;
            return ok({
                totalCount:    list.length,
                draftCount:    0,
                sentCount:     0,
                approvedCount: list.length,
                rejectedCount: 0,
                totalAmount:   list.reduce((s: number, i: any) => s + i.grandTotal, 0),
            });
        }
        // Detay endpoint: /api/invoices/{id}/detail
        if (path.endsWith('/detail')) {
            const invId = path.split('/')[3];
            const inv = DEMO_ALL_INVOICES.find((i: any) => i.id === invId) ?? DEMO_ALL_INVOICES[0];
            return ok({
                invoice: inv,
                items:   (inv as any).items ?? [],
                customerCariAccountId: (inv as any).cariAccountId,
                customerName:          (inv as any).cariAccountName,
            });
        }
        // Preview HTML
        if (path.includes('/preview-html')) {
            const invId = path.split('/')[3];
            const inv = DEMO_ALL_INVOICES.find((i: any) => i.id === invId) ?? DEMO_ALL_INVOICES[0];
            return ok(buildInvoicePreviewHtml(inv as any));
        }
        if (path.includes('/items')) {
            const invId = path.split('/')[3];
            const inv = DEMO_ALL_INVOICES.find((i: any) => i.id === invId) ?? DEMO_ALL_INVOICES[0];
            return ok((inv as any).items ?? []);
        }
        if (path.includes('/pdf'))          return ok(new Blob(['mock']));
        if (path.includes('/xml'))          return ok(new Blob(['mock']));
        if (path.includes('/send'))         return ok(DEMO_ALL_INVOICES[0]);
        if (path.includes('/cancel'))       return ok(DEMO_ALL_INVOICES[0]);
        if (path.includes('/from-sales-order') || path.includes('/from-purchase-order')) {
            return ok({ ...DEMO_ALL_INVOICES[0], id: newMockId() });
        }
        if (method === 'POST') {
            return ok({ ...DEMO_ALL_INVOICES[0], id: newMockId() });
        }
        // GET /api/invoices?invoiceType=1 veya 2 (eski endpoint uyumu)
        const invTypeParam = req.params.get('invoiceType');
        if (invTypeParam === String(InvoiceType.EFatura)) return ok(DEMO_EFATURA_INVOICES);
        if (invTypeParam === String(InvoiceType.EArsiv))  return ok(DEMO_EARSIV_INVOICES);
        // GET /api/invoices/:id
        const invId = path.replace('/api/invoices/', '').split('/')[0];
        if (invId) {
            const found = DEMO_ALL_INVOICES.find((i: any) => i.id === invId);
            return ok(found ?? DEMO_ALL_INVOICES[0]);
        }
        return ok(DEMO_ALL_INVOICES);
    }

    // ── TEKLİFLER ─────────────────────────────────────────────────────────────
    if (path.startsWith('/api/quotes')) {
        if (method === 'POST') {
            // convert-to-order
            if (path.includes('/convert-to-order')) return ok(`"${newMockId()}"`);
            // change-status
            if (path.includes('/change-status')) return noContent();
            return ok(`"${newMockId()}"`);
        }
        const qSeg = path.replace('/api/quotes/', '').split('/')[0];
        if (qSeg && !path.endsWith('/quotes')) {
            const found = DEMO_QUOTES.find(q => q.id === qSeg);
            return ok(found ?? DEMO_QUOTES[0]);
        }
        // QuoteListItem shape (id, quoteNumber, customerName, status, dates, itemCount, grandTotal)
        return ok(DEMO_QUOTES.map(q => ({
            id: q.id, quoteNumber: q.quoteNumber, customerName: q.customerName,
            status: q.status, quoteDateUtc: q.quoteDateUtc, validUntilUtc: q.validUntilUtc,
            itemCount: q.itemCount, grandTotal: q.grandTotal, createdAtUtc: q.createdAtUtc
        })));
    }

    // ── RAPORLAR ─────────────────────────────────────────────────────────────
    if (path.startsWith('/api/reports')) {
        if (path.includes('/dashboard-summary'))                  return ok(DEMO_DASHBOARD_SUMMARY);
        if (path.includes('/sales'))                              return ok(DEMO_SALES_REPORT);
        if (path.includes('/purchases'))                          return ok(DEMO_PURCHASES_REPORT);
        if (path.includes('/stock'))                              return ok(DEMO_STOCK_REPORT);
        if (path.includes('/cari-balances'))                      return ok(DEMO_CARI_BALANCES);
        if (path.includes('/cari-aging'))                         return ok(DEMO_CARI_AGING);
        if (path.includes('/income-expense'))                     return ok(DEMO_INCOME_EXPENSE);
        if (path.includes('/cash-flow-forecast'))                 return ok(DEMO_CASH_FLOW);
        if (path.includes('/due-list'))                           return ok(DEMO_DUE_LIST);
        if (path.includes('/profitability/products'))             return ok(DEMO_PRODUCT_PROFITABILITY);
        if (path.includes('/profitability/customers'))            return ok(DEMO_CUSTOMER_PROFITABILITY);
        if (path.includes('/profitability/branches'))             return ok(DEMO_BRANCH_PROFITABILITY);
        return ok([]);
    }

    // ── ŞİRKET / ŞUBE / DEPO ─────────────────────────────────────────────────
    if (path.startsWith('/api/companies')) {
        if (method === 'POST') return ok(`"${newMockId()}"`);
        return ok([DEMO_COMPANY]);
    }
    if (path.startsWith('/api/branches')) {
        if (method === 'POST') return ok(`"${newMockId()}"`);
        return ok(DEMO_BRANCHES);
    }
    if (path.startsWith('/api/warehouses')) {
        if (method === 'POST') return ok(`"${newMockId()}"`);
        return ok(DEMO_WAREHOUSES);
    }

    // ── AKTİVİTE LOGLARI (Tenant — sadece kendi işlemleri) ──────────────────
    if (path.startsWith('/api/activity-logs/me')) {
        if (path.endsWith('/summary')) return ok(DEMO_MY_ACTIVITY_SUMMARY);
        if (path.endsWith('/export') || path.endsWith('/export/excel') || path.endsWith('/export/pdf')) {
            return ok(new Blob(['demo-export']));
        }
        const logId = path.replace('/api/activity-logs/me/', '').split('/')[0];
        if (logId && logId !== 'summary') {
            const found = DEMO_MY_ACTIVITY_LOGS.find(l => l.id === logId);
            return ok(found ?? DEMO_MY_ACTIVITY_LOGS[0]);
        }
        let logs = [...DEMO_MY_ACTIVITY_LOGS];
        const onlyErrors = req.params.get('onlyErrors');
        if (onlyErrors === 'true') logs = logs.filter(l => l.statusCode >= 400);
        const page     = parseInt(req.params.get('page')     || '1');
        const pageSize = parseInt(req.params.get('pageSize') || '100');
        return ok(logs.slice((page-1)*pageSize, page*pageSize));
    }

    // ── PLATFORM ADMIN — DASHBOARD OVERVIEW ──────────────────────────────────
    if (path === '/api/platform-admin/dashboard/overview') {
        return ok(DEMO_PLATFORM_OVERVIEW);
    }

    // ── PLATFORM ADMIN — ABONE LİSTESİ & DETAY ───────────────────────────────
    if (path.startsWith('/api/platform-admin/subscribers')) {
        // Abone aktiviteleri: /subscribers/{id}/activities
        if (/\/subscribers\/[^/]+\/activities/.test(path)) {
            const page     = parseInt(req.params.get('page')     || '1');
            const pageSize = parseInt(req.params.get('pageSize') || '20');
            return ok(DEMO_ACTIVITY_LOGS.slice((page-1)*pageSize, page*pageSize));
        }
        // Abone detay: /subscribers/{id}
        const tenantId = path.split('/').pop();
        if (tenantId && tenantId !== 'subscribers') {
            const found = DEMO_PLATFORM_TENANTS.find(t => t.tenantId === tenantId);
            return ok(found ? { ...found, features: ['Stok', 'Fatura', 'Raporlar'], recentActivities: [] } : null);
        }
        // Abone listesi + filtreleme
        let tenants = [...DEMO_PLATFORM_TENANTS];
        const q      = (req.params.get('q') || '').toLowerCase();
        const plan   = req.params.get('plan');
        const status = req.params.get('status');
        if (q)      tenants = tenants.filter(t => (t.name || '').toLowerCase().includes(q) || (t.code || '').toLowerCase().includes(q));
        if (plan)   tenants = tenants.filter(t => String(t.plan) === plan);
        if (status) tenants = tenants.filter(t => String(t.status) === status);
        const page     = parseInt(req.params.get('page')     || '1');
        const pageSize = parseInt(req.params.get('pageSize') || '50');
        return ok(tenants.slice((page-1)*pageSize, page*pageSize));
    }

    // ── PLATFORM ADMIN — DENETİM KAYITLARI (tüm kullanıcılar) ───────────────
    if (path.startsWith('/api/platform-admin/audit-logs')) {
        if (path.endsWith('/summary')) return ok(DEMO_ACTIVITY_SUMMARY);
        const logId = path.replace('/api/platform-admin/audit-logs/', '').split('/')[0];
        if (logId && logId !== 'summary') {
            const found = DEMO_ACTIVITY_LOGS.find(l => l.id === logId);
            return ok(found ?? DEMO_ACTIVITY_LOGS[0]);
        }
        let logs = [...DEMO_ACTIVITY_LOGS];
        const onlyErrors = req.params.get('onlyErrors');
        const q          = (req.params.get('q') || '').toLowerCase();
        const userId     = req.params.get('userId');
        if (onlyErrors === 'true') logs = logs.filter(l => l.statusCode >= 400);
        if (q) logs = logs.filter(l =>
            (l.userName || '').toLowerCase().includes(q) ||
            (l.path     || '').toLowerCase().includes(q)
        );
        if (userId) logs = logs.filter(l => l.userId === userId);
        const page     = parseInt(req.params.get('page')     || '1');
        const pageSize = parseInt(req.params.get('pageSize') || '50');
        return ok(logs.slice((page-1)*pageSize, page*pageSize));
    }

    // ── POS SEPETLERİ ────────────────────────────────────────────────────────
    if (path.toLowerCase().startsWith('/api/poscart')) {
        // GET /api/PosCart/ByToken/{token} — AllowAnonymous, paylaşım linki
        if (path.toLowerCase().includes('/bytoken/')) {
            const token = path.split('/').pop()?.toUpperCase() ?? '';
            const found = DEMO_POS_CARTS.find(c => c.shareToken === token);
            if (found) {
                return ok({
                    id: found.id, shareToken: found.shareToken, label: found.label,
                    buyerId: found.buyerId, buyerName: found.buyerName,
                    paymentMethod: found.paymentMethod, warehouseId: 'demo-wh-01',
                    items: found.items, createdAt: found.createdAt, updatedAt: found.updatedAt,
                });
            }
            return ok(null);
        }
        // POST /api/PosCart/Save
        if (method === 'POST') {
            const body: any = req.body ?? {};
            const newId = newMockId();
            const newToken = 'DM' + Math.random().toString(36).substring(2, 8).toUpperCase();
            const label = body.label || 'Demo Sepet';
            return ok({ id: newId, shareToken: newToken, label, updatedAt: new Date().toISOString() });
        }
        // GET /api/PosCart/List
        if (method === 'GET') {
            return ok(DEMO_POS_CARTS.map(c => ({
                id: c.id, shareToken: c.shareToken, label: c.label,
                buyerName: c.buyerName, paymentMethod: c.paymentMethod,
                itemCount: c.items.length,
                grandTotal: c.items.reduce((s: number, i: any) => s + i.total, 0),
                createdAt: c.createdAt, updatedAt: c.updatedAt,
            })));
        }
        return noContent();
    }

    // ── MUHASEBE ─────────────────────────────────────────────────────────────
    if (path.startsWith('/api/accounting')) {
        // Çek/Senet
        if (path.includes('/check-notes')) {
            if (method === 'POST') {
                if (path.includes('/settle'))        return ok({ cariBalance: 0, treasuryBalance: 0 });
                if (path.includes('/change-status')) return noContent();
                return ok(`"${newMockId()}"`);
            }
            const cnSeg = path.split('/check-notes/').pop()?.split('/')[0] ?? '';
            if (cnSeg && cnSeg !== 'check-notes') {
                const found = DEMO_CHECK_NOTES.find(n => n.id === cnSeg);
                return ok(found ?? DEMO_CHECK_NOTES[0]);
            }
            if (path.includes('/due-list')) return ok(DEMO_CHECK_NOTES.filter(n => n.status === 1 || n.status === 2));
            return ok(DEMO_CHECK_NOTES);
        }
        // Banka Hesapları
        if (path.includes('/bank-accounts')) {
            if (path.includes('/statement-import') && method === 'POST') {
                if (req.params.get('preview') === 'true') {
                    return ok({ pending: 5, skipped: 1, currentBalance: 4250000, projectedBalance: 4712850 });
                }
                return ok({ imported: 5, skipped: 1 });
            }
            if (method === 'POST') return ok(`"${newMockId()}"`);
            if (path.includes('/transactions')) {
                const baSeg = path.split('/bank-accounts/').pop()?.split('/')[0] ?? '';
                return ok(DEMO_BANK_TRANSACTIONS.filter(t => !baSeg || t.bankAccountId === baSeg));
            }
            const baSeg = path.split('/bank-accounts/').pop()?.split('/')[0] ?? '';
            if (baSeg && !baSeg.includes('bank-accounts')) {
                const found = DEMO_BANK_ACCOUNTS.find(b => b.id === baSeg);
                return ok(found ?? DEMO_BANK_ACCOUNTS[0]);
            }
            return ok(DEMO_BANK_ACCOUNTS);
        }
        // Kasa Hesapları
        if (path.includes('/cash-accounts')) {
            if (method === 'POST') return ok(`"${newMockId()}"`);
            if (path.includes('/transactions')) {
                const caSeg = path.split('/cash-accounts/').pop()?.split('/')[0] ?? '';
                return ok(DEMO_CASH_TRANSACTIONS.filter(t => !caSeg || t.cashAccountId === caSeg));
            }
            const caSeg = path.split('/cash-accounts/').pop()?.split('/')[0] ?? '';
            if (caSeg && !caSeg.includes('cash-accounts')) {
                const found = DEMO_CASH_ACCOUNTS.find(c => c.id === caSeg);
                return ok(found ?? DEMO_CASH_ACCOUNTS[0]);
            }
            return ok(DEMO_CASH_ACCOUNTS);
        }
        // Banka İşlemleri (direkt GET/POST + eşleşme adayları)
        if (path.includes('/bank-transactions')) {
            if (path.includes('/match-candidates')) {
                const txId = path.split('/bank-transactions/')[1]?.split('/')[0];
                const tx = DEMO_BANK_TRANSACTIONS.find(t => t.id === txId);
                const candidates = DEMO_FINANCE_MOVEMENTS
                    .filter(fm => !tx?.cariAccountId || fm.cariAccountId === tx.cariAccountId)
                    .slice(0, 5)
                    .map(fm => {
                        const cari = DEMO_CARIS.find(c => c.id === fm.cariAccountId);
                        return {
                            id: fm.id,
                            cariName: cari?.name ?? 'Genel Cari',
                            movementDateUtc: fm.movementDateUtc,
                            referenceNo: fm.referenceNo,
                        };
                    });
                return ok(candidates);
            }
            if (method === 'POST') return ok(`"${newMockId()}"`);
            const baFilter = req.params.get('bankAccountId');
            const list = baFilter ? DEMO_BANK_TRANSACTIONS.filter(t => t.bankAccountId === baFilter) : DEMO_BANK_TRANSACTIONS;
            return ok(list);
        }
        // Kasa işlemleri ve mutabakat
        if (path.includes('/cash-transactions')) {
            const [txId, action, movementId] = (path.split('/cash-transactions/')[1] ?? '').split('/');
            const tx = DEMO_CASH_TRANSACTIONS.find(t => t.id === txId);
            if (action === 'match-candidates') {
                return ok(tx && !tx.financeMovementId && !demoCashMatches.has(tx.id)
                    ? DEMO_FINANCE_MOVEMENTS
                        .filter(fm => fm.type === tx.type && fm.amount === tx.amount &&
                            (!tx.cariAccountId || fm.cariAccountId === tx.cariAccountId) &&
                            !DEMO_CASH_TRANSACTIONS.some(t => t.financeMovementId === fm.id) &&
                            !DEMO_BANK_TRANSACTIONS.some(t => t.financeMovementId === fm.id) &&
                            !Array.from(demoCashMatches.values()).includes(fm.id))
                        .map(fm => ({
                            id: fm.id,
                            cariName: DEMO_CARIS.find(c => c.id === fm.cariAccountId)?.name ?? 'Genel Cari',
                            movementDateUtc: fm.movementDateUtc,
                            referenceNo: fm.referenceNo
                        }))
                    : []);
            }
            if (action === 'match-finance-movement' && tx) {
                if (method === 'POST' && movementId) demoCashMatches.set(tx.id, movementId);
                if (method === 'DELETE') demoCashMatches.delete(tx.id);
                return noContent();
            }
            if (method === 'POST') return ok(`"${newMockId()}"`);
            const caFilter = req.params.get('cashAccountId');
            const list = caFilter ? DEMO_CASH_TRANSACTIONS.filter(t => t.cashAccountId === caFilter) : DEMO_CASH_TRANSACTIONS;
            return ok(list.map(t => ({
                ...t,
                financeMovementId: demoCashMatches.get(t.id) ?? t.financeMovementId,
                isReconciliationLink: demoCashMatches.has(t.id)
            })));
        }
        // Tahsilat/Ödeme
        if ((path.includes('/collections-payments') || path.includes('/collection-payment')) && method === 'POST') {
            return ok({ financeMovementId: newMockId(), cashTransactionId: newMockId(), bankTransactionId: newMockId(), cariBalance: 0, treasuryBalance: 0 });
        }
        // Hesap Planı
        if (path.includes('/chart-of-accounts')) {
            if (method === 'POST') return ok(`"${newMockId()}"`);
            const coaSeg = path.split('/chart-of-accounts/').pop()?.split('/')[0] ?? '';
            if (coaSeg && !coaSeg.includes('chart-of-accounts')) {
                return ok(DEMO_CHART_OF_ACCOUNTS.find(a => a.id === coaSeg) ?? DEMO_CHART_OF_ACCOUNTS[0]);
            }
            return ok(DEMO_CHART_OF_ACCOUNTS);
        }
        // Muhasebe Fişleri (journal entries)
        if (path.includes('/journal-entries')) {
            if (method === 'POST') {
                if (path.endsWith('/post')) return noContent();
                return ok(`"${newMockId()}"`);
            }
            const jeSeg = path.split('/journal-entries/')[1]?.split('/')[0];
            if (jeSeg) {
                return ok(DEMO_JOURNAL_ENTRIES.find(j => j.id === jeSeg) ?? DEMO_JOURNAL_ENTRIES[0]);
            }
            let entries = [...DEMO_JOURNAL_ENTRIES];
            const statusParam = req.params.get('status');
            if (statusParam) entries = entries.filter(e => String(e.status) === statusParam);
            const q = (req.params.get('q') || '').toLowerCase();
            if (q) entries = entries.filter(e => (e.voucherNo || '').toLowerCase().includes(q) || (e.description || '').toLowerCase().includes(q));
            return ok(entries);
        }
        // Genel fallback
        return ok([]);
    }

    // ── Bilinmeyen GET → boş dizi; POST → sahte UUID ──────────────────────────
    if (method === 'GET')  return ok([]);
    if (method === 'POST') return ok(`"${newMockId()}"`);
    return noContent();
};

// ── Fatura liste DTO dönüştürücü ─────────────────────────────────────────────
function toListDto(inv: any) {
    return {
        id:              inv.id,
        invoiceNumber:   inv.invoiceNumber,
        invoiceCategory: inv.invoiceCategory,
        customerName:    inv.cariAccountName,
        taxNumber:       inv.taxNumber || '',
        totalAmount:     inv.grandTotal,
        taxTotal:        inv.taxTotal,
        status:          inv.status,
        issueDate:       inv.issueDate,
    };
}

// ── Fatura HTML önizleme oluşturucu ──────────────────────────────────────────
function buildInvoicePreviewHtml(inv: any): string {
    const typeLabel = inv.invoiceType === 1 ? 'E-FATURA' : 'E-ARŞİV FATURA';
    const catLabel  = inv.invoiceCategory === 1 ? 'SATIŞ'
                    : inv.invoiceCategory === 2 ? 'İADE'
                    : inv.invoiceCategory === 3 ? 'TEVKİFATLI' : 'STANDART';
    const items: any[] = inv.items ?? [];
    const rows = items.map((it: any, i: number) => `
        <tr>
            <td>${i+1}</td>
            <td>${it.productName}</td>
            <td style="text-align:right">${it.quantity}</td>
            <td>Adet</td>
            <td style="text-align:right">₺${it.unitPrice.toLocaleString('tr-TR')}</td>
            <td style="text-align:center">%${it.taxRate}</td>
            <td style="text-align:right">₺${it.taxAmount.toLocaleString('tr-TR')}</td>
            <td style="text-align:right;font-weight:600">₺${it.lineTotal.toLocaleString('tr-TR')}</td>
        </tr>`).join('');
    return `<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8">
<title>Fatura – ${inv.invoiceNumber}</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:Arial,sans-serif;font-size:12px;color:#1a1a1a;padding:28px}
.hdr{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:24px;padding-bottom:16px;border-bottom:2px solid #1e40af}
.co-name{font-size:18px;font-weight:700;color:#1e293b}.co-sub{color:#64748b;margin-top:4px;font-size:11px}
.inv-title{font-size:24px;font-weight:800;color:#1e40af;text-align:right}
.inv-num{font-size:13px;color:#334155;text-align:right;margin-top:4px}
.inv-cat{font-size:10px;font-weight:700;letter-spacing:.1em;color:#64748b;text-align:right;margin-top:4px}
.parties{display:flex;gap:16px;margin-bottom:20px}
.party{flex:1;border:1px solid #e2e8f0;border-radius:6px;padding:12px}
.party-lbl{font-size:9px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#94a3b8;margin-bottom:6px}
.party-name{font-size:13px;font-weight:600;color:#1e293b;margin-bottom:4px}
.party-sub{font-size:11px;color:#64748b}
table{width:100%;border-collapse:collapse;margin-bottom:20px}
thead th{background:#f8fafc;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#64748b;padding:8px;border-bottom:2px solid #e2e8f0;text-align:left}
tbody td{padding:7px 8px;border-bottom:1px solid #f1f5f9;font-size:12px}
tbody tr:last-child td{border-bottom:none}
.totals{float:right;min-width:260px;margin-bottom:24px}
.t-row{display:flex;justify-content:space-between;padding:5px 0;font-size:12px;color:#475569}
.t-grand{font-size:14px;font-weight:700;color:#1e293b;padding-top:8px;border-top:2px solid #1e293b;margin-top:4px}
.footer{clear:both;font-size:10px;color:#94a3b8;text-align:center;padding-top:16px;border-top:1px solid #e2e8f0}
@media print{body{padding:12px}.hdr{page-break-after:avoid}}
</style></head><body>
<div class="hdr">
  <div>
    <div class="co-name">Demokart Elektronik A.Ş.</div>
    <div class="co-sub">VKN: 3820594712 · İstanbul, Türkiye</div>
    <div class="co-sub" style="margin-top:6px">Tarih: ${inv.issueDate}${inv.dueDate && inv.invoiceCategory !== 3 ? ' &nbsp;|&nbsp; Vade: '+inv.dueDate : ''}</div>
  </div>
  <div>
    <div class="inv-title">${typeLabel}</div>
    <div class="inv-num">${inv.invoiceNumber}</div>
    <div class="inv-cat">${catLabel} FATURASI</div>
  </div>
</div>
<div class="parties">
  <div class="party">
    <div class="party-lbl">Satıcı</div>
    <div class="party-name">Demokart Elektronik A.Ş.</div>
    <div class="party-sub">VKN: 3820594712</div>
    <div class="party-sub">İstanbul, Türkiye</div>
  </div>
  <div class="party">
    <div class="party-lbl">${inv.invoiceCategory === 3 ? 'Tedarikçi' : 'Alıcı'}</div>
    <div class="party-name">${inv.cariAccountName}</div>
    ${inv.taxNumber ? '<div class="party-sub">VKN/TCKN: '+inv.taxNumber+'</div>' : ''}
  </div>
</div>
<table>
  <thead><tr><th>#</th><th>Ürün / Hizmet</th><th style="text-align:right">Miktar</th><th>Birim</th><th style="text-align:right">Birim Fiyat</th><th style="text-align:center">KDV%</th><th style="text-align:right">KDV Tutarı</th><th style="text-align:right">Toplam</th></tr></thead>
  <tbody>${rows}</tbody>
</table>
<div class="totals">
  <div class="t-row"><span>Ara Toplam</span><span>₺${inv.subtotal.toLocaleString('tr-TR')}</span></div>
  <div class="t-row"><span>KDV Toplam</span><span>₺${inv.taxTotal.toLocaleString('tr-TR')}</span></div>
  <div class="t-row t-grand"><span>Genel Toplam</span><span>₺${inv.grandTotal.toLocaleString('tr-TR')}</span></div>
</div>
<div class="footer">Bu belge elektronik ortamda oluşturulmuştur. Demokart Elektronik A.Ş. &copy; 2026</div>
</body></html>`;
}

// ── Cari suggest yardımcısı ───────────────────────────────────────────────────
function suggestCari(list: typeof DEMO_CARIS, q: string | null) {
    const query = (q || '').toLowerCase();
    return list
        .filter(c => !query || c.name.toLowerCase().includes(query) || (c.code ?? '').toLowerCase().includes(query))
        .slice(0, 10)
        .map(c => ({ id: c.id, code: c.code, name: c.name, label: c.name, subtitle: c.code, type: c.type }));
}

function buildDemoSupplierQuoteRequestList() {
    return buildDemoSupplierQuoteRequests().map((x: any) => ({
        id: x.id,
        requestNo: x.requestNo,
        title: x.title,
        warehouseId: x.warehouseId,
        warehouseName: x.warehouseName,
        neededByDateUtc: x.neededByDateUtc,
        status: x.status,
        supplierCount: x.offers.length,
        receivedOfferCount: x.offers.filter((o: any) => o.status === 2).length,
        estimatedBestTotal: Math.min(...x.offers.map((o: any) => o.totalAmount)),
        createdByUserName: x.createdByUserName,
        createdAtUtc: x.createdAtUtc,
    }));
}

function buildDemoSupplierQuoteRequests() {
    const products = DEMO_PRODUCTS.slice(0, 16);
    const suppliers = DEMO_SUPPLIERS.slice(0, 4);
    return [
        {
            id: '70000000-0000-0000-0000-000000000001',
            requestNo: 'TT-20261205-001',
            title: 'Yıl Sonu Akıllı Telefon Toplu Alımı',
            warehouseId: DEMO_WH_ID,
            warehouseName: DEMO_WAREHOUSES[0].name,
            neededByDateUtc: new Date(Date.now() + 7 * 86400000).toISOString(),
            status: 3,
            notes: 'Bayi kampanyası öncesi rekabetçi fiyat toplanıyor.',
            createdByUserName: 'demo',
            createdAtUtc: new Date(Date.now() - 2 * 86400000).toISOString(),
            selectedSupplierCariAccountId: suppliers[0].id,
            selectedOfferId: '70000000-0000-0000-0000-000000000011',
            items: [
                { productId: products[4].id, productCode: products[4].code, productName: products[4].name, unit: products[4].unit, quantity: 20, targetUnitPrice: 47000, notes: '' },
                { productId: products[5].id, productCode: products[5].code, productName: products[5].name, unit: products[5].unit, quantity: 12, targetUnitPrice: 37500, notes: '' }
            ],
            offers: suppliers.slice(0, 3).map((supplier, index) => ({
                id: `70000000-0000-0000-0000-00000000001${index + 1}`,
                supplierCariAccountId: supplier.id,
                supplierName: supplier.name,
                status: 2,
                leadTimeDays: 5 + index * 2,
                notes: index === 0 ? 'En iyi toplam fiyat ve 45 gün vade.' : 'Parçalı sevkiyat yapabilir.',
                respondedAtUtc: new Date(Date.now() - (index + 1) * 3600000).toISOString(),
                totalAmount: (46500 + index * 1200) * 20 + (37200 + index * 800) * 12,
                isSelected: index === 0,
                items: [
                    { productId: products[4].id, productCode: products[4].code, productName: products[4].name, offeredQuantity: 20, unitPrice: 46500 + index * 1200, minimumOrderQuantity: 10, lineTotal: (46500 + index * 1200) * 20 },
                    { productId: products[5].id, productCode: products[5].code, productName: products[5].name, offeredQuantity: 12, unitPrice: 37200 + index * 800, minimumOrderQuantity: 6, lineTotal: (37200 + index * 800) * 12 }
                ]
            }))
        },
        {
            id: '70000000-0000-0000-0000-000000000002',
            requestNo: 'TT-20261208-002',
            title: 'Beyaz Eşya Sezon Açılışı Stok İkmali',
            warehouseId: DEMO_WH2_ID,
            warehouseName: DEMO_WAREHOUSES[1].name,
            neededByDateUtc: new Date(Date.now() + 14 * 86400000).toISOString(),
            status: 2,
            notes: 'Kadıköy şube için sezon stoku hazırlanıyor.',
            createdByUserName: 'demo',
            createdAtUtc: new Date(Date.now() - 86400000).toISOString(),
            selectedSupplierCariAccountId: null,
            selectedOfferId: null,
            items: [
                { productId: DEMO_PRODUCTS[18].id, productCode: DEMO_PRODUCTS[18].code, productName: DEMO_PRODUCTS[18].name, unit: DEMO_PRODUCTS[18].unit, quantity: 8, targetUnitPrice: 14500, notes: '' },
                { productId: DEMO_PRODUCTS[19].id, productCode: DEMO_PRODUCTS[19].code, productName: DEMO_PRODUCTS[19].name, unit: DEMO_PRODUCTS[19].unit, quantity: 10, targetUnitPrice: 11800, notes: '' }
            ],
            offers: suppliers.slice(1, 3).map((supplier, index) => ({
                id: `70000000-0000-0000-0000-00000000002${index + 1}`,
                supplierCariAccountId: supplier.id,
                supplierName: supplier.name,
                status: index === 0 ? 2 : 1,
                leadTimeDays: 7 + index * 2,
                notes: index === 0 ? 'Nakliye dahil teslimat.' : 'Teklif bekleniyor.',
                respondedAtUtc: index === 0 ? new Date(Date.now() - 7200000).toISOString() : null,
                totalAmount: index === 0 ? 232000 : 0,
                isSelected: false,
                items: [
                    { productId: DEMO_PRODUCTS[18].id, productCode: DEMO_PRODUCTS[18].code, productName: DEMO_PRODUCTS[18].name, offeredQuantity: 8, unitPrice: 14400, minimumOrderQuantity: 4, lineTotal: 115200 },
                    { productId: DEMO_PRODUCTS[19].id, productCode: DEMO_PRODUCTS[19].code, productName: DEMO_PRODUCTS[19].name, offeredQuantity: 10, unitPrice: 11680, minimumOrderQuantity: 5, lineTotal: 116800 }
                ]
            }))
        },
        {
            id: '70000000-0000-0000-0000-000000000003',
            requestNo: 'TT-20261211-003',
            title: 'Kurumsal Dizüstü Bilgisayar ve Monitör İhalesi',
            warehouseId: DEMO_WH3_ID,
            warehouseName: DEMO_WAREHOUSES[2].name,
            neededByDateUtc: new Date(Date.now() + 10 * 86400000).toISOString(),
            status: 2,
            notes: 'Ankara bölgesi kurumsal müşteri teslimatı için fiyat karşılaştırması.',
            createdByUserName: 'demo',
            createdAtUtc: new Date(Date.now() - 3 * 86400000).toISOString(),
            selectedSupplierCariAccountId: null,
            selectedOfferId: null,
            items: [
                { productId: products[11].id, productCode: products[11].code, productName: products[11].name, unit: products[11].unit, quantity: 10, targetUnitPrice: 63500, notes: '' },
                { productId: products[12].id, productCode: products[12].code, productName: products[12].name, unit: products[12].unit, quantity: 8, targetUnitPrice: 53500, notes: '' }
            ],
            offers: suppliers.slice(0, 3).map((supplier, index) => ({
                id: `70000000-0000-0000-0000-00000000003${index + 1}`,
                supplierCariAccountId: supplier.id,
                supplierName: supplier.name,
                status: 2,
                leadTimeDays: 4 + index * 3,
                notes: index === 0 ? 'Stoktan hemen sevk.' : '30 gün vadeli ödeme.',
                respondedAtUtc: new Date(Date.now() - (index + 2) * 3600000).toISOString(),
                totalAmount: (63000 + index * 1500) * 10 + (53200 + index * 900) * 8,
                isSelected: false,
                items: [
                    { productId: products[11].id, productCode: products[11].code, productName: products[11].name, offeredQuantity: 10, unitPrice: 63000 + index * 1500, minimumOrderQuantity: 5, lineTotal: (63000 + index * 1500) * 10 },
                    { productId: products[12].id, productCode: products[12].code, productName: products[12].name, offeredQuantity: 8, unitPrice: 53200 + index * 900, minimumOrderQuantity: 4, lineTotal: (53200 + index * 900) * 8 }
                ]
            }))
        },
        {
            id: '70000000-0000-0000-0000-000000000004',
            requestNo: 'TT-20261214-004',
            title: 'Ses Sistemleri ve Aksesuar Acil Takviye',
            warehouseId: DEMO_WH_ID,
            warehouseName: DEMO_WAREHOUSES[0].name,
            neededByDateUtc: new Date(Date.now() + 5 * 86400000).toISOString(),
            status: 1,
            notes: 'E-Ticaret yılbaşı kampanyası stok hazırlığı.',
            createdByUserName: 'demo',
            createdAtUtc: new Date(Date.now() - 12 * 3600000).toISOString(),
            selectedSupplierCariAccountId: null,
            selectedOfferId: null,
            items: [
                { productId: products[15].id, productCode: products[15].code, productName: products[15].name, unit: products[15].unit, quantity: 30, targetUnitPrice: 6200, notes: '' },
                { productId: DEMO_PRODUCTS[29].id, productCode: DEMO_PRODUCTS[29].code, productName: DEMO_PRODUCTS[29].name, unit: DEMO_PRODUCTS[29].unit, quantity: 40, targetUnitPrice: 1320, notes: '' }
            ],
            offers: suppliers.slice(2, 4).map((supplier, index) => ({
                id: `70000000-0000-0000-0000-00000000004${index + 1}`,
                supplierCariAccountId: supplier.id,
                supplierName: supplier.name,
                status: 2,
                leadTimeDays: 3 + index * 2,
                notes: 'Koli bazlı iskonto uygulanmıştır.',
                respondedAtUtc: new Date(Date.now() - 4 * 3600000).toISOString(),
                totalAmount: (6150 + index * 250) * 30 + (1290 + index * 80) * 40,
                isSelected: false,
                items: [
                    { productId: products[15].id, productCode: products[15].code, productName: products[15].name, offeredQuantity: 30, unitPrice: 6150 + index * 250, minimumOrderQuantity: 15, lineTotal: (6150 + index * 250) * 30 },
                    { productId: DEMO_PRODUCTS[29].id, productCode: DEMO_PRODUCTS[29].code, productName: DEMO_PRODUCTS[29].name, offeredQuantity: 40, unitPrice: 1290 + index * 80, minimumOrderQuantity: 20, lineTotal: (1290 + index * 80) * 40 }
                ]
            }))
        }
    ];
}

function buildDemoCollectionPlanDashboard() {
    const items = DEMO_BUYERS.slice(0, 9).map((buyer, index) => ({
        cariAccountId: buyer.id,
        cariCode: buyer.code,
        cariName: buyer.name,
        currentBalance: buyer.currentBalance,
        riskLimit: buyer.riskLimit,
        overdueAmount: Math.max(25000, Math.round(Math.abs(buyer.currentBalance) * (0.18 + index * 0.05))),
        overdueDays: 6 + index * 7,
        riskUsageRate: buyer.riskLimit > 0 ? Math.abs(buyer.currentBalance) / buyer.riskLimit : 1,
        suggestedPriority: index < 3 ? 4 : index < 6 ? 3 : 2,
        suggestedAction: index < 3 ? 'Yöneticiye eskale et' : index < 6 ? 'Ödeme sözü al' : 'Müşteriyi ara',
        planEntryId: index % 2 === 0 ? `80000000-0000-0000-0000-00000000000${index + 1}` : null,
        title: `Tahsilat takibi - ${buyer.name}`,
        priority: index < 3 ? 4 : index < 6 ? 3 : 2,
        status: index === 0 ? 5 : index === 1 ? 3 : index === 2 ? 2 : 1,
        nextActionDateUtc: new Date(Date.now() + (index + 1) * 86400000).toISOString(),
        promiseDateUtc: index < 3 ? new Date(Date.now() + (index + 3) * 86400000).toISOString() : null,
        assignedToUserName: index % 2 === 0 ? 'demo' : 'finans.operasyon',
        notes: 'Müşteri finans yetkilisi ile tahsilat planı görüşüldü.',
        lastContactAtUtc: new Date(Date.now() - index * 86400000).toISOString(),
        lastContactNote: 'Nakit akışına göre Cuma gününe kadar EFT teyidi bekleniyor.'
    }));

    return {
        summary: {
            totalAccountCount: items.length,
            plannedCount: items.filter((x: any) => !!x.planEntryId).length,
            criticalCount: items.filter((x: any) => x.priority === 4).length,
            totalOverdueAmount: items.reduce((sum: number, x: any) => sum + x.overdueAmount, 0),
            plannedAmount: items.filter((x: any) => !!x.planEntryId).reduce((sum: number, x: any) => sum + x.overdueAmount, 0)
        },
        items
    };
}
