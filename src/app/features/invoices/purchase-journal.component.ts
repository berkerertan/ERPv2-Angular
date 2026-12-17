import { CommonModule } from '@angular/common';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AccountType, ChartOfAccountDto, JournalEntryDto, JournalEntryStatus } from '../../core/models/accounting.model';
import { InvoiceDetailDto } from '../../core/models/invoice.model';
import { AccountingService } from '../../core/services/accounting.service';
import { InvoiceService } from '../../core/services/invoice.service';

@Component({
    selector: 'app-purchase-journal',
    imports: [CommonModule, FormsModule],
    styles: `section { display: grid; gap: var(--space-3); margin-top: var(--space-4); } section > button { justify-self: start; }`,
    template: `
        <section>
            <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="open()">
                {{ detail().purchaseJournalEntryId ? 'Muhasebe fişini göster' : 'Muhasebe fişi taslağı oluştur' }}
            </button>
            @if (busy()) { <p role="status">Muhasebe fişi hazırlanıyor…</p> }
            @if (error()) { <p class="form-error" role="alert">{{ error() }}</p> }
            @if (journal(); as entry) {
                <p>{{ entry.voucherNo }} · {{ entry.status === statuses.Draft ? 'Taslak' :
                    entry.status === statuses.Posted ? 'İşlendi' : 'Ters kayıt oluşturuldu' }}</p>
                <table class="data-table">
                    <thead><tr><th>Hesap</th><th>Borç</th><th>Alacak</th></tr></thead>
                    <tbody>
                        @for (line of entry.lines; track line.id) {
                            <tr><td>{{ line.chartOfAccountCode }} {{ line.chartOfAccountName }}</td>
                                <td>{{ line.debit | currency:'TRY' }}</td><td>{{ line.credit | currency:'TRY' }}</td></tr>
                        }
                    </tbody>
                </table>
            } @else if (accounts().length && !detail().purchaseJournalEntryId) {
                @for (field of accountFields(); track field.key) {
                    <label>{{ field.label }}
                        <select class="form-input" [(ngModel)]="selection[field.key]" [disabled]="busy()">
                            <option value="">Hesap seçin</option>
                            @for (account of field.accounts; track account.id) {
                                <option [value]="account.id">{{ account.code }} {{ account.name }}</option>
                            }
                        </select>
                    </label>
                }
                <button type="button" class="btn btn-primary" [disabled]="busy()" (click)="create()">Fiş taslağını kaydet</button>
            }
        </section>
    `
})
export class PurchaseJournalComponent {
    private accountingService = inject(AccountingService);
    private invoiceService = inject(InvoiceService);
    detail = input.required<InvoiceDetailDto>();
    journalCreated = output<string>();
    busy = signal(false);
    error = signal('');
    journal = signal<JournalEntryDto | null>(null);
    accounts = signal<ChartOfAccountDto[]>([]);
    readonly statuses = JournalEntryStatus;
    selection = { purchaseAccountId: '', vatAccountId: '', payableAccountId: '' };
    accountFields = computed(() => {
        const invoice = this.detail().invoice;
        const accounts = this.accounts();
        return ([
            { key: 'purchaseAccountId', label: 'Alış hesabı', enabled: invoice.grandTotal > invoice.taxTotal,
                accounts: accounts.filter(account => account.type === AccountType.Asset || account.type === AccountType.Expense) },
            { key: 'vatAccountId', label: 'KDV hesabı', enabled: invoice.taxTotal > 0,
                accounts: accounts.filter(account => account.type === AccountType.Asset) },
            { key: 'payableAccountId', label: 'Tedarikçi borç hesabı', enabled: true,
                accounts: accounts.filter(account => account.type === AccountType.Liability) }
        ] as const).filter(field => field.enabled);
    });

    open(): void {
        const id = this.detail().purchaseJournalEntryId;
        if (id) {
            this.loadJournal(id);
            return;
        }
        this.busy.set(true);
        this.error.set('');
        this.accountingService.getChartOfAccounts(undefined, undefined, true).subscribe({
            next: accounts => {
                this.accounts.set(accounts);
                this.busy.set(false);
                if (!accounts.length) this.error.set('Hesap planında aktif hesap bulunamadı.');
            },
            error: () => this.fail(null, 'Hesap planı yüklenemedi.')
        });
    }

    create(): void {
        if (this.busy()) return;
        if (this.accountFields().some(field => !this.selection[field.key])) {
            this.error.set('Fiş için gerekli hesapları seçin.');
            return;
        }
        this.busy.set(true);
        this.error.set('');
        this.invoiceService.createPurchaseJournal(this.detail().invoice.id, {
            ...this.selection,
            purchaseAccountId: this.selection.purchaseAccountId || '00000000-0000-0000-0000-000000000000',
            vatAccountId: this.selection.vatAccountId || undefined
        }).subscribe({
            next: id => {
                this.journalCreated.emit(id);
                this.loadJournal(id);
            },
            error: err => this.fail(err.error, 'Muhasebe fişi oluşturulamadı.')
        });
    }

    private loadJournal(id: string): void {
        this.busy.set(true);
        this.error.set('');
        this.accountingService.getJournalEntry(id).subscribe({
            next: journal => {
                this.journal.set(journal);
                this.busy.set(false);
            },
            error: () => this.fail(null, 'Muhasebe fişi yüklenemedi. Fatura detayını yeniden açın.')
        });
    }

    private fail(error: { detail?: string } | string | null, fallback: string): void {
        this.error.set(typeof error === 'string' ? error : error?.detail || fallback);
        this.busy.set(false);
    }
}
