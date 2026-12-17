import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CollectionPlanService } from '../../core/services/collection-plan.service';
import { CollectionPlanDashboard, CollectionPlanItem, UpsertCollectionPlanRequest } from '../../core/models/collection-plan.model';
import { ToastService } from '../../core/services/toast.service';

@Component({
    selector: 'app-collection-plans',
    standalone: true,
    imports: [CommonModule, FormsModule],
    templateUrl: './collection-plans.component.html',
    styleUrls: ['./collection-plans.component.css', '../../shared/styles/crud-page.css']
})
export class CollectionPlansComponent implements OnInit {
    private service = inject(CollectionPlanService);
    private toast = inject(ToastService);

    dashboard = signal<CollectionPlanDashboard | null>(null);
    isLoading = signal(false);
    searchTerm = '';
    onlyAssignedToMe = false;
    statusFilter = 0;
    priorityFilter = 0;
    showPlanModal = signal(false);
    selected = signal<CollectionPlanItem | null>(null);
    isSaving = signal(false);

    // ── WhatsApp-First Akıllı Tahsilat & Taksit Merkezi ───────────────────
    showWhatsappModal = signal(false);
    waTarget = signal<CollectionPlanItem | null>(null);
    waTone = signal<'friendly' | 'formal' | 'installment'>('friendly');
    waInstallments = signal(3);

    formData = {
        title: '',
        priority: 2,
        status: 1,
        nextActionDateUtc: '',
        promiseDateUtc: '',
        assignedToUserName: '',
        notes: '',
        lastContactNote: ''
    };

    readonly filteredItems = computed(() => {
        const term = this.searchTerm.trim().toLocaleLowerCase('tr-TR');
        const data = this.dashboard()?.items ?? [];
        if (!term) return data;
        return data.filter(x =>
            [x.cariCode, x.cariName, x.title, x.assignedToUserName, x.notes]
                .some(v => (v ?? '').toLocaleLowerCase('tr-TR').includes(term))
        );
    });

    ngOnInit(): void {
        this.load();
    }

    load(): void {
        this.isLoading.set(true);
        this.service.getDashboard({
            status: this.statusFilter || undefined,
            priority: this.priorityFilter || undefined,
            onlyAssignedToMe: this.onlyAssignedToMe
        }).subscribe({
            next: data => {
                this.dashboard.set(data);
                this.isLoading.set(false);
            },
            error: () => {
                this.isLoading.set(false);
                this.toast.error('Hata', 'Tahsilat planlama verileri yuklenemedi.');
            }
        });
    }

    openPlan(item: CollectionPlanItem): void {
        this.selected.set(item);
        this.formData = {
            title: item.title,
            priority: item.priority,
            status: item.status,
            nextActionDateUtc: item.nextActionDateUtc ? item.nextActionDateUtc.slice(0, 10) : '',
            promiseDateUtc: item.promiseDateUtc ? item.promiseDateUtc.slice(0, 10) : '',
            assignedToUserName: item.assignedToUserName || '',
            notes: item.notes || '',
            lastContactNote: item.lastContactNote || ''
        };
        this.showPlanModal.set(true);
    }

    closePlanModal(): void {
        this.showPlanModal.set(false);
        this.selected.set(null);
    }

    savePlan(): void {
        const item = this.selected();
        if (!item) return;

        const request: UpsertCollectionPlanRequest = {
            cariAccountId: item.cariAccountId,
            title: this.formData.title,
            priority: this.formData.priority,
            status: this.formData.status,
            nextActionDateUtc: this.formData.nextActionDateUtc || null,
            promiseDateUtc: this.formData.promiseDateUtc || null,
            assignedToUserName: this.formData.assignedToUserName || null,
            notes: this.formData.notes || null,
            lastContactNote: this.formData.lastContactNote || null
        };

        this.isSaving.set(true);
        this.service.upsert(request).subscribe({
            next: () => {
                this.isSaving.set(false);
                this.closePlanModal();
                this.load();
                this.toast.success('Kaydedildi', 'Tahsilat planı güncellendi.');
            },
            error: err => {
                this.isSaving.set(false);
                this.toast.error('Hata', err.error?.detail || 'Tahsilat planı kaydedilemedi.');
            }
        });
    }

    markStatus(item: CollectionPlanItem, status: number): void {
        if (!item.planEntryId) {
            this.openPlan({ ...item, status });
            return;
        }

        this.service.updateStatus(item.planEntryId, {
            status,
            promiseDateUtc: item.promiseDateUtc || null,
            notes: item.notes || null,
            lastContactNote: item.lastContactNote || null
        }).subscribe({
            next: () => {
                this.toast.success('Guncellendi', 'Tahsilat durumu guncellendi.');
                this.load();
            },
            error: err => this.toast.error('Hata', err.error?.detail || 'Durum guncellenemedi.')
        });
    }

    priorityLabel(value: number): string {
        if (value === 4) return 'Kritik';
        if (value === 3) return 'Yuksek';
        if (value === 2) return 'Orta';
        return 'Dusuk';
    }

    statusLabel(value: number): string {
        if (value === 2) return 'Görüşüldü';
        if (value === 3) return 'Ödeme sözü';
        if (value === 4) return 'Tahsil edildi';
        if (value === 5) return 'Eskale';
        if (value === 6) return 'İptal';
        return 'Açık';
    }

    /** Davranış bazlı ödeme güvenilirlik skoru (0–100) */
    paymentBehaviorScore(item: CollectionPlanItem): number {
        let score = 100;
        score -= Math.min(45, Math.round(item.overdueDays * 1.1));
        score -= Math.min(35, Math.round(Math.max(0, item.riskUsageRate - 0.4) * 30));
        if (item.status === 5) score -= 12;
        if (item.status === 3) score += 6;
        return Math.max(12, Math.min(99, score));
    }

    openWhatsapp(item: CollectionPlanItem): void {
        this.waTarget.set(item);
        this.waTone.set(item.overdueDays > 25 ? 'installment' : item.overdueDays > 10 ? 'formal' : 'friendly');
        this.waInstallments.set(3);
        this.showWhatsappModal.set(true);
    }

    closeWhatsapp(): void {
        this.showWhatsappModal.set(false);
        this.waTarget.set(null);
    }

    buildWhatsappMessage(): string {
        const item = this.waTarget();
        if (!item) return '';
        const amountStr = '₺' + Math.round(item.overdueAmount).toLocaleString('tr-TR');
        const totalStr = '₺' + Math.round(Math.abs(item.currentBalance)).toLocaleString('tr-TR');
        const instCount = Math.max(2, Math.min(6, this.waInstallments()));
        const perInst = '₺' + Math.ceil(item.overdueAmount / instCount).toLocaleString('tr-TR');
        const iban = 'TR32 0006 1005 1978 6457 8413 26 (Garanti BBVA)';

        if (this.waTone() === 'friendly') {
            return `Merhaba ${item.cariName} Finans Ekibi,\n\nCari hesabınızda (${item.cariCode}) vadesi ${item.overdueDays} gün geçmiş ${amountStr} (toplam bakiye ${totalStr}) açık tutar görünmektedir. Ödeme planınızı paylaşabilirseniz çok seviniriz.\n\nHavale/EFT IBAN: ${iban}\nİyi çalışmalar dileriz — Multifo Finans`;
        }
        if (this.waTone() === 'formal') {
            return `Sayın ${item.cariName} Yetkilisi,\n\n${item.cariCode} numaralı cari hesabınıza ait ${amountStr} tutarındaki bakiyenin vadesi ${item.overdueDays} gün aşmıştır (Risk limit kullanımı: %${Math.round(item.riskUsageRate * 100)}). Sevkiyat sürekliliği açısından 3 iş günü içinde ödeme teyidinizi rica ederiz.\n\nIBAN: ${iban}\nMultifo Finans & Tahsilat`;
        }
        return `Sayın ${item.cariName} Yetkilisi,\n\nGecikmiş ${amountStr} tutarındaki bakiyenizi kolaylıkla kapatabilmeniz için ${instCount} eşit taksitli (${perInst} × ${instCount} ay) yapılandırma planı hazırladık. İlk taksit onayıyla cari risk blokajınız anında kaldırılacaktır.\n\nIBAN: ${iban}\nOnay için bu mesaja "ONAY" yazmanız yeterlidir. — Multifo Finans`;
    }

    copyWhatsappMessage(): void {
        const text = this.buildWhatsappMessage();
        navigator.clipboard?.writeText(text).catch(() => { /* ignore */ });
        this.toast.success('Mesaj Kopyalandı', 'WhatsApp tahsilat metni panoya kopyalandı.');
    }

    openWhatsappWeb(): void {
        const text = encodeURIComponent(this.buildWhatsappMessage());
        const win = window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer');
        if (win) win.opener = null;
        this.toast.info('WhatsApp Açılıyor', 'Tahsilat mesajı WhatsApp paylaşım ekranına aktarıldı.');
    }
}
