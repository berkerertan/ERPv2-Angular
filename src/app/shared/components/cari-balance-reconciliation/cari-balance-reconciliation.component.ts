import { Component, inject, input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CariAccountService } from '../../../core/services/cari-account.service';
import { CariBalanceReconciliation } from '../../../core/models/cari-account.model';

@Component({
    selector: 'app-cari-balance-reconciliation',
    standalone: true,
    imports: [CommonModule],
    templateUrl: './cari-balance-reconciliation.component.html',
    styleUrls: ['./cari-balance-reconciliation.component.css', '../../styles/crud-page.css']
})
export class CariBalanceReconciliationComponent {
    private readonly service = inject(CariAccountService);
    readonly cariAccountId = input.required<string>();
    loading = signal(false);
    error = signal('');
    result = signal<CariBalanceReconciliation | null>(null);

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
