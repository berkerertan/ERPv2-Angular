import { Component, signal, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Observable, forkJoin } from 'rxjs';
import { AccountingService } from '../../core/services/accounting.service';
import { TreasuryChannel } from '../../core/models/accounting.model';
import { FinanceMovementService } from '../../core/services/finance-movement.service';
import { FinanceMovementType, CreateFinanceMovementRequest } from '../../core/models/finance-movement.model';
import { CariAccountService } from '../../core/services/cari-account.service';
import { CariAccount, CariType } from '../../core/models/cari-account.model';
import { ConfirmService } from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { ToastService } from '../../core/services/toast.service';

@Component({
    selector: 'app-finance-movements',
    standalone: true,
    imports: [CommonModule, FormsModule],
    templateUrl: './finance-movements.component.html',
    styleUrls: ['./finance-movements.component.css', '../../shared/styles/crud-page.css']
})
export class FinanceMovementsComponent implements OnInit {
    private accountingService = inject(AccountingService, { optional: true });
    private financeService = inject(FinanceMovementService);
    private cariAccountService = inject(CariAccountService);
    private confirmService = inject(ConfirmService);
    private toastService = inject(ToastService);

    searchTerm = '';
    sortColumn = '';
    sortDir: 'asc' | 'desc' = 'asc';
    activeTab = signal<'all' | 'Income' | 'Expense'>('all');
    showModal = signal(false);
    editingId = signal<string | null>(null);
    isSaving = signal(false);
    formError = signal('');
    formData = { type: 'Income', amount: 0, currency: 'TRY', exchangeRate: null as number | null, description: '', category: '', cariAccountId: '' };

    treasuryAccounts = signal<{ id: string; channel: TreasuryChannel; name: string; currency: string }[]>([]);
    treasuryLoading = signal(false);
    treasurySelection = '';

    loadTreasuryAccounts(): void {
        if (!this.accountingService || this.treasuryLoading()) return;
        this.treasuryLoading.set(true);
        forkJoin({
            cash: this.accountingService.getCashAccounts(),
            bank: this.accountingService.getBankAccounts()
        }).subscribe({
            next: ({ cash, bank }) => {
                this.treasuryAccounts.set([
                    ...cash.map(a => ({ id: a.id, channel: TreasuryChannel.Cash, name: a.name || a.code || a.id, currency: a.currency || 'TRY' })),
                    ...bank.map(a => ({ id: a.id, channel: TreasuryChannel.Bank, name: a.bankName + ' · ' + a.iban, currency: a.currency || 'TRY' }))
                ]);
                this.treasuryLoading.set(false);
            },
            error: () => {
                this.treasuryLoading.set(false);
                this.toastService.error('Hata', 'Kasa ve banka hesapları yüklenemedi.');
            }
        });
    }

    chooseTreasuryAccount(id: string): void {
        this.treasurySelection = id;
        const account = this.treasuryAccounts().find(a => a.channel + ':' + a.id === id);
        if (account) {
            this.formData.currency = account.currency;
            this.formData.exchangeRate = null;
        }
    }

    cariAccounts = signal<CariAccount[]>([]);
    cariSearch = "";
    cariSearchResults = signal<CariAccount[] | null>(null);
    private cariSearchVersion = 0;
    cariMap = signal<Record<string, string>>({});
    items = signal<any[]>([]);

    ngOnInit(): void {
        this.loadCariAccounts();
        this.loadItems();
    }

    private loadCariAccounts(): void {
        this.cariAccountService.getAll({ pageSize: 200 }).subscribe({
            next: (data) => {
                this.cariAccounts.set(data);
                const map: Record<string, string> = {};
                data.forEach(c => map[c.id] = c.name);
                this.cariMap.set(map);
                // Re-map items if already loaded
                if (this.items().length) this.loadItems();
            },
            error: () => {}
        });
    }

    loadItems(): void {
        this.financeService.getAll().subscribe({
            next: (data) => {
                const map = this.cariMap();
                this.items.set(data.map(m => ({
                    id: m.id,
                    cariAccountId: m.cariAccountId,
                    linkedSource: m.linkedSource ?? null,
                    type: m.type === FinanceMovementType.Income ? 'Income' : 'Expense',
                    amount: m.amount,
                    currency: m.currency ?? "TRY", originalAmount: m.originalAmount, exchangeRate: m.exchangeRate,
                    description: m.description || '',
                    category: m.referenceNo || '—',
                    cariAccountName: map[m.cariAccountId] || m.cariAccountId.substring(0, 8) + '...',
                    createdAt: m.movementDateUtc?.split('T')[0] || ''
                })));
            },
            error: () => this.toastService.error('Hata', 'Finans hareketleri yüklenemedi.')
        });
    }

    sort(col: string): void {
        if (this.sortColumn === col) { this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc'; }
        else { this.sortColumn = col; this.sortDir = 'asc'; }
    }

    get filteredItems() {
        let list = this.items();
        if (this.activeTab() !== 'all') list = list.filter(i => i.type === this.activeTab());
        const t = this.searchTerm.toLowerCase();
        if (t) list = list.filter(i => i.description.toLowerCase().includes(t) || i.category.toLowerCase().includes(t) || i.cariAccountName.toLowerCase().includes(t));
        if (this.sortColumn) {
            const dir = this.sortDir === 'asc' ? 1 : -1;
            const col = this.sortColumn;
            list = [...list].sort((a, b) => typeof a[col] === 'number' ? dir * (a[col] - b[col]) : dir * String(a[col]).localeCompare(String(b[col]), 'tr'));
        }
        return list;
    }

    get totalIncome() { return this.items().filter(i => i.type === 'Income').reduce((s, i) => s + i.amount, 0); }
    get totalExpense() { return this.items().filter(i => i.type === 'Expense').reduce((s, i) => s + i.amount, 0); }
    get netBalance() { return this.totalIncome - this.totalExpense; }

    openAddModal(): void {
        this.treasurySelection = "";
        this.editingId.set(null);
        this.resetCariSearch();
        this.formData = { type: 'Income', amount: 0, currency: 'TRY', exchangeRate: null as number | null, description: '', category: '', cariAccountId: '' };
        this.formError.set('');
        this.showModal.set(true);
    }
    get eligibleAccounts(): CariAccount[] {
        const type = this.formData.type === 'Income' ? CariType.Buyer : CariType.Supplier;
        const results = this.cariSearchResults() ?? this.cariAccounts();
        const selected = this.cariAccounts().find(account => account.id === this.formData.cariAccountId);
        const options = selected && !results.some(account => account.id === selected.id) ? [selected, ...results] : results;
        return options.filter(account => account.type === type || account.type === CariType.Both);
    }

    changeMovementType(type: string): void {
        this.formData.type = type;
        this.resetCariSearch();
        if (!this.eligibleAccounts.some(account => account.id === this.formData.cariAccountId))
            this.formData.cariAccountId = '';
    }

    searchCari(value: string): void {
        this.cariSearch = value;
        const version = ++this.cariSearchVersion;
        if (!value.trim()) {
            this.cariSearchResults.set(null);
            return;
        }
        const query = { q: value.trim(), pageSize: 50 };
        const request = this.formData.type === 'Income' ? this.cariAccountService.getBuyers(query) : this.cariAccountService.getSuppliers(query);
        request.subscribe({
            next: accounts => {
                if (version !== this.cariSearchVersion) return;
                this.cariSearchResults.set(accounts);
                this.cariAccounts.update(current => {
                    const known = new Map(current.map(account => [account.id, account]));
                    accounts.forEach(account => known.set(account.id, account));
                    return [...known.values()];
                });
            },
            error: () => {
                if (version === this.cariSearchVersion) this.toastService.error('Hata', 'Cari hesaplar aranamadı.');
            }
        });
    }

    private resetCariSearch(): void {
        this.cariSearch = '';
        this.cariSearchResults.set(null);
        ++this.cariSearchVersion;
    }

    linkedSourceLabel(source: string): string {
        switch (source) {
            case 'CheckNote': return 'Çek / Senet';
            case 'BankMatch': return 'Banka eşleştirmesi';
            case 'Bank': return 'Banka kaydı';
            case 'Cash': return 'Kasa kaydı';
            default: return 'Bağımsız';
        }
    }

    openEditModal(item: any): void {
        this.treasurySelection = "";
        if (item.linkedSource) return;
        this.editingId.set(item.id);
        this.resetCariSearch();
        this.formData = { type: item.type, amount: item.originalAmount ?? item.amount, currency: item.currency ?? "TRY", exchangeRate: item.exchangeRate ?? null, description: item.description,
            category: item.category === '—' ? '' : item.category, cariAccountId: item.cariAccountId };
        this.formError.set('');
        this.showModal.set(true);
        if (!this.cariAccounts().some(account => account.id === item.cariAccountId)) {
            this.cariAccountService.getById(item.cariAccountId).subscribe({
                next: account => this.cariAccounts.update(accounts => [...accounts, account]),
                error: () => this.formError.set('Cari hesap yüklenemedi.')
            });
        }
    }

    closeModal(): void { this.showModal.set(false); }

    save(): void {
        if (this.isSaving()) return;
        if (!this.formData.cariAccountId) {
            this.formError.set('Lütfen bir cari hesap seçin.');
            return;
        }
        if (!Number.isFinite(this.formData.amount) || this.formData.amount <= 0 || Math.abs(this.formData.amount * 100 - Math.round(this.formData.amount * 100)) > 0.000001) {
            this.formError.set('Kuruş hassasiyetinde pozitif bir tutar girin.');
            return;
        }

        const currency = this.formData.currency.trim().toUpperCase();
        const rate = this.formData.exchangeRate;
        if (!/^[A-Z]{3}$/.test(currency) || (currency !== 'TRY' &&
            (!rate || !Number.isFinite(rate) || rate <= 0 || rate >= 10000000000 ||
                Math.abs(Number(rate.toFixed(8)) - rate) > Number.EPSILON * Math.max(1, rate) || this.formData.amount * rate < 0.005))) {
            this.formError.set('Geçerli para birimi ve en fazla 8 ondalıklı pozitif kur girin.');
            return;
        }

        const treasury = this.treasuryAccounts().find(a => a.channel + ':' + a.id === this.treasurySelection);
        if (!this.editingId() && this.treasurySelection && (!treasury || !this.accountingService || treasury.currency !== currency)) {
            this.formError.set('Kasa veya banka hesabının para birimini kontrol edin.');
            return;
        }
        this.isSaving.set(true);
        this.formError.set('');

        const request: CreateFinanceMovementRequest = {
            cariAccountId: this.formData.cariAccountId,
            type: this.formData.type === 'Income' ? FinanceMovementType.Income : FinanceMovementType.Expense,
            amount: this.formData.amount, currency, exchangeRate: currency === "TRY" ? undefined : rate ?? undefined,
            description: this.formData.description || undefined,
            referenceNo: this.formData.category || undefined
        };

        const editingId = this.editingId();
        const operation: Observable<unknown> = editingId ? this.financeService.update(editingId, request)
            : treasury && this.accountingService
                ? this.accountingService.createCollectionPayment({ ...request, channel: treasury.channel, treasuryAccountId: treasury.id })
                : this.financeService.create(request);
        operation.subscribe({
            next: () => {
                this.isSaving.set(false);
                this.closeModal();
                this.loadItems();
            },
            error: (err) => {
                this.isSaving.set(false);
                this.formError.set(err.error?.detail || (typeof err.error === 'string' ? err.error : 'Hareket kaydedilemedi.'));
            }
        });
    }

    async deleteItem(id: string): Promise<void> {
        if (this.items().some(item => item.id === id && item.linkedSource)) return;
        const confirmed = await this.confirmService.confirm({
            title: 'Silme Onayı',
            message: 'Bu hareketi silmek istediğinize emin misiniz?',
            confirmText: 'Sil',
            type: 'danger'
        });
        if (!confirmed) return;
        this.financeService.delete(id).subscribe({
            next: () => { this.loadItems(); this.toastService.success('Silindi', 'Finans hareketi silindi'); },
            error: (err) => this.toastService.error('Hata', err.error?.detail || (typeof err.error === 'string' ? err.error : 'Silme başarısız.'))
        });
    }
}
