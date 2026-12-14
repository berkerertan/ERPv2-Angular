import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
    SalesOrder,
    CreateSalesOrderRequest,
    UpdateSalesOrderRequest
} from '../models/sales-order.model';

export interface ShipmentBalance {
    orderLineId: string;
    productId: string;
    ordered: number;
    shipped: number;
    remaining: number;
}

export interface ShipmentDocument {
    id: string;
    waybillNo: string;
    shipDateUtc: string;
    invoiceId: string | null;
    delivered: boolean;
    lines: {
        id: string;
        productId: string;
        quantity: number;
        returned: number;
        receipts: { returnId: string; quantity: number; invoiceId: string | null }[];
    }[];
}

@Injectable({ providedIn: 'root' })
export class SalesOrderService {
    private readonly apiUrl = `${environment.apiUrl}/api/sales-orders`;

    constructor(private http: HttpClient) { }

    shipmentBalances(id: string): Observable<ShipmentBalance[]> {
        return this.http.get<ShipmentBalance[]>(this.apiUrl + '/' + id + '/shipments');
    }

    shipmentDocuments(id: string): Observable<ShipmentDocument[]> {
        return this.http.get<ShipmentDocument[]>(this.apiUrl + '/' + id + '/shipments/documents');
    }

    deliverShipment(id: string): Observable<void> {
        return this.http.post<void>(environment.apiUrl + '/api/waybills/' + id + '/deliver', {});
    }

    receiveReturn(lineId: string, quantity: number, requestId: string): Observable<string> {
        return this.http.post<string>(environment.apiUrl + '/api/returns/from-shipment-line/' + lineId, { quantity, requestId });
    }

    dispatch(id: string, requestId: string, lines: { orderLineId: string; quantity: number }[]): Observable<string> {
        return this.http.post<string>(this.apiUrl + '/' + id + '/shipments', {requestId, lines});
    }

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

    /** Satış siparişini onayla — 204 No Content */
    approve(id: string): Observable<void> {
        return this.http.post<void>(`${this.apiUrl}/${id}/approve`, {});
    }

    reject(id: string, reason: string): Observable<void> {
        return this.http.post<void>(`${this.apiUrl}/${id}/reject`, { reason });
    }
}
