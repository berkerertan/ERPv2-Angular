import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { ApprovalRequest, ApprovalStatus, RolePermissionRow } from '../models/approvals-rbac.model';

const APP_KEY = 'stoknet_approvals_v2';
const RBAC_KEY = 'stoknet_rbac_matrix_v2';

const SEED_APPROVALS: ApprovalRequest[] = [
    { id: 'apr-1', requestNo: 'ONY-2026-091', module: 'Satın Alma',    title: 'Özdemir Hırdavat 250 Adet Kablo Alımı',          requestedBy: 'Emre Yılmaz',  amount: 148500,  ruleReason: '₺50.000 üzeri satın alma kuralı',    createdAt: '14 Ara 16:20', status: 'Pending' },
    { id: 'apr-2', requestNo: 'ONY-2026-090', module: 'Riskli Cari',   title: 'Ege Otomasyon Kredi Limiti Aşımı (%94)',         requestedBy: 'Mert Demir',   amount: 39400,   ruleReason: 'Cari risk limiti %85 üzeri',         createdAt: '14 Ara 14:05', status: 'Pending' },
    { id: 'apr-3', requestNo: 'ONY-2026-089', module: 'Satış İskonto', title: 'Marmara Yapı %18 Özel İskonto Talebi',           requestedBy: 'Seda Arslan',  amount: 215900,  ruleReason: '%15 üzeri iskonto onayı',            createdAt: '13 Ara 17:40', status: 'Pending' },
    { id: 'apr-4', requestNo: 'ONY-2026-088', module: 'Masraf',        title: 'Filo Akaryakıt Toplu Ödeme',                     requestedBy: 'Zeynep Kaya',  amount: 22200,   ruleReason: '₺15.000 üzeri masraf onayı',         createdAt: '12 Ara 11:10', status: 'Approved' },
    { id: 'apr-5', requestNo: 'ONY-2026-092', module: 'Satın Alma',    title: 'Apple Distribution 15 Adet MacBook Pro M3 Alım', requestedBy: 'Burak Karaca', amount: 975000,  ruleReason: '₺500.000 üzeri genel müdür onayı',   createdAt: '15 Ara 10:15', status: 'Pending' },
    { id: 'apr-6', requestNo: 'ONY-2026-087', module: 'Riskli Cari',   title: 'ÇiçekSepeti Geçici Limit Artırımı (+₺150.000)',  requestedBy: 'Mert Demir',   amount: 150000,  ruleReason: 'Geçici kredi limiti tanımlama',      createdAt: '11 Ara 15:50', status: 'Approved' },
    { id: 'apr-7', requestNo: 'ONY-2026-086', module: 'Satış İskonto', title: 'Turkcell Kurumsal %21 Proje İskontosu',          requestedBy: 'Derya Şahin',  amount: 860000,  ruleReason: '%15 üzeri iskonto onayı',            createdAt: '10 Ara 13:20', status: 'Approved' },
    { id: 'apr-8', requestNo: 'ONY-2026-085', module: 'Masraf',        title: 'Fuar Stand & Dijital Reklam Bütçesi',            requestedBy: 'Selin Aksoy',  amount: 64500,   ruleReason: '₺50.000 üzeri pazarlama harcaması',  createdAt: '09 Ara 09:45', status: 'Rejected' }
];

const SEED_RBAC: RolePermissionRow[] = [
    { role: 'Yönetici (Admin)', module: 'Tüm Modüller (40+)', canView: true, canCreate: true, canApprove: true, canDelete: true },
    { role: 'Muhasebe & Finans', module: 'Finans, Fatura, Mutabakat, Bütçe', canView: true, canCreate: true, canApprove: true, canDelete: false },
    { role: 'Depo Sorumlusu', module: 'Stok, Sayım, İrsaliye, Lot/SKT', canView: true, canCreate: true, canApprove: false, canDelete: false },
    { role: 'Satış Temsilcisi', module: 'CRM, Teklif, Sipariş, Cariler', canView: true, canCreate: true, canApprove: false, canDelete: false },
    { role: 'Kasiyer (POS)', module: 'Hızlı Satış POS & Gün Sonu', canView: true, canCreate: true, canApprove: false, canDelete: false }
];

@Injectable({ providedIn: 'root' })
export class ApprovalsRbacService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/approvals`;

    private readApprovals(): ApprovalRequest[] {
        try { const raw = localStorage.getItem(APP_KEY); if (raw) return JSON.parse(raw); } catch { /* ignore */ }
        localStorage.setItem(APP_KEY, JSON.stringify(SEED_APPROVALS));
        return [...SEED_APPROVALS];
    }

    private readRbac(): RolePermissionRow[] {
        try { const raw = localStorage.getItem(RBAC_KEY); if (raw) return JSON.parse(raw); } catch { /* ignore */ }
        localStorage.setItem(RBAC_KEY, JSON.stringify(SEED_RBAC));
        return [...SEED_RBAC];
    }

    getApprovals(): Observable<ApprovalRequest[]> {
        return this.http.get<ApprovalRequest[]>(this.apiUrl).pipe(catchError(() => of(this.readApprovals())));
    }

    getRbacMatrix(): Observable<RolePermissionRow[]> {
        return this.http.get<RolePermissionRow[]>(`${this.apiUrl}/rbac`).pipe(catchError(() => of(this.readRbac())));
    }

    decide(id: string, status: ApprovalStatus): Observable<ApprovalRequest | null> {
        return this.http.patch<ApprovalRequest>(`${this.apiUrl}/${id}`, { status }).pipe(
            catchError(() => {
                const updated = this.readApprovals().map(a => a.id === id ? { ...a, status } : a);
                localStorage.setItem(APP_KEY, JSON.stringify(updated));
                return of(updated.find(a => a.id === id) ?? null);
            })
        );
    }

    saveRbac(rows: RolePermissionRow[]): Observable<RolePermissionRow[]> {
        return this.http.put<RolePermissionRow[]>(`${this.apiUrl}/rbac`, rows).pipe(
            catchError(() => {
                localStorage.setItem(RBAC_KEY, JSON.stringify(rows));
                return of(rows);
            })
        );
    }
}
