import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { WaybillService } from './waybill.service';
import { ExpenseService } from './expense.service';
import { ProductionService } from './production.service';
import { AuthService } from './auth.service';
import { FixedAssetService } from './fixed-asset.service';
import { EcommerceService } from './ecommerce.service';
import { CrmService } from './crm.service';
import { ContractService } from './contract.service';
import { ReconciliationService } from './reconciliation.service';
import { PosSettlementService, calculatePosNet } from './pos-settlement.service';
import { ReorderMrpService, evaluateReorder } from './reorder-mrp.service';
import { SalesCommissionService, computeCommission } from './sales-commission.service';
import { TaxCalendarService, daysUntilDue } from './tax-calendar.service';
import { LoanLeasingService, calculateAnnuityPayment } from './loan-leasing.service';
import { ShipmentCargoService } from './shipment-cargo.service';
import { RfqMatrixService, scoreRfqOffers } from './rfq-matrix.service';
import { calculateUnitMargin, suggestPriceForTargetMargin } from './margin-pricing.util';
import { DocumentVaultService, evaluateDocValidity } from './document-vault.service';
import { CustomerTicketsService } from './customer-tickets.service';
import { LoyaltyCouponsService, applyCouponDiscount } from './loyalty-coupons.service';
import { BranchTransferService } from './branch-transfer.service';
import { CreditRiskService, computeCreditRisk } from './credit-risk.service';
import { QualityControlService, defectRatePct } from './quality-control.service';
import { SubcontractingService } from './subcontracting.service';
import { classifyAbcStock } from './abc-stock.service';
import { ImportExportService, calculateLandedCost } from './import-export.service';
import { CorporateCardsService } from './corporate-cards.service';
import { scoreBranchPerformance } from './branch-benchmark.service';
import { MaintenanceCmmsService } from './maintenance-cmms.service';
import { ShiftOvertimeService, calculateOvertimePay } from './shift-overtime.service';
import { ProductBundlesService, computeBundleCapacity } from './product-bundles.service';
import { computePnlMetrics } from './pnl-statement.service';
import { PriceListService } from './price-list.service';
import { ProjectCostingService } from './project-costing.service';
import { FleetService } from './fleet.service';
import { AssetQrLabelsComponent } from '../../features/asset-qr-labels/asset-qr-labels.component';
import { CashSimulatorComponent } from '../../features/cash-simulator/cash-simulator.component';
import { B2bPortalComponent } from '../../features/b2b-portal/b2b-portal.component';
import { LoanLeasingComponent } from '../../features/loan-leasing/loan-leasing.component';
import { MarginPricingComponent } from '../../features/margin-pricing/margin-pricing.component';
import { classifyCopilotIntent, ErpCopilotService } from './erp-copilot.service';
import { CollectionPlansComponent } from '../../features/collection-plans/collection-plans.component';
import { QuotesComponent } from '../../features/quotes/quotes.component';
import { ProductsComponent } from '../../features/products/products.component';
import { StockMovementsComponent } from '../../features/stock-movements/stock-movements.component';
import { PurchaseOrdersComponent } from '../../features/purchase-orders/purchase-orders.component';
import { TreasuryComponent } from '../../features/treasury/treasury.component';
import { PosComponent, computeQuickCashOptions } from '../../features/pos/pos.component';
import { WarehouseMapComponent } from '../../features/warehouse-map/warehouse-map.component';
import {
    WarehouseLayoutService,
    canPlaceElement,
    findMaterialsAcrossLayouts
} from './warehouse-layout.service';
import { ActivatedRoute } from '@angular/router';
import { BankTransactionType } from '../models/accounting.model';

describe('Multifo KOBİ ERP Core Logic Suite', () => {
    let httpMock: HttpTestingController;

    beforeEach(() => {
        localStorage.clear();
        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(),
                provideHttpClientTesting(),
                { provide: AuthService, useValue: { currentUser: () => ({ userName: 'demo' }) } },
                { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: () => null } } } }
            ]
        });
        httpMock = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
        httpMock.verify();
    });

    it('WaybillService creates waybill with totalAmount and converts to invoice on offline fallback', async () => {
        const service = TestBed.inject(WaybillService);
        const createPromise = firstValueFrom(service.create({
            direction: 'Sales',
            status: 'Delivered',
            cariName: 'Test Cari A.Ş.',
            warehouseName: 'Merkez Depo',
            dispatchDate: '2026-12-15',
            carrierName: 'Kendi Aracı',
            vehiclePlate: '34 TST 001',
            driverName: 'Test Şoför',
            isEWaybill: true,
            items: [
                { productName: 'Matkap', sku: 'SKU-1', quantity: 2, unit: 'Adet', unitPrice: 1500 },
                { productName: 'Boya', sku: 'SKU-2', quantity: 5, unit: 'Kova', unitPrice: 400 }
            ]
        }));
        httpMock.expectOne(r => r.url.endsWith('/waybills') && r.method === 'POST').error(new ProgressEvent('error'));
        const created = await createPromise;

        expect(created.totalAmount).toBe(5000);
        expect(created.waybillNo).toContain('IRS');

        const invPromise = firstValueFrom(service.convertToInvoice(created.id));
        httpMock.expectOne(r => r.url.includes('/convert-invoice')).error(new ProgressEvent('error'));
        const inv = await invPromise;
        expect(inv.invoiceNo).toMatch(/^GIB\d+/);
    });

    it('ExpenseService accurately calculates VAT-inclusive gross amount', async () => {
        const service = TestBed.inject(ExpenseService);
        const promise = firstValueFrom(service.create({
            title: 'Depo Elektrik',
            category: 'Elektrik & Su',
            costCenter: 'Depo & Lojistik',
            vendorName: 'CK Elektrik',
            expenseDate: '2026-12-15',
            amountNet: 10000,
            vatRate: 20,
            status: 'Pending',
            recurrence: 'Monthly',
            paymentMethod: 'Banka'
        }));
        httpMock.expectOne(r => r.url.endsWith('/expenses') && r.method === 'POST').error(new ProgressEvent('error'));
        const created = await promise;

        expect(created.amountGross).toBe(12000);
        expect(created.expenseNo).toContain('MSR-');
    });

    it('ProductionService computes BOM unit production cost including waste percentage', async () => {
        const service = TestBed.inject(ProductionService);
        const promise = firstValueFrom(service.createBom({
            code: 'RCT-TEST',
            productName: 'Test Panel',
            outputUnit: 'Adet',
            estimatedMinutes: 20,
            isActive: true,
            ingredients: [
                { sku: 'HM-1', materialName: 'Sac', quantityPerUnit: 2, unit: 'Adet', unitCost: 100, wastePercent: 10 },
                { sku: 'HM-2', materialName: 'Vida', quantityPerUnit: 10, unit: 'Adet', unitCost: 5, wastePercent: 0 }
            ]
        }));
        httpMock.expectOne(r => r.url.endsWith('/production/boms')).error(new ProgressEvent('error'));
        const bom = await promise;

        // (2 * 100 * 1.10) + (10 * 5 * 1.00) = 220 + 50 = 270
        expect(bom.unitProductionCost).toBe(270);
    });

    it('FixedAssetService calculates annual straight-line depreciation accurately', async () => {
        const service = TestBed.inject(FixedAssetService);
        const createPromise = firstValueFrom(service.create({
            name: 'Test Forklift',
            category: 'Makine & Teçhizat',
            purchaseDate: '2026-01-01',
            purchaseCost: 500000,
            usefulLifeYears: 5,
            method: 'StraightLine',
            location: 'Merkez'
        }));
        httpMock.expectOne(r => r.url.endsWith('/fixed-assets')).error(new ProgressEvent('error'));
        const asset = await createPromise;
        expect(asset.accumulatedDepreciation).toBe(0);

        const depPromise = firstValueFrom(service.runAnnualDepreciation(asset.id));
        httpMock.expectOne(r => r.url.includes('/depreciate')).error(new ProgressEvent('error'));
        const updated = await depPromise;
        expect(updated?.accumulatedDepreciation).toBe(100000);
    });

    it('CashSimulatorComponent recalculates 90-day ending cash and health score reactively', () => {
        const sim = new CashSimulatorComponent();
        const baselineEnding = sim.endingCash();

        sim.salesGrowthPct.set(40);
        sim.grossMarginPct.set(40);
        sim.collectionDays.set(10);
        expect(sim.endingCash()).toBeGreaterThan(baselineEnding);
        expect(sim.healthScore()).toBeGreaterThanOrEqual(84);

        sim.resetDefaults();
        expect(sim.endingCash()).toBe(baselineEnding);
    });

    it('EcommerceService generates e-Gider Pusulası voucher and restores stock on return refund', async () => {
        const service = TestBed.inject(EcommerceService);
        const listPromise = firstValueFrom(service.getReturns());
        httpMock.expectOne(r => r.url.endsWith('/ecommerce/returns')).error(new ProgressEvent('error'));
        const returns = await listPromise;
        const pending = returns.find(r => r.status === 'Pending')!;

        const procPromise = firstValueFrom(service.processReturn(pending.id, 'Refunded'));
        httpMock.expectOne(r => r.url.includes('/ecommerce/returns/')).error(new ProgressEvent('error'));
        const updated = await procPromise;

        expect(updated?.stockRestored).toBe(true);
        expect(updated?.expenseVoucherNo).toMatch(/^EGP\d+/);
    });

    it('CrmService updates deal probability automatically when moving pipeline stage', async () => {
        const service = TestBed.inject(CrmService);
        const listPromise = firstValueFrom(service.getAll());
        httpMock.expectOne(r => r.url.endsWith('/crm/deals')).error(new ProgressEvent('error'));
        const deals = await listPromise;

        const movePromise = firstValueFrom(service.moveStage(deals[0].id, 'Won'));
        httpMock.expectOne(r => r.url.includes('/stage')).error(new ProgressEvent('error'));
        const won = await movePromise;
        expect(won?.stage).toBe('Won');
        expect(won?.probability).toBe(100);
    });

    it('ContractService extends contract end date by 1 year on renewal', async () => {
        const service = TestBed.inject(ContractService);
        const listPromise = firstValueFrom(service.getAll());
        httpMock.expectOne(r => r.url.endsWith('/contracts')).error(new ProgressEvent('error'));
        const contracts = await listPromise;
        const origYear = new Date(contracts[0].endDate).getFullYear();

        const renewPromise = firstValueFrom(service.renewOneYear(contracts[0].id));
        httpMock.expectOne(r => r.url.includes('/renew')).error(new ProgressEvent('error'));
        const renewed = await renewPromise;
        expect(new Date(renewed!.endDate).getFullYear()).toBe(origYear + 1);
        expect(renewed?.status).toBe('Renewed');
    });

    it('ReconciliationService records sent timestamp when marking reconciliation as Sent', async () => {
        const service = TestBed.inject(ReconciliationService);
        const listPromise = firstValueFrom(service.getAll());
        httpMock.expectOne(r => r.url.endsWith('/reconciliations')).error(new ProgressEvent('error'));
        const list = await listPromise;
        const draft = list.find(r => r.status === 'Draft')!;

        const updPromise = firstValueFrom(service.updateStatus(draft.id, 'Sent'));
        httpMock.expectOne(r => r.url.includes('/reconciliations/')).error(new ProgressEvent('error'));
        const sent = await updPromise;
        expect(sent?.status).toBe('Sent');
        expect(sent?.sentAt).toBeTruthy();
    });

    it('PosSettlementService calculates bank commission and net payout and settles batches', async () => {
        expect(calculatePosNet(100000, 4.2)).toEqual({ commissionAmount: 4200, netAmount: 95800 });

        const service = TestBed.inject(PosSettlementService);
        const createPromise = firstValueFrom(service.create({
            bankName: 'Garanti BBVA',
            terminalNo: 'GBB-00142',
            txDate: '2026-12-15',
            valueDate: '2099-01-01',
            installments: 3,
            grossAmount: 50000,
            commissionRate: 4.2
        }));
        httpMock.expectOne(r => r.url.endsWith('/pos-settlement') && r.method === 'POST').error(new ProgressEvent('error'));
        const created = await createPromise;

        expect(created.commissionAmount).toBe(2100);
        expect(created.netAmount).toBe(47900);
        expect(created.status).toBe('Blocked');

        const settlePromise = firstValueFrom(service.markSettled(created.id));
        httpMock.expectOne(r => r.url.includes('/settle') && r.method === 'PATCH').error(new ProgressEvent('error'));
        const settled = await settlePromise;
        expect(settled?.status).toBe('Settled');
    });

    it('FixedAssetService calls real reconciliation and depreciation journal API endpoints', async () => {
        const service = TestBed.inject(FixedAssetService);

        const recPromise = firstValueFrom(service.reconcile('2026-12-31'));
        const recReq = httpMock.expectOne(r => r.url.endsWith('/api/fixed-assets/reconciliation') && r.params.get('asOf') === '2026-12-31');
        expect(recReq.request.method).toBe('GET');
        recReq.flush({ asOf: '2026-12-31', recorded: 10000, posted: 10000, open: 0, rows: [] });
        const report = await recPromise;
        expect(report.posted).toBe(10000);

        const journalPromise = firstValueFrom(service.createDepreciationJournal('fa-1', 2, 'acc-770', 'acc-257'));
        const jReq = httpMock.expectOne(r => r.url.endsWith('/api/fixed-assets/fa-1/depreciations/2/journal') && r.method === 'POST');
        expect(jReq.request.body).toEqual({ expenseAccountId: 'acc-770', accumulatedAccountId: 'acc-257' });
        jReq.flush('je-99');
        expect(await journalPromise).toBe('je-99');
    });

    it('ReorderMrpService flags critical items and increases incoming stock on purchase order', async () => {
        const calc = evaluateReorder({
            id: 't1',
            sku: 'SKU-X',
            productName: 'Test Ürün',
            warehouseName: 'Merkez',
            supplierName: 'Tedarikçi',
            currentStock: 4,
            incomingQty: 0,
            minStock: 12,
            maxStock: 40,
            dailySalesRate: 2,
            leadTimeDays: 5,
            unitCost: 100,
            unit: 'Adet'
        });
        expect(calc.urgency).toBe('Critical');
        expect(calc.daysOfCover).toBe(2);
        expect(calc.suggestedOrderQty).toBe(46); // maxStock(40) + leadDemand(10) - available(4)
        expect(calc.estimatedOrderCost).toBe(4600);

        const service = TestBed.inject(ReorderMrpService);
        const listPromise = firstValueFrom(service.getAll());
        httpMock.expectOne(r => r.url.endsWith('/reorder-mrp')).error(new ProgressEvent('error'));
        const items = await listPromise;

        const orderPromise = firstValueFrom(service.placePurchaseOrder(items[0].id, 30));
        httpMock.expectOne(r => r.url.includes('/reorder-mrp/') && r.method === 'POST').error(new ProgressEvent('error'));
        const updated = await orderPromise;
        expect(updated?.incomingQty).toBe(items[0].incomingQty + 30);
    });

    it('SalesCommissionService applies 1.5x super-target tier above 120% quota and links payout to collection', async () => {
        const res = computeCommission({
            id: 'r1',
            repCode: 'PLS-99',
            fullName: 'Test Plasiyer',
            region: 'Marmara',
            period: '2026-12',
            monthlyQuota: 100000,
            billedSales: 125000,
            collectedSales: 100000,
            baseRatePct: 2,
            activeClients: 15,
            status: 'Accrued'
        });
        expect(res.attainmentPct).toBe(125);
        expect(res.effectiveRatePct).toBe(3); // 2% * 1.5
        expect(res.earnedCommission).toBe(3000);
        expect(res.pendingCollectionCommission).toBe(750);

        const service = TestBed.inject(SalesCommissionService);
        const listPromise = firstValueFrom(service.getAll());
        httpMock.expectOne(r => r.url.endsWith('/sales-commission')).error(new ProgressEvent('error'));
        const reps = await listPromise;

        const updPromise = firstValueFrom(service.updateStatus(reps[0].id, 'Paid'));
        httpMock.expectOne(r => r.url.includes('/sales-commission/') && r.method === 'PATCH').error(new ProgressEvent('error'));
        const paid = await updPromise;
        expect(paid?.status).toBe('Paid');
    });

    it('TaxCalendarService computes exact days until due and advances tax filing workflow', async () => {
        const ref = new Date(2026, 11, 15); // 2026-12-15
        expect(daysUntilDue('2026-12-20', ref)).toBe(5);
        expect(daysUntilDue('2026-12-13', ref)).toBe(-2);

        const service = TestBed.inject(TaxCalendarService);
        const listPromise = firstValueFrom(service.getAll());
        httpMock.expectOne(r => r.url.endsWith('/tax-calendar')).error(new ProgressEvent('error'));
        const rows = await listPromise;

        const advPromise = firstValueFrom(service.advanceStatus(rows[0].id, 'Paid'));
        httpMock.expectOne(r => r.url.includes('/tax-calendar/') && r.method === 'PATCH').error(new ProgressEvent('error'));
        const paid = await advPromise;
        expect(paid?.status).toBe('Paid');
    });

    it('LoanLeasingService calculates annuity payment accurately and increments paid installments', async () => {
        expect(calculateAnnuityPayment(120000, 0, 12)).toBe(10000);
        const monthly = calculateAnnuityPayment(1000000, 3, 12);
        expect(monthly).toBeGreaterThan(100000);

        const service = TestBed.inject(LoanLeasingService);
        const listPromise = firstValueFrom(service.getAll());
        httpMock.expectOne(r => r.url.endsWith('/loan-leasing')).error(new ProgressEvent('error'));
        const loans = await listPromise;
        const before = loans[0].paidInstallments;

        const payPromise = firstValueFrom(service.payNextInstallment(loans[0].id));
        httpMock.expectOne(r => r.url.includes('/pay-installment') && r.method === 'POST').error(new ProgressEvent('error'));
        const updated = await payPromise;
        expect(updated?.paidInstallments).toBe(before + 1);
    });

    it('ShipmentCargoService creates shipment and advances delivery status', async () => {
        const service = TestBed.inject(ShipmentCargoService);
        const createPromise = firstValueFrom(service.create({
            orderNo: 'SIP-999',
            customerName: 'Test Bayi',
            city: 'Bursa',
            carrier: 'Yurtiçi Kargo',
            trackingNo: 'YK123456',
            desi: 8,
            shippingCost: 190,
            codAmount: 2500,
            shipDate: '2026-12-15'
        }));
        httpMock.expectOne(r => r.url.endsWith('/shipments') && r.method === 'POST').error(new ProgressEvent('error'));
        const created = await createPromise;
        expect(created.status).toBe('Preparing');

        const advPromise = firstValueFrom(service.advanceStatus(created.id, 'Delivered'));
        httpMock.expectOne(r => r.url.includes('/shipments/') && r.method === 'PATCH').error(new ProgressEvent('error'));
        const delivered = await advPromise;
        expect(delivered?.status).toBe('Delivered');
    });

    it('RfqMatrixService ranks offers by price/term/lead-time score and awards winning supplier', async () => {
        const ranked = scoreRfqOffers({
            id: 't1',
            tenderNo: 'IHL-1',
            title: 'Test İhale',
            itemName: 'Ürün A',
            quantity: 10,
            unit: 'Adet',
            status: 'Open',
            offers: [
                { id: 'o1', supplierName: 'Pahalı', unitPrice: 200, paymentTermDays: 0, leadTimeDays: 10, shippingFee: 500, warrantyMonths: 12 },
                { id: 'o2', supplierName: 'En İyi', unitPrice: 150, paymentTermDays: 60, leadTimeDays: 2, shippingFee: 0, warrantyMonths: 24 }
            ]
        });
        expect(ranked[0].offer.id).toBe('o2');
        expect(ranked[0].isBest).toBe(true);
        expect(ranked[0].score).toBe(100);

        const service = TestBed.inject(RfqMatrixService);
        const listPromise = firstValueFrom(service.getAll());
        httpMock.expectOne(r => r.url.endsWith('/rfq-matrix')).error(new ProgressEvent('error'));
        const tenders = await listPromise;

        const awardPromise = firstValueFrom(service.awardOffer(tenders[0].id, tenders[0].offers[0].id));
        httpMock.expectOne(r => r.url.includes('/award') && r.method === 'POST').error(new ProgressEvent('error'));
        const awarded = await awardPromise;
        expect(awarded?.status).toBe('Awarded');
    });

    it('MarginPricing utility computes exact break-even and target-margin suggested gross price', () => {
        const base = {
            purchaseCostNet: 1000,
            vatRatePct: 20,
            marketplaceCommissionPct: 15,
            posFeePct: 2,
            shippingCost: 100,
            packagingCost: 20,
            returnAllowancePct: 3
        };
        const suggested = suggestPriceForTargetMargin(base, 20);
        expect(suggested).toBeGreaterThan(2000);

        const verify = calculateUnitMargin({ ...base, salePriceGross: suggested });
        expect(verify.netMarginPct).toBeCloseTo(20, 1);
        expect(verify.netProfit).toBeGreaterThan(0);

        const breakEvenCheck = calculateUnitMargin({ ...base, salePriceGross: verify.breakEvenSaleGross });
        expect(Math.abs(breakEvenCheck.netProfit)).toBeLessThan(0.5);
    });

    it('DocumentVaultService evaluates expiry statuses and renews documents by 1 year', async () => {
        const ref = new Date(2026, 11, 15);
        expect(evaluateDocValidity('2026-12-10', ref).status).toBe('Expired');
        expect(evaluateDocValidity('2026-12-30', ref).status).toBe('ExpiringSoon');
        expect(evaluateDocValidity('2027-06-01', ref).status).toBe('Valid');

        const service = TestBed.inject(DocumentVaultService);
        const listPromise = firstValueFrom(service.getAll());
        httpMock.expectOne(r => r.url.endsWith('/document-vault')).error(new ProgressEvent('error'));
        const docs = await listPromise;

        const renewPromise = firstValueFrom(service.renewOneYear(docs[0].id));
        httpMock.expectOne(r => r.url.includes('/renew') && r.method === 'POST').error(new ProgressEvent('error'));
        const renewed = await renewPromise;
        expect(new Date(renewed!.expiryDate).getFullYear()).toBeGreaterThanOrEqual(new Date().getFullYear() + 1);
    });

    it('CustomerTicketsService opens SLA ticket and resolves status cleanly', async () => {
        const service = TestBed.inject(CustomerTicketsService);
        const createPromise = firstValueFrom(service.create({
            customerName: 'Test Bayi A.Ş.',
            category: 'Kargo Hasarı',
            subject: 'Koli köşesi hasarlı',
            priority: 'Urgent',
            slaHours: 4,
            assignedTo: 'Seda Arslan'
        }));
        httpMock.expectOne(r => r.url.endsWith('/customer-tickets') && r.method === 'POST').error(new ProgressEvent('error'));
        const created = await createPromise;
        expect(created.status).toBe('Open');
        expect(created.ticketNo).toMatch(/^DST-\d{4}-/);

        const updPromise = firstValueFrom(service.updateStatus(created.id, 'Resolved'));
        httpMock.expectOne(r => r.url.includes('/customer-tickets/') && r.method === 'PATCH').error(new ProgressEvent('error'));
        const resolved = await updPromise;
        expect(resolved?.status).toBe('Resolved');
    });

    it('LoyaltyCouponsService computes percent/fixed coupon discounts and adjusts member points', async () => {
        const res = applyCouponDiscount(20000, {
            id: 'c1', code: 'TEST10', title: 'Test', discountType: 'Percent',
            discountValue: 10, minBasketAmount: 5000, usedCount: 0, maxUses: 10, validUntil: '2027-01-01', isActive: true
        });
        expect(res).toEqual({ eligible: true, discount: 2000, finalAmount: 18000 });

        const service = TestBed.inject(LoyaltyCouponsService);
        const listPromise = firstValueFrom(service.getMembers());
        httpMock.expectOne(r => r.url.endsWith('/loyalty/members')).error(new ProgressEvent('error'));
        const members = await listPromise;
        const orig = members[0].pointsBalance;

        const adjPromise = firstValueFrom(service.adjustPoints(members[0].id, 500));
        httpMock.expectOne(r => r.url.includes('/points') && r.method === 'PATCH').error(new ProgressEvent('error'));
        const updated = await adjPromise;
        expect(updated?.pointsBalance).toBe(orig + 500);
    });

    it('BranchTransferService creates inter-branch transfer request and receives stock', async () => {
        const service = TestBed.inject(BranchTransferService);
        const createPromise = firstValueFrom(service.create({
            fromWarehouse: 'Merkez Depo',
            toWarehouse: 'Ankara Depo',
            requestedBy: 'Test Kullanıcı',
            requestDate: '2026-12-15',
            itemSummary: 'Matkap (5 ad)',
            totalUnits: 5,
            estimatedValue: 25000
        }));
        httpMock.expectOne(r => r.url.endsWith('/branch-transfers') && r.method === 'POST').error(new ProgressEvent('error'));
        const created = await createPromise;
        expect(created.status).toBe('Requested');

        const recPromise = firstValueFrom(service.advance(created.id, 'Received'));
        httpMock.expectOne(r => r.url.includes('/branch-transfers/') && r.method === 'PATCH').error(new ProgressEvent('error'));
        const received = await recPromise;
        expect(received?.status).toBe('Received');
    });

    it('CreditRiskService grades high-risk bounced-check profiles as Blocked and raises limits', async () => {
        const risky = computeCreditRisk({
            id: 'x1', cariCode: 'C-1', companyName: 'Riskli A.Ş.', creditLimit: 100000,
            openBalance: 90000, openChecksAmount: 30000, collateralAmount: 0,
            overdueDays: 40, bouncedChecksCount: 1, manuallyBlocked: false
        });
        expect(risky.policy).toBe('Blocked');
        expect(risky.score).toBeLessThan(40);

        const service = TestBed.inject(CreditRiskService);
        const listPromise = firstValueFrom(service.getAll());
        httpMock.expectOne(r => r.url.endsWith('/credit-risk')).error(new ProgressEvent('error'));
        const list = await listPromise;

        const limPromise = firstValueFrom(service.updateLimit(list[0].id, list[0].creditLimit + 50000));
        httpMock.expectOne(r => r.url.includes('/limit') && r.method === 'PATCH').error(new ProgressEvent('error'));
        const raised = await limPromise;
        expect(raised?.creditLimit).toBe(list[0].creditLimit + 50000);
    });

    it('QualityControlService computes defect rate and auto-rejects batches above 5% defect threshold', async () => {
        expect(defectRatePct(50, 5)).toBe(10);

        const service = TestBed.inject(QualityControlService);
        const createPromise = firstValueFrom(service.create({
            stage: 'Mal Kabul',
            lotOrOrderNo: 'LOT-99',
            productName: 'Test Kablo',
            supplierOrLine: 'Tedarikçi',
            inspectedQty: 20,
            defectiveQty: 3,
            inspector: 'Emre',
            inspectionDate: '2026-12-15'
        }));
        httpMock.expectOne(r => r.url.endsWith('/quality-control') && r.method === 'POST').error(new ProgressEvent('error'));
        const created = await createPromise;
        expect(created.verdict).toBe('Rejected');
    });

    it('SubcontractingService completes order when remaining quantity is received', async () => {
        const service = TestBed.inject(SubcontractingService);
        const listPromise = firstValueFrom(service.getAll());
        httpMock.expectOne(r => r.url.endsWith('/subcontracting')).error(new ProgressEvent('error'));
        const list = await listPromise;
        const partial = list.find(o => o.status === 'PartialReturn')!;

        const recPromise = firstValueFrom(service.receiveDelivery(partial.id, partial.plannedQty - partial.receivedQty));
        httpMock.expectOne(r => r.url.includes('/receive') && r.method === 'POST').error(new ProgressEvent('error'));
        const completed = await recPromise;
        expect(completed?.status).toBe('Completed');
        expect(completed?.receivedQty).toBe(partial.plannedQty);
    });

    it('classifyAbcStock separates A/B/C Pareto tiers and flags 90+ day dead stock', () => {
        const ranked = classifyAbcStock([
            { id: '1', sku: 'A1', productName: 'Top', category: 'X', stockQty: 10, stockValue: 50000, annualRevenue: 800000, daysSinceLastSale: 1, suggestedClearancePct: 0 },
            { id: '2', sku: 'B1', productName: 'Mid', category: 'X', stockQty: 10, stockValue: 20000, annualRevenue: 150000, daysSinceLastSale: 5, suggestedClearancePct: 0 },
            { id: '3', sku: 'C1', productName: 'Dead', category: 'X', stockQty: 20, stockValue: 15000, annualRevenue: 10000, daysSinceLastSale: 120, suggestedClearancePct: 30 }
        ]);
        expect(ranked[0].abcClass).toBe('A');
        expect(ranked[2].abcClass).toBe('C');
        expect(ranked[2].isDeadStock).toBe(true);
    });

    it('ImportExportService calculates exact TRY landed cost per unit including customs and freight', async () => {
        const calc = calculateLandedCost({
            id: 'f1', fileNo: 'ITH-1', direction: 'Import', partnerName: 'Co', country: 'DE',
            incoterm: 'CIF', currency: 'EUR', fxRate: 40, goodsValueFx: 10000, totalUnits: 100,
            freightTry: 50000, customsDutyTry: 30000, insuranceAndStorageTry: 20000, etaDate: '2026-12-20', status: 'AtCustoms'
        });
        expect(calc.goodsTry).toBe(400000);
        expect(calc.totalLandedTry).toBe(500000);
        expect(calc.unitLandedTry).toBe(5000);
        expect(calc.overheadPct).toBe(25);

        const service = TestBed.inject(ImportExportService);
        const listPromise = firstValueFrom(service.getAll());
        httpMock.expectOne(r => r.url.endsWith('/import-export')).error(new ProgressEvent('error'));
        const files = await listPromise;
        expect(files.length).toBeGreaterThan(0);
    });

    it('CorporateCardsService matches receipts to card transactions', async () => {
        const service = TestBed.inject(CorporateCardsService);
        const listPromise = firstValueFrom(service.getAll());
        httpMock.expectOne(r => r.url.endsWith('/corporate-cards')).error(new ProgressEvent('error'));
        const txs = await listPromise;
        const missing = txs.find(t => !t.receiptMatched)!;

        const matchPromise = firstValueFrom(service.matchReceipt(missing.id, 'FIS-77777'));
        httpMock.expectOne(r => r.url.includes('/match-receipt') && r.method === 'PATCH').error(new ProgressEvent('error'));
        const matched = await matchPromise;
        expect(matched?.receiptMatched).toBe(true);
        expect(matched?.receiptNo).toBe('FIS-77777');
    });

    it('BranchBenchmark computes net margin, revenue per head, and A+ performance grade', () => {
        const res = scoreBranchPerformance({
            id: 'b1', branchCode: 'SB-01', branchName: 'Merkez', city: 'İstanbul',
            headcount: 10, monthlyRevenue: 2000000, grossProfit: 600000,
            operatingExpense: 300000, rentExpense: 80000, monthlyTarget: 1800000
        });
        expect(res.netProfit).toBe(300000);
        expect(res.netMarginPct).toBe(15);
        expect(res.revenuePerHead).toBe(200000);
        expect(res.rentToRevenuePct).toBe(4);
        expect(res.grade).toBe('A+');
    });

    it('MaintenanceCmmsService completes a task and reschedules next due date by intervalDays', async () => {
        const service = TestBed.inject(MaintenanceCmmsService);
        const listPromise = firstValueFrom(service.getAll());
        httpMock.expectOne(r => r.url.endsWith('/maintenance-cmms')).error(new ProgressEvent('error'));
        const tasks = await listPromise;
        const overdue = tasks[1];

        const donePromise = firstValueFrom(service.completeAndReschedule(overdue.id));
        httpMock.expectOne(r => r.url.includes('/complete') && r.method === 'POST').error(new ProgressEvent('error'));
        const updated = await donePromise;
        expect(updated?.lastDoneDate).toBe(new Date().toISOString().split('T')[0]);
        expect(new Date(updated!.nextDueDate).getTime()).toBeGreaterThan(Date.now());
    });

    it('ShiftOvertimeService computes Turkish 1.5x weekday and 2.0x weekend overtime pay', async () => {
        const calc = calculateOvertimePay({
            id: 's1', employeeCode: 'P-1', fullName: 'Ali', department: 'Depo',
            shift: 'Sabah (08-17)', hourlyRate: 200, regularHours: 180,
            weekdayOvertimeHours: 10, weekendOvertimeHours: 5, absenceDays: 0
        });
        // 10*200*1.5 + 5*200*2.0 = 3000 + 2000 = 5000
        expect(calc.overtimePay).toBe(5000);
        expect(calc.totalHours).toBe(195);

        const service = TestBed.inject(ShiftOvertimeService);
        const listPromise = firstValueFrom(service.getAll());
        httpMock.expectOne(r => r.url.endsWith('/shift-overtime')).error(new ProgressEvent('error'));
        const rows = await listPromise;
        const origWd = rows[0].weekdayOvertimeHours;

        const addPromise = firstValueFrom(service.addOvertime(rows[0].id, 2, 0));
        httpMock.expectOne(r => r.url.includes('/overtime') && r.method === 'PATCH').error(new ProgressEvent('error'));
        const updated = await addPromise;
        expect(updated?.weekdayOvertimeHours).toBe(origWd + 2);
    });

    it('computeBundleCapacity limits buildable sets to bottleneck component stock and calculates margin', () => {
        const metrics = computeBundleCapacity({
            id: 'b1', bundleSku: 'SET-X', title: 'Test Set', channel: 'Tümü', salePrice: 1000, isActive: true,
            components: [
                { sku: 'A', name: 'Parça A', qtyPerBundle: 2, availableStock: 10, unitCost: 200 },
                { sku: 'B', name: 'Parça B', qtyPerBundle: 3, availableStock: 9, unitCost: 100 }
            ]
        });
        // bottleneck: floor(9/3) = 3 sets; cost = 2*200 + 3*100 = 700; profit = 300 (30%)
        expect(metrics.buildableSets).toBe(3);
        expect(metrics.bundleCost).toBe(700);
        expect(metrics.grossProfit).toBe(300);
        expect(metrics.marginPct).toBe(30);
    });

    it('computePnlMetrics derives net sales, gross profit, EBITDA, and net income accurately', () => {
        const res = computePnlMetrics({
            id: 'p1', period: '2026-12', label: 'Aralık 2026',
            grossSales: 1000000, salesReturnsAndDiscounts: 50000, cogs: 600000,
            payrollExpense: 100000, rentAndUtilities: 50000, logisticsAndMarketing: 50000,
            depreciationAndFinance: 30000
        });
        expect(res.netSales).toBe(950000);
        expect(res.grossProfit).toBe(350000);
        expect(res.ebitda).toBe(150000);
        expect(res.netIncome).toBe(120000);
    });

    it('AssetQrLabelsComponent toggles selection and appends custom QR labels', () => {
        const comp = TestBed.runInInjectionContext(() => new AssetQrLabelsComponent());
        const before = comp.labels().length;
        comp.newCode = 'C-09-01';
        comp.newTitle = 'Özel Palet Rafı';
        comp.addCustomLabel();
        expect(comp.labels().length).toBe(before + 1);
        expect(comp.labels()[0].code).toBe('C-09-01');
        expect(comp.labels()[0].selected).toBe(true);
    });

    it('AssetQrLabelsComponent filters labels by kind cleanly', () => {
        const comp = TestBed.runInInjectionContext(() => new AssetQrLabelsComponent());
        comp.kindFilter.set('Demirbaş');
        expect(comp.filtered().every(l => l.kind === 'Demirbaş')).toBe(true);
        expect(comp.filtered().length).toBeGreaterThan(0);
    });

    it('ProductBundlesService creates new bundle with sequential SET-XXX code and persists locally', async () => {
        const service = TestBed.inject(ProductBundlesService);
        const createPromise = firstValueFrom(service.create({
            title: 'Özel İmalat Başlangıç Kiti',
            channel: 'B2B Bayi',
            salePrice: 5200,
            components: [
                { sku: 'STK-10', name: 'Ana Gövde', qtyPerBundle: 1, availableStock: 12, unitCost: 3000 },
                { sku: 'STK-20', name: 'Bağlantı Kiti', qtyPerBundle: 2, availableStock: 10, unitCost: 400 }
            ]
        }));
        httpMock.expectOne(r => r.url.endsWith('/product-bundles') && r.method === 'POST').error(new ProgressEvent('error'));
        const created = await createPromise;
        expect(created.bundleSku).toMatch(/^SET-\d{3}$/);
        expect(created.isActive).toBe(true);
        const metrics = computeBundleCapacity(created);
        expect(metrics.buildableSets).toBe(5);
        expect(metrics.bundleCost).toBe(3800);
        expect(metrics.grossProfit).toBe(1400);
    });

    it('ReconciliationService records Disputed status with disputeNote and respondedAt', async () => {
        const service = TestBed.inject(ReconciliationService);
        const listPromise = firstValueFrom(service.getAll());
        httpMock.expectOne(r => r.url.endsWith('/reconciliations')).error(new ProgressEvent('error'));
        const rows = await listPromise;

        const dispPromise = firstValueFrom(service.updateStatus(rows[0].id, 'Disputed', 'Fatura #412 eksik işlenmiş'));
        httpMock.expectOne(r => r.url.includes('/reconciliations/') && r.method === 'PATCH').error(new ProgressEvent('error'));
        const disputed = await dispPromise;
        expect(disputed?.status).toBe('Disputed');
        expect(disputed?.disputeNote).toBe('Fatura #412 eksik işlenmiş');
        expect(disputed?.respondedAt).toBeTruthy();
    });

    it('PriceListService creates campaigns and bulk-adjusts all price list discounts within bounds', async () => {
        const service = TestBed.inject(PriceListService);
        const campPromise = firstValueFrom(service.createCampaign({
            name: 'Kış Toptan Fırsatı',
            ruleType: 'MinBasketDiscount',
            conditionText: '₺30.000 üzeri sipariş',
            discountLabel: '%7 İndirim',
            validRange: '01 Oca – 28 Şub 2027',
            isActive: true
        }));
        httpMock.expectOne(r => r.url.endsWith('/price-lists/campaigns') && r.method === 'POST').error(new ProgressEvent('error'));
        const createdCamp = await campPromise;
        expect(createdCamp.usageCount).toBe(0);
        expect(createdCamp.isActive).toBe(true);

        const bulkPromise = firstValueFrom(service.bulkAdjustAll(3));
        httpMock.expectOne(r => r.url.endsWith('/price-lists/bulk-adjust') && r.method === 'PATCH').error(new ProgressEvent('error'));
        const adjusted = await bulkPromise;
        expect(adjusted.length).toBeGreaterThan(0);
        expect(adjusted[0].discountPercent).toBe(3); // seed Perakende was 0 -> 3
    });

    it('ProjectCostingService.addCost increments material and labor costs accurately', async () => {
        const service = TestBed.inject(ProjectCostingService);
        const listPromise = firstValueFrom(service.getAll());
        httpMock.expectOne(r => r.url.endsWith('/projects-costing')).error(new ProgressEvent('error'));
        const projects = await listPromise;
        const p = projects[0];

        const addPromise = firstValueFrom(service.addCost(p.id, 12000, 8000));
        httpMock.expectOne(r => r.url.includes('/cost') && r.method === 'PATCH').error(new ProgressEvent('error'));
        const updated = await addPromise;
        expect(updated?.materialCost).toBe(p.materialCost + 12000);
        expect(updated?.laborAndExpenseCost).toBe(p.laborAndExpenseCost + 8000);
    });

    it('FleetService.logFuelAndKm accumulates odometer km and monthly fuel cost', async () => {
        const service = TestBed.inject(FleetService);
        const listPromise = firstValueFrom(service.getAll());
        httpMock.expectOne(r => r.url.endsWith('/fleet')).error(new ProgressEvent('error'));
        const vehicles = await listPromise;
        const v = vehicles[0];

        const logPromise = firstValueFrom(service.logFuelAndKm(v.id, 420, 2650));
        httpMock.expectOne(r => r.url.includes('/telemetry') && r.method === 'PATCH').error(new ProgressEvent('error'));
        const updated = await logPromise;
        expect(updated?.km).toBe(v.km + 420);
        expect(updated?.monthlyFuelCost).toBe(v.monthlyFuelCost + 2650);
    });

    it('B2bPortalComponent tracks cart quantities, savings, order history, and one-click reorder', () => {
        const comp = TestBed.runInInjectionContext(() => new B2bPortalComponent());
        const item = comp.catalog[0];
        comp.addToCart(item);
        expect(comp.totalUnits()).toBe(item.minQty);
        expect(comp.totalSavings()).toBe(item.minQty * (item.listPrice - item.dealerPrice));

        comp.updateQty(item.sku, item.minQty);
        expect(comp.totalUnits()).toBe(item.minQty * 2);

        comp.submitOrder();
        expect(comp.cart().length).toBe(0);
        expect(comp.orderHistory().length).toBe(1);
        expect(comp.orderHistory()[0].status).toBe('Onaylandı');

        comp.reorder(comp.orderHistory()[0]);
        expect(comp.totalUnits()).toBe(item.minQty * 2);
    });

    it('SalesCommissionService.recordCollection increments collectedSales up to billedSales', async () => {
        const service = TestBed.inject(SalesCommissionService);
        const listPromise = firstValueFrom(service.getAll());
        httpMock.expectOne(r => r.url.endsWith('/sales-commission')).error(new ProgressEvent('error'));
        const reps = await listPromise;
        const rep = reps.find(r => r.collectedSales < r.billedSales)!;

        const colPromise = firstValueFrom(service.recordCollection(rep.id, 9999999));
        httpMock.expectOne(r => r.url.includes('/collect') && r.method === 'PATCH').error(new ProgressEvent('error'));
        const updated = await colPromise;
        expect(updated?.collectedSales).toBe(rep.billedSales);
        expect(computeCommission(updated!).pendingCollectionCommission).toBe(0);
    });

    it('CashSimulatorComponent crisis preset drops endingCash and computes positive breakEvenSales', () => {
        const sim = TestBed.runInInjectionContext(() => new CashSimulatorComponent());
        const baseEnding = sim.endingCash();
        sim.applyPreset('crisis');
        expect(sim.endingCash()).toBeLessThan(baseEnding);
        expect(sim.breakEvenSales()).toBeGreaterThan(0);
        sim.applyPreset('fastCash');
        expect(sim.collectionDays()).toBe(10);
    });

    it('LoanLeasingComponent builds complete amortization schedule reaching zero principal', () => {
        const comp = TestBed.runInInjectionContext(() => new LoanLeasingComponent());
        const monthly = calculateAnnuityPayment(120000, 2, 12);
        const schedule = comp.buildAmortizationSchedule({
            id: 'l-test', code: 'KRD-99', bankName: 'Test Bank', title: 'Test', kind: 'CommercialLoan',
            principalAmount: 120000, monthlyInterestRatePct: 2, totalInstallments: 12, paidInstallments: 3,
            monthlyInstallment: monthly, nextDueDate: '2027-01-15'
        });
        expect(schedule.length).toBe(12);
        expect(schedule.filter(r => r.paid).length).toBe(3);
        expect(schedule[11].remainingPrincipal).toBeLessThan(10);
    });

    it('RfqMatrixService.createTender creates open tender with sequential IHL code', async () => {
        const service = TestBed.inject(RfqMatrixService);
        const createPromise = firstValueFrom(service.createTender({
            title: '2027 Koli & Bant Alımı',
            itemName: 'Endüstriyel Koli Bandı',
            quantity: 500,
            unit: 'Adet'
        }));
        httpMock.expectOne(r => r.url.endsWith('/rfq-matrix') && r.method === 'POST').error(new ProgressEvent('error'));
        const created = await createPromise;
        expect(created.status).toBe('Open');
        expect(created.tenderNo).toMatch(/^IHL-\d{4}-\d+/);
        expect(created.offers.length).toBe(0);
    });

    it('MarginPricingComponent compares profitability across all 5 sales channels', () => {
        const comp = TestBed.runInInjectionContext(() => new MarginPricingComponent());
        const comparison = comp.channelComparison();
        expect(comparison.length).toBe(5);
        const trendyol = comparison.find(c => c.name === 'Trendyol')!;
        const b2b = comparison.find(c => c.name === 'B2B')!;
        expect(b2b.calc.netProfit).toBeGreaterThan(trendyol.calc.netProfit);
    });

    // ── Innovative KOBİ ERP Features Tests ─────────────────────────────────
    it('classifyCopilotIntent classifies Turkish ERP intents accurately and provides contextual prompts', () => {
        expect(classifyCopilotIntent('Kritik stokta hangi ürünler var?')).toBe('stock');
        expect(classifyCopilotIntent('Bugün nakit ve banka bakiyem nedir?')).toBe('cash');
        expect(classifyCopilotIntent('Vadesi geçmiş tahsilatlar kimler?')).toBe('collections');
        expect(classifyCopilotIntent('Yaklaşan KDV ve SGK vergi ödemeleri')).toBe('tax');
        expect(classifyCopilotIntent('Bu ay kâr marjı ve FAVÖK nasıl?')).toBe('pnl');
        expect(classifyCopilotIntent('CRM fırsat hunisi ve müşteri teklifleri')).toBe('crm');
        expect(classifyCopilotIntent('Aktif üretim iş emirleri durumu')).toBe('production');
        expect(classifyCopilotIntent('Bekleyen onaylar neler?')).toBe('approvals');
        expect(classifyCopilotIntent('Filo araç ve bakım planı')).toBe('fleet_cmms');
        expect(classifyCopilotIntent('Bugün genel brifing ver')).toBe('briefing');

        const copilot = TestBed.inject(ErpCopilotService);
        expect(copilot.getContextualPrompts('/products').length).toBeGreaterThanOrEqual(3);
        expect(copilot.getContextualPrompts('/treasury').some(p => p.toLowerCase().includes('nakit'))).toBe(true);
    });

    it('CollectionPlansComponent scores payment behavior and builds WhatsApp messages for all 3 tones', () => {
        const comp = TestBed.runInInjectionContext(() => new CollectionPlansComponent());
        const baseItem = {
            id: 'c1', cariAccountId: 'ca1', cariCode: 'CRI-01', cariName: 'Anadolu Teknik',
            status: 1, priority: 3, suggestedPriority: 3, suggestedAction: 'Hatırlatma gönder', title: 'Vade Takibi',
            currentBalance: 45000, overdueAmount: 18000,
            overdueDays: 4, riskLimit: 100000, riskUsageRate: 0.45,
            dueDateUtc: '2026-12-20T00:00:00Z'
        };
        const riskyItem = { ...baseItem, id: 'c2', overdueDays: 42, riskUsageRate: 1.15, status: 5 };
        expect(comp.paymentBehaviorScore(baseItem)).toBeGreaterThan(comp.paymentBehaviorScore(riskyItem));
        expect(comp.paymentBehaviorScore(riskyItem)).toBeGreaterThanOrEqual(12);

        comp.openWhatsapp(riskyItem);
        expect(comp.waTone()).toBe('installment');
        expect(comp.buildWhatsappMessage()).toContain('eşit taksitli');

        comp.waTone.set('friendly');
        expect(comp.buildWhatsappMessage()).toContain('Merhaba Anadolu Teknik');

        comp.waTone.set('formal');
        expect(comp.buildWhatsappMessage()).toContain('3 iş günü');
    });

    it('QuotesComponent seeds 6 realistic quotes and computes margin health badges', () => {
        const comp = TestBed.runInInjectionContext(() => new QuotesComponent());
        expect(comp.quotes().length).toBeGreaterThanOrEqual(6);
        const healthy = comp.calcQuoteHealth({
            ...comp.quotes()[0],
            overallDiscountPercent: 0,
            lines: [{ id: '1', productName: 'Test', unit: 'Adet', quantity: 1, unitPrice: 1000, discountPercent: 0 }]
        });
        const lowMargin = comp.calcQuoteHealth({
            ...comp.quotes()[0],
            overallDiscountPercent: 25,
            lines: [{ id: '1', productName: 'Test', unit: 'Adet', quantity: 1, unitPrice: 1000, discountPercent: 10 }]
        });
        expect(healthy.score).toBeGreaterThan(lowMargin.score);
        expect(healthy.cls).toBe('badge-success');
        expect(lowMargin.cls).toBe('badge-danger');
    });

    it('ProductsComponent calculates gross margin and simulates bulk inflation price updates', () => {
        const comp = TestBed.runInInjectionContext(() => new ProductsComponent());
        comp.products.set([
            {
                id: 'p1', code: 'PRD-1', name: 'Test Ürün', barcode: '8690001',
                unitPrice: 1000, unit: 'EA', categoryName: 'Elektronik', description: '', isActive: true,
                raw: { id: 'p1', name: 'Test Ürün', isActive: true, defaultSalePrice: 1000, lastPurchasePrice: 700, criticalStockLevel: 5 }
            }
        ]);
        expect(comp.productMarginPct(comp.products()[0])).toBe(30);
        expect(comp.simulatePriceValue(1000, 15, 10)).toBe(1150);

        comp.simPercent.set(10);
        comp.simRoundStep.set(10);
        comp.applySimulatedPrices();
        expect(comp.products()[0].unitPrice).toBe(1100);
        expect(comp.productMarginPct(comp.products()[0])).toBe(36);
    });

    it('StockMovementsComponent suggests inter-warehouse transfer when another warehouse holds surplus stock', () => {
        const comp = TestBed.runInInjectionContext(() => new StockMovementsComponent());
        comp.warehouses.set([
            { id: 'wh-ist', branchId: 'br-1', code: 'IST', name: 'İstanbul Merkez' },
            { id: 'wh-ank', branchId: 'br-2', code: 'ANK', name: 'Ankara Şube' }
        ]);
        comp.alerts.set([
            {
                warehouseId: 'wh-ank', warehouseCode: 'ANK',
                productId: 'p-1', productCode: 'PRD-1', productName: 'Laptop HP',
                currentQuantity: 2, criticalStockLevel: 10, missingQuantity: 8
            }
        ]);
        comp.balances.set([
            { productId: 'p-1', productName: 'Laptop HP', warehouseName: 'İstanbul Merkez', balance: 40, totalValue: 40000 }
        ]);

        const suggestions = comp.rebalanceSuggestions();
        expect(suggestions.length).toBe(1);
        expect(suggestions[0].sourceWarehouseId).toBe('wh-ist');
        expect(suggestions[0].targetWarehouseId).toBe('wh-ank');
        expect(suggestions[0].suggestedTransferQty).toBe(8);
    });

    it('PurchaseOrdersComponent calculates early-pay discount savings and TreasuryComponent computes liquidity radar', () => {
        const po = TestBed.runInInjectionContext(() => new PurchaseOrdersComponent());
        po.orders.set([
            { id: 'o1', orderNumber: 'PO-1', cariAccountName: 'Ted A', status: 'Draft', totalAmount: 100000, createdAt: '2026-12-16' },
            { id: 'o2', orderNumber: 'PO-2', cariAccountName: 'Ted B', status: 'Approved', totalAmount: 50000, createdAt: '2026-12-16' }
        ]);
        po.earlyPayDiscountPct.set(5);
        expect(po.draftTotalAmount()).toBe(100000);
        expect(po.estimatedEarlyPaySavings()).toBe(5000);

        const tr = TestBed.runInInjectionContext(() => new TreasuryComponent());
        tr.bankAccounts.set([{ id: 'b1', bankName: 'Garanti', balance: 75000, currency: 'TRY', isActive: true } as any]);
        tr.cashAccounts.set([{ id: 'c1', name: 'Merkez Kasa', balance: 25000, currency: 'USD', isActive: true } as any]);
        tr.bankTransactions.set([
            { id: 't1', bankAccountId: 'b1', type: BankTransactionType.Deposit, amount: 12000, transactionDateUtc: '', createdAtUtc: '' }
        ]);
        const radar = tr.liquidityRadar();
        expect(radar.bankSharePct).toBe(100);
        expect(radar.cashSharePct).toBe(0);
        expect(tr.totalBalance()).toBe(75000);
        expect(tr.foreignCurrencyBalances()).toEqual([{ currency: 'USD', balance: 25000 }]);
        expect(radar.fxAccounts).toBe(1);
        expect(radar.unmatchedCount).toBe(1);
        expect(radar.unmatchedVolume).toBe(12000);
    });

    it('PosComponent touchscreen cash register mode supports quick multiplier, parking, numpad, quick cash, and split payments', () => {
        const bills = computeQuickCashOptions(342.5);
        expect(bills[0]).toBe(342.5);
        expect(bills).toContain(350);
        expect(bills).toContain(500);

        const pos = TestBed.runInInjectionContext(() => new PosComponent());
        pos.soundEnabled.set(false);
        pos.enterTouchMode();
        expect(pos.touchMode()).toBe(true);
        expect(document.body.classList.contains('pos-touch-kiosk-active')).toBe(true);

        const prod = {
            id: 'p-touch-1', name: 'Kahve Makinesi', barcode: '8690001234567',
            unitPrice: 200, purchaseCost: 130, category: 'Küçük Ev', unit: 'Adet'
        };
        pos.productCatalog = [prod];

        // Hızlı çarpan (x5) tek dokunuşta 5 adet ekler ve x1'e sıfırlar
        pos.quickMultiplier.set(5);
        pos.addToCartFromGrid(prod);
        expect(pos.getCartQty('p-touch-1')).toBe(5);
        expect(pos.quickMultiplier()).toBe(1);

        // Son ürünü geri alma (5 -> 4)
        pos.undoLastAdd();
        expect(pos.getCartQty('p-touch-1')).toBe(4);

        // Numpad ile %10 iskonto ve özel isimli serbest kalem ekleme
        pos.setNumpadMode('discount');
        pos.pressNumpad('1');
        pos.pressNumpad('0');
        pos.applyNumpad();
        expect(pos.cartDiscountPct()).toBe(10);

        pos.openFreeItemPad();
        pos.freeItemName = 'Özel Paketleme';
        pos.pressNumpad('1');
        pos.pressNumpad('5');
        pos.pressNumpad('0');
        pos.applyNumpad();
        expect(pos.cart().length).toBe(2);
        expect(pos.cart()[1].name).toBe('Özel Paketleme');

        // Serbest Ürün modalı ile manuel isim + fiyat + adet ekleme
        pos.openFreeItemModal();
        pos.freeItemName = 'Teknik Montaj İşçiliği';
        pos.freeItemPrice = 350;
        pos.adjustFreeItemQty(1); // 2 adet
        pos.addCustomFreeItem();
        expect(pos.cart().length).toBe(3);
        expect(pos.cart()[2].name).toBe('Teknik Montaj İşçiliği');
        expect(pos.cart()[2].quantity).toBe(2);
        expect(pos.cart()[2].total).toBe(700);

        // Hızlı nakit para üstü ve parçalı ödeme hesaplaması
        const grand = pos.cartGrandTotal;
        pos.selectQuickCash(grand + 75);
        expect(pos.cashChangeDue).toBe(75);

        pos.selectPayment('split');
        pos.setSplitPreset('half');
        expect(Math.abs(pos.splitCashAmount() + pos.splitCardRemaining - grand)).toBeLessThan(0.02);

        // Müşteriyi askıya al & geri çağır
        pos.parkCurrentCart();
        expect(pos.cart().length).toBe(0);
        expect(pos.parkedCarts().length).toBe(1);
        pos.resumeParkedCart(pos.parkedCarts()[0].id);
        expect(pos.cart().length).toBe(3);
        expect(pos.parkedCarts().length).toBe(0);

        // Masaüstüne çıkışta body kiosk sınıfı temizlenir
        pos.exitTouchMode();
        expect(pos.touchMode()).toBe(false);
        expect(document.body.classList.contains('pos-touch-kiosk-active')).toBe(false);
    });

    it('WarehouseLayoutService & WarehouseMapComponent support 2D floor design, multi-floor collision checks, and material location search', () => {
        const svc = TestBed.inject(WarehouseLayoutService);
        svc.resetAllToDefaults();
        const plans = svc.layouts();
        expect(plans.length).toBeGreaterThanOrEqual(3);

        // Multi-floor material search: Dell XPS lives on Floor 2 (index 1) of wh-1
        const hits = findMaterialsAcrossLayouts(plans, 'Dell XPS');
        expect(hits.length).toBeGreaterThanOrEqual(1);
        expect(hits[0].warehouseId).toBe('wh-1');
        expect(hits[0].floorIndex).toBe(1);
        expect(hits[0].element.code).toBe('M2-KLT1');
        expect(hits[0].distanceMeters).toBeGreaterThan(0);

        // Collision check: occupied on floor 0 (el-a1 at x:1,y:1,w:3,h:1), free on floor 2
        const mainPlan = plans[0];
        expect(canPlaceElement(mainPlan, 1, 1, 2, 1, undefined, 0)).toBe(false);
        expect(canPlaceElement(mainPlan, 1, 1, 2, 1, undefined, 2)).toBe(true);

        // Component design & field locator operations
        const comp = TestBed.runInInjectionContext(() => new WarehouseMapComponent());
        comp.ngOnInit();
        httpMock.expectOne(r => r.url.includes('/products')).flush([]);
        comp.focusSearchHit(hits[0]);
        expect(comp.activeFloorIndex()).toBe(1);
        expect(comp.selectedElementId()).toBe(hits[0].element.id);

        // Switch to design mode, place a new pallet on empty space (0, 5) on floor 1, then undo
        comp.mode.set('design');
        const beforeCount = comp.floorElements().length;
        expect(comp.placeNewElement('pallet', 0, 5)).toBe(true);
        expect(comp.floorElements().length).toBe(beforeCount + 1);

        // Add custom material to newly placed pallet
        comp.newItem.productName = 'Özel Bakır Bobin';
        comp.newItem.qty = 25;
        comp.newItem.level = 'Palet 1 · Zemin';
        comp.addMaterialToSelected();
        expect(comp.selectedElement()?.items.some(i => i.productName === 'Özel Bakır Bobin')).toBe(true);

        // Undo restores prior layout cleanly
        comp.undo();
        expect(comp.floorElements().length).toBe(beforeCount);
    });
});
