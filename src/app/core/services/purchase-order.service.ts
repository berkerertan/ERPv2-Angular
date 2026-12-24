import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
    PurchaseOrder,
    PurchaseReceiptProgress,
    PurchaseReceiptRequest,
    CreatePurchaseOrderRequest,
    UpdatePurchaseOrderRequest,
    PurchaseRecommendationHistoryDetail,
    PurchaseRecommendationHistoryListItem,
    PurchaseRecommendationResponse,
    UninvoicedReceiptOrder
} from '../models/purchase-order.model';

@Injectable({ providedIn: 'root' })
export class PurchaseOrderService {
    private readonly apiUrl = `${environment.apiUrl}/api/purchase-orders`;

    constructor(private http: HttpClient) { }

    getAll(): Observable<PurchaseOrder[]> {
        return this.http.get<PurchaseOrder[]>(this.apiUrl);
    }

    getUninvoicedReceipts(warehouseId?: string, supplierId?: string): Observable<UninvoicedReceiptOrder[]> {
        let params = new HttpParams();
        if (warehouseId) params = params.set('warehouseId', warehouseId);
        if (supplierId) params = params.set('supplierId', supplierId);
        return this.http.get<UninvoicedReceiptOrder[]>(`${this.apiUrl}/uninvoiced-receipts`, { params });
    }

    getById(id: string): Observable<PurchaseOrder> {
        return this.http.get<PurchaseOrder>(`${this.apiUrl}/${id}`);
    }

    findByNumber(orderNo: string): Observable<Pick<PurchaseOrder, 'id' | 'supplierCariAccountId' | 'warehouseId'>> {
        return this.http.get<Pick<PurchaseOrder, 'id' | 'supplierCariAccountId' | 'warehouseId'>>(
            `${this.apiUrl}/by-number`, { params: { orderNo } });
    }

    getRecommendations(params: {
        warehouseId: string;
        supplierCariAccountId?: string;
        analysisDays?: number;
        coverageDays?: number;
        maxItems?: number;
        criticalOnly?: boolean;
    }): Observable<PurchaseRecommendationResponse> {
        let query = new HttpParams().set('warehouseId', params.warehouseId);
        if (params.supplierCariAccountId) query = query.set('supplierCariAccountId', params.supplierCariAccountId);
        if (params.analysisDays) query = query.set('analysisDays', params.analysisDays.toString());
        if (params.coverageDays) query = query.set('coverageDays', params.coverageDays.toString());
        if (params.maxItems) query = query.set('maxItems', params.maxItems.toString());
        if (params.criticalOnly !== undefined) query = query.set('criticalOnly', params.criticalOnly.toString());
        return this.http.get<PurchaseRecommendationResponse>(`${this.apiUrl}/recommendations`, { params: query });
    }

    getRecommendationHistory(take = 12): Observable<PurchaseRecommendationHistoryListItem[]> {
        const params = new HttpParams().set('take', take.toString());
        return this.http.get<PurchaseRecommendationHistoryListItem[]>(`${this.apiUrl}/recommendations/history`, { params });
    }

    getRecommendationHistoryById(id: string): Observable<PurchaseRecommendationHistoryDetail> {
        return this.http.get<PurchaseRecommendationHistoryDetail>(`${this.apiUrl}/recommendations/history/${id}`);
    }

    create(order: CreatePurchaseOrderRequest): Observable<string> {
        return this.http.post<string>(this.apiUrl, order);
    }

    update(id: string, order: UpdatePurchaseOrderRequest): Observable<void> {
        return this.http.put<void>(`${this.apiUrl}/${id}`, order);
    }

    delete(id: string): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/${id}`);
    }

    approve(id: string, receiveSeparately = false): Observable<void> {
        return this.http.post<void>(`${this.apiUrl}/${id}/approve`, {},
            receiveSeparately ? { params: { receiveSeparately: true } } : {});
    }

    getReceiptProgress(id: string): Observable<PurchaseReceiptProgress> {
        return this.http.get<PurchaseReceiptProgress>(`${this.apiUrl}/${id}/receipts`);
    }

    createReceiptLot(warehouseId: string, productId: string, lotNo: string, expiryDate: string | null) {
        return this.http.post<string>(`${environment.apiUrl}/api/warehouses/${warehouseId}/locations/lots`,
            { productId, lotNo, expiryDate });
    }

    receive(id: string, request: PurchaseReceiptRequest): Observable<string> {
        return this.http.post<string>(`${this.apiUrl}/${id}/receipts`, request);
    }

    reverseReceipt(id: string, receiptId: string): Observable<void> {
        return this.http.post<void>(`${this.apiUrl}/${id}/receipts/${receiptId}/reverse`, {});
    }

    reject(id: string, reason: string): Observable<void> {
        return this.http.post<void>(`${this.apiUrl}/${id}/reject`, { reason });
    }
}
