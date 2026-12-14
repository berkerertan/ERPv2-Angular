import { computed, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApplyInventoryCountRequest, ApplyInventoryCountResponse, QueuedInventoryCountRequest } from '../models/stock-movement.model';
import { StockMovementService } from './stock-movement.service';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class InventoryCountOfflineQueueService {
    private readonly queueRevision = signal(0);
    private readonly storageKey = computed(() => {
        const user = this.auth.currentUser();
        return user?.tenantId && user.userName
            ? 'stoknet.inventoryCountQueue.v2.' + JSON.stringify([user.tenantId, user.userName])
            : null;
    });
    readonly queuedItems = computed(() => {
        this.queueRevision();
        const key = this.storageKey();
        return key ? this.readQueue(key) : [];
    });
    readonly isOnline = signal(typeof navigator === 'undefined' ? true : navigator.onLine);
    readonly isSyncing = signal(false);
    readonly lastSyncSummary = signal('');
    readonly lastSyncAtUtc = signal<string | null>(null);

    constructor(private stockMovementService: StockMovementService, private auth: AuthService) {
        if (typeof window !== 'undefined') {
            window.addEventListener('online', () => {
                this.isOnline.set(true);
                void this.syncPending();
            });
            window.addEventListener('offline', () => this.isOnline.set(false));
            window.addEventListener('storage', event => {
                if (event.key === this.storageKey() || event.key === null) this.queueRevision.update(value => value + 1);
            });
        }
    }

    private enqueue(key: string, request: ApplyInventoryCountRequest, warehouseName?: string): QueuedInventoryCountRequest {
        const queued: QueuedInventoryCountRequest = {
            ...request,
            clientRequestId: request.clientRequestId || this.generateId(),
            queueId: this.generateId(),
            queuedAtUtc: new Date().toISOString(),
            warehouseName,
            syncAttempts: 0
        };

        this.writeQueue(key, [...this.readQueue(key), queued]);
        return queued;
    }

    async syncPending(): Promise<{ synced: number; failed: number }> {
        const key = this.storageKey();
        if (!key || this.isSyncing() || !this.isOnline()) {
            return { synced: 0, failed: this.queuedItems().length };
        }

        const current = this.readQueue(key);
        if (!current.length) {
            this.lastSyncSummary.set('');
            return { synced: 0, failed: 0 };
        }

        this.isSyncing.set(true);
        let synced = 0;
        const failed: QueuedInventoryCountRequest[] = [];
        const attemptedAt = new Date().toISOString();

        try {
            for (const item of current) {
                if (this.storageKey() !== key) break;
                if (!this.readQueue(key).some(pending => pending.queueId === item.queueId)) continue;
                let replacement: QueuedInventoryCountRequest[] = [];
                try {
                    await firstValueFrom(this.stockMovementService.applyInventoryCount(item));
                    synced++;
                } catch (error: any) {
                    const pending = {
                        ...item,
                        syncAttempts: (item.syncAttempts ?? 0) + 1,
                        lastSyncAttemptAtUtc: attemptedAt,
                        lastSyncError: this.resolveErrorMessage(error)
                    };
                    failed.push(pending);
                    replacement = [pending];
                }
                this.writeQueue(key, this.readQueue(key).flatMap(pending =>
                    pending.queueId === item.queueId ? replacement : [pending]
                ));
            }
        } catch {
            failed.push(...this.readQueue(key).filter(item => !failed.some(entry => entry.queueId === item.queueId)));
        } finally {
            this.isSyncing.set(false);
        }

        if (this.storageKey() !== key) return { synced: 0, failed: 0 };
        this.lastSyncAtUtc.set(attemptedAt);
        this.lastSyncSummary.set(
            synced > 0
                ? `${synced} offline sayim senkronlandi${failed.length ? `, ${failed.length} kuyrukta kaldi` : ''}.`
                : failed.length
                    ? 'Offline kuyruk senkronlanamadi.'
                    : ''
        );
        return { synced, failed: failed.length };
    }

    async submitOrQueue(request: ApplyInventoryCountRequest, warehouseName?: string): Promise<{
        mode: 'online' | 'queued';
        response?: ApplyInventoryCountResponse;
        queued?: QueuedInventoryCountRequest;
    }> {
        const key = this.storageKey();
        const normalizedRequest: ApplyInventoryCountRequest = {
            ...request,
            clientRequestId: request.clientRequestId || this.generateId()
        };

        if (!this.isOnline()) {
            if (!key) throw new Error('Çevrimdışı kayıt için firma oturumu gerekir.');
            return { mode: 'queued', queued: this.enqueue(key, normalizedRequest, warehouseName) };
        }

        try {
            const response = await firstValueFrom(this.stockMovementService.applyInventoryCount(normalizedRequest));
            return { mode: 'online', response };
        } catch (error: any) {
            if (error?.status === 0 && key) {
                return { mode: 'queued', queued: this.enqueue(key, normalizedRequest, warehouseName) };
            }
            throw error;
        }
    }

    private readQueue(key: string): QueuedInventoryCountRequest[] {
        if (typeof localStorage === 'undefined') {
            return [];
        }

        try {
            const raw = localStorage.getItem(key);
            const items = raw ? JSON.parse(raw) : [];
            return Array.isArray(items) ? items : [];
        } catch {
            return [];
        }
    }

    private writeQueue(key: string, items: QueuedInventoryCountRequest[]): void {
        localStorage.setItem(key, JSON.stringify(items));
        this.queueRevision.update(value => value + 1);
    }

    removeQueuedItem(queueId: string): void {
        const key = this.storageKey();
        if (key) this.writeQueue(key, this.readQueue(key).filter(item => item.queueId !== queueId));
    }

    clearQueue(): void {
        const key = this.storageKey();
        if (key) this.writeQueue(key, []);
    }

    private resolveErrorMessage(error: any): string {
        return error?.error?.detail
            || error?.error?.title
            || error?.message
            || 'Senkron sirasinda hata olustu.';
    }

    private generateId(): string {
        if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
            return crypto.randomUUID();
        }

        return `iq-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    }
}
