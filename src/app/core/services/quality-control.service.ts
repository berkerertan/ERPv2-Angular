import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export type QcVerdict = 'Pending' | 'Accepted' | 'Conditional' | 'Rejected';

export interface QualityInspection {
    id: string;
    qcNo: string;
    stage: 'Mal Kabul' | 'Üretim Çıkışı' | 'Sevkiyat Öncesi';
    lotOrOrderNo: string;
    productName: string;
    supplierOrLine: string;
    inspectedQty: number;
    defectiveQty: number;
    inspector: string;
    inspectionDate: string;
    verdict: QcVerdict;
    notes?: string;
}

const STORAGE_KEY = 'multifo_quality_control_v2';

const SEED_QC: QualityInspection[] = [
    {
        id: 'qc-1', qcNo: 'KK-2026-501', stage: 'Mal Kabul', lotOrOrderNo: 'LOT-2612-A', productName: 'LED Projektör 100W IP66',
        supplierOrLine: 'IşıkTek Elektronik', inspectedQty: 50, defectiveQty: 1, inspector: 'Emre Yılmaz', inspectionDate: '2026-12-15', verdict: 'Accepted', notes: 'IP66 su sızdırmazlık testi geçti'
    },
    {
        id: 'qc-2', qcNo: 'KK-2026-502', stage: 'Üretim Çıkışı', lotOrOrderNo: 'IE-2026-089', productName: 'Endüstriyel Dağıtım Panosu 12 Modül',
        supplierOrLine: 'Üretim Hattı A', inspectedQty: 25, defectiveQty: 2, inspector: 'Emre Yılmaz', inspectionDate: '2026-12-15', verdict: 'Conditional', notes: '2 panoda boya rötuşu sonrası onay'
    },
    {
        id: 'qc-3', qcNo: 'KK-2026-503', stage: 'Mal Kabul', lotOrOrderNo: 'IRS-2026-912', productName: '3x2.5 NYM Antigron Kablo',
        supplierOrLine: 'Ege Kablo Sanayi', inspectedQty: 20, defectiveQty: 4, inspector: 'Seda Arslan', inspectionDate: '2026-12-14', verdict: 'Pending', notes: 'Dış kılıf kalınlığı tolerans sınırında'
    },
    {
        id: 'qc-4', qcNo: 'KK-2026-504', stage: 'Sevkiyat Öncesi', lotOrOrderNo: 'SS-2026-018', productName: 'Apple MacBook Pro M3 14" 512GB',
        supplierOrLine: 'Sevkiyat Hattı #1', inspectedQty: 12, defectiveQty: 0, inspector: 'Burak Karaca', inspectionDate: '2026-12-14', verdict: 'Accepted', notes: 'Seri numarası ve güvenlik mühürleri doğrulandı'
    },
    {
        id: 'qc-5', qcNo: 'KK-2026-505', stage: 'Üretim Çıkışı', lotOrOrderNo: 'IE-2026-0044', productName: 'AC Elektrikli Araç Şarj İstasyonu 22kW',
        supplierOrLine: 'Elektronik Test Odası', inspectedQty: 8, defectiveQty: 0, inspector: 'Burak Karaca', inspectionDate: '2026-12-13', verdict: 'Accepted', notes: '22kW yük testi ve kaçak akım koruması başarılı'
    },
    {
        id: 'qc-6', qcNo: 'KK-2026-506', stage: 'Mal Kabul', lotOrOrderNo: 'ITH-2026-041', productName: '18V Li-Ion Batarya Paketi 5.0Ah',
        supplierOrLine: 'Shenzhen PowerTools Co.', inspectedQty: 100, defectiveQty: 9, inspector: 'Selim Arslan', inspectionDate: '2026-12-12', verdict: 'Rejected', notes: 'Voltaj dengeleme sapması > %5, tedarikçi iade raporu açıldı'
    },
    {
        id: 'qc-7', qcNo: 'KK-2026-507', stage: 'Sevkiyat Öncesi', lotOrOrderNo: 'IHR-2026-020', productName: 'LED Panel Armatür 60x60 40W',
        supplierOrLine: 'İhracat Paketleme', inspectedQty: 120, defectiveQty: 1, inspector: 'Ayşe Kılıç', inspectionDate: '2026-12-11', verdict: 'Accepted', notes: 'Romanya ihracat paletleme ve CE etiket kontrolü tamamlandı'
    },
    {
        id: 'qc-8', qcNo: 'KK-2026-508', stage: 'Mal Kabul', lotOrOrderNo: 'IRS-2026-901', productName: 'Otomat Sigorta 32A C-Tipi',
        supplierOrLine: 'Schneider Yetkili Distribütör', inspectedQty: 250, defectiveQty: 2, inspector: 'Emre Yılmaz', inspectionDate: '2026-12-10', verdict: 'Accepted', notes: 'Numune açma-kapama testi onaylandı'
    }
];

export function defectRatePct(inspected: number, defective: number): number {
    if (inspected <= 0) return 0;
    return Number(((Math.max(0, defective) / inspected) * 100).toFixed(2));
}

@Injectable({ providedIn: 'root' })
export class QualityControlService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/quality-control`;

    private readLocal(): QualityInspection[] {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch { /* ignore */ }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_QC));
        return [...SEED_QC];
    }

    getAll(): Observable<QualityInspection[]> {
        return this.http.get<QualityInspection[]>(this.apiUrl).pipe(catchError(() => of(this.readLocal())));
    }

    create(payload: Omit<QualityInspection, 'id' | 'qcNo' | 'verdict'>): Observable<QualityInspection> {
        const current = this.readLocal();
        const rate = defectRatePct(payload.inspectedQty, payload.defectiveQty);
        const verdict: QcVerdict = rate === 0 ? 'Accepted' : rate <= 5 ? 'Conditional' : 'Rejected';
        const created: QualityInspection = {
            ...payload,
            id: `qc-${Date.now()}`,
            qcNo: `KK-${new Date().getFullYear()}-${String(504 + current.length)}`,
            verdict
        };
        return this.http.post<QualityInspection>(this.apiUrl, created).pipe(
            catchError(() => {
                const next = [created, ...current];
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(created);
            })
        );
    }

    setVerdict(id: string, verdict: QcVerdict): Observable<QualityInspection | null> {
        return this.http.patch<QualityInspection>(`${this.apiUrl}/${id}/verdict`, { verdict }).pipe(
            catchError(() => {
                const next = this.readLocal().map(row => row.id === id ? { ...row, verdict } : row);
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(next.find(r => r.id === id) ?? null);
            })
        );
    }
}
