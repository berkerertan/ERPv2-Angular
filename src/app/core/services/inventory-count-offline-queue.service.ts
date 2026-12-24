import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApplyInventoryCountRequest, ApplyInventoryCountResponse, QueuedInventoryCountRequest } from '../models/stock-movement.model';
import { AuthService } from './auth.service';
import { StockMovementService } from './stock-movement.service';

@Injectable({ providedIn: 'root' })
export class InventoryCountOfflineQueueService {
    private readonly auth = inject(AuthService);
    private readonly stock = inject(StockMovementService);
    private readonly revision = signal(0);
    readonly storageScope = computed(() => {
        const user = this.auth.currentUser();
        return user?.tenantId && user.userName
            ? JSON.stringify([user.tenantId, user.userName]) + '.'
            : null;
    });
    private readonly scope = computed(() => {
        const owner = this.storageScope();
        return owner ? 'multifo.inventoryCountQueue.v2.' + owner : null;
    });

    readonly queuedItems = computed(() => {
        this.revision();
        const prefix = this.scope();
        if (!prefix) return [];
        const items: QueuedInventoryCountRequest[] = [];
        for (const key of Object.keys(localStorage)) {
            if (!key.startsWith(prefix)) continue;
            try {
                const item: QueuedInventoryCountRequest = JSON.parse(localStorage.getItem(key) ?? 'null');
                if (item?.queueId && key === prefix + item.queueId && item.clientRequestId &&
                    typeof item.queuedAtUtc === 'string' && Array.isArray(item.items)) {
                    items.push(item);
                }
            } catch {
                // A damaged entry must not prevent other counts from syncing.
            }
        }
        return items.sort((a, b) => a.queuedAtUtc.localeCompare(b.queuedAtUtc));
    });
    readonly hasLegacyQueue = typeof localStorage !== 'undefined' && !!localStorage.getItem('multifo.inventoryCountQueue.v1');
    readonly syncedCount = signal(0);
    readonly isOnline = signal(typeof navigator === 'undefined' || navigator.onLine);
    readonly isSyncing = signal(false);
    readonly lastSyncSummary = signal('');
    readonly lastSyncAtUtc = signal<string | null>(null);

    constructor() {
        if (typeof window === 'undefined') return;
        const controller = new AbortController();
        inject(DestroyRef).onDestroy(() => controller.abort());
        const options = { signal: controller.signal };
        window.addEventListener('online', () => {
            this.isOnline.set(true);
            void this.syncPending();
        }, options);
        window.addEventListener('offline', () => this.isOnline.set(false), options);
        window.addEventListener('storage', event => {
            if (!event.key || event.key.startsWith('multifo.inventoryCountQueue.v2.')) {
                this.revision.update(value => value + 1);
            }
        }, options);
    }

    private enqueue(prefix: string, request: ApplyInventoryCountRequest, warehouseName?: string) {
        const queued: QueuedInventoryCountRequest = {
            ...request,
            queueId: this.generateId(),
            queuedAtUtc: new Date().toISOString(),
            warehouseName,
            syncAttempts: 0
        };
        // One key per count keeps concurrent additions independent of the sync batch.
        localStorage.setItem(prefix + queued.queueId, JSON.stringify(queued));
        this.revision.update(value => value + 1);
        return queued;
    }

    async syncPending(): Promise<{ synced: number; failed: number }> {
        const prefix = this.scope();
        if (!prefix || this.isSyncing() || !this.isOnline() || !this.queuedItems().length) {
            return { synced: 0, failed: this.queuedItems().length };
        }
        this.isSyncing.set(true);
        try {
            const send = () => this.sendPending(prefix);
            return navigator.locks ? await navigator.locks.request(prefix, send) : await send();
        } catch {
            this.lastSyncSummary.set('Sayım kuyruğuna erişilemedi. Tarayıcı depolama alanını kontrol edin.');
            return { synced: 0, failed: this.queuedItems().length };
        } finally {
            this.isSyncing.set(false);
        }
    }

    private async sendPending(prefix: string) {
        this.revision.update(value => value + 1);
        let synced = 0;
        const attemptedAt = new Date().toISOString();
        if (prefix !== this.scope()) return { synced, failed: 0 };
        for (const item of this.queuedItems()) {
            if (prefix !== this.scope() || !this.isOnline()) break;
            const key = prefix + item.queueId;
            if (!localStorage.getItem(key)) continue;
            try {
                await firstValueFrom(this.stock.applyInventoryCount(item));
                localStorage.removeItem(key);
                synced++;
            } catch (error: any) {
                if (localStorage.getItem(key)) {
                    localStorage.setItem(key, JSON.stringify({
                        ...item,
                        syncAttempts: (item.syncAttempts ?? 0) + 1,
                        lastSyncAttemptAtUtc: attemptedAt,
                        lastSyncError: error?.error?.detail || error?.error?.title || error?.message || 'Sayım gönderilemedi.'
                    }));
                }
            }
            this.revision.update(value => value + 1);
        }
        if (prefix !== this.scope()) return { synced: 0, failed: 0 };
        const failed = this.queuedItems().length;
        if (synced) this.syncedCount.update(value => value + synced);
        this.lastSyncAtUtc.set(attemptedAt);
        this.lastSyncSummary.set(`${synced} sayım gönderildi, ${failed} sayım bekliyor.`);
        return { synced, failed };
    }

    async submitOrQueue(request: ApplyInventoryCountRequest, warehouseName?: string): Promise<{
        mode: 'online' | 'queued';
        response?: ApplyInventoryCountResponse;
        queued?: QueuedInventoryCountRequest;
    }> {
        const prefix = this.scope();
        const normalized = { ...request, clientRequestId: request.clientRequestId || this.generateId() };
        if (this.isOnline()) {
            try {
                const response = await firstValueFrom(this.stock.applyInventoryCount(normalized));
                return { mode: 'online', response };
            } catch (error: any) {
                if (error?.status !== 0) throw error;
            }
        }
        if (!prefix) throw new Error('Çevrimdışı kayıt için firma ve kullanıcı bilgisi gerekli.');
        return { mode: 'queued', queued: this.enqueue(prefix, normalized, warehouseName) };
    }

    removeQueuedItem(queueId: string): void {
        const prefix = this.scope();
        if (!prefix || this.isSyncing()) return;
        localStorage.removeItem(prefix + queueId);
        this.revision.update(value => value + 1);
    }

    clearQueue(): void {
        for (const item of this.queuedItems()) this.removeQueuedItem(item.queueId);
    }

    private generateId(): string {
        return crypto.randomUUID?.() ?? `iq-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    }
}
