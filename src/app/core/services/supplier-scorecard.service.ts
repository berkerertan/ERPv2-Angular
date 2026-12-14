import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { SupplierScore } from '../models/supplier-scorecard.model';

const SEED_SCORES: SupplierScore[] = [
    { id: 'sc-1', supplierName: 'Özdemir Hırdavat Tedarik', category: 'Hırdavat & Kablo', onTimeRatePct: 96, qualityPassPct: 99, priceIndex: 94, avgLeadTimeDays: 2, annualVolume: 840000, overallScore: 96, grade: 'A+' },
    { id: 'sc-2', supplierName: 'Aydınlatma Dünyası A.Ş.', category: 'LED & Elektrik', onTimeRatePct: 91, qualityPassPct: 97, priceIndex: 98, avgLeadTimeDays: 3, annualVolume: 620000, overallScore: 91, grade: 'A' },
    { id: 'sc-3', supplierName: 'Polimer Boya Kimya', category: 'Boya & Kimya', onTimeRatePct: 82, qualityPassPct: 94, priceIndex: 102, avgLeadTimeDays: 5, annualVolume: 510000, overallScore: 83, grade: 'B' },
    { id: 'sc-4', supplierName: 'Global Ambalaj Sanayi', category: 'Koli & Palet', onTimeRatePct: 71, qualityPassPct: 88, priceIndex: 105, avgLeadTimeDays: 7, annualVolume: 195000, overallScore: 73, grade: 'C' }
];

@Injectable({ providedIn: 'root' })
export class SupplierScorecardService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/suppliers/scorecard`;

    getAll(): Observable<SupplierScore[]> {
        return this.http.get<SupplierScore[]>(this.apiUrl).pipe(catchError(() => of([...SEED_SCORES])));
    }
}
