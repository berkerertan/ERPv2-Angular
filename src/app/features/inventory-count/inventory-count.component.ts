import {
    ChangeDetectionStrategy,
    Component,
    computed,
    effect,
    ElementRef,
    HostListener,
    inject,
    OnDestroy,
    OnInit,
    signal,
    untracked,
    ViewChild
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { StockMovementService } from '../../core/services/stock-movement.service';
import { WarehouseService } from '../../core/services/warehouse.service';
import {
    InventoryCountSessionDetail,
    InventoryCountSessionListItem,
    InventoryCountSessionStatus,
    QueuedInventoryCountRequest,
    StockBalance
} from '../../core/models/stock-movement.model';
import { Warehouse } from '../../core/models/warehouse.model';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmService } from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { PageInfoButtonComponent } from '../../shared/components/operation-info/page-info-button.component';
import { InventoryCountOfflineQueueService } from '../../core/services/inventory-count-offline-queue.service';
import { buildSafeCsv, escapeHtml } from '../../core/security/security.util';
import {
    classifyRowsAbc,
    computeCountSummary,
    CountScopeMode,
    CountTolerancePolicy,
    DEFAULT_TOLERANCE_POLICY,
    evaluateRowVariance,
    getEffectiveCountedQty,
    InventoryCountRow,
    parseBarcodeInput,
    parseTerminalImportText,
    resolveUndoCountQty,
    roundQty,
    RowFilterTab,
    RowVarianceEvaluation,
    sanitizeCountQty,
    ScanUndoEntry,
    UnmatchedBarcodeScan,
    VARIANCE_REASON_OPTIONS,
    VarianceReasonCode
} from '../../core/utils/inventory-count.util';

declare global {
    interface Window {
        BarcodeDetector?: any;
    }
}

type WorkspaceTab = 'count' | 'review' | 'sessions';

interface StoredDraftPayload {
    savedAtUtc: string;
    warehouseId: string;
    referenceNo: string;
    locationCode: string;
    notes: string;
    blindCountMode: boolean;
    scopeMode: CountScopeMode;
    rows: Array<{
        productId: string;
        systemQty: number;
        countedQty: number | null;
        recountQty: number | null;
        recountRequested: boolean;
        recountCompleted: boolean;
        reasonCode: VarianceReasonCode;
        rowNote: string;
        binLocation: string;
    }>;
    unmatchedScans: UnmatchedBarcodeScan[];
}

const DRAFT_STORAGE_PREFIX = 'multifo.inventoryCountDraft.v3.';
const POLICY_STORAGE_KEY = 'multifo.inventoryCountPolicy.v1';

@Component({
    selector: 'app-inventory-count',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [CommonModule, FormsModule, PageInfoButtonComponent],
    templateUrl: './inventory-count.component.html',
    styleUrls: ['./inventory-count.component.css', '../../shared/styles/crud-page.css']
})
export class InventoryCountComponent implements OnInit, OnDestroy {
    @ViewChild('scannerVideo') scannerVideo?: ElementRef<HTMLVideoElement>;
    @ViewChild('barcodeInput') barcodeInput?: ElementRef<HTMLInputElement>;
    @ViewChild('warehouseSelect') warehouseSelect?: ElementRef<HTMLSelectElement>;

    private stockService = inject(StockMovementService);
    private warehouseService = inject(WarehouseService);
    private toastService = inject(ToastService);
    private confirmService = inject(ConfirmService);
    private offlineQueueService = inject(InventoryCountOfflineQueueService);
    private readonly draftScope = this.offlineQueueService.storageScope();

    readonly reasonOptions = VARIANCE_REASON_OPTIONS;
    readonly quickQtyChoices = [1, 2, 5, 10, 12, 24];
    readonly pageSizeChoices = [50, 100, 250];

    activeTab = signal<WorkspaceTab>('count');

    warehouses = signal<Warehouse[]>([]);
    rows = signal<InventoryCountRow[]>([]);
    scanHistory = signal<ScanUndoEntry[]>([]);
    unmatchedScans = signal<UnmatchedBarcodeScan[]>([]);
    sessions = signal<InventoryCountSessionListItem[]>([]);
    sessionHistory = signal<InventoryCountSessionListItem[]>([]);
    activeSession = signal<InventoryCountSessionDetail | null>(null);
    selectedHistorySession = signal<InventoryCountSessionDetail | null>(null);

    selectedWarehouseId = signal<string>('');
    searchTerm = signal<string>('');
    scopeMode = signal<CountScopeMode>('full');
    rowFilter = signal<RowFilterTab>('all');
    blindCountMode = signal<boolean>(false);
    supervisorOverride = signal<boolean>(false);
    tolerancePolicy = signal<CountTolerancePolicy>(this.readStoredPolicy());

    pageSize = signal<number>(50);
    currentPage = signal<number>(1);
    isMobileViewport = signal<boolean>(typeof window !== 'undefined' && window.innerWidth <= 768);
    handheldModeOverride = signal<'auto' | 'mobile' | 'desktop'>('auto');
    mobileMoreOpen = signal<boolean>(false);

    readonly isMobileView = computed(() => {
        const mode = this.handheldModeOverride();
        if (mode === 'mobile') return true;
        if (mode === 'desktop') return false;
        return this.isMobileViewport();
    });

    referenceNo = signal('');
    notes = signal('');
    locationCode = signal('');
    manualBarcode = signal('');
    scannerError = signal('');
    scannerStatus = signal('Hazır');
    cameraPanelOpen = signal(false);

    barcodeModalOpen = signal(false);
    historyModalOpen = signal(false);
    importModalOpen = signal(false);
    importRawText = signal('');
    importPreview = computed(() => parseTerminalImportText(this.importRawText()));

    pendingBarcode = signal('');
    pendingRow = signal<InventoryCountRow | null>(null);
    pendingQuantity = signal(1);
    quickScanEnabled = signal(true);
    quickScanQuantity = signal(1);
    scanFeedbackEnabled = signal(true);
    lastScanLabel = signal('');
    lastHighlightedProductId = signal<string>('');
    lastDraftSavedAtUtc = signal<string | null>(null);
    snapshotTakenAtUtc = signal<string | null>(null);
    lastCutOffCheckAtUtc = signal<string | null>(null);
    isCheckingCutOff = signal(false);

    isLoadingWarehouses = signal(false);
    isLoadingBalances = signal(false);
    isLoadingSessions = signal(false);
    isLoadingHistory = signal(false);
    isStartingSession = signal(false);
    isSaving = signal(false);
    lastSaveSummary = signal<{ appliedItems: number; referenceNo: string; increase: number; decrease: number } | null>(null);
    scannerActive = signal(false);

    private mediaStream: MediaStream | null = null;
    private scannerTimer: ReturnType<typeof setInterval> | null = null;
    private detector: any = null;
    private lastDetectedCode = '';
    private lastDetectedAt = 0;
    private balanceLoad = 0;
    private sessionLoadSeq = 0;
    private cutOffLoadSeq = 0;
    private audioContext: AudioContext | null = null;
    private suppressDraftWrite = false;
    private isConfirmingSave = false;
    private isDestroyed = false;
    private highlightTimer: ReturnType<typeof setTimeout> | null = null;
    private draftSaveTimer: ReturnType<typeof setTimeout> | null = null;
    private focusTimer: ReturnType<typeof setTimeout> | null = null;
    private pendingDraftWrite: { whId: string; payload: StoredDraftPayload | null } | null = null;
    private mql: MediaQueryList | null = null;
    private readonly onMediaChange = (e: MediaQueryListEvent) => this.isMobileViewport.set(e.matches);

    constructor() {
        if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
            this.mql = window.matchMedia('(max-width: 768px)');
            this.isMobileViewport.set(this.mql.matches);
            this.mql.addEventListener('change', this.onMediaChange);
        }

        let previousSync = this.offlineQueueService.syncedCount();
        effect(() => {
            const synced = this.offlineQueueService.syncedCount();
            if (synced === previousSync) return;
            previousSync = synced;
            untracked(() => {
                if (!this.selectedWarehouseId()) return;
                if (this.fullSummary().countedRows === 0) this.loadBalances(false);
                else this.refreshCutOffCheck();
                this.loadSessions();
                this.loadSessionHistory();
            });
        });

        // Debounced auto-save draft (400ms) — zero main-thread JSON.stringify jank during fast input/scans
        effect(() => {
            const whId = this.selectedWarehouseId();
            const currentRows = this.rows();
            const unmatched = this.unmatchedScans();
            const ref = this.referenceNo();
            const loc = this.locationCode();
            const note = this.notes();
            const blind = this.blindCountMode();
            const scope = this.scopeMode();

            if (this.suppressDraftWrite || !whId || untracked(() => this.isLoadingBalances()) || !currentRows.length) {
                return;
            }

            const dirtyRows = currentRows.filter(
                r => r.countedQty !== null || r.recountQty !== null || r.reasonCode !== 'none' || !!r.rowNote || r.recountRequested
            );

            if (dirtyRows.length === 0 && unmatched.length === 0) {
                this.scheduleDraftPersist(whId, null);
                return;
            }

            const payload: StoredDraftPayload = {
                savedAtUtc: new Date().toISOString(),
                warehouseId: whId,
                referenceNo: ref,
                locationCode: loc,
                notes: note,
                blindCountMode: blind,
                scopeMode: scope,
                rows: dirtyRows.map(r => ({
                    productId: r.productId,
                    systemQty: r.systemQty,
                    countedQty: r.countedQty,
                    recountQty: r.recountQty,
                    recountRequested: r.recountRequested,
                    recountCompleted: r.recountCompleted,
                    reasonCode: r.reasonCode,
                    rowNote: r.rowNote,
                    binLocation: r.binLocation
                })),
                unmatchedScans: unmatched
            };

            this.scheduleDraftPersist(whId, payload);
        });
    }

    @HostListener('window:beforeunload')
    onBeforeUnload(): void {
        this.flushPendingDraft();
    }

    @HostListener('window:keydown', ['$event'])
    onGlobalKeydown(event: KeyboardEvent): void {
        if (event.key === 'F2' && this.activeTab() === 'count') {
            event.preventDefault();
            this.barcodeInput?.nativeElement?.focus();
            this.barcodeInput?.nativeElement?.select();
        }
    }

    readonly selectedWarehouseName = computed(() => {
        const wh = this.warehouses().find(w => w.id === this.selectedWarehouseId());
        return wh?.name || '';
    });

    readonly openSessions = computed(() =>
        this.sessions().filter(x =>
            (!this.selectedWarehouseId() || x.warehouseId === this.selectedWarehouseId()) &&
            x.status === InventoryCountSessionStatus.Open
        )
    );

    readonly completedSessions = computed(() =>
        this.sessionHistory().filter(x =>
            (!this.selectedWarehouseId() || x.warehouseId === this.selectedWarehouseId()) &&
            x.status !== InventoryCountSessionStatus.Open
        )
    );

    readonly hasActiveSession = computed(() => !!this.activeSession());

    readonly historySummary = computed(() => {
        const items = this.completedSessions();
        return {
            totalSessions: items.length,
            totalAppliedItems: items.reduce((sum, item) => sum + item.appliedItems, 0),
            totalIncreaseQuantity: roundQty(items.reduce((sum, item) => sum + item.totalIncreaseQuantity, 0)),
            totalDecreaseQuantity: roundQty(items.reduce((sum, item) => sum + item.totalDecreaseQuantity, 0))
        };
    });

    /** O(1) barcode -> productId lookup map for zero-lag handheld scanning */
    readonly barcodeToProductIdMap = computed(() => {
        const map = new Map<string, string>();
        for (const r of this.rows()) {
            const key = r.barcode.trim().toLowerCase();
            if (key && key !== '-' && !map.has(key)) {
                map.set(key, r.productId);
            }
        }
        return map;
    });

    /** Single-pass variance evaluation cache reused by summary, fullSummary, and table */
    readonly evaluationMap = computed(() => {
        const policy = this.tolerancePolicy();
        const map = new Map<string, RowVarianceEvaluation>();
        for (const r of this.rows()) {
            map.set(r.productId, evaluateRowVariance(r, policy));
        }
        return map;
    });

    readonly scopedRows = computed(() => {
        const list = this.rows();
        const scope = this.scopeMode();
        const loc = this.locationCode().trim().toLowerCase();
        if (scope === 'abc-a') return list.filter(r => r.abcClass === 'A');
        if (scope === 'low-stock') return list.filter(r => r.systemQty > 0 && r.systemQty <= 5);
        if (scope === 'zero-stock') return list.filter(r => r.systemQty <= 0);
        if (scope === 'location' && loc) {
            return list.filter(r => (r.binLocation || '').toLowerCase().includes(loc));
        }
        return list;
    });

    readonly summary = computed(() =>
        computeCountSummary(this.scopedRows(), this.tolerancePolicy(), this.evaluationMap())
    );

    readonly fullSummary = computed(() =>
        computeCountSummary(this.rows(), this.tolerancePolicy(), this.evaluationMap())
    );

    readonly filteredRows = computed(() => {
        let list = this.scopedRows();
        const term = this.searchTerm().trim().toLowerCase();
        const filter = this.rowFilter();
        const evalMap = this.evaluationMap();

        if (term) {
            list = list.filter(r =>
                r.productName.toLowerCase().includes(term) ||
                r.barcode.toLowerCase().includes(term) ||
                (r.binLocation || '').toLowerCase().includes(term)
            );
        }

        if (filter === 'pending') {
            list = list.filter(r => evalMap.get(r.productId)?.status === 'pending');
        } else if (filter === 'counted') {
            list = list.filter(r => evalMap.get(r.productId)?.effectiveCountedQty !== null);
        } else if (filter === 'diff') {
            list = list.filter(r => {
                const ev = evalMap.get(r.productId);
                return ev && ev.effectiveCountedQty !== null && ev.diffQty !== 0;
            });
        } else if (filter === 'recount') {
            list = list.filter(r => evalMap.get(r.productId)?.needsRecount);
        } else if (filter === 'abc-a') {
            list = list.filter(r => r.abcClass === 'A');
        }

        return list;
    });

    readonly totalPages = computed(() => {
        const size = Math.max(1, this.pageSize());
        return Math.max(1, Math.ceil(this.filteredRows().length / size));
    });

    readonly safeCurrentPage = computed(() => Math.min(Math.max(1, this.currentPage()), this.totalPages()));

    readonly pageStartIndex = computed(() => (this.safeCurrentPage() - 1) * this.pageSize());

    readonly pagedRows = computed(() => {
        const list = this.filteredRows();
        const start = this.pageStartIndex();
        return list.slice(start, start + this.pageSize());
    });

    readonly varianceRows = computed(() => {
        const evalMap = this.evaluationMap();
        return this.rows().filter(r => {
            const ev = evalMap.get(r.productId);
            return ev && ev.effectiveCountedQty !== null && (ev.diffQty !== 0 || ev.needsRecount);
        });
    });

    readonly canPostDirectly = computed(() => {
        const s = this.fullSummary();
        if (s.countedRows === 0) return false;
        if (this.supervisorOverride()) return true;
        return s.recountPendingRows === 0 && s.missingReasonRows === 0;
    });

    readonly queueCount = computed(() => this.offlineQueueService.queuedItems().length);
    readonly hasLegacyQueue = this.offlineQueueService.hasLegacyQueue;
    readonly queueItems = computed(() => this.offlineQueueService.queuedItems());
    readonly isOnline = computed(() => this.offlineQueueService.isOnline());
    readonly isSyncingQueue = computed(() => this.offlineQueueService.isSyncing());
    readonly queueSummary = computed(() => this.offlineQueueService.lastSyncSummary());
    readonly lastQueueSyncAtUtc = computed(() => this.offlineQueueService.lastSyncAtUtc());

    ngOnInit(): void {
        this.loadWarehouses();
        this.referenceNo.set(this.generateDefaultReference());
        if (this.isOnline() && this.queueCount() > 0) {
            void this.syncOfflineQueue(false);
        }
    }

    ngOnDestroy(): void {
        this.isDestroyed = true;
        this.flushPendingDraft();
        this.stopScanner();
        if (this.highlightTimer) clearTimeout(this.highlightTimer);
        if (this.draftSaveTimer) clearTimeout(this.draftSaveTimer);
        if (this.focusTimer) clearTimeout(this.focusTimer);
        if (this.mql) this.mql.removeEventListener('change', this.onMediaChange);
        if (this.audioContext && this.audioContext.state !== 'closed') {
            void this.audioContext.close().catch(() => {});
        }
    }

    toggleHandheldView(): void {
        const next = this.isMobileView() ? 'desktop' : 'mobile';
        this.handheldModeOverride.set(next);
        this.mobileMoreOpen.set(false);
    }

    getEval(row: InventoryCountRow): RowVarianceEvaluation {
        return this.evaluationMap().get(row.productId) ?? evaluateRowVariance(row, this.tolerancePolicy());
    }

    getReasonLabel(code: VarianceReasonCode): string {
        return this.reasonOptions.find(o => o.code === code)?.shortLabel ?? 'Seçiniz';
    }

    formatSignedTry(value: number, fractionDigits = 2): string {
        const sign = value > 0 ? '+' : value < 0 ? '-' : '';
        const formatted = Math.abs(value).toLocaleString('tr-TR', {
            minimumFractionDigits: fractionDigits,
            maximumFractionDigits: fractionDigits
        });
        return `${sign}₺${formatted}`;
    }

    setSearchTerm(value: string): void {
        this.searchTerm.set(value);
        this.currentPage.set(1);
    }

    setRowFilter(filter: RowFilterTab): void {
        this.rowFilter.set(filter);
        this.currentPage.set(1);
    }

    setScopeMode(mode: CountScopeMode): void {
        this.scopeMode.set(mode);
        this.currentPage.set(1);
    }

    setPageSize(size: number): void {
        this.pageSize.set(size);
        this.currentPage.set(1);
    }

    goToPage(page: number): void {
        const bounded = Math.min(Math.max(1, page), this.totalPages());
        this.currentPage.set(bounded);
    }

    loadWarehouses(): void {
        this.isLoadingWarehouses.set(true);
        this.warehouseService.getAll().subscribe({
            next: whs => {
                if (this.isDestroyed) return;
                this.warehouses.set(whs);
                if (whs.length) {
                    this.selectedWarehouseId.set(whs[0].id);
                    this.loadBalances(true);
                    this.loadSessions();
                    this.loadSessionHistory();
                }
                this.isLoadingWarehouses.set(false);
            },
            error: () => {
                if (this.isDestroyed) return;
                this.toastService.error('Hata', 'Depolar yüklenemedi.');
                this.isLoadingWarehouses.set(false);
            }
        });
    }

    async onWarehouseChange(nextId: string): Promise<void> {
        const prevId = this.selectedWarehouseId();
        if (nextId === prevId) return;

        if (this.fullSummary().countedRows > 0) {
            const ok = await this.confirmService.confirm({
                title: 'Depo Değiştirilsin mi?',
                message: `Mevcut depoda ${this.fullSummary().countedRows} kalem sayım girdiniz bulunuyor. Taslağınız cihazda saklı kalır; yeni depoya geçmek istiyor musunuz?`,
                confirmText: 'Depo Değiştir',
                type: 'warning'
            });
            if (!ok) {
                // Explicitly revert native <select> DOM value when user cancels
                if (this.warehouseSelect?.nativeElement) {
                    this.warehouseSelect.nativeElement.value = prevId;
                }
                return;
            }
            this.flushPendingDraft();
        }

        this.sessionLoadSeq++;
        this.cutOffLoadSeq++;
        this.selectedWarehouseId.set(nextId);
        this.lastSaveSummary.set(null);
        this.scanHistory.set([]);
        this.unmatchedScans.set([]);
        this.activeSession.set(null);
        this.locationCode.set('');
        this.supervisorOverride.set(false);
        this.currentPage.set(1);
        this.loadBalances(true);
        this.loadSessions();
        this.loadSessionHistory();
    }

    loadBalances(restoreDraft = false): void {
        const whId = this.selectedWarehouseId();
        const load = ++this.balanceLoad;
        this.suppressDraftWrite = true;
        this.rows.set([]);
        if (!whId) {
            this.isLoadingBalances.set(false);
            this.suppressDraftWrite = false;
            return;
        }

        this.isLoadingBalances.set(true);
        this.stockService.getBalances(whId).subscribe({
            next: balances => {
                if (this.isDestroyed || load !== this.balanceLoad) return;
                const mapped = this.buildRowsFromBalances(balances);
                this.snapshotTakenAtUtc.set(new Date().toISOString());
                this.lastCutOffCheckAtUtc.set(null);

                if (restoreDraft) {
                    const draft = this.readDraft(whId);
                    if (draft) {
                        this.applyDraftToRows(mapped, draft);
                        this.lastDraftSavedAtUtc.set(draft.savedAtUtc);
                        this.toastService.info(
                            'Taslak Geri Yüklendi',
                            `Kaydedilmemiş ${draft.rows.length} kalemlik sayım taslağı geri yüklendi.`
                        );
                    } else {
                        this.lastDraftSavedAtUtc.set(null);
                    }
                } else {
                    this.lastDraftSavedAtUtc.set(null);
                }

                this.rows.set(mapped);
                this.isLoadingBalances.set(false);
                this.suppressDraftWrite = false;
            },
            error: () => {
                if (this.isDestroyed || load !== this.balanceLoad) return;
                this.toastService.error('Hata', 'Stok bakiyeleri yüklenemedi.');
                this.isLoadingBalances.set(false);
                this.suppressDraftWrite = false;
            }
        });
    }

    /**
     * Cut-Off Guard: Re-fetches live stock balances without wiping entered counts.
     * Detects any sales/receipts/transfers that happened while counting was in progress.
     */
    refreshCutOffCheck(): void {
        const whId = this.selectedWarehouseId();
        if (!whId || this.isCheckingCutOff()) return;
        const seq = ++this.cutOffLoadSeq;

        this.isCheckingCutOff.set(true);
        this.stockService.getBalances(whId).subscribe({
            next: balances => {
                if (this.isDestroyed || seq !== this.cutOffLoadSeq || whId !== this.selectedWarehouseId()) return;
                const liveMap = new Map(balances.map(b => [b.productId, b.balance] as const));
                let driftCount = 0;

                this.rows.update(list =>
                    list.map(row => {
                        const liveQty = liveMap.has(row.productId) ? (liveMap.get(row.productId) as number) : row.liveSystemQty;
                        if (roundQty(liveQty - row.systemQty) !== 0) driftCount++;
                        return { ...row, liveSystemQty: liveQty };
                    })
                );

                this.lastCutOffCheckAtUtc.set(new Date().toISOString());
                this.isCheckingCutOff.set(false);

                if (driftCount > 0) {
                    this.toastService.warning(
                        'Cut-Off Hareketi Tespit Edildi',
                        `Sayım sürerken ${driftCount} üründe sistem stoğu değişti. Fark sütunundan anlık kaymayı inceleyin.`
                    );
                } else {
                    this.toastService.success('Cut-Off Temiz', 'Sayım başlangıcından bu yana sistem stoğunda kayma yok.');
                }
            },
            error: () => {
                if (this.isDestroyed || seq !== this.cutOffLoadSeq) return;
                this.isCheckingCutOff.set(false);
                this.toastService.error('Hata', 'Anlık stok kontrolü yapılamadı.');
            }
        });
    }

    syncSystemSnapshotToLive(): void {
        this.rows.update(list => list.map(r => ({ ...r, systemQty: r.liveSystemQty })));
        this.snapshotTakenAtUtc.set(new Date().toISOString());
        this.toastService.info('Baz Güncellendi', 'Sistem miktarı anlık stok hareketleriyle eşitlendi.');
    }

    loadSessions(): void {
        const whId = this.selectedWarehouseId();
        if (!whId) return;

        this.isLoadingSessions.set(true);
        this.stockService.getInventoryCountSessions({
            warehouseId: whId,
            includeCompleted: false,
            page: 1,
            pageSize: 20
        }).subscribe({
            next: sessions => {
                if (this.isDestroyed || whId !== this.selectedWarehouseId()) return;
                this.sessions.set(sessions);
                this.isLoadingSessions.set(false);
            },
            error: () => {
                if (this.isDestroyed) return;
                this.isLoadingSessions.set(false);
                this.toastService.error('Hata', 'Açık sayım oturumları yüklenemedi.');
            }
        });
    }

    loadSessionHistory(): void {
        const whId = this.selectedWarehouseId();
        if (!whId) return;

        this.isLoadingHistory.set(true);
        this.stockService.getInventoryCountSessions({
            warehouseId: whId,
            includeCompleted: true,
            page: 1,
            pageSize: 50
        }).subscribe({
            next: sessions => {
                if (this.isDestroyed || whId !== this.selectedWarehouseId()) return;
                this.sessionHistory.set(sessions);
                this.isLoadingHistory.set(false);
            },
            error: () => {
                if (this.isDestroyed) return;
                this.isLoadingHistory.set(false);
                this.toastService.error('Hata', 'Sayım geçmişi yüklenemedi.');
            }
        });
    }

    startSession(): void {
        const warehouseId = this.selectedWarehouseId();
        if (!warehouseId || this.isStartingSession()) {
            if (!warehouseId) this.toastService.error('Hata', 'Önce depo seçin.');
            return;
        }

        const ref = this.referenceNo().trim() || this.generateDefaultReference();
        this.referenceNo.set(ref);
        this.isStartingSession.set(true);

        // Preserve any already-entered counts on the current warehouse when opening a new session!
        const preservedWork = new Map(
            this.rows()
                .filter(r => r.countedQty !== null || r.recountQty !== null || r.reasonCode !== 'none' || !!r.rowNote || r.recountRequested)
                .map(r => [r.productId, r] as const)
        );

        this.stockService.startInventoryCountSession({
            warehouseId,
            referenceNo: ref,
            notes: this.notes().trim(),
            locationCode: this.locationCode().trim()
        }).subscribe({
            next: rawSessionId => {
                if (this.isDestroyed) return;
                const sessionId = String(rawSessionId).replace(/^"|"$/g, '').trim();
                this.isStartingSession.set(false);
                this.toastService.success('Oturum Açıldı', `${ref} sayım oturumu başlatıldı.`);
                void this.resumeSession(sessionId, false, preservedWork);
                this.loadSessions();
                this.loadSessionHistory();
            },
            error: err => {
                if (this.isDestroyed) return;
                this.isStartingSession.set(false);
                this.toastService.error('Hata', err?.error?.detail || 'Sayım oturumu başlatılamadı.');
            }
        });
    }

    async resumeSession(
        sessionId: string,
        showToast = true,
        preservedWork?: ReadonlyMap<string, InventoryCountRow>
    ): Promise<void> {
        if (!preservedWork && this.fullSummary().countedRows > 0 && this.activeSession()?.id !== sessionId) {
            const ok = await this.confirmService.confirm({
                title: 'Açık Oturuma Geçilsin mi?',
                message: `Ekranda girilmiş ${this.fullSummary().countedRows} kalem sayım var. Seçilen açık oturumu yüklemek mevcut ekran girdilerini değiştirir. Devam edilsin mi?`,
                confirmText: 'Oturumu Yükle',
                type: 'warning'
            });
            if (!ok) return;
        }

        const seq = ++this.sessionLoadSeq;
        this.stockService.getInventoryCountSessionById(sessionId).subscribe({
            next: session => {
                if (this.isDestroyed || seq !== this.sessionLoadSeq) return;
                this.activeSession.set(session);
                this.referenceNo.set(session.referenceNo || this.generateDefaultReference());
                this.notes.set(session.notes || '');
                this.locationCode.set(session.locationCode || '');
                this.selectedWarehouseId.set(session.warehouseId);
                this.activeTab.set('count');
                this.currentPage.set(1);
                this.loadBalancesForSession(session, preservedWork);
                if (showToast) {
                    this.toastService.info('Oturum Yüklendi', `${session.referenceNo} oturumundan devam ediliyor.`);
                }
            },
            error: () => {
                if (this.isDestroyed || seq !== this.sessionLoadSeq) return;
                this.toastService.error('Hata', 'Sayım oturumu açılamadı.');
            }
        });
    }

    openHistorySession(sessionId: string): void {
        this.stockService.getInventoryCountSessionById(sessionId).subscribe({
            next: session => {
                if (this.isDestroyed) return;
                this.selectedHistorySession.set(session);
                this.historyModalOpen.set(true);
            },
            error: () => {
                if (this.isDestroyed) return;
                this.toastService.error('Hata', 'Sayım detayları açılamadı.');
            }
        });
    }

    closeHistoryModal(): void {
        this.historyModalOpen.set(false);
        this.selectedHistorySession.set(null);
    }

    async leaveSession(): Promise<void> {
        if (this.fullSummary().countedRows > 0) {
            const ok = await this.confirmService.confirm({
                title: 'Oturumdan Çıkılsın mı?',
                message: 'Aktif sayım oturumundan çıkıldığında yerel ekran temizlenip depo bakiyeleri yeniden yüklenecek. Devam edilsin mi?',
                confirmText: 'Oturumdan Çık',
                type: 'warning'
            });
            if (!ok) return;
        }

        this.sessionLoadSeq++;
        this.activeSession.set(null);
        this.referenceNo.set(this.generateDefaultReference());
        this.notes.set('');
        this.locationCode.set('');
        this.scanHistory.set([]);
        this.loadBalances(false);
    }

    toggleBlindCount(): void {
        const next = !this.blindCountMode();
        this.blindCountMode.set(next);
        if (next && (this.rowFilter() === 'diff' || this.rowFilter() === 'recount')) {
            this.rowFilter.set('all');
            this.currentPage.set(1);
        }
        this.toastService.info(
            next ? 'Kör Sayım Açıldı' : 'Kör Sayım Kapatıldı',
            next
                ? 'Sistem stokları, fark sayıları ve otomatik eşitleme gizlendi.'
                : 'Sistem miktarları ve fark analizi görünür hale getirildi.'
        );
    }

    setCountedQty(row: InventoryCountRow, value: string | number | null): void {
        const sanitized = sanitizeCountQty(value);
        this.rows.update(list =>
            list.map(r => {
                if (r.productId !== row.productId) return r;
                const changed = r.countedQty !== sanitized;
                const nowMatchesSystem = sanitized !== null && roundQty(sanitized - r.systemQty) === 0;
                return {
                    ...r,
                    countedQty: sanitized,
                    recountCompleted: changed ? false : r.recountCompleted,
                    recountRequested: nowMatchesSystem ? false : r.recountRequested,
                    reasonCode: nowMatchesSystem ? 'none' : r.reasonCode,
                    lastUpdatedAtUtc: sanitized !== null ? new Date().toISOString() : undefined
                };
            })
        );
    }

    stepCountedQty(row: InventoryCountRow, delta: number): void {
        this.rows.update(list =>
            list.map(r => {
                if (r.productId !== row.productId) return r;
                const base = r.countedQty ?? 0;
                const next = roundQty(Math.max(0, base + delta));
                const nowMatchesSystem = roundQty(next - r.systemQty) === 0;
                return {
                    ...r,
                    countedQty: next,
                    recountCompleted: false,
                    recountRequested: nowMatchesSystem ? false : r.recountRequested,
                    reasonCode: nowMatchesSystem ? 'none' : r.reasonCode,
                    lastUpdatedAtUtc: new Date().toISOString()
                };
            })
        );
    }

    setReasonCode(row: InventoryCountRow, code: VarianceReasonCode): void {
        this.rows.update(list =>
            list.map(r => r.productId === row.productId ? { ...r, reasonCode: code } : r)
        );
    }

    setRowNote(row: InventoryCountRow, note: string): void {
        this.rows.update(list =>
            list.map(r => r.productId === row.productId ? { ...r, rowNote: note } : r)
        );
    }

    requestRecount(row: InventoryCountRow): void {
        this.rows.update(list =>
            list.map(r =>
                r.productId === row.productId
                    ? { ...r, recountRequested: true, recountCompleted: false, recountQty: r.recountQty ?? r.countedQty }
                    : r
            )
        );
        this.toastService.info('2. Sayım İstendi', `${row.productName} yeniden sayım kuyruğuna alındı.`);
    }

    setRecountQty(row: InventoryCountRow, value: string | number | null): void {
        const sanitized = sanitizeCountQty(value);
        this.rows.update(list =>
            list.map(r => r.productId === row.productId ? { ...r, recountQty: sanitized } : r)
        );
    }

    /**
     * Preserves original 1st count (`countedQty`) for audit trail while setting verified `recountQty`
     * as the authoritative effective quantity via `recountCompleted: true`.
     */
    confirmRecount(row: InventoryCountRow): void {
        const qty = row.recountQty ?? row.countedQty;
        if (qty === null) {
            this.toastService.error('Hata', 'Önce 2. sayım miktarını girin.');
            return;
        }
        const nowMatchesSystem = roundQty(qty - row.systemQty) === 0;
        this.rows.update(list =>
            list.map(r =>
                r.productId === row.productId
                    ? {
                        ...r,
                        recountQty: qty,
                        recountCompleted: true,
                        recountRequested: false,
                        reasonCode: nowMatchesSystem ? 'none' : r.reasonCode,
                        lastUpdatedAtUtc: new Date().toISOString()
                    }
                    : r
            )
        );
        this.toastService.success('2. Sayım Onaylandı', `${row.productName} için kesin miktar ${qty} olarak doğrulandı.`);
    }

    updatePolicyField<K extends keyof CountTolerancePolicy>(key: K, value: CountTolerancePolicy[K]): void {
        this.tolerancePolicy.update(prev => {
            const next = { ...prev, [key]: value };
            this.writeStoredPolicy(next);
            return next;
        });
    }

    async fillPendingFromSystem(): Promise<void> {
        if (this.blindCountMode()) {
            this.toastService.warning('Kör Sayım Aktif', 'Kör sayım modunda sistem miktarıyla otomatik doldurma kapalıdır.');
            return;
        }
        const pending = this.scopedRows().filter(r => r.countedQty === null);
        if (!pending.length) {
            this.toastService.info('Bilgi', 'Kapsamdaki tüm kalemler zaten sayılmış.');
            return;
        }

        const ok = await this.confirmService.confirm({
            title: 'Sayılmayanları Sisteme Eşitle',
            message: `Kapsamdaki ${pending.length} sayılmamış ürün sistem miktarı ile doldurulacak (daha önce girdiğiniz sayımlar korunur). Devam edilsin mi?`,
            confirmText: 'Sisteme Eşitle',
            type: 'warning'
        });
        if (!ok) return;

        const pendingIds = new Set(pending.map(r => r.productId));
        this.rows.update(list =>
            list.map(r => pendingIds.has(r.productId) ? { ...r, countedQty: r.systemQty } : r)
        );
        this.toastService.success('Tamamlandı', `${pending.length} kalem sistem miktarına eşitlendi.`);
    }

    async clearAllCounts(): Promise<void> {
        const counted = this.fullSummary().countedRows;
        if (counted === 0 && this.unmatchedScans().length === 0) return;

        const ok = await this.confirmService.confirm({
            title: 'Sayım Girdilerini Temizle',
            message: `Girilen ${counted} ürün sayımı ve taslak verileri sıfırlanacak. Emin misiniz?`,
            confirmText: 'Temizle',
            type: 'danger'
        });
        if (!ok) return;

        this.rows.update(list =>
            list.map(r => ({
                ...r,
                countedQty: null,
                recountQty: null,
                recountRequested: false,
                recountCompleted: false,
                reasonCode: 'none',
                rowNote: '',
                lastUpdatedAtUtc: undefined
            }))
        );
        this.scanHistory.set([]);
        this.unmatchedScans.set([]);
        this.lastScanLabel.set('');
        this.supervisorOverride.set(false);
        this.clearDraftNow(this.selectedWarehouseId());
        this.toastService.info('Temizlendi', 'Tüm sayım girdileri ve taslak sıfırlandı.');
    }

    async openReviewStep(): Promise<void> {
        if (this.blindCountMode()) {
            const ok = await this.confirmService.confirm({
                title: 'Kör Sayım Kapatılıp Farklara Geçilsin mi?',
                message: 'Fark inceleme ve muhasebe önizlemesi sistem stok miktarlarını gösterir. Kör sayım kapatılarak onay ekranına geçilsin mi?',
                confirmText: 'Farkları Göster',
                type: 'warning'
            });
            if (!ok) return;
            this.blindCountMode.set(false);
        }
        this.activeTab.set('review');
    }

    async saveCount(): Promise<void> {
        if (this.isLoadingBalances() || this.isSaving() || this.isConfirmingSave) return;
        const load = this.balanceLoad;
        const whId = this.selectedWarehouseId();
        if (!whId) {
            this.toastService.error('Hata', 'Depo seçilmedi.');
            return;
        }

        const evalMap = this.evaluationMap();
        const countedRows = this.rows().filter(r => getEffectiveCountedQty(r) !== null);
        if (!countedRows.length) {
            this.toastService.error('Hata', 'Kaydedilecek sayım girdisi bulunamadı.');
            return;
        }

        const summary = this.fullSummary();
        if (!this.supervisorOverride() && (summary.recountPendingRows > 0 || summary.missingReasonRows > 0)) {
            this.blindCountMode.set(false);
            this.activeTab.set('review');
            this.toastService.warning(
                'Onay Öncesi Kontrol Gerekli',
                `${summary.recountPendingRows} kalem 2. sayım, ${summary.missingReasonRows} kalem fark nedeni bekliyor.`
            );
            return;
        }

        const unmatchedCount = this.unmatchedScans().filter(u => !u.mappedProductId).length;
        const unmatchedNote = unmatchedCount > 0
            ? ` (Not: ${unmatchedCount} tanımsız barkod hariç tutuldu.)`
            : '';

        this.isConfirmingSave = true;
        let ok = false;
        try {
            ok = await this.confirmService.confirm({
                title: 'Sayımı Onayla ve Stoğa İşle',
                message: `${countedRows.length} ürün için sayım sonucu (${summary.diffRows} farklı kalem, net ${this.formatSignedTry(summary.netValueVarianceTry)}) stoğa uygulanacak.${unmatchedNote} Devam edilsin mi?`,
                confirmText: 'Onayla ve Kaydet',
                type: 'warning'
            });
        } finally {
            this.isConfirmingSave = false;
        }

        if (!ok || load !== this.balanceLoad || whId !== this.selectedWarehouseId()) return;

        const countedItems = countedRows.map(r => {
            const ev = evalMap.get(r.productId);
            const effective = ev?.effectiveCountedQty ?? r.countedQty ?? 0;
            const hasDiff = (ev?.diffQty ?? 0) !== 0;
            return {
                productId: r.productId,
                countedQuantity: effective,
                expectedQuantity: r.systemQty,
                reasonCode: hasDiff && r.reasonCode !== 'none' ? r.reasonCode : undefined,
                recountQuantity: r.recountCompleted && r.recountQty !== null ? r.recountQty : undefined,
                note: r.rowNote.trim() || undefined
            };
        });

        this.isSaving.set(true);
        try {
            const result = await this.offlineQueueService.submitOrQueue({
                sessionId: this.activeSession()?.id,
                warehouseId: whId,
                referenceNo: this.referenceNo().trim() || this.generateDefaultReference(),
                notes: this.notes().trim(),
                locationCode: this.locationCode().trim(),
                items: countedItems
            }, this.selectedWarehouseName());

            this.isSaving.set(false);
            this.clearDraftNow(whId);
            this.notes.set('');
            this.locationCode.set('');
            this.referenceNo.set(this.generateDefaultReference());
            this.scanHistory.set([]);
            this.unmatchedScans.set([]);
            this.activeSession.set(null);
            this.supervisorOverride.set(false);
            this.activeTab.set('count');

            if (result.mode === 'online' && result.response) {
                this.lastSaveSummary.set({
                    appliedItems: result.response.appliedItems,
                    referenceNo: result.response.referenceNo,
                    increase: result.response.totalIncreaseQuantity,
                    decrease: result.response.totalDecreaseQuantity
                });
                this.toastService.success(
                    'Sayım Tamamlandı',
                    `${result.response.referenceNo}: ${result.response.appliedItems} kalem stoğa işlendi (+${result.response.totalIncreaseQuantity} / -${result.response.totalDecreaseQuantity}).`
                );
                this.loadBalances(false);
                this.loadSessions();
                this.loadSessionHistory();
            } else {
                this.toastService.info('Offline Kuyruğa Alındı', 'Bağlantı geldiğinde sayım otomatik senkronlanacak.');
                this.rows.update(list => list.map(r => ({
                    ...r,
                    countedQty: null,
                    recountQty: null,
                    recountRequested: false,
                    recountCompleted: false,
                    reasonCode: 'none',
                    rowNote: ''
                })));
            }
        } catch (err: any) {
            this.isSaving.set(false);
            this.toastService.error('Hata', err?.error?.detail || err?.message || 'Sayım kaydedilemedi.');
        }
    }

    async syncOfflineQueue(showToast = true): Promise<void> {
        const result = await this.offlineQueueService.syncPending();
        if (result.synced > 0) {
            if (showToast) {
                this.toastService.success('Sayım gönderildi', `${result.synced} sayım gönderildi, ${result.failed} sayım bekliyor.`);
            }
            return;
        }

        if (showToast) {
            if (result.failed > 0) {
                this.toastService.error('Senkron Bekliyor', `${result.failed} offline sayım halen kuyrukta.`);
            } else {
                this.toastService.info('Hazır', 'Senkronlanacak bekleyen sayım yok.');
            }
        }
    }

    async removeQueuedCount(queueId: string): Promise<void> {
        const ok = await this.confirmService.confirm({
            title: 'Kuyruktan Sil',
            message: 'Bu offline sayım kaydı kuyruktan kaldırılacak. Devam edilsin mi?',
            confirmText: 'Sil',
            type: 'warning'
        });

        if (!ok) return;

        this.offlineQueueService.removeQueuedItem(queueId);
        this.toastService.info('Kaldırıldı', 'Offline sayım kuyruktan silindi.');
    }

    async clearQueuedCounts(): Promise<void> {
        if (this.queueCount() === 0) return;

        const ok = await this.confirmService.confirm({
            title: 'Kuyruğu Temizle',
            message: `${this.queueCount()} offline sayım kaydı silinecek. Devam edilsin mi?`,
            confirmText: 'Temizle',
            type: 'warning'
        });

        if (!ok) return;

        this.offlineQueueService.clearQueue();
        this.toastService.info('Temizlendi', 'Offline kuyruk boşaltıldı.');
    }

    getQueuedItemCount(item: QueuedInventoryCountRequest): number {
        return item?.items?.length ?? 0;
    }

    toggleCameraPanel(): void {
        const next = !this.cameraPanelOpen();
        this.cameraPanelOpen.set(next);
        if (!next && this.scannerActive()) {
            this.stopScanner();
        }
    }

    async startScanner(): Promise<void> {
        if (this.scannerActive()) return;
        this.cameraPanelOpen.set(true);
        this.scannerError.set('');

        if (!navigator.mediaDevices?.getUserMedia) {
            this.scannerError.set('Bu cihaz kamerayı desteklemiyor. USB/Bluetooth barkod okuyucu veya manuel giriş kullanın.');
            return;
        }

        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: { ideal: 'environment' } },
                audio: false
            });

            // Guard: component destroyed or panel closed while awaiting permission
            if (this.isDestroyed || !this.cameraPanelOpen()) {
                stream.getTracks().forEach(t => t.stop());
                return;
            }

            this.mediaStream = stream;
            const video = this.scannerVideo?.nativeElement;
            if (!video) {
                this.stopScanner();
                this.scannerError.set('Kamera alanı hazır değil.');
                return;
            }

            video.srcObject = this.mediaStream;
            await video.play();
            this.detector = window.BarcodeDetector
                ? new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'code_128', 'qr_code', 'upc_a', 'upc_e'] })
                : null;
            this.scannerActive.set(true);
            this.scannerStatus.set('Kamera hazır');

            if (!this.detector) {
                this.scannerError.set('Tarayıcı yerleşik barkod algılama API sunmuyor. El terminali / manuel giriş kullanabilirsiniz.');
                this.scannerStatus.set('Algılayıcı desteklenmiyor');
                return;
            }

            this.scannerTimer = setInterval(async () => {
                if (!this.scannerActive() || this.barcodeModalOpen() || this.isDestroyed) return;
                try {
                    const codes = await this.detector.detect(video);
                    const rawValue = codes?.[0]?.rawValue?.trim();
                    if (rawValue) {
                        this.handleDetectedBarcode(rawValue);
                    }
                } catch {
                    this.scannerError.set('Kamera açık fakat barkod okunamadı. Manuel giriş kullanabilirsiniz.');
                    this.scannerStatus.set('Okuma bekleniyor');
                }
            }, 900);
        } catch {
            this.scannerError.set('Kamera izni alınmadı veya cihaza erişilemedi.');
            this.scannerStatus.set('Kamera erişimi yok');
        }
    }

    stopScanner(): void {
        this.scannerActive.set(false);
        this.scannerStatus.set('Kamera kapalı');
        if (this.scannerTimer) {
            clearInterval(this.scannerTimer);
            this.scannerTimer = null;
        }
        if (this.mediaStream) {
            this.mediaStream.getTracks().forEach(track => track.stop());
            this.mediaStream = null;
        }
        const video = this.scannerVideo?.nativeElement;
        if (video) {
            video.pause();
            video.srcObject = null;
        }
    }

    submitManualBarcode(): void {
        const raw = this.manualBarcode().trim();
        if (!raw) {
            this.toastService.error('Hata', 'Barkod veya miktar*barkod (örn: 12*8690001234567) girin.');
            return;
        }
        const { barcode, multiplier } = parseBarcodeInput(raw);
        if (!barcode) {
            this.toastService.error('Hata', 'Geçerli bir barkod okunamadı.');
            return;
        }
        this.handleDetectedBarcode(barcode, multiplier);
        this.manualBarcode.set('');
        this.focusBarcodeInput();
    }

    confirmPendingBarcode(): void {
        const row = this.pendingRow();
        const qty = sanitizeCountQty(this.pendingQuantity());
        if (!row || !qty || qty <= 0) return;

        this.applyScanQuantity(row, qty);

        this.barcodeModalOpen.set(false);
        this.pendingRow.set(null);
        this.pendingBarcode.set('');
        this.pendingQuantity.set(1);
        this.focusBarcodeInput();
    }

    cancelPendingBarcode(): void {
        this.barcodeModalOpen.set(false);
        this.pendingRow.set(null);
        this.pendingBarcode.set('');
        this.pendingQuantity.set(1);
    }

    quickAddRecent(scan: ScanUndoEntry): void {
        const row = this.rows().find(x => x.productId === scan.productId);
        if (!row) return;
        if (this.quickScanEnabled()) {
            this.applyScanQuantity(row, this.quickScanQuantity());
            return;
        }
        this.pendingRow.set(row);
        this.pendingBarcode.set(scan.barcode);
        this.pendingQuantity.set(1);
        this.barcodeModalOpen.set(true);
    }

    undoLastScan(): void {
        const history = this.scanHistory();
        if (!history.length) return;
        const [latest, ...rest] = history;

        this.rows.update(list =>
            list.map(item => {
                if (item.productId !== latest.productId) return item;
                const reverted = resolveUndoCountQty(item.countedQty, latest);
                const nowMatches = reverted !== null && roundQty(reverted - item.systemQty) === 0;
                return {
                    ...item,
                    countedQty: reverted,
                    recountCompleted: false,
                    recountRequested: nowMatches ? false : item.recountRequested,
                    reasonCode: nowMatches ? 'none' : item.reasonCode
                };
            })
        );
        this.scanHistory.set(rest);
        this.lastScanLabel.set(`Geri alındı: ${latest.productName} (-${latest.addedQty})`);
        this.toastService.info('Okutma Geri Alındı', `${latest.productName} için +${latest.addedQty} okutma geri alındı.`);
    }

    mapUnmatchedToProduct(scan: UnmatchedBarcodeScan, productId: string): void {
        if (!productId) return;
        const target = this.rows().find(r => r.productId === productId);
        if (!target) return;

        this.applyScanQuantity(target, scan.qty);
        this.unmatchedScans.update(list => list.filter(u => u.barcode !== scan.barcode));
        this.toastService.success('Barkod Eşlendi', `${scan.barcode} (+${scan.qty}) → ${target.productName} satırına aktarıldı.`);
    }

    dismissUnmatched(barcode: string): void {
        this.unmatchedScans.update(list => list.filter(u => u.barcode !== barcode));
    }

    setQuickScanQuantity(qty: number): void {
        this.quickScanQuantity.set(qty);
    }

    // ── El Terminali CSV / Metin İçe Aktar (Tek geçişli O(N+M) toplu güncelleme!) ──
    openImportModal(): void {
        this.importRawText.set('');
        this.importModalOpen.set(true);
    }

    closeImportModal(): void {
        this.importModalOpen.set(false);
    }

    onImportFileSelected(event: Event): void {
        const input = event.target as HTMLInputElement;
        const file = input.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            this.importRawText.set(String(reader.result || ''));
        };
        reader.readAsText(file, 'utf-8');
        input.value = '';
    }

    applyTerminalImport(): void {
        const parsed = this.importPreview();
        if (!parsed.entries.length) {
            this.toastService.error('Hata', 'İçe aktarılacak geçerli barkod satırı bulunamadı.');
            return;
        }

        const barcodeMap = this.barcodeToProductIdMap();
        const additionsByProductId = new Map<string, number>();
        const newUnmatched: Array<{ barcode: string; qty: number }> = [];

        for (const entry of parsed.entries) {
            const productId = barcodeMap.get(entry.barcode.trim().toLowerCase());
            if (productId) {
                additionsByProductId.set(
                    productId,
                    roundQty((additionsByProductId.get(productId) ?? 0) + entry.quantity)
                );
            } else {
                newUnmatched.push({ barcode: entry.barcode, qty: entry.quantity });
            }
        }

        const nowIso = new Date().toISOString();
        const undoBatch: ScanUndoEntry[] = [];

        if (additionsByProductId.size > 0) {
            this.rows.update(list =>
                list.map(item => {
                    const addQty = additionsByProductId.get(item.productId);
                    if (!addQty) return item;
                    const prev = item.countedQty;
                    const nextQty = roundQty((prev ?? 0) + addQty);
                    if (undoBatch.length < 12) {
                        undoBatch.push({
                            id: `imp-${Date.now()}-${item.productId}`,
                            productId: item.productId,
                            productName: item.productName,
                            barcode: item.barcode,
                            addedQty: addQty,
                            previousQty: prev,
                            afterQty: nextQty,
                            scannedAtUtc: nowIso
                        });
                    }
                    return {
                        ...item,
                        countedQty: nextQty,
                        recountCompleted: false,
                        lastUpdatedAtUtc: nowIso
                    };
                })
            );
            this.scanHistory.update(prev => [...undoBatch, ...prev].slice(0, 12));
            this.lastScanLabel.set(`El terminali aktarımı: ${additionsByProductId.size} ürün`);
        }

        if (newUnmatched.length > 0) {
            this.unmatchedScans.update(existingList => {
                const map = new Map(existingList.map(u => [u.barcode.toLowerCase(), { ...u }]));
                for (const u of newUnmatched) {
                    const key = u.barcode.toLowerCase();
                    const curr = map.get(key);
                    if (curr) {
                        curr.qty = roundQty(curr.qty + u.qty);
                        curr.scannedAtUtc = nowIso;
                    } else {
                        map.set(key, { barcode: u.barcode, qty: u.qty, scannedAtUtc: nowIso });
                    }
                }
                return Array.from(map.values());
            });
        }

        this.importModalOpen.set(false);
        this.importRawText.set('');
        this.toastService.success(
            'El Terminali Verisi Aktarıldı',
            `${additionsByProductId.size} ürün tek seferde sayım tablosuna işlendi${newUnmatched.length ? `, ${newUnmatched.length} tanımsız barkod ayrıştırıldı` : ''}.`
        );
    }

    // ── CSV Dışa Aktar (Güvenli) ─────────────────────────────────────────────
    exportCurrentVarianceCsv(): void {
        const evalMap = this.evaluationMap();
        const headers = [
            'Depo', 'Raf', 'ABC', 'Ürün Adı', 'Barkod', 'Birim', 'Birim Maliyet (₺)',
            'Sistem Miktarı', 'Anlık Cut-Off', '1. Sayım', '2. Sayım',
            'Fark (Adet)', 'Fark (₺)', 'Fark Nedeni', 'Not'
        ];
        const dataRows = this.rows().map(r => {
            const ev = evalMap.get(r.productId)!;
            return [
                r.warehouseName,
                r.binLocation || '-',
                r.abcClass,
                r.productName,
                r.barcode,
                r.unit,
                r.unitCost,
                this.blindCountMode() ? 'GİZLİ' : r.systemQty,
                ev.cutOffDelta,
                r.countedQty ?? '',
                r.recountCompleted && r.recountQty !== null ? r.recountQty : '',
                this.blindCountMode() ? '' : (ev.effectiveCountedQty !== null ? ev.diffQty : ''),
                this.blindCountMode() ? '' : (ev.effectiveCountedQty !== null ? ev.diffValueTry : ''),
                r.reasonCode !== 'none' ? this.getReasonLabel(r.reasonCode) : '',
                r.rowNote
            ];
        });

        this.downloadCsv(`multifo-stok-sayim-${this.referenceNo() || 'rapor'}.csv`, headers, dataRows);
        this.toastService.success('CSV İndirildi', 'Stok sayım fark raporu dışa aktarıldı.');
    }

    exportUnmatchedCsv(): void {
        const list = this.unmatchedScans();
        if (!list.length) return;
        this.downloadCsv(
            `multifo-tanimsiz-barkodlar-${this.referenceNo() || 'rapor'}.csv`,
            ['Barkod', 'Okutulan Adet', 'Okutma Zamanı'],
            list.map(u => [u.barcode, u.qty, u.scannedAtUtc])
        );
        this.toastService.success('CSV İndirildi', 'Tanımsız barkod raporu indirildi.');
    }

    exportHistorySessionCsv(session: InventoryCountSessionDetail | null): void {
        if (!session) return;
        const headers = ['Referans', 'Depo', 'Lokasyon', 'Ürün Kodu', 'Ürün Adı', 'Barkod', 'Sayan', 'Sistem', 'Sayılan', 'Fark', 'Zaman'];
        const dataRows = (session.items || []).map(i => [
            session.referenceNo,
            session.warehouseName,
            i.locationCode || session.locationCode || '-',
            i.productCode,
            i.productName,
            i.barcode || '-',
            i.countedByUserName || session.startedByUserName || '-',
            i.systemQuantity,
            i.countedQuantity,
            i.differenceQuantity,
            i.countedAtUtc
        ]);
        this.downloadCsv(`multifo-sayim-${session.referenceNo}.csv`, headers, dataRows);
        this.toastService.success('CSV İndirildi', `${session.referenceNo} detay raporu indirildi.`);
    }

    // ── Yazdırılabilir İmzalı Resmi Sayım Tutanağı ────────────────────────────
    printCountSheet(historySession?: InventoryCountSessionDetail | null): void {
        const isHistory = !!historySession;
        const refNo = isHistory ? historySession!.referenceNo : (this.referenceNo() || this.generateDefaultReference());
        const whName = isHistory ? historySession!.warehouseName : this.selectedWarehouseName();
        const loc = isHistory ? (historySession!.locationCode || '-') : (this.locationCode() || '-');
        const dateStr = new Date(isHistory ? (historySession!.completedAtUtc || historySession!.startedAtUtc) : Date.now())
            .toLocaleString('tr-TR');

        const rowsHtml = isHistory
            ? (historySession!.items || []).map((item, idx) => `
                <tr>
                  <td>${idx + 1}</td>
                  <td>${escapeHtml(item.productName)}</td>
                  <td>${escapeHtml(item.barcode || '-')}</td>
                  <td style="text-align:right">${item.systemQuantity}</td>
                  <td style="text-align:right">${item.countedQuantity}</td>
                  <td style="text-align:right;font-weight:700">${item.differenceQuantity > 0 ? '+' : ''}${item.differenceQuantity}</td>
                  <td>-</td>
                </tr>`).join('')
            : this.rows().map((row, idx) => {
                const ev = this.getEval(row);
                const sysCell = this.blindCountMode() ? '—' : String(row.systemQty);
                const cntCell = ev.effectiveCountedQty !== null ? String(ev.effectiveCountedQty) : '___';
                const diffCell = this.blindCountMode() || ev.effectiveCountedQty === null
                    ? '—'
                    : `${ev.diffQty > 0 ? '+' : ''}${ev.diffQty} (${this.formatSignedTry(ev.diffValueTry, 0)})`;
                const reasonCell = row.reasonCode !== 'none' ? this.getReasonLabel(row.reasonCode) : (row.rowNote || '-');
                return `
                <tr>
                  <td>${idx + 1}</td>
                  <td>${escapeHtml(row.productName)} <small>[${row.abcClass}]</small></td>
                  <td>${escapeHtml(row.barcode)}</td>
                  <td style="text-align:right">${sysCell}</td>
                  <td style="text-align:right">${cntCell}</td>
                  <td style="text-align:right;font-weight:700">${escapeHtml(diffCell)}</td>
                  <td>${escapeHtml(reasonCell)}</td>
                </tr>`;
            }).join('');

        const win = window.open('', '_blank', 'width=960,height=720');
        if (!win) {
            this.toastService.error('Yazdırma Engellendi', 'Tarayıcı açılır pencereyi engelledi. Lütfen izin verin.');
            return;
        }

        win.document.write(`<!doctype html>
<html lang="tr">
<head>
  <meta charset="utf-8" />
  <title>Multifo Stok Sayım Tutanağı — ${escapeHtml(refNo)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #111827; padding: 28px; }
    h1 { margin: 0 0 4px; font-size: 20px; }
    .meta { display: flex; justify-content: space-between; margin-bottom: 18px; font-size: 13px; color: #374151; border-bottom: 2px solid #111827; padding-bottom: 10px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border: 1px solid #d1d5db; padding: 7px 8px; text-align: left; }
    th { background: #f3f4f6; font-weight: 700; }
    .sign-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; margin-top: 42px; font-size: 12px; }
    .sign-box { border-top: 1px solid #111827; padding-top: 8px; text-align: center; }
    @media print { button { display: none; } }
  </style>
</head>
<body>
  <div class="meta">
    <div>
      <h1>FİZİKSEL STOK SAYIM TUTANAĞI</h1>
      <div><strong>Referans:</strong> ${escapeHtml(refNo)} · <strong>Depo:</strong> ${escapeHtml(whName)} · <strong>Lokasyon:</strong> ${escapeHtml(loc)}</div>
    </div>
    <div style="text-align:right">
      <div><strong>Tarih:</strong> ${escapeHtml(dateStr)}</div>
      <div><strong>Mod:</strong> ${this.blindCountMode() && !isHistory ? 'Kör Sayım Formu' : 'Fark & Mutabakat Tutanağı'}</div>
    </div>
  </div>
  <table>
    <thead>
      <tr>
        <th>#</th>
        <th>Ürün Adı</th>
        <th>Barkod</th>
        <th style="text-align:right">Sistem</th>
        <th style="text-align:right">Sayılan</th>
        <th style="text-align:right">Fark</th>
        <th>Fark Nedeni / Not</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <div class="sign-grid">
    <div class="sign-box"><strong>Sayımı Yapan Personel</strong><br/>Ad Soyad / İmza</div>
    <div class="sign-box"><strong>Kontrol / 2. Sayım Sorumlusu</strong><br/>Ad Soyad / İmza</div>
    <div class="sign-box"><strong>Depo / Muhasebe Onayı</strong><br/>Ad Soyad / İmza</div>
  </div>
  <script>window.onload = () => window.print();</script>
</body>
</html>`);
        win.document.close();
    }

    private handleDetectedBarcode(barcode: string, explicitMultiplier: number | null = null): void {
        const now = Date.now();
        if (this.lastDetectedCode === barcode && now - this.lastDetectedAt < 350 && explicitMultiplier === null) {
            return;
        }
        this.lastDetectedCode = barcode;
        this.lastDetectedAt = now;

        const productId = this.barcodeToProductIdMap().get(barcode.trim().toLowerCase());
        const row = productId ? this.rows().find(item => item.productId === productId) : undefined;

        if (!row) {
            const qty = explicitMultiplier ?? this.quickScanQuantity();
            this.recordUnmatchedBarcode(barcode, qty);
            this.scannerStatus.set(`Tanımsız barkod: ${barcode}`);
            this.triggerFeedback(true);
            this.toastService.warning(
                'Tanımsız Barkod Yakalandı',
                `${barcode} bu depoda kayıtlı değil. "Tanımsız Barkodlar" listesine ayrıldı (stoğa hatalı kayıt engellendi).`
            );
            return;
        }

        const qtyToAdd = explicitMultiplier ?? this.quickScanQuantity();
        this.scannerStatus.set(`Okundu: ${barcode}`);
        if (this.quickScanEnabled() || explicitMultiplier !== null) {
            this.applyScanQuantity(row, qtyToAdd);
            return;
        }

        this.pendingRow.set(row);
        this.pendingBarcode.set(barcode);
        this.pendingQuantity.set(1);
        this.barcodeModalOpen.set(true);
    }

    private recordUnmatchedBarcode(barcode: string, qty: number): void {
        const nowIso = new Date().toISOString();
        this.unmatchedScans.update(list => {
            const existing = list.find(u => u.barcode.toLowerCase() === barcode.toLowerCase());
            if (existing) {
                return list.map(u =>
                    u.barcode.toLowerCase() === barcode.toLowerCase()
                        ? { ...u, qty: roundQty(u.qty + qty), scannedAtUtc: nowIso }
                        : u
                );
            }
            return [{ barcode, qty, scannedAtUtc: nowIso }, ...list];
        });
    }

    private applyScanQuantity(row: InventoryCountRow, qty: number, withFeedback = true): void {
        const cleanQty = sanitizeCountQty(qty);
        if (!cleanQty || cleanQty <= 0) return;

        let previousQty: number | null = null;
        let afterQty = cleanQty;
        const nowIso = new Date().toISOString();

        this.rows.update(list =>
            list.map(item => {
                if (item.productId !== row.productId) return item;
                previousQty = item.countedQty;
                afterQty = roundQty((item.countedQty ?? 0) + cleanQty);
                const nowMatches = roundQty(afterQty - item.systemQty) === 0;
                return {
                    ...item,
                    countedQty: afterQty,
                    recountCompleted: false,
                    recountRequested: nowMatches ? false : item.recountRequested,
                    reasonCode: nowMatches ? 'none' : item.reasonCode,
                    lastUpdatedAtUtc: nowIso
                };
            })
        );

        const entry: ScanUndoEntry = {
            id: `${Date.now()}-${Math.random().toString(16).slice(2, 7)}`,
            productId: row.productId,
            productName: row.productName,
            barcode: row.barcode,
            addedQty: cleanQty,
            previousQty,
            afterQty,
            scannedAtUtc: nowIso
        };

        this.scanHistory.update(list => [entry, ...list].slice(0, 12));
        this.lastScanLabel.set(`${row.productName} (+${cleanQty})`);
        this.scannerStatus.set(`Sayıma eklendi: +${cleanQty}`);
        this.jumpToProductPage(row.productId);
        this.highlightRow(row.productId);
        if (withFeedback) {
            this.triggerFeedback(false);
        }
    }

    private jumpToProductPage(productId: string): void {
        const idx = this.filteredRows().findIndex(r => r.productId === productId);
        if (idx >= 0) {
            const targetPage = Math.floor(idx / this.pageSize()) + 1;
            if (targetPage !== this.safeCurrentPage()) {
                this.currentPage.set(targetPage);
            }
        }
    }

    private highlightRow(productId: string): void {
        this.lastHighlightedProductId.set(productId);
        if (this.highlightTimer) clearTimeout(this.highlightTimer);
        this.highlightTimer = setTimeout(() => {
            this.lastHighlightedProductId.set('');
        }, 2200);
    }

    private focusBarcodeInput(): void {
        if (this.focusTimer) clearTimeout(this.focusTimer);
        this.focusTimer = setTimeout(() => {
            if (!this.isDestroyed) {
                this.barcodeInput?.nativeElement?.focus();
            }
        }, 0);
    }

    private triggerFeedback(isWarning: boolean): void {
        if (!this.scanFeedbackEnabled()) return;

        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            navigator.vibrate(isWarning ? [80, 50, 80] : 50);
        }

        try {
            const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
            if (!AudioCtx) return;
            this.audioContext ??= new AudioCtx();
            if (this.audioContext.state === 'suspended') {
                void this.audioContext.resume();
            }
            const oscillator = this.audioContext.createOscillator();
            const gainNode = this.audioContext.createGain();
            oscillator.type = isWarning ? 'sawtooth' : 'sine';
            oscillator.frequency.value = isWarning ? 320 : 880;
            gainNode.gain.value = 0.03;
            oscillator.connect(gainNode);
            gainNode.connect(this.audioContext.destination);
            oscillator.start();
            oscillator.stop(this.audioContext.currentTime + (isWarning ? 0.16 : 0.08));
        } catch {
            // AudioContext blocked before user gesture
        }
    }

    private loadBalancesForSession(
        session: InventoryCountSessionDetail,
        preservedWork?: ReadonlyMap<string, InventoryCountRow>
    ): void {
        const load = ++this.balanceLoad;
        this.suppressDraftWrite = true;
        this.rows.set([]);
        this.isLoadingBalances.set(true);
        this.stockService.getBalances(session.warehouseId).subscribe({
            next: balances => {
                if (this.isDestroyed || load !== this.balanceLoad) return;
                const mapped = this.buildRowsFromBalances(balances);
                const byProductId = new Map(mapped.map(row => [row.productId, row] as const));

                // Restore any counts user entered right before clicking "Oturum Aç"
                if (preservedWork?.size) {
                    preservedWork.forEach((saved, pid) => {
                        const target = byProductId.get(pid);
                        if (target) {
                            target.countedQty = saved.countedQty;
                            target.recountQty = saved.recountQty;
                            target.recountRequested = saved.recountRequested;
                            target.recountCompleted = saved.recountCompleted;
                            target.reasonCode = saved.reasonCode;
                            target.rowNote = saved.rowNote;
                            target.binLocation = saved.binLocation;
                        }
                    });
                }

                // Overlay server-recorded session items
                session.items.forEach(item => {
                    const existing = byProductId.get(item.productId);
                    if (existing) {
                        existing.countedQty = item.countedQuantity;
                        existing.systemQty = item.systemQuantity;
                        existing.barcode = item.barcode || existing.barcode;
                        existing.unit = item.unit || existing.unit;
                        existing.binLocation = item.locationCode || existing.binLocation;
                    } else {
                        mapped.unshift({
                            productId: item.productId,
                            productName: item.productName,
                            barcode: item.barcode || '-',
                            unit: item.unit,
                            warehouseName: session.warehouseName,
                            systemQty: item.systemQuantity,
                            liveSystemQty: item.systemQuantity,
                            unitCost: 0,
                            countedQty: item.countedQuantity,
                            recountQty: null,
                            recountRequested: false,
                            recountCompleted: false,
                            reasonCode: 'none',
                            rowNote: '',
                            binLocation: item.locationCode || session.locationCode || '-',
                            abcClass: 'C'
                        });
                    }
                });

                this.snapshotTakenAtUtc.set(session.startedAtUtc || new Date().toISOString());
                this.rows.set(mapped);
                this.isLoadingBalances.set(false);
                this.suppressDraftWrite = false;
            },
            error: () => {
                if (this.isDestroyed || load !== this.balanceLoad) return;
                this.toastService.error('Hata', 'Sayım oturumu bakiyeleri yüklenemedi.');
                this.isLoadingBalances.set(false);
                this.suppressDraftWrite = false;
            }
        });
    }

    private buildRowsFromBalances(balances: StockBalance[]): InventoryCountRow[] {
        const base = balances.map((b, idx) => {
            const unitCost = b.balance > 0 && b.totalValue > 0
                ? Math.round((b.totalValue / b.balance) * 100) / 100
                : 0;
            const corridor = String.fromCharCode(65 + (idx % 4));
            const shelf = String(Math.floor(idx / 4) + 1).padStart(2, '0');
            return {
                productId: b.productId,
                productName: b.productName || b.productId,
                barcode: b.barcode || '-',
                unit: b.unit || 'Adet',
                warehouseName: b.warehouseName || this.selectedWarehouseName() || '-',
                systemQty: b.balance,
                liveSystemQty: b.balance,
                unitCost,
                countedQty: null,
                recountQty: null,
                recountRequested: false,
                recountCompleted: false,
                reasonCode: 'none' as VarianceReasonCode,
                rowNote: '',
                binLocation: `${corridor}-${shelf}`,
                abcClass: 'C' as 'A' | 'B' | 'C'
            };
        });

        const abcMap = classifyRowsAbc(base);
        return base.map(r => ({ ...r, abcClass: abcMap.get(r.productId) ?? 'C' }));
    }

    private applyDraftToRows(rows: InventoryCountRow[], draft: StoredDraftPayload): void {
        const map = new Map(draft.rows.map(d => [d.productId, d] as const));
        for (const r of rows) {
            const saved = map.get(r.productId);
            if (!saved) continue;
            r.systemQty = saved.systemQty;
            r.countedQty = saved.countedQty;
            r.recountQty = saved.recountQty;
            r.recountRequested = saved.recountRequested;
            r.recountCompleted = saved.recountCompleted;
            r.reasonCode = saved.reasonCode || 'none';
            r.rowNote = saved.rowNote || '';
            if (saved.binLocation) r.binLocation = saved.binLocation;
        }
        if (draft.referenceNo) this.referenceNo.set(draft.referenceNo);
        if (draft.locationCode) this.locationCode.set(draft.locationCode);
        if (draft.notes) this.notes.set(draft.notes);
        this.blindCountMode.set(!!draft.blindCountMode);
        if (draft.scopeMode) this.scopeMode.set(draft.scopeMode);
        this.unmatchedScans.set(draft.unmatchedScans || []);
    }

    private scheduleDraftPersist(whId: string, payload: StoredDraftPayload | null): void {
        this.pendingDraftWrite = { whId, payload };
        if (this.draftSaveTimer) clearTimeout(this.draftSaveTimer);
        this.draftSaveTimer = setTimeout(() => {
            this.flushPendingDraft();
        }, 400);
    }

    private flushPendingDraft(): void {
        if (this.draftSaveTimer) {
            clearTimeout(this.draftSaveTimer);
            this.draftSaveTimer = null;
        }
        const pending = this.pendingDraftWrite;
        if (!pending) return;
        this.pendingDraftWrite = null;

        if (pending.payload) {
            this.writeDraft(pending.whId, pending.payload);
        } else {
            this.removeDraft(pending.whId);
        }
    }

    private clearDraftNow(whId: string): void {
        this.pendingDraftWrite = null;
        if (this.draftSaveTimer) {
            clearTimeout(this.draftSaveTimer);
            this.draftSaveTimer = null;
        }
        this.removeDraft(whId);
    }

    private readDraft(whId: string): StoredDraftPayload | null {
        if (typeof localStorage === 'undefined' || !whId || !this.draftScope) return null;
        try {
            const raw = localStorage.getItem(`${DRAFT_STORAGE_PREFIX}${this.draftScope}${whId}`);
            return raw ? JSON.parse(raw) as StoredDraftPayload : null;
        } catch {
            return null;
        }
    }

    private writeDraft(whId: string, payload: StoredDraftPayload): void {
        if (typeof localStorage === 'undefined' || !whId || !this.draftScope) return;
        try {
            localStorage.setItem(`${DRAFT_STORAGE_PREFIX}${this.draftScope}${whId}`, JSON.stringify(payload));
            this.lastDraftSavedAtUtc.set(payload.savedAtUtc);
        } catch {
            // storage quota exceeded
        }
    }

    private removeDraft(whId: string): void {
        if (typeof localStorage === 'undefined' || !whId || !this.draftScope) return;
        try {
            localStorage.removeItem(`${DRAFT_STORAGE_PREFIX}${this.draftScope}${whId}`);
            this.lastDraftSavedAtUtc.set(null);
        } catch {
            // ignore
        }
    }

    private readStoredPolicy(): CountTolerancePolicy {
        if (typeof localStorage === 'undefined') return { ...DEFAULT_TOLERANCE_POLICY };
        try {
            const raw = localStorage.getItem(POLICY_STORAGE_KEY);
            if (raw) return { ...DEFAULT_TOLERANCE_POLICY, ...JSON.parse(raw) };
        } catch {
            // ignore
        }
        return { ...DEFAULT_TOLERANCE_POLICY };
    }

    private writeStoredPolicy(policy: CountTolerancePolicy): void {
        if (typeof localStorage === 'undefined') return;
        try {
            localStorage.setItem(POLICY_STORAGE_KEY, JSON.stringify(policy));
        } catch {
            // ignore
        }
    }

    private generateDefaultReference(): string {
        return `SAYIM-${new Date().toISOString().slice(0, 10)}`;
    }

    private downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number | null | undefined>>): void {
        const csv = buildSafeCsv(headers, rows);
        const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
    }
}
