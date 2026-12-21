import { Component, inject, input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CariAccountService } from '../../../core/services/cari-account.service';
import { CariBalanceHistoryOverview, CariBalanceReconciliation } from '../../../core/models/cari-account.model';

@Component({
    selector: 'app-cari-balance-reconciliation',
    standalone: true,
    imports: [CommonModule, FormsModule],
    templateUrl: './cari-balance-reconciliation.component.html',
    styleUrls: ['./cari-balance-reconciliation.component.css', '../../styles/crud-page.css']
})
export class CariBalanceReconciliationComponent {
    private readonly service = inject(CariAccountService);
    readonly cariAccountId = input.required<string>();
    loading = signal(false);
    error = signal('');
    result = signal<CariBalanceReconciliation | null>(null);

    readonly today = new Date().toISOString().slice(0, 10);
    fromDate = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
    toDate = this.today;
    history = signal<CariBalanceHistoryOverview | null>(null);
    historyLoading = signal(false);
    historyError = signal('');

    loadHistory(page = 1): void {
        if (this.historyLoading()) return;
        if (!this.fromDate || !this.toDate || this.fromDate > this.toDate || this.toDate > this.today) {
            this.historyError.set('Geçerli bir tarih aralığı seçin.');
            return;
        }
        this.historyLoading.set(true);
        this.historyError.set('');
        if (page === 1) this.history.set(null);
        this.service.getBalanceHistory(this.cariAccountId(), this.fromDate, this.toDate, page).subscribe({
            next: history => {
                this.history.set(history);
                this.historyLoading.set(false);
            },
            error: () => {
                this.historyError.set('Bakiye geçmişi alınamadı.');
                this.historyLoading.set(false);
            }
        });
    }

    check(): void {
        if (this.loading()) return;
        this.loading.set(true);
        this.error.set('');
        this.service.getBalanceReconciliation(this.cariAccountId()).subscribe({
            next: result => {
                this.result.set(result);
                this.loading.set(false);
            },
            error: () => {
                this.error.set('Bakiye mutabakatı alınamadı.');
                this.result.set(null);
                this.loading.set(false);
            }
        });
    }
}
