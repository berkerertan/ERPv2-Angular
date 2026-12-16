import { Injectable, inject, signal } from '@angular/core';
import { forkJoin, Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { ReorderMrpService, evaluateReorder } from './reorder-mrp.service';
import { PosSettlementService } from './pos-settlement.service';
import { TaxCalendarService, daysUntilDue } from './tax-calendar.service';
import { CrmService } from './crm.service';
import { ApprovalsRbacService } from './approvals-rbac.service';
import { PnlStatementService, computePnlMetrics } from './pnl-statement.service';
import { FleetService } from './fleet.service';
import { MaintenanceCmmsService } from './maintenance-cmms.service';
import { ProductionService } from './production.service';
import { AccountingService } from './accounting.service';
import { CollectionPlanService } from './collection-plan.service';

export interface CopilotMetricChip {
    label: string;
    value: string;
    tone: 'lime' | 'green' | 'orange' | 'red' | 'cyan';
}

export interface CopilotActionLink {
    label: string;
    route: string;
    queryParams?: Record<string, string>;
    icon: string;
}

export interface CopilotReply {
    id: string;
    intent: string;
    title: string;
    summary: string;
    metrics: CopilotMetricChip[];
    bullets: string[];
    actions: CopilotActionLink[];
    timestamp: string;
}

export interface CopilotActionCard {
    id: string;
    urgency: 'critical' | 'warning' | 'opportunity';
    domain: string;
    title: string;
    detail: string;
    metricLabel: string;
    route: string;
    queryParams?: Record<string, string>;
    ctaLabel: string;
    icon: string;
}

export interface CopilotMessage {
    id: string;
    sender: 'user' | 'assistant';
    text?: string;
    reply?: CopilotReply;
    timestamp: string;
}

function fmtTry(v: number): string {
    return '₺' + Math.round(v).toLocaleString('tr-TR');
}

function normalizeTr(text: string): string {
    return (text || '')
        .toLocaleLowerCase('tr-TR')
        .replace(/ı/g, 'i')
        .replace(/ğ/g, 'g')
        .replace(/ü/g, 'u')
        .replace(/ş/g, 's')
        .replace(/ö/g, 'o')
        .replace(/ç/g, 'c')
        .trim();
}

export function classifyCopilotIntent(query: string): string {
    const q = normalizeTr(query);
    if (/(stok|kritik|mrp|depo|ikmal|transfer|eksik)/.test(q)) return 'stock';
    if (/(nakit|kasa|banka|pos|valor|likidite|bloke|ekstre)/.test(q)) return 'cash';
    if (/(alacak|tahsilat|vade|gecik|borclu|whatsapp|risk)/.test(q)) return 'collections';
    if (/(vergi|kdv|sgk|muhtasar|beyanname|gib|takvim)/.test(q)) return 'tax';
    if (/(kar|karlilik|gelir|gider|pnl|ebitda|ciro|marj)/.test(q)) return 'pnl';
    if (/(crm|firsat|satis|teklif|musteri|huni)/.test(q)) return 'crm';
    if (/(uretim|is emri|recete|bom|fason|atolye)/.test(q)) return 'production';
    if (/(onay|bekleyen|yetki|rbac|talep)/.test(q)) return 'approvals';
    if (/(filo|arac|muayene|bakim|cmms|makine)/.test(q)) return 'fleet_cmms';
    return 'briefing';
}

@Injectable({ providedIn: 'root' })
export class ErpCopilotService {
    private mrpService = inject(ReorderMrpService);
    private posService = inject(PosSettlementService);
    private taxService = inject(TaxCalendarService);
    private crmService = inject(CrmService);
    private approvalsService = inject(ApprovalsRbacService);
    private pnlService = inject(PnlStatementService);
    private fleetService = inject(FleetService);
    private cmmsService = inject(MaintenanceCmmsService);
    private productionService = inject(ProductionService);
    private accountingService = inject(AccountingService);
    private collectionPlanService = inject(CollectionPlanService);

    readonly isOpen = signal(false);
    readonly pendingPrompt = signal<string | null>(null);

    open(initialPrompt?: string): void {
        this.isOpen.set(true);
        if (initialPrompt) {
            this.pendingPrompt.set(initialPrompt);
        }
    }

    close(): void {
        this.isOpen.set(false);
    }

    toggle(): void {
        this.isOpen.update(v => !v);
    }

    getContextualPrompts(url: string): string[] {
        const u = url || '';
        if (u.includes('/stock') || u.includes('/products') || u.includes('/inventory') || u.includes('/hub/operations')) {
            return [
                'Kritik stokta hangi ürünler var?',
                'Üretim ve iş emirlerinin son durumu nedir?',
                'Araç filosu ve makine bakım uyarılarını listele',
                'Bugünün genel KOBİ yönetici özetini çıkar'
            ];
        }
        if (u.includes('/treasury') || u.includes('/collection') || u.includes('/checks') || u.includes('/hub/finance')) {
            return [
                'Bugün toplam nakit, banka ve POS valör durumu nedir?',
                'Vadesi geçen kritik alacaklar kimler?',
                'Yaklaşan vergi ve SGK beyannamelerini göster',
                'Yıllık kârlılık ve EBITDA özeti'
            ];
        }
        if (u.includes('/pos') || u.includes('/sales') || u.includes('/quotes') || u.includes('/hub/commerce')) {
            return [
                'CRM satış hunisi ve kapanmaya yakın fırsatlar',
                'Vadesi geçen alacaklar ve cari risk durumu',
                'Yıllık kârlılık ve marj özetini çıkar',
                'Onay bekleyen iskonto ve sipariş talepleri'
            ];
        }
        if (u.includes('/purchase') || u.includes('/supplier') || u.includes('/hub/after-sales')) {
            return [
                'Acil satın alma gerektiren kritik stoklar',
                'Onay bekleyen satın alma taleplerini göster',
                'Nakit likidite ve ödeme gücü özeti',
                'Bugünün genel KOBİ yönetici özeti'
            ];
        }
        return [
            'Bugünün genel KOBİ yönetici özetini çıkar',
            'Kritik stokta hangi ürünler var?',
            'Vadesi geçen alacaklar kimler?',
            'Bugün nakit, banka ve POS blokesi ne kadar?'
        ];
    }

    getTodayActionPlan(): Observable<CopilotActionCard[]> {
        return forkJoin({
            mrp: this.mrpService.getAll().pipe(catchError(() => of([]))),
            pos: this.posService.getAll().pipe(catchError(() => of([]))),
            taxes: this.taxService.getAll().pipe(catchError(() => of([]))),
            collections: this.collectionPlanService.getDashboard().pipe(catchError(() => of(null))),
            approvals: this.approvalsService.getApprovals().pipe(catchError(() => of([])))
        }).pipe(
            map(({ mrp, pos, taxes, collections, approvals }) => {
                const cards: CopilotActionCard[] = [];

                const criticalMrp = mrp.filter(item => evaluateReorder(item).urgency === 'Critical');
                if (criticalMrp.length > 0) {
                    const top = criticalMrp[0];
                    cards.push({
                        id: 'act-stock',
                        urgency: 'critical',
                        domain: 'Stok & MRP',
                        title: `${criticalMrp.length} ürün tükenme sınırında`,
                        detail: `${top.productName} (${top.currentStock} ${top.unit} kaldı). Satın alma veya şubeler arası transfer başlatın.`,
                        metricLabel: `${criticalMrp.length} Kritik SKU`,
                        route: '/stock-movements',
                        ctaLabel: 'Stok & Transfer',
                        icon: 'warning_amber'
                    });
                }

                const overdueTotal = collections?.summary?.totalOverdueAmount ?? 0;
                const criticalAccounts = collections?.summary?.criticalCount ?? 0;
                if (overdueTotal > 0) {
                    cards.push({
                        id: 'act-col',
                        urgency: 'critical',
                        domain: 'Tahsilat',
                        title: `${fmtTry(overdueTotal)} gecikmiş alacak bekliyor`,
                        detail: `${criticalAccounts} kritik cari için WhatsApp tahsilat hatırlatması ve taksit planı tek tıkla hazır.`,
                        metricLabel: `${criticalAccounts} Kritik Cari`,
                        route: '/collection-plans',
                        ctaLabel: 'WhatsApp Tahsilat',
                        icon: 'phone_in_talk'
                    });
                }

                const dueTodayPos = pos.filter(p => p.status === 'DueToday');
                const dueTodayNet = dueTodayPos.reduce((s, p) => s + p.netAmount, 0);
                if (dueTodayPos.length > 0) {
                    cards.push({
                        id: 'act-pos',
                        urgency: 'opportunity',
                        domain: 'POS & Likidite',
                        title: `Bugün ${fmtTry(dueTodayNet)} POS valörü çözülüyor`,
                        detail: `${dueTodayPos.length} POS partisi bugün hesaba geçmeye hazır; banka hesabıyla mutabakatı onaylayın.`,
                        metricLabel: `${dueTodayPos.length} Parti Hazır`,
                        route: '/hub/finance-ops',
                        queryParams: { tab: 'pos-settlement' },
                        ctaLabel: 'POS Valörü Çöz',
                        icon: 'credit_score'
                    });
                }

                const urgentTaxes = taxes.filter(t => t.status !== 'Paid' && daysUntilDue(t.dueDate) <= 10);
                if (urgentTaxes.length > 0) {
                    const nearest = urgentTaxes.sort((a, b) => daysUntilDue(a.dueDate) - daysUntilDue(b.dueDate))[0];
                    const d = daysUntilDue(nearest.dueDate);
                    cards.push({
                        id: 'act-tax',
                        urgency: 'warning',
                        domain: 'Vergi & SGK',
                        title: `${nearest.code} beyannamesine ${Math.max(0, d)} gün kaldı`,
                        detail: `${urgentTaxes.length} yakın vergi/prim yükümlülüğü toplam ${fmtTry(urgentTaxes.reduce((s, x) => s + x.estimatedAmount, 0))}.`,
                        metricLabel: `${Math.max(0, d)} Gün Kaldı`,
                        route: '/hub/finance-ops',
                        queryParams: { tab: 'tax-calendar' },
                        ctaLabel: 'Vergi Takvimi',
                        icon: 'event_available'
                    });
                } else {
                    const pendingApprovals = approvals.filter(a => a.status === 'Pending');
                    if (pendingApprovals.length > 0) {
                        cards.push({
                            id: 'act-apr',
                            urgency: 'warning',
                            domain: 'Yönetim Onayı',
                            title: `${pendingApprovals.length} talep onayınızı bekliyor`,
                            detail: `Toplam ${fmtTry(pendingApprovals.reduce((s, a) => s + a.amount, 0))} tutarında satın alma ve iskonto talebi.`,
                            metricLabel: `${pendingApprovals.length} Bekleyen`,
                            route: '/hub/enterprise',
                            queryParams: { tab: 'approvals' },
                            ctaLabel: 'Onay Kuyruğu',
                            icon: 'rule'
                        });
                    }
                }

                return cards.slice(0, 4);
            })
        );
    }

    ask(query: string): Observable<CopilotReply> {
        const intent = classifyCopilotIntent(query);
        const now = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
        const id = `rep-${Date.now()}`;

        return forkJoin({
            mrp: this.mrpService.getAll().pipe(catchError(() => of([]))),
            pos: this.posService.getAll().pipe(catchError(() => of([]))),
            taxes: this.taxService.getAll().pipe(catchError(() => of([]))),
            crm: this.crmService.getAll().pipe(catchError(() => of([]))),
            approvals: this.approvalsService.getApprovals().pipe(catchError(() => of([]))),
            pnl: this.pnlService.getPeriods().pipe(catchError(() => of([]))),
            fleet: this.fleetService.getAll().pipe(catchError(() => of([]))),
            cmms: this.cmmsService.getAll().pipe(catchError(() => of([]))),
            workOrders: this.productionService.getWorkOrders().pipe(catchError(() => of([]))),
            banks: this.accountingService.getBankAccounts().pipe(catchError(() => of([]))),
            cashes: this.accountingService.getCashAccounts().pipe(catchError(() => of([]))),
            bankTxs: this.accountingService.getBankTransactions().pipe(catchError(() => of([]))),
            collections: this.collectionPlanService.getDashboard().pipe(catchError(() => of(null)))
        }).pipe(
            map(ctx => {
                if (intent === 'stock') {
                    const evals = ctx.mrp.map(i => ({ item: i, calc: evaluateReorder(i) }));
                    const critical = evals.filter(x => x.calc.urgency === 'Critical');
                    const estCost = critical.reduce((s, x) => s + x.calc.estimatedOrderCost, 0);
                    return {
                        id, intent, timestamp: now,
                        title: 'Kritik Stok & Akıllı İkmal Analizi',
                        summary: `Toplam ${ctx.mrp.length} MRP kaleminden ${critical.length} ürün kritik eşik altında. Tahmini acil ikmal bütçesi ${fmtTry(estCost)}.`,
                        metrics: [
                            { label: 'Kritik SKU', value: String(critical.length), tone: 'red' },
                            { label: 'İkmal Bütçesi', value: fmtTry(estCost), tone: 'orange' },
                            { label: 'Takipteki Kalem', value: String(ctx.mrp.length), tone: 'cyan' }
                        ],
                        bullets: critical.slice(0, 4).map(x =>
                            `${x.item.productName} (${x.item.warehouseName}): ${x.item.currentStock} ${x.item.unit} kaldı · Öneri: ${x.calc.suggestedOrderQty} ${x.item.unit} (${fmtTry(x.calc.estimatedOrderCost)})`
                        ),
                        actions: [
                            { label: 'Stok & Transfer Dengeleme', route: '/stock-movements', icon: 'swap_horiz' },
                            { label: 'MRP Ekranına Git', route: '/hub/operations', queryParams: { tab: 'reorder-mrp' }, icon: 'inventory' },
                            { label: 'Satın Alma Önerileri', route: '/purchase-orders', icon: 'shopping_bag' }
                        ]
                    };
                }

                if (intent === 'cash') {
                    const bankTry = ctx.banks.filter(b => (b.currency || 'TRY') === 'TRY').reduce((s, b) => s + b.balance, 0);
                    const cashTry = ctx.cashes.reduce((s, c) => s + c.balance, 0);
                    const blockedPos = ctx.pos.filter(p => p.status === 'Blocked').reduce((s, p) => s + p.netAmount, 0);
                    const dueTodayPos = ctx.pos.filter(p => p.status === 'DueToday').reduce((s, p) => s + p.netAmount, 0);
                    const unmatchedBank = ctx.bankTxs.filter(t => !t.financeMovementId).length;
                    return {
                        id, intent, timestamp: now,
                        title: 'Canlı Nakit, Banka & POS Likidite Raporu',
                        summary: `Anlık TL likiditeniz ${fmtTry(bankTry + cashTry)} seviyesinde. Bugün çözülecek POS valörü ${fmtTry(dueTodayPos)}, blokede bekleyen POS bakiyesi ${fmtTry(blockedPos)}.`,
                        metrics: [
                            { label: 'Toplam TL Nakit', value: fmtTry(bankTry + cashTry), tone: 'lime' },
                            { label: 'Bugün POS Çözümü', value: fmtTry(dueTodayPos), tone: 'green' },
                            { label: 'Blokeli POS', value: fmtTry(blockedPos), tone: 'orange' },
                            { label: 'Eşleşmeyen Banka', value: `${unmatchedBank} kayıt`, tone: 'cyan' }
                        ],
                        bullets: [
                            `TL Banka hesapları toplamı: ${fmtTry(bankTry)} (${ctx.banks.length} aktif banka hesabı)`,
                            `Kasa hesapları toplamı: ${fmtTry(cashTry)} (${ctx.cashes.length} kasa)`,
                            unmatchedBank > 0 ? `${unmatchedBank} banka hareketi cari finans hareketiyle eşleştirilmeyi bekliyor.` : 'Tüm banka hareketleri cari kayıtlarla eşleşmiş durumda.'
                        ],
                        actions: [
                            { label: 'Hazine & Banka Eşleştirme', route: '/treasury', icon: 'account_balance_wallet' },
                            { label: 'POS Valör Yönetimi', route: '/hub/finance-ops', queryParams: { tab: 'pos-settlement' }, icon: 'credit_score' },
                            { label: '90 Gün Nakit Simülatörü', route: '/hub/finance-ops', queryParams: { tab: 'cash-simulator' }, icon: 'trending_up' }
                        ]
                    };
                }

                if (intent === 'collections') {
                    const items = ctx.collections?.items ?? [];
                    const totalOverdue = ctx.collections?.summary?.totalOverdueAmount ?? 0;
                    const criticalCount = ctx.collections?.summary?.criticalCount ?? 0;
                    const topOverdue = [...items].sort((a, b) => b.overdueAmount - a.overdueAmount).slice(0, 4);
                    return {
                        id, intent, timestamp: now,
                        title: 'Geciken Alacaklar & Tahsilat Aksiyon Özeti',
                        summary: `${items.length} caride toplam ${fmtTry(totalOverdue)} vadesi geçmiş alacak tespit edildi (${criticalCount} yüksek öncelikli). WhatsApp tek tık hatırlatma ile tahsilat hızını artırabilirsiniz.`,
                        metrics: [
                            { label: 'Gecikmiş Alacak', value: fmtTry(totalOverdue), tone: 'red' },
                            { label: 'Kritik Cari', value: String(criticalCount), tone: 'orange' },
                            { label: 'Planlı Takip', value: String(ctx.collections?.summary?.plannedCount ?? 0), tone: 'lime' }
                        ],
                        bullets: topOverdue.map(x =>
                            `${x.cariName}: ${fmtTry(x.overdueAmount)} gecikme (${x.overdueDays} gün) · Öneri: ${x.suggestedAction}`
                        ),
                        actions: [
                            { label: 'WhatsApp Tahsilat Merkezi', route: '/collection-plans', icon: 'phone_in_talk' },
                            { label: 'Alacak Yaşlandırma Radarı', route: '/hub/finance-ops', queryParams: { tab: 'aging-radar' }, icon: 'hourglass_bottom' },
                            { label: 'Cari Risk Skorları', route: '/hub/finance-ops', queryParams: { tab: 'credit-risk' }, icon: 'gpp_maybe' }
                        ]
                    };
                }

                if (intent === 'tax') {
                    const openTaxes = ctx.taxes.filter(t => t.status !== 'Paid').sort((a, b) => daysUntilDue(a.dueDate) - daysUntilDue(b.dueDate));
                    const totalOpen = openTaxes.reduce((s, t) => s + t.estimatedAmount, 0);
                    return {
                        id, intent, timestamp: now,
                        title: 'Vergi, KDV & SGK Beyanname Takvimi',
                        summary: `Ödenmemiş ${openTaxes.length} yükümlülük için tahmini toplam vergi/prim çıkışı ${fmtTry(totalOpen)}.`,
                        metrics: [
                            { label: 'Açık Yükümlülük', value: String(openTaxes.length), tone: 'orange' },
                            { label: 'Tahmini Ödeme', value: fmtTry(totalOpen), tone: 'red' },
                            { label: 'En Yakın Vade', value: openTaxes[0] ? `${Math.max(0, daysUntilDue(openTaxes[0].dueDate))} gün` : '—', tone: 'lime' }
                        ],
                        bullets: openTaxes.slice(0, 4).map(t =>
                            `${t.code} — ${t.title}: ${fmtTry(t.estimatedAmount)} · Son gün ${t.dueDate} (${daysUntilDue(t.dueDate)} gün)`
                        ),
                        actions: [
                            { label: 'Vergi & SGK Takvimine Git', route: '/hub/finance-ops', queryParams: { tab: 'tax-calendar' }, icon: 'event_available' },
                            { label: 'Döviz & Mali Müşavir', route: '/hub/finance-ops', queryParams: { tab: 'fx-advisor' }, icon: 'currency_exchange' }
                        ]
                    };
                }

                if (intent === 'pnl') {
                    const computed = ctx.pnl.map(p => ({ p, m: computePnlMetrics(p) }));
                    const totalNetSales = computed.reduce((s, x) => s + x.m.netSales, 0);
                    const totalEbitda = computed.reduce((s, x) => s + x.m.ebitda, 0);
                    const totalNet = computed.reduce((s, x) => s + x.m.netIncome, 0);
                    const latest = computed[computed.length - 1];
                    const avgMargin = totalNetSales > 0 ? ((totalNet / totalNetSales) * 100).toFixed(1) : '0';
                    return {
                        id, intent, timestamp: now,
                        title: `Kârlılık & Gelir Tablosu (${ctx.pnl.length} Dönem)`,
                        summary: `Son ${ctx.pnl.length} aylık net satış ${fmtTry(totalNetSales)}, kümülatif EBITDA ${fmtTry(totalEbitda)} ve net kâr ${fmtTry(totalNet)} (%${avgMargin} net marj).`,
                        metrics: [
                            { label: 'Net Satış', value: fmtTry(totalNetSales), tone: 'cyan' },
                            { label: 'EBITDA', value: fmtTry(totalEbitda), tone: 'lime' },
                            { label: 'Net Kâr', value: fmtTry(totalNet), tone: 'green' },
                            { label: 'Net Marj', value: `%${avgMargin}`, tone: 'lime' }
                        ],
                        bullets: latest ? [
                            `Son dönem (${latest.p.label}) net satışı: ${fmtTry(latest.m.netSales)}, brüt kâr marjı: %${latest.m.grossMarginPct}`,
                            `${latest.p.label} işletme giderleri (OPEX): ${fmtTry(latest.m.totalOpex)}, net kâr: ${fmtTry(latest.m.netIncome)}`
                        ] : [],
                        actions: [
                            { label: '12 Aylık P&L Tablosu', route: '/hub/finance-ops', queryParams: { tab: 'pnl-statement' }, icon: 'assessment' },
                            { label: 'Kârlılık Simülatörü', route: '/hub/commerce', queryParams: { tab: 'margin-pricing' }, icon: 'calculate' }
                        ]
                    };
                }

                if (intent === 'crm') {
                    const openDeals = ctx.crm.filter(d => d.stage !== 'Won' && d.stage !== 'Lost');
                    const pipelineVal = openDeals.reduce((s, d) => s + d.value, 0);
                    const weighted = openDeals.reduce((s, d) => s + (d.value * d.probability) / 100, 0);
                    const hot = [...openDeals].sort((a, b) => b.probability - a.probability).slice(0, 4);
                    return {
                        id, intent, timestamp: now,
                        title: 'CRM Satış Hunisi & Kapanma Tahmini',
                        summary: `Açık ${openDeals.length} satış fırsatının toplam hacmi ${fmtTry(pipelineVal)}, olasılık ağırlıklı beklenen ciro ${fmtTry(weighted)}.`,
                        metrics: [
                            { label: 'Açık Fırsat', value: String(openDeals.length), tone: 'cyan' },
                            { label: 'Toplam Huni', value: fmtTry(pipelineVal), tone: 'lime' },
                            { label: 'Ağırlıklı Tahmin', value: fmtTry(weighted), tone: 'green' }
                        ],
                        bullets: hot.map(d =>
                            `${d.companyName} — ${d.title}: ${fmtTry(d.value)} (%${d.probability}) · Sonraki adım: ${d.nextAction}`
                        ),
                        actions: [
                            { label: 'CRM Satış Hunisine Git', route: '/hub/commerce', queryParams: { tab: 'crm' }, icon: 'view_kanban' },
                            { label: 'Teklifler & Proforma', route: '/quotes', icon: 'request_quote' }
                        ]
                    };
                }

                if (intent === 'production') {
                    const activeWo = ctx.workOrders.filter(w => w.status === 'InProgress' || w.status === 'Planned');
                    const totalCost = activeWo.reduce((s, w) => s + w.estimatedTotalCost, 0);
                    return {
                        id, intent, timestamp: now,
                        title: 'Üretim & İş Emirleri Operasyon Durumu',
                        summary: `Aktif / planlı ${activeWo.length} üretim iş emri bulunuyor; tahmini üretim maliyeti ${fmtTry(totalCost)}.`,
                        metrics: [
                            { label: 'Aktif İş Emri', value: String(activeWo.length), tone: 'lime' },
                            { label: 'Toplam Maliyet', value: fmtTry(totalCost), tone: 'cyan' }
                        ],
                        bullets: activeWo.slice(0, 4).map(w =>
                            `${w.orderNo} · ${w.productName}: ${w.completedQty}/${w.plannedQty} ${w.unit} (${w.status === 'InProgress' ? 'Üretimde' : 'Planlı'})`
                        ),
                        actions: [
                            { label: 'Üretim & Reçete (BOM)', route: '/hub/operations', queryParams: { tab: 'production' }, icon: 'precision_manufacturing' },
                            { label: 'Fason Üretim Takibi', route: '/hub/operations', queryParams: { tab: 'subcontracting' }, icon: 'factory' }
                        ]
                    };
                }

                if (intent === 'approvals') {
                    const pending = ctx.approvals.filter(a => a.status === 'Pending');
                    const sum = pending.reduce((s, a) => s + a.amount, 0);
                    return {
                        id, intent, timestamp: now,
                        title: 'Yönetici Onay Kuyruğu Özeti',
                        summary: `Onay bekleyen ${pending.length} kritik işlem toplam ${fmtTry(sum)} tutarında.`,
                        metrics: [
                            { label: 'Bekleyen Onay', value: String(pending.length), tone: 'orange' },
                            { label: 'Toplam Tutar', value: fmtTry(sum), tone: 'lime' }
                        ],
                        bullets: pending.slice(0, 4).map(a =>
                            `${a.requestNo} (${a.module}) — ${a.title}: ${fmtTry(a.amount)} · Talep eden: ${a.requestedBy}`
                        ),
                        actions: [
                            { label: 'Onay Kuyruğunu Aç', route: '/hub/enterprise', queryParams: { tab: 'approvals' }, icon: 'rule' }
                        ]
                    };
                }

                if (intent === 'fleet_cmms') {
                    const dueFleet = ctx.fleet.filter(v => v.status !== 'Active');
                    const urgentCmms = ctx.cmms.filter(c => daysUntilDue(c.nextDueDate) <= 10);
                    return {
                        id, intent, timestamp: now,
                        title: 'Araç Filosu & Makine Bakım (CMMS) Radarı',
                        summary: `Filoda ${ctx.fleet.length} araçtan ${dueFleet.length} araç muayene/servis durumunda; ${urgentCmms.length} makine bakımı 10 gün içinde.`,
                        metrics: [
                            { label: 'Servis/Muayene Araç', value: String(dueFleet.length), tone: 'orange' },
                            { label: 'Yaklaşan CMMS', value: String(urgentCmms.length), tone: 'red' },
                            { label: 'Aylık Yakıt', value: fmtTry(ctx.fleet.reduce((s, v) => s + v.monthlyFuelCost, 0)), tone: 'cyan' }
                        ],
                        bullets: [
                            ...dueFleet.slice(0, 2).map(v => `Araç ${v.plate} (${v.model}): ${v.status === 'InspectionDue' ? 'Muayene Yaklaşıyor' : 'Serviste'} · ${v.km.toLocaleString('tr-TR')} km`),
                            ...urgentCmms.slice(0, 2).map(c => `Bakım ${c.taskNo} — ${c.equipmentName}: Son tarih ${c.nextDueDate} (${fmtTry(c.estimatedCost)})`)
                        ],
                        actions: [
                            { label: 'Araç Filosu', route: '/hub/enterprise', queryParams: { tab: 'fleet' }, icon: 'directions_car' },
                            { label: 'Makine Bakım (CMMS)', route: '/hub/enterprise', queryParams: { tab: 'maintenance-cmms' }, icon: 'engineering' }
                        ]
                    };
                }

                // Default: Executive Briefing
                const critStock = ctx.mrp.filter(i => evaluateReorder(i).urgency === 'Critical').length;
                const bankTry = ctx.banks.filter(b => (b.currency || 'TRY') === 'TRY').reduce((s, b) => s + b.balance, 0);
                const cashTry = ctx.cashes.reduce((s, c) => s + c.balance, 0);
                const overdue = ctx.collections?.summary?.totalOverdueAmount ?? 0;
                const pendingApr = ctx.approvals.filter(a => a.status === 'Pending').length;
                const openDeals = ctx.crm.filter(d => d.stage !== 'Won' && d.stage !== 'Lost').reduce((s, d) => s + d.value, 0);
                return {
                    id, intent: 'briefing', timestamp: now,
                    title: 'StokNet Günlük KOBİ Yönetici Brifingi',
                    summary: 'Tüm operasyonlardan canlı toplanan nakit, stok, tahsilat ve satış sinyallerinizin anlık özeti hazır:',
                    metrics: [
                        { label: 'TL Likidite', value: fmtTry(bankTry + cashTry), tone: 'lime' },
                        { label: 'Geciken Alacak', value: fmtTry(overdue), tone: 'red' },
                        { label: 'Kritik Stok', value: `${critStock} SKU`, tone: 'orange' },
                        { label: 'Açık CRM Huni', value: fmtTry(openDeals), tone: 'cyan' }
                    ],
                    bullets: [
                        `Depo & MRP: ${critStock} ürün kritik stok seviyesinde — depodan transfer veya hızlı satın alma öneriliyor.`,
                        `Tahsilat: ${fmtTry(overdue)} vadesi geçmiş alacak için WhatsApp hatırlatma şablonları hazır.`,
                        `Onaylar: ${pendingApr} yönetici onayı bekleyen talep mevcut.`
                    ],
                    actions: [
                        { label: 'Yönetici Brifingi', route: '/hub/enterprise', queryParams: { tab: 'executive-brief' }, icon: 'summarize' },
                        { label: 'WhatsApp Tahsilat', route: '/collection-plans', icon: 'phone_in_talk' },
                        { label: 'Kritik Stok & Transfer', route: '/stock-movements', icon: 'swap_horiz' }
                    ]
                };
            })
        );
    }
}
