import { signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth.service';
import { InventoryCountOfflineQueueService } from './inventory-count-offline-queue.service';

describe('InventoryCountOfflineQueueService', () => {
    const user = signal({ tenantId: 'a', userName: 'operator' });
    const request = { warehouseId: 'main', items: [{ productId: 'p', countedQuantity: 4, expectedQuantity: 3 }] };
    const path = '/api/stock-movements/inventory-count';
    let queue: InventoryCountOfflineQueueService;
    let http: HttpTestingController;

    beforeEach(() => {
        localStorage.clear();
        user.set({ tenantId: 'a', userName: 'operator' });
        TestBed.configureTestingModule({
            providers: [provideHttpClient(), provideHttpClientTesting(), { provide: AuthService, useValue: { currentUser: user } }]
        });
        queue = TestBed.inject(InventoryCountOfflineQueueService);
        http = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
        http.verify();
        localStorage.clear();
    });

    it('retains the original request ID after a lost response and preserves a count added during sync', async () => {
        const submission = queue.submitOrQueue(request);
        const original = http.expectOne(path);
        original.error(new ProgressEvent('error'));
        const { queued } = await submission;
        expect(queued?.clientRequestId).toBe(original.request.body.clientRequestId);
        const sync = queue.syncPending();
        const retry = http.expectOne(path);
        expect(retry.request.body.clientRequestId).toBe(original.request.body.clientRequestId);
        queue.isOnline.set(false);
        const next = await queue.submitOrQueue({ ...request, referenceNo: 'second' });
        retry.flush({});
        expect(await sync).toEqual({ synced: 1, failed: 1 });
        expect(queue.queuedItems()).toEqual([next.queued]);
    });

    it('isolates owners and stops a batch when the active account changes', async () => {
        queue.isOnline.set(false);
        await queue.submitOrQueue(request);
        await queue.submitOrQueue(request);
        queue.isOnline.set(true);
        const sync = queue.syncPending();
        const first = http.expectOne(path);
        user.set({ tenantId: 'b', userName: 'operator' });
        first.flush({});
        await sync;
        expect(queue.queuedItems()).toEqual([]);
        user.set({ tenantId: 'a', userName: 'other' });
        expect(queue.queuedItems()).toEqual([]);
        user.set({ tenantId: 'a', userName: 'operator' });
        expect(queue.queuedItems()).toHaveLength(1);
    });

    it('retains a rejected count and its reason and skips unowned legacy records', async () => {
        localStorage.setItem('multifo.inventoryCountQueue.v1', JSON.stringify([request]));
        queue.isOnline.set(false);
        await queue.submitOrQueue(request);
        queue.isOnline.set(true);
        const sync = queue.syncPending();
        http.expectOne(path).flush({ detail: 'Stok değişti' }, { status: 409, statusText: 'Conflict' });
        expect(await sync).toEqual({ synced: 0, failed: 1 });
        expect(queue.queuedItems()[0].lastSyncError).toBe('Stok değişti');
        expect(queue.queuedItems()[0].syncAttempts).toBe(1);
    });
});
