import { Component, computed, signal, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { AccountingService } from '../../core/services/accounting.service';
import { AccountingPeriod, ChartOfAccountDto, UpsertChartOfAccountRequest, AccountType, AccountLedgerPage,
    JournalEntryDto, JournalEntryStatus, PeriodChecklist, TrialBalanceRow } from '../../core/models/accounting.model';
import { InvoiceType } from '../../core/models/invoice.model';
import { ConfirmService } from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { ToastService } from '../../core/services/toast.service';

@Component({
    selector: 'app-chart-of-accounts',
    standalone: true,
    imports: [CommonModule, FormsModule, RouterLink],
    templateUrl: './chart-of-accounts.component.html',
    styleUrls: ['./chart-of-accounts.component.css', '../../shared/styles/crud-page.css']
})
export class ChartOfAccountsComponent implements OnInit {
    private accountingService = inject(AccountingService);
    private confirmService = inject(ConfirmService);
    private toastService = inject(ToastService);

    items = signal<ChartOfAccountDto[]>([]);
    showTrialBalance = signal(false);
    showPeriods = signal(false);
    accountingPeriods = signal<AccountingPeriod[]>([]);
    periodBusy = signal(false);
    periodError = signal('');
    periodMonth = signal(new Date().toISOString().slice(0, 7));
    periodReason = '';
    checklist = signal<PeriodChecklist | null>(null);
    checklistLoading = signal(false);
    checklistError = signal('');
    private checklistRequest?: Subscription;
    checklistJournal = signal<JournalEntryDto | null>(null);
    checklistJournalBusy = signal(false);
    private checklistJournalRequest?: Subscription;
    readonly journalStatuses = JournalEntryStatus;
    selectedPeriod = computed(() => {
        const [year, month] = this.periodMonth().split('-').map(Number);
        return this.accountingPeriods().find(period => period.year === year && period.month === month);
    });
    reportMode = signal<'trial' | 'income' | 'position'>('trial');
    trialRows = signal<TrialBalanceRow[]>([]);
    incomeExpenseRows = computed(() => this.trialRows().filter(row =>
        (row.accountType === AccountType.Revenue || row.accountType === AccountType.Expense) &&
        (row.debit !== 0 || row.credit !== 0)));
    incomeExpenseTotals = computed(() => {
        let revenueCents = 0;
        let expenseCents = 0;
        for (const row of this.incomeExpenseRows()) {
            if (row.accountType === AccountType.Revenue) revenueCents += Math.round(row.credit * 100) - Math.round(row.debit * 100);
            else expenseCents += Math.round(row.debit * 100) - Math.round(row.credit * 100);
        }
        return {
            revenue: revenueCents / 100, expense: expenseCents / 100,
            result: (revenueCents - expenseCents) / 100
        };
    });
    closingBalanceRows = computed(() => this.trialRows().filter(row => row.closingBalance !== 0));
    closingBalanceTotals = computed(() => {
        let assets = 0, liabilities = 0, equity = 0, incomeExpense = 0;
        for (const row of this.closingBalanceRows()) {
            const cents = Math.round(row.closingBalance * 100);
            switch (row.accountType) {
                case AccountType.Asset: assets += cents; break;
                case AccountType.Liability: liabilities -= cents; break;
                case AccountType.Equity: equity -= cents; break;
                case AccountType.Revenue:
                case AccountType.Expense: incomeExpense -= cents; break;
            }
        }
        return {
            assets: assets / 100,
            liabilities: liabilities / 100,
            equity: equity / 100,
            incomeExpense: incomeExpense / 100,
            difference: (assets - liabilities - equity - incomeExpense) / 100
        };
    });
    trialLoading = signal(false);
    trialError = signal('');
    exporting = signal(false);
    trialFrom = '';
    trialTo = '';
    private trialPeriod = { from: '', to: '' };
    private ledgerRequest?: Subscription;
    ledgerAccount = signal<TrialBalanceRow | null>(null);
    ledger = signal<AccountLedgerPage | null>(null);
    ledgerLoading = signal(false);
    ledgerError = signal('');
    readonly archiveInvoiceType = InvoiceType.EArsiv;
    trialTotals = computed(() => {
        const totals = this.trialRows().reduce((sum, row) => ({
            opening: sum.opening + Math.round(row.openingBalance * 100),
            debit: sum.debit + Math.round(row.debit * 100),
            credit: sum.credit + Math.round(row.credit * 100),
            closing: sum.closing + Math.round(row.closingBalance * 100)
        }), { opening: 0, debit: 0, credit: 0, closing: 0 });
        return { opening: totals.opening / 100, debit: totals.debit / 100, credit: totals.credit / 100, closing: totals.closing / 100 };
    });
    searchTerm = '';
    typeFilter = signal<'all' | string>('all');

    showModal = signal(false);
    isSaving = signal(false);
    formError = signal('');
    editingId = signal<string | null>(null);

    formData = { code: '', name: '', type: AccountType.Asset as AccountType, isActive: true };

    readonly AccountType = AccountType;

    ngOnInit(): void { this.loadItems(); }

    openTrialBalance(mode: 'trial' | 'income' | 'position' = 'trial'): void {
        this.showPeriods.set(false);
        this.showTrialBalance.set(true);
        this.reportMode.set(mode);
        if (!this.trialLoading()) this.loadTrialBalance();
    }

    openAccountPlan(): void {
        this.showPeriods.set(false);
        this.showTrialBalance.set(false);
    }

    openPeriods(): void {
        this.showTrialBalance.set(false);
        this.showPeriods.set(true);
        this.loadPeriods();
        this.loadChecklist();
    }

    selectPeriodMonth(value: string): void {
        this.periodMonth.set(value);
        this.loadChecklist();
    }

    loadChecklist(): void {
        this.checklistRequest?.unsubscribe();
        this.checklistJournalRequest?.unsubscribe();
        this.checklistJournal.set(null);
        this.checklistJournalBusy.set(false);
        this.checklist.set(null);
        this.checklistError.set('');
        this.checklistLoading.set(false);
        const [year, month] = this.periodMonth().split('-').map(Number);
        if (!year || year > 9999 || !month || month > 12) return;
        this.checklistLoading.set(true);
        this.checklistRequest = this.accountingService.getPeriodChecklist(year, month).subscribe({
            next: result => {
                this.checklist.set(result);
                this.checklistLoading.set(false);
            },
            error: () => {
                this.checklistLoading.set(false);
                this.checklistError.set('Dönem kontrol listesi yüklenemedi.');
            }
        });
    }

    viewChecklistJournal(id: string): void {
        this.checklistJournalRequest?.unsubscribe();
        this.checklistJournal.set(null);
        this.checklistJournalBusy.set(true);
        this.checklistJournalRequest = this.accountingService.getJournalEntry(id).subscribe({
            next: entry => {
                this.checklistJournal.set(entry);
                this.checklistJournalBusy.set(false);
            },
            error: () => {
                this.checklistJournalBusy.set(false);
                this.toastService.error('Hata', 'Fiş detayı yüklenemedi.');
            }
        });
    }

    async postChecklistJournal(): Promise<void> {
        const entry = this.checklistJournal();
        if (!entry || this.checklistJournalBusy() || entry.status !== JournalEntryStatus.Draft) return;
        const confirmed = await this.confirmService.confirm({
            title: 'Muhasebe fişini işle', message: 'Seçili taslak fiş yevmiye kayıtlarına işlenecek.',
            confirmText: 'İşle', type: 'primary'
        });
        if (!confirmed || this.checklistJournal()?.id !== entry.id) return;
        this.checklistJournalBusy.set(true);
        this.accountingService.postJournalEntry(entry.id).subscribe({
            next: () => {
                this.toastService.success('Başarılı', 'Muhasebe fişi işlendi.');
                this.loadChecklist();
            },
            error: err => {
                this.checklistJournalBusy.set(false);
                this.toastService.error('Hata', err.error?.detail || (typeof err.error === 'string' ? err.error : 'Muhasebe fişi işlenemedi.'));
            }
        });
    }

    loadPeriods(): void {
        this.periodBusy.set(true);
        this.periodError.set('');
        this.accountingService.getAccountingPeriods().subscribe({
            next: periods => {
                this.accountingPeriods.set(periods);
                this.periodBusy.set(false);
            },
            error: () => {
                this.periodBusy.set(false);
                this.periodError.set('Muhasebe dönemleri yüklenemedi.');
            }
        });
    }

    changePeriod(isClosed: boolean): void {
        if (this.periodBusy()) return;
        const [year, month] = this.periodMonth().split('-').map(Number);
        const reason = this.periodReason.trim();
        if (!year || year > 9999 || !month || month > 12 || !reason || reason.length > 350) {
            this.periodError.set('Geçerli bir ay ve işlem gerekçesi girin.');
            return;
        }
        this.periodBusy.set(true);
        this.periodError.set('');
        this.accountingService.setAccountingPeriod(year, month, isClosed, reason).subscribe({
            next: () => {
                this.periodReason = '';
                this.loadPeriods();
                this.loadChecklist();
            },
            error: err => {
                this.periodBusy.set(false);
                this.periodError.set(err.error?.detail || (typeof err.error === 'string' ? err.error : 'Dönem güncellenemedi.'));
            }
        });
    }

    normalClosingBalance(row: TrialBalanceRow): number {
        return row.accountType === AccountType.Asset || row.accountType === AccountType.Expense
            ? row.closingBalance : -row.closingBalance;
    }

    loadTrialBalance(): void {
        this.trialError.set('');
        if (this.trialFrom && this.trialTo && this.trialFrom > this.trialTo) {
            this.trialError.set('Başlangıç tarihi bitiş tarihinden sonra olamaz.');
            return;
        }
        this.trialLoading.set(true);
        const period = { from: this.trialFrom, to: this.trialTo };
        this.accountingService.getTrialBalance(period.from, period.to).subscribe({
            next: rows => {
                this.trialPeriod = period;
                this.trialRows.set(rows);
                this.trialLoading.set(false);
            },
            error: () => {
                this.trialRows.set([]);
                this.trialLoading.set(false);
                this.trialError.set('Mizan yüklenemedi.');
            }
        });
    }

    openLedger(account: TrialBalanceRow): void {
        this.ledgerAccount.set(account);
        this.ledger.set(null);
        this.loadLedgerPage(1);
    }

    loadLedgerPage(page: number): void {
        const account = this.ledgerAccount();
        if (!account) return;
        this.ledgerRequest?.unsubscribe();
        this.ledgerLoading.set(true);
        this.ledgerError.set('');
        this.ledgerRequest = this.accountingService.getAccountLedger(account.accountId, page,
            this.trialPeriod.from, this.trialPeriod.to).subscribe({
                next: response => {
                    this.ledger.set(response);
                    this.ledgerLoading.set(false);
                },
                error: () => {
                    this.ledgerLoading.set(false);
                    this.ledgerError.set('Hesap ekstresi yüklenemedi.');
                }
            });
    }

    closeLedger(): void {
        this.ledgerRequest?.unsubscribe();
        this.ledgerAccount.set(null);
        this.ledgerLoading.set(false);
    }

    exportTrialBalance(): void {
        if (this.exporting()) return;
        this.exporting.set(true);
        this.accountingService.exportTrialBalance(this.trialPeriod.from, this.trialPeriod.to).subscribe({
            next: blob => this.downloadReport(blob, 'mizan.csv'),
            error: () => this.exportFailed()
        });
    }

    exportLedger(): void {
        const account = this.ledgerAccount();
        if (!account || this.exporting()) return;
        this.exporting.set(true);
        this.accountingService.exportAccountLedger(account.accountId, this.trialPeriod.from, this.trialPeriod.to).subscribe({
            next: blob => this.downloadReport(blob, 'hesap-ekstresi.csv'),
            error: () => this.exportFailed()
        });
    }

    private downloadReport(blob: Blob, filename: string): void {
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = filename;
        anchor.click();
        setTimeout(() => URL.revokeObjectURL(url), 0);
        this.exporting.set(false);
    }

    private exportFailed(): void {
        this.exporting.set(false);
        this.toastService.error('Hata', 'Muhasebe raporu indirilemedi.');
    }

    loadItems(): void {
        this.accountingService.getChartOfAccounts().subscribe({
            next: data => this.items.set(data),
            error: () => this.toastService.error('Hata', 'Hesap planı yüklenemedi.')
        });
    }

    get filteredItems(): ChartOfAccountDto[] {
        let list = this.items();
        const tf = this.typeFilter();
        if (tf !== 'all') list = list.filter(i => i.type === +tf);
        const q = this.searchTerm.toLowerCase();
        if (q) list = list.filter(i => (i.code || '').toLowerCase().includes(q) || (i.name || '').toLowerCase().includes(q));
        return list;
    }

    typeLabel(t: AccountType): string {
        const m: Record<number, string> = {
            [AccountType.Asset]: 'Varlık',
            [AccountType.Liability]: 'Borç',
            [AccountType.Equity]: 'Özkaynak',
            [AccountType.Revenue]: 'Gelir',
            [AccountType.Expense]: 'Gider'
        };
        return m[t] ?? '—';
    }

    typeClass(t: AccountType): string {
        const m: Record<number, string> = {
            [AccountType.Asset]: 'badge-info',
            [AccountType.Liability]: 'badge-danger',
            [AccountType.Equity]: 'badge-warning',
            [AccountType.Revenue]: 'badge-success',
            [AccountType.Expense]: 'badge-muted'
        };
        return m[t] ?? 'badge-secondary';
    }

    openAddModal(): void {
        this.editingId.set(null);
        this.formData = { code: '', name: '', type: AccountType.Asset, isActive: true };
        this.formError.set('');
        this.showModal.set(true);
    }

    openEditModal(item: ChartOfAccountDto): void {
        this.editingId.set(item.id);
        this.formData = { code: item.code || '', name: item.name || '', type: item.type, isActive: item.isActive };
        this.formError.set('');
        this.showModal.set(true);
    }

    save(): void {
        if (!this.formData.name.trim()) { this.formError.set('Hesap adı zorunludur.'); return; }
        this.isSaving.set(true);
        this.formError.set('');
        const req: UpsertChartOfAccountRequest = {
            code: this.formData.code || undefined,
            name: this.formData.name.trim(),
            type: this.formData.type,
            isActive: this.formData.isActive
        };
        const editing = this.editingId();
        if (editing) {
            this.accountingService.updateChartOfAccount(editing, req).subscribe({
                next: () => { this.isSaving.set(false); this.showModal.set(false); this.loadItems(); this.toastService.success('Başarılı', 'Hesap güncellendi.'); },
                error: (err: any) => { this.isSaving.set(false); this.formError.set(err.error?.detail || err.error || 'İşlem başarısız.'); }
            });
            return;
        }

        this.accountingService.createChartOfAccount(req).subscribe({
            next: () => { this.isSaving.set(false); this.showModal.set(false); this.loadItems(); this.toastService.success('Başarılı', 'Hesap oluşturuldu.'); },
            error: (err: any) => { this.isSaving.set(false); this.formError.set(err.error?.detail || err.error || 'İşlem başarısız.'); }
        });
    }

    async deleteItem(item: ChartOfAccountDto): Promise<void> {
        const confirmed = await this.confirmService.confirm({ title: 'Silme Onayı', message: `"${item.code} - ${item.name}" hesabını silmek istediğinize emin misiniz?`, confirmText: 'Sil', type: 'danger' });
        if (!confirmed) return;
        this.accountingService.deleteChartOfAccount(item.id).subscribe({
            next: () => { this.loadItems(); this.toastService.success('Silindi', 'Hesap silindi.'); },
            error: (err) => this.toastService.error('Hata', err.error?.detail || 'Silme başarısız.')
        });
    }
}
