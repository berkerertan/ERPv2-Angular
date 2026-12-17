import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export type DocValidityStatus = 'Valid' | 'ExpiringSoon' | 'Expired';

export interface VaultDocument {
    id: string;
    docNo: string;
    title: string;
    category: 'Resmi Kurum' | 'Sözleşme & Kira' | 'İSG & Kalite' | 'Sigorta & Poliçe' | 'Banka & Teminat';
    issuer: string;
    issueDate: string;
    expiryDate: string;
    ownerName: string;
    fileRef: string;
    notes?: string;
}

const STORAGE_KEY = 'multifo_document_vault_v2';

function isoOffset(daysOffset: number): string {
    const d = new Date();
    d.setDate(d.getDate() + daysOffset);
    return d.toISOString().split('T')[0];
}

export function evaluateDocValidity(expiryDate: string, now: Date = new Date()): { status: DocValidityStatus; daysLeft: number } {
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const parts = expiryDate.split('-').map(Number);
    const target = new Date(parts[0], (parts[1] || 1) - 1, parts[2] || 1).getTime();
    const daysLeft = Math.round((target - startOfToday) / 86400000);
    const status: DocValidityStatus = daysLeft < 0 ? 'Expired' : daysLeft <= 30 ? 'ExpiringSoon' : 'Valid';
    return { status, daysLeft };
}

function buildSeed(): VaultDocument[] {
    return [
        {
            id: 'doc-1',
            docNo: 'EVR-2026-01',
            title: 'Şirket İmza Sirküleri (Noter Onaylı)',
            category: 'Resmi Kurum',
            issuer: 'İstanbul 14. Noterliği',
            issueDate: isoOffset(-345),
            expiryDate: isoOffset(20),
            ownerName: 'Genel Müdürlük',
            fileRef: 'imza-sirkuleri-2026.pdf',
            notes: 'Banka kredi ve ihalelerde zorunlu'
        },
        {
            id: 'doc-2',
            docNo: 'EVR-2026-02',
            title: 'Merkez Depo Yangın & Emtia Sigorta Poliçesi',
            category: 'Sigorta & Poliçe',
            issuer: 'Allianz Sigorta',
            issueDate: isoOffset(-290),
            expiryDate: isoOffset(75),
            ownerName: 'Finans & İdari İşler',
            fileRef: 'depo-emtia-policesi.pdf',
            notes: '₺18M stok teminat limiti'
        },
        {
            id: 'doc-3',
            docNo: 'EVR-2026-03',
            title: 'İSG Risk Değerlendirme & Acil Eylem Planı',
            category: 'İSG & Kalite',
            issuer: 'Marmara OSGB',
            issueDate: isoOffset(-370),
            expiryDate: isoOffset(-5),
            ownerName: 'Depo & Üretim',
            fileRef: 'isg-risk-raporu.pdf',
            notes: 'Yenileme denetimi planlanmalı'
        },
        {
            id: 'doc-4',
            docNo: 'EVR-2026-04',
            title: 'Merkez Depo Kira Kontratı (2.000 m²)',
            category: 'Sözleşme & Kira',
            issuer: 'Tuzla Sanayi Sitesi Yönetimi',
            issueDate: isoOffset(-180),
            expiryDate: isoOffset(185),
            ownerName: 'Yönetim',
            fileRef: 'tuzla-depo-kira.pdf',
            notes: 'TÜFE oranında yıllık artış'
        },
        {
            id: 'doc-5',
            docNo: 'EVR-2026-05',
            title: '2026 Vergi Levhası & Faaliyet Belgesi',
            category: 'Resmi Kurum',
            issuer: 'GİB / İTO',
            issueDate: isoOffset(-60),
            expiryDate: isoOffset(305),
            ownerName: 'Muhasebe',
            fileRef: 'vergi-levhasi-2026.pdf'
        },
        {
            id: 'doc-6',
            docNo: 'EVR-2026-06',
            title: 'ISO 9001:2015 Kalite Yönetim Sistemi Sertifikası',
            category: 'İSG & Kalite',
            issuer: 'TÜV SÜD Türkiye',
            issueDate: isoOffset(-300),
            expiryDate: isoOffset(65),
            ownerName: 'Kalite & Üretim',
            fileRef: 'iso-9001-2026.pdf',
            notes: 'Yıllık gözetim denetimi Şubat 2027'
        },
        {
            id: 'doc-7',
            docNo: 'EVR-2026-07',
            title: 'Garanti BBVA ₺1.500.000 Teminat Mektubu (Tedarik)',
            category: 'Banka & Teminat',
            issuer: 'Garanti BBVA Levent Kurumsal',
            issueDate: isoOffset(-150),
            expiryDate: isoOffset(215),
            ownerName: 'Finans Müdürlüğü',
            fileRef: 'gbb-teminat-mektubu.pdf',
            notes: 'Samsung Türkiye distribütör teminatı'
        },
        {
            id: 'doc-8',
            docNo: 'EVR-2026-08',
            title: 'Filo Kasko & Zorunlu Trafik Poliçeleri (8 Araç)',
            category: 'Sigorta & Poliçe',
            issuer: 'AXA Sigorta Kurumsal',
            issueDate: isoOffset(-340),
            expiryDate: isoOffset(25),
            ownerName: 'Lojistik & Filo',
            fileRef: 'filo-kasko-2026.pdf',
            notes: 'Yenileme teklifi AXA ve Allianz\'dan alındı'
        },
        {
            id: 'doc-9',
            docNo: 'EVR-2026-09',
            title: 'KVKK Aydınlatma Metni & VERBİS Kayıt Belgesi',
            category: 'Resmi Kurum',
            issuer: 'KVKK Kurumu',
            issueDate: isoOffset(-210),
            expiryDate: isoOffset(520),
            ownerName: 'Hukuk & Uyum',
            fileRef: 'kvkk-verbis-kayit.pdf'
        }
    ];
}

@Injectable({ providedIn: 'root' })
export class DocumentVaultService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/document-vault`;

    private readLocal(): VaultDocument[] {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch { /* ignore */ }
        const seed = buildSeed();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
        return seed;
    }

    getAll(): Observable<VaultDocument[]> {
        return this.http.get<VaultDocument[]>(this.apiUrl).pipe(
            catchError(() => of(this.readLocal()))
        );
    }

    create(payload: Omit<VaultDocument, 'id' | 'docNo'>): Observable<VaultDocument> {
        const current = this.readLocal();
        const created: VaultDocument = {
            ...payload,
            id: `doc-${Date.now()}`,
            docNo: `EVR-${new Date().getFullYear()}-${String(current.length + 1).padStart(2, '0')}`
        };
        return this.http.post<VaultDocument>(this.apiUrl, created).pipe(
            catchError(() => {
                const next = [created, ...current];
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(created);
            })
        );
    }

    renewOneYear(id: string): Observable<VaultDocument | null> {
        return this.http.post<VaultDocument>(`${this.apiUrl}/${id}/renew`, {}).pipe(
            catchError(() => {
                const next = this.readLocal().map(doc => {
                    if (doc.id !== id) return doc;
                    const base = new Date(doc.expiryDate);
                    const now = new Date();
                    const ref = base > now ? base : now;
                    ref.setFullYear(ref.getFullYear() + 1);
                    return {
                        ...doc,
                        issueDate: now.toISOString().split('T')[0],
                        expiryDate: ref.toISOString().split('T')[0]
                    };
                });
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                return of(next.find(d => d.id === id) ?? null);
            })
        );
    }
}
