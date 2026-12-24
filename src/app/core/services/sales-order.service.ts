import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
    SalesOrder,
    CreateSalesOrderRequest,
    UpdateSalesOrderRequest
} from '../models/sales-order.model';

export interface PickSource {
    balanceId: string;
    productId: string;
    productName: string;
    locationCode: string;
    lotNo: string;
    expiryDate?: string;
    quantity: number;
    reserved?: number;
}

export interface ShipmentSource {
    movementId: string;
    lotNo?: string;
    locationCode?: string;
    expiryDate?: string;
    quantity: number;
}

export interface ShipmentLine {
    orderLineId: string;
    productId: string;
    unitPrice: number;
    ordered: number;
    shipped: number;
    remaining: number;
    sources: ShipmentSource[];
}

export interface ShipmentDocument {
    id: string;
    waybillNo: string;
    shipDateUtc: string;
    delivered: boolean;
    invoiceId?: string;
    lines: {
        id: string;
        productId: string;
        sourceMovementId?: string;
        quantity: number;
        returned: number;
    }[];
}

@Injectable({ providedIn: 'root' })
export class SalesOrderService {
    private readonly apiUrl = `${environment.apiUrl}/api/sales-orders`;

    constructor(private http: HttpClient) { }

    /** Satış siparişi listesi */
    getAll(): Observable<SalesOrder[]> {
        return this.http.get<SalesOrder[]>(this.apiUrl);
    }

    /** Satış siparişi detayı */
    getById(id: string): Observable<SalesOrder> {
        return this.http.get<SalesOrder>(`${this.apiUrl}/${id}`);
    }

    /** Yeni satış siparişi — 201 Created: uuid döner */
    create(order: CreateSalesOrderRequest): Observable<string> {
        return this.http.post<string>(this.apiUrl, order);
    }

    /** Satış siparişi güncelle — 204 No Content */
    update(id: string, order: UpdateSalesOrderRequest): Observable<void> {
        return this.http.put<void>(`${this.apiUrl}/${id}`, order);
    }

    /** Satış siparişi sil — 204 No Content */
    delete(id: string): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/${id}`);
    }

    getPicking(id: string): Observable<PickSource[]> {
        return this.http.get<PickSource[]>(this.apiUrl + '/' + id + '/picking');
    }

    shipmentLines(id: string): Observable<ShipmentLine[]> {
        return this.http.get<ShipmentLine[]>(`${this.apiUrl}/${id}/shipments`);
    }

    shipmentDocuments(id: string): Observable<ShipmentDocument[]> {
        return this.http.get<ShipmentDocument[]>(`${this.apiUrl}/${id}/shipments/documents`);
    }

    ship(id: string, requestId: string, lines: { orderLineId: string; sourceMovementId?: string; quantity: number }[]) {
        return this.http.post<string>(`${this.apiUrl}/${id}/shipments`, { requestId, lines });
    }

    deliver(id: string) {
        return this.http.post<void>(`${environment.apiUrl}/api/waybills/${id}/deliver`, {});
    }

    receiveReturn(lineId: string, requestId: string, quantity: number) {
        return this.http.post<string>(`${environment.apiUrl}/api/returns/from-shipment-line/${lineId}`, { requestId, quantity });
    }

    reserveLots(id: string, picks: { balanceId: string; quantity: number }[]): Observable<void> {
        return this.http.put<void>(this.apiUrl + '/' + id + '/lot-reservation', picks);
    }

    approveWithPicks(id: string, picks: { balanceId: string; quantity: number }[]): Observable<void> {
        return this.http.post<void>(this.apiUrl + '/' + id + '/approve-with-picks', picks);
    }

    reserve(id: string): Observable<void> {
        return this.http.put<void>(this.apiUrl + '/' + id + '/reservation', {});
    }

    releaseReservation(id: string): Observable<void> {
        return this.http.delete<void>(this.apiUrl + '/' + id + '/reservation');
    }

    /** Satış siparişini onayla — 204 No Content */
    approve(id: string): Observable<void> {
        return this.http.post<void>(`${this.apiUrl}/${id}/approve`, {});
    }

    reject(id: string, reason: string): Observable<void> {
        return this.http.post<void>(`${this.apiUrl}/${id}/reject`, { reason });
    }
}
