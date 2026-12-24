import { Component, inject, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { forkJoin, Observable, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Warehouse } from '../../core/models/warehouse.model';
import { ProductSuggestionDto } from '../../core/models/product.model';
import { ProductService } from '../../core/services/product.service';

interface Location { id: string; code: string; name: string; isActive: boolean; }
interface Lot { id: string; productId: string; lotNo: string; expiryDate?: string; }
interface Balance { id: string; locationId: string; locationCode: string; lotId: string; lotNo: string; productName: string; expiryDate?: string; quantity: number; }
interface Issue { id: string; locationCode: string; lotNo: string; movementDateUtc: string; referenceNo?: string; quantity: number; }

@Component({
    selector: 'app-warehouse-lots',
    standalone: true,
    imports: [CommonModule, FormsModule],
    templateUrl: './warehouse-lots.component.html',
    styleUrls: ['../../shared/styles/crud-page.css']
})
export class WarehouseLotsComponent {
    private readonly http = inject(HttpClient);
    private readonly products = inject(ProductService);
    readonly warehouses = input.required<Warehouse[]>();
    readonly issued = output<void>();
    readonly busy = signal(false);
    readonly error = signal('');
    readonly locations = signal<Location[]>([]);
    readonly lots = signal<Lot[]>([]);
    readonly balances = signal<Balance[]>([]);
    readonly issues = signal<Issue[]>([]);
    readonly suggestions = signal<ProductSuggestionDto[]>([]);
    warehouseId = '';
    query = '';
    productId = '';
    code = '';
    name = '';
    lotNo = '';
    expiryDate = '';
    manufactureDate = '';
    lotId = '';
    source = '';
    target = '';
    quantity = 0;
    reference = '';

    private get url(): string {
        return environment.apiUrl + '/api/warehouses/' + this.warehouseId + '/locations';
    }

    selectWarehouse(id: string): void {
        this.warehouseId = id;
        this.locations.set([]);
        this.balances.set([]);
        this.issues.set([]);
        this.lots.set([]);
        this.source = this.target = this.lotId = '';
        if (id) this.refresh();
    }

    refresh(): void {
        this.run(forkJoin({
            locations: this.http.get<Location[]>(this.url),
            balances: this.http.get<Balance[]>(this.url + '/balances'),
            issues: this.http.get<Issue[]>(this.url + '/issues'),
            lots: this.productId ? this.http.get<Lot[]>(this.url + '/lots', { params: { productId: this.productId } }) : of([])
        }), data => {
            this.locations.set(data.locations.filter(x => x.isActive));
            this.balances.set(data.balances);
            this.issues.set(data.issues);
            this.lots.set(data.lots);
        });
    }

    search(): void {
        if (!this.query.trim()) return;
        this.run(this.products.suggest(this.query.trim()), rows => {
            this.suggestions.set(rows);
            this.productId = this.lotId = '';
            this.lots.set([]);
        });
    }

    selectProduct(id: string): void {
        this.productId = id;
        this.lotId = '';
        this.refresh();
    }

    createLocation(): void {
        this.run(this.http.post(this.url, { code: this.code, name: this.name }), () => {
            this.code = this.name = '';
            this.refresh();
        });
    }

    createLot(): void {
        this.run(this.http.post<string>(this.url + '/lots', {
            productId: this.productId, lotNo: this.lotNo, manufactureDate: this.manufactureDate || null,
            expiryDate: this.expiryDate || null
        }), id => {
            this.lotId = id;
            this.lotNo = this.expiryDate = this.manufactureDate = '';
            this.refresh();
        });
    }

    move(issue: boolean): void {
        const data = { lotId: this.lotId, quantity: this.quantity };
        const request = issue
            ? this.http.post(this.url + '/issues', { ...data, locationId: this.source, referenceNo: this.reference })
            : this.http.post(this.url + '/placements', { ...data, sourceLocationId: this.source || null, targetLocationId: this.target || null });
        this.run(request, () => {
            this.quantity = 0;
            this.reference = '';
            if (issue) this.issued.emit();
            this.refresh();
        });
    }

    private run<T>(request: Observable<T>, success: (data: T) => void): void {
        if (this.busy()) return;
        this.busy.set(true);
        this.error.set('');
        request.subscribe({
            next: data => { this.busy.set(false); success(data); },
            error: err => {
                this.busy.set(false);
                this.error.set(typeof err.error === 'string' ? err.error : err.error?.detail || 'İşlem tamamlanamadı.');
            }
        });
    }
}
