import { Component, signal, OnInit, inject, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AccountingService, BankMatchCandidate, BankStatementPreview } from '../../core/services/accounting.service';
import {
    BankAccountDto, UpsertBankAccountRequest,
    CashAccountDto, UpsertCashAccountRequest,
    BankTransactionDto, CashTransactionDto,
    BankTransactionType, CashTransactionType, TreasuryChannel,
    CreateBankTransactionRequest, CreateCashTransactionRequest
} from '../../core/models/accounting.model';
import { ConfirmService } from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { ToastService } from '../../core/services/toast.service';
import { ErpCopilotService } from '../../core/services/erp-copilot.service';

type ActiveTab = 'bank' | 'cash';

@Component({
    selector: 'app-treasury',
    standalone: true,
    imports: [CommonModule, FormsModule],
    templateUrl: './treasury.component.html',
    styleUrls: ['./treasury.component.css', '../../shared/styles/crud-page.css']
})
export class TreasuryComponent implements OnInit {
    private accountingService = inject(AccountingService);
    private confirmService = inject(ConfirmService);
    private toastService = inject(ToastService);
    private copilot = inject(ErpCopilotService, { optional: true });

    activeTab = signal<ActiveTab>('bank');

    // ── Bank Accounts ─────────────────────────────────────────
    bankAccounts = signal<BankAccountDto[]>([]);
    bankTransactions = signal<BankTransactionDto[]>([]);
    bankTransactionsLoaded = signal(false);
    importingStatement = signal(false);
    statementPreview = signal<{ accountId: string; file: File; result: BankStatementPreview } | null>(null);

    previewStatement(input: HTMLInputElement): void {
        const account = this.selectedBankAccount();
        const file = input.files?.[0];
        if (!account || !file || this.importingStatement()) return;
        input.value = '';
        this.statementPreview.set(null);
        this.importingStatement.set(true);
        this.accountingService.previewBankStatement(account.id, file).subscribe({
            next: result => {
                this.importingStatement.set(false);
                if (this.selectedBankAccount()?.id === account.id) this.statementPreview.set({ accountId: account.id, file, result });
            },
            error: err => {
                this.importingStatement.set(false);
                this.toastService.error('Ekstre önizlenemedi', typeof err.error === 'string' ? err.error : 'Dosya biçimini kontrol edin.');
            }
        });
    }

    importStatement(): void {
        const account = this.selectedBankAccount();
        const preview = this.statementPreview();
        if (!account || !preview?.result.pending || account.id !== preview.accountId || this.importingStatement()) return;
        this.importingStatement.set(true);
        this.accountingService.importBankStatement(account.id, preview.file).subscribe({
            next: result => {
                this.importingStatement.set(false);
                this.statementPreview.set(null);
                this.loadBankAccounts();
                if (this.selectedBankAccount()?.id === account.id) this.selectBankAccount(account);
                this.toastService.success('Ekstre aktarıldı', `${result.imported} yeni hareket, ${result.skipped} önceden kayıtlı hareket.`);
            },
            error: err => {
                this.importingStatement.set(false);
                this.toastService.error('Ekstre aktarılamadı', typeof err.error === 'string' ? err.error : 'Dosya biçimini kontrol edin.');
            }
        });
    }
    onlyUnmatched = signal(false);
    private readonly unmatchedBankTransactions = computed(() => this.bankTransactions().filter(tx =>
        !tx.financeMovementId && (tx.type === BankTransactionType.Deposit || tx.type === BankTransactionType.Withdrawal)
    ));
    readonly visibleBankTransactions = computed(() =>
        this.onlyUnmatched() ? this.unmatchedBankTransactions() : this.bankTransactions()
    );
    readonly liquidityRadar = computed(() => {
        const banks = this.bankAccounts();
        const cashes = this.cashAccounts();
        const bankSum = this.totalBankBalance();
        const cashSum = this.totalCashBalance();
        const total = bankSum + cashSum;
        const bankSharePct = total > 0 ? Math.max(0, Math.min(100, Math.round((bankSum / total) * 100))) : 0;
        const cashSharePct = total > 0 ? 100 - bankSharePct : 0;
        const fxAccounts = [...banks, ...cashes].filter(a => (a.currency || 'TRY').toUpperCase() !== 'TRY').length;
        const unmatched = this.unmatchedSummary();
        return {
            bankSharePct,
            cashSharePct,
            fxAccounts,
            unmatchedCount: unmatched.count,
            unmatchedVolume: Math.round((unmatched.collections + unmatched.payments) * 100) / 100
        };
    });

    askCopilotLiquidity(): void {
        this.copilot?.open('Bugün toplam nakit, banka ve POS valör durumu nedir?');
    }

    readonly unmatchedSummary = computed(() => {
        const rows = this.unmatchedBankTransactions();
        const collectionCents = rows.filter(tx => tx.type === BankTransactionType.Deposit)
            .reduce((sum, tx) => sum + Math.round(tx.amount * 100), 0);
        const paymentCents = rows.filter(tx => tx.type === BankTransactionType.Withdrawal)
            .reduce((sum, tx) => sum + Math.round(tx.amount * 100), 0);
        return { count: rows.length, collections: collectionCents / 100, payments: paymentCents / 100 };
    });
    selectedBankAccount = signal<BankAccountDto | null>(null);
    matchingTransaction = signal<string | null>(null);
    matchCandidates = signal<BankMatchCandidate[] | null>(null);
    selectedCandidate = '';
    reconciling = signal(false);

    findMatches(id: string): void {
        this.matchingTransaction.set(id);
        this.matchCandidates.set(null);
        this.selectedCandidate = '';
        this.accountingService.getBankMatchCandidates(id).subscribe({
            next: rows => { if (this.matchingTransaction() === id) this.matchCandidates.set(rows); },
            error: () => {
                if (this.matchingTransaction() === id) this.matchingTransaction.set(null);
                this.toastService.error('Mutabakat', 'Uygun cari hareketler yüklenemedi.');
            }
        });
    }

    reconcile(tx: BankTransactionDto, undo = false): void {
        if (this.reconciling() || (!undo && !this.selectedCandidate)) return;
        this.reconciling.set(true);
        const request = undo ? this.accountingService.unmatchBankTransaction(tx.id)
            : this.accountingService.matchBankTransactionToFinanceMovement(tx.id, this.selectedCandidate);
        request.subscribe({
            next: () => {
                this.reconciling.set(false);
                const account = this.selectedBankAccount();
                if (account?.id === tx.bankAccountId) this.selectBankAccount(account);
                this.toastService.success('Mutabakat', undo ? 'Eşleştirme kaldırıldı.' : 'Banka ve cari hareket eşleştirildi.');
            },
            error: err => {
                this.reconciling.set(false);
                this.toastService.error('Mutabakat', typeof err.error === 'string' ? err.error : 'İşlem tamamlanamadı.');
            }
        });
    }

    // ── Cash Accounts ─────────────────────────────────────────
    cashAccounts = signal<CashAccountDto[]>([]);
    cashTransactions = signal<CashTransactionDto[]>([]);
    selectedCashAccount = signal<CashAccountDto | null>(null);

    matchingCashTransaction = signal<string | null>(null);
    cashMatchCandidates = signal<BankMatchCandidate[] | null>(null);
    selectedCashCandidate = '';
    reconcilingCash = signal(false);

    findCashMatches(id: string): void {
        this.matchingCashTransaction.set(id);
        this.cashMatchCandidates.set(null);
        this.selectedCashCandidate = '';
        this.accountingService.getCashMatchCandidates(id).subscribe({
            next: rows => {
                if (this.matchingCashTransaction() === id) this.cashMatchCandidates.set(rows);
            },
            error: () => {
                if (this.matchingCashTransaction() === id) this.matchingCashTransaction.set(null);
                this.toastService.error('Kasa mutabakatı', 'Uygun cari hareketler yüklenemedi.');
            }
        });
    }

    reconcileCash(tx: CashTransactionDto, undo = false): void {
        if (this.reconcilingCash() || (!undo && !this.selectedCashCandidate)) return;
        this.reconcilingCash.set(true);
        const request = undo ? this.accountingService.unmatchCashTransaction(tx.id)
            : this.accountingService.matchCashTransactionToFinanceMovement(tx.id, this.selectedCashCandidate);
        request.subscribe({
            next: () => {
                this.reconcilingCash.set(false);
                const account = this.selectedCashAccount();
                if (account?.id === tx.cashAccountId) this.selectCashAccount(account);
                this.toastService.success('Kasa mutabakatı', undo ? 'Eşleştirme kaldırıldı.' : 'Kasa ve cari hareket eşleştirildi.');
            },
            error: err => {
                this.reconcilingCash.set(false);
                this.toastService.error('Kasa mutabakatı', typeof err.error === 'string' ? err.error : 'İşlem tamamlanamadı.');
            }
        });
    }

    // ── Stats ─────────────────────────────────────────────────
    totalBankBalance = computed(() => this.bankAccounts().filter(a => (a.currency || 'TRY') === 'TRY').reduce((s, a) => s + a.balance, 0));
    totalCashBalance = computed(() => this.cashAccounts().filter(a => (a.currency || 'TRY') === 'TRY').reduce((s, a) => s + a.balance, 0));
    totalBalance = computed(() => this.totalBankBalance() + this.totalCashBalance());

    readonly transferAccounts = computed(() => [
        ...this.cashAccounts().map(account => ({
            key: 'cash:' + account.id, id: account.id, channel: TreasuryChannel.Cash,
            name: account.name, currency: account.currency || 'TRY', balance: account.balance
        })),
        ...this.bankAccounts().map(account => ({
            key: 'bank:' + account.id, id: account.id, channel: TreasuryChannel.Bank,
            name: account.bankName + ' · ' + account.iban, currency: account.currency || 'TRY', balance: account.balance
        }))
    ]);
    readonly foreignCurrencyBalances = computed(() => {
        const sums = new Map<string, number>();
        for (const account of this.transferAccounts()) {
            if (account.currency !== 'TRY')
                sums.set(account.currency, (sums.get(account.currency) ?? 0) + Math.round(account.balance * 100));
        }
        return Array.from(sums, ([currency, cents]) => ({ currency, balance: cents / 100 }));
    });
    showTransferModal = signal(false);
    transferSaving = signal(false);
    transferError = signal('');
    transferForm = { transferId: '', source: '', target: '', amount: 0, exchangeRate: null as number | null, description: '', date: '' };

    openTransferModal(): void {
        this.officialRates.set(null);
        this.transferForm = { transferId: crypto.randomUUID(), source: '', target: '', amount: 0, exchangeRate: null, description: '', date: new Date().toISOString().slice(0, 10) };
        this.transferError.set('');
        this.showTransferModal.set(true);
    }

    get transferSource() {
        return this.transferAccounts().find(account => account.key === this.transferForm.source);
    }

    get transferTarget() {
        return this.transferAccounts().find(account => account.key === this.transferForm.target);
    }

    get requiresTransferRate(): boolean {
        return !!this.transferSource && !!this.transferTarget && this.transferSource.currency !== this.transferTarget.currency;
    }

    get projectedTransferAmount(): number | null {
        const rate = this.requiresTransferRate ? this.transferForm.exchangeRate : 1;
        if (!this.transferSource || !this.transferTarget || !rate || rate <= 0 || this.transferForm.amount <= 0) return null;
        return this.transferForm.amount * rate;
    }

    transferPairChanged(): void {
        this.officialRates.set(null);
        this.transferForm.exchangeRate = null;
        this.transferError.set('');
    }

    rateLoading = signal(false);
    officialRates = signal<{ buying: number; selling: number } | null>(null);

    loadOfficialRate(): void {
        const source = this.transferSource;
        const target = this.transferTarget;
        const date = this.transferForm.date;
        const form = this.transferForm;
        if (!source || !target || !date || this.rateLoading()) return;
        this.officialRates.set(null);
        this.rateLoading.set(true);
        this.accountingService.getOfficialExchangeRates(date).subscribe({
            next: rows => {
                this.rateLoading.set(false);
                if (this.transferForm !== form || this.transferSource?.key !== source.key ||
                    this.transferTarget?.key !== target.key || this.transferForm.date !== date) return;
                const lira = { buying: 1, selling: 1 };
                const sourceRate = source.currency === 'TRY' ? lira : rows.find(r => r.currency === source.currency);
                const targetRate = target.currency === 'TRY' ? lira : rows.find(r => r.currency === target.currency);
                if (!sourceRate || !targetRate) {
                    this.toastService.error('TCMB kuru', 'Seçilen para birimleri bültende bulunamadı.');
                    return;
                }
                this.officialRates.set({
                    buying: Number((sourceRate.buying / targetRate.selling).toFixed(8)),
                    selling: Number((sourceRate.selling / targetRate.buying).toFixed(8))
                });
            },
            error: err => {
                this.rateLoading.set(false);
                this.toastService.error('TCMB kuru', typeof err.error === 'string' ? err.error : 'Kur bilgisine ulaşılamadı.');
            }
        });
    }

    useDailyRate(): void {
        const source = this.transferSource;
        const target = this.transferTarget;
        const date = this.transferForm.date;
        const form = this.transferForm;
        if (!source || !target || !date || this.rateLoading()) return;
        this.rateLoading.set(true);
        this.accountingService.getExchangeRates(date).subscribe({
            next: rows => {
                this.rateLoading.set(false);
                if (this.transferForm !== form || this.transferSource?.key !== source.key ||
                    this.transferTarget?.key !== target.key || this.transferForm.date !== date) return;
                const row = rows.find(r => r.sourceCurrency === source.currency && r.targetCurrency === target.currency);
                if (row) this.transferForm.exchangeRate = row.rate;
                else this.toastService.error('Günlük kur', 'Bu tarih ve para birimi için kayıtlı kur bulunamadı.');
            },
            error: () => {
                this.rateLoading.set(false);
                this.toastService.error('Günlük kur', 'Kur yüklenemedi.');
            }
        });
    }

    saveDailyRate(): void {
        const source = this.transferSource;
        const target = this.transferTarget;
        const { date, exchangeRate: rate } = this.transferForm;
        if (!source || !target || !date || !rate || rate <= 0 || this.rateLoading()) return;
        this.rateLoading.set(true);
        this.accountingService.saveExchangeRate({
            rateDate: date, sourceCurrency: source.currency, targetCurrency: target.currency, rate
        }).subscribe({
            next: () => {
                this.rateLoading.set(false);
                this.toastService.success('Günlük kur', 'Kur kaydedildi.');
            },
            error: () => {
                this.rateLoading.set(false);
                this.toastService.error('Günlük kur', 'Kur kaydedilemedi.');
            }
        });
    }

    transferRateLabel(tx: CashTransactionDto | BankTransactionDto): string {
        if (!tx.treasuryExchangeRate || !tx.treasurySourceCurrency || !tx.treasuryTargetCurrency ||
            tx.treasurySourceCurrency === tx.treasuryTargetCurrency) return '';
        return '1 ' + tx.treasurySourceCurrency + ' = ' +
            tx.treasuryExchangeRate.toLocaleString('tr-TR', { maximumFractionDigits: 8 }) + ' ' + tx.treasuryTargetCurrency;
    }

    saveTransfer(): void {
        if (this.transferSaving()) return;
        const source = this.transferSource;
        const target = this.transferTarget;
        const amount = this.transferForm.amount;
        if (!source || !target || source.key === target.key ||
            !Number.isFinite(amount) || amount <= 0 || Math.abs(Math.round(amount * 100) - amount * 100) > 0.000001) {
            this.transferError.set('Farklı iki hesap ve geçerli tutar seçin.');
            return;
        }
        const rate = this.requiresTransferRate ? this.transferForm.exchangeRate : 1;
        if (rate == null || !Number.isFinite(rate) || rate <= 0 || rate >= 10000000000 ||
            Math.abs(Number(rate.toFixed(8)) - rate) > Number.EPSILON * Math.max(1, rate)) {
            this.transferError.set('Hedef para birimi cinsinden pozitif, en fazla 8 ondalık basamaklı kur girin.');
            return;
        }
        if (amount * rate < 0.005) {
            this.transferError.set('Hedef tutar en az 0,01 olmalıdır.');
            return;
        }
        this.transferSaving.set(true);
        this.transferError.set('');
        this.accountingService.createTreasuryTransfer({
            transferId: this.transferForm.transferId,
            sourceChannel: source.channel, sourceAccountId: source.id,
            targetChannel: target.channel, targetAccountId: target.id, amount,
            exchangeRate: rate,
            description: this.transferForm.description || undefined,
            transactionDateUtc: this.transferForm.date || undefined
        }).subscribe({
            next: () => {
                this.transferSaving.set(false);
                this.showTransferModal.set(false);
                this.refreshTreasury();
                this.toastService.success('Virman', 'Her iki hesap hareketi kaydedildi.');
            },
            error: err => {
                this.transferSaving.set(false);
                this.transferError.set(typeof err.error === 'string' ? err.error : 'Virman kaydedilemedi. Tekrar deneyebilirsiniz.');
            }
        });
    }

    private refreshTreasury(): void {
        this.loadBankAccounts();
        this.loadCashAccounts();
        const bank = this.selectedBankAccount();
        const cash = this.selectedCashAccount();
        if (bank) this.selectBankAccount(bank);
        if (cash) this.selectCashAccount(cash);
    }

    async cancelTransfer(id: string): Promise<void> {
        if (this.transferSaving()) return;
        const confirmed = await this.confirmService.confirm({
            title: 'Virman iptali', message: 'Virmanın iki hesap hareketi de iptal edilecek ve bakiyeler geri alınacaktır.',
            confirmText: 'Virmanı iptal et', type: 'danger'
        });
        if (!confirmed || this.transferSaving()) return;
        this.transferSaving.set(true);
        this.accountingService.cancelTreasuryTransfer(id).subscribe({
            next: () => {
                this.transferSaving.set(false);
                this.refreshTreasury();
                this.toastService.success('Virman', 'Virman iptal edildi.');
            },
            error: err => {
                this.transferSaving.set(false);
                this.toastService.error('Virman', typeof err.error === 'string' ? err.error : 'Virman iptal edilemedi.');
            }
        });
    }

    // ── Modals ────────────────────────────────────────────────
    showBankModal = signal(false);
    showCashModal = signal(false);
    showBankTxModal = signal(false);
    showCashTxModal = signal(false);
    isSaving = signal(false);
    formError = signal('');

    editingBankId = signal<string | null>(null);
    editingCashId = signal<string | null>(null);

    bankForm = { bankName: '', branchName: '', iban: '', currency: 'TRY' };
    cashForm = { code: '', name: '', currency: 'TRY' };

    bankTxForm = { type: BankTransactionType.Deposit as BankTransactionType, amount: 0, description: '', referenceNo: '', transactionDateUtc: new Date().toISOString().split('T')[0] };
    cashTxForm = { type: CashTransactionType.Income as CashTransactionType, amount: 0, description: '', referenceNo: '', transactionDateUtc: new Date().toISOString().split('T')[0] };

    // Enum exports
    readonly BankTransactionType = BankTransactionType;
    readonly CashTransactionType = CashTransactionType;

    // ── Lifecycle ─────────────────────────────────────────────
    ngOnInit(): void {
        this.loadBankAccounts();
        this.loadCashAccounts();
    }

    loadBankAccounts(): void {
        this.accountingService.getBankAccounts().subscribe({
            next: data => this.bankAccounts.set(data),
            error: () => this.toastService.error('Hata', 'Banka hesapları yüklenemedi.')
        });
    }

    loadCashAccounts(): void {
        this.accountingService.getCashAccounts().subscribe({
            next: data => this.cashAccounts.set(data),
            error: () => this.toastService.error('Hata', 'Kasa hesapları yüklenemedi.')
        });
    }

    // ── Bank Account CRUD ─────────────────────────────────────
    openAddBankModal(): void {
        this.editingBankId.set(null);
        this.bankForm = { bankName: '', branchName: '', iban: '', currency: 'TRY' };
        this.formError.set('');
        this.showBankModal.set(true);
    }

    openEditBankModal(acc: BankAccountDto): void {
        this.editingBankId.set(acc.id);
        this.bankForm = { bankName: acc.bankName || '', branchName: acc.branchName || '', iban: acc.iban || '', currency: acc.currency || 'TRY' };
        this.formError.set('');
        this.showBankModal.set(true);
    }

    saveBankAccount(): void {
        if (!this.bankForm.bankName.trim()) { this.formError.set('Banka adı zorunludur.'); return; }
        this.isSaving.set(true);
        this.formError.set('');
        const req: UpsertBankAccountRequest = {
            bankName: this.bankForm.bankName.trim(),
            branchName: this.bankForm.branchName || undefined,
            iban: this.bankForm.iban || undefined,
            currency: this.bankForm.currency || 'TRY'
        };
        const editing = this.editingBankId();
        if (editing) {
            this.accountingService.updateBankAccount(editing, req).subscribe({
                next: () => { this.isSaving.set(false); this.showBankModal.set(false); this.loadBankAccounts(); this.toastService.success('Başarılı', 'Banka hesabı güncellendi.'); },
                error: (err: any) => { this.isSaving.set(false); this.formError.set(err.error?.detail || err.error || 'İşlem başarısız.'); }
            });
            return;
        }

        this.accountingService.createBankAccount(req).subscribe({
            next: () => { this.isSaving.set(false); this.showBankModal.set(false); this.loadBankAccounts(); this.toastService.success('Başarılı', 'Banka hesabı oluşturuldu.'); },
            error: (err: any) => { this.isSaving.set(false); this.formError.set(err.error?.detail || err.error || 'İşlem başarısız.'); }
        });
    }

    async deleteBankAccount(acc: BankAccountDto): Promise<void> {
        const confirmed = await this.confirmService.confirm({ title: 'Silme Onayı', message: `"${acc.bankName}" banka hesabını silmek istediğinize emin misiniz?`, confirmText: 'Sil', type: 'danger' });
        if (!confirmed) return;
        this.accountingService.deleteBankAccount(acc.id).subscribe({
            next: () => { this.loadBankAccounts(); this.toastService.success('Silindi', 'Banka hesabı silindi.'); },
            error: (err) => this.toastService.error('Hata', err.error?.detail || 'Silme başarısız.')
        });
    }

    // ── Cash Account CRUD ─────────────────────────────────────
    openAddCashModal(): void {
        this.editingCashId.set(null);
        this.cashForm = { code: '', name: '', currency: 'TRY' };
        this.formError.set('');
        this.showCashModal.set(true);
    }

    openEditCashModal(acc: CashAccountDto): void {
        this.editingCashId.set(acc.id);
        this.cashForm = { code: acc.code || '', name: acc.name || '', currency: acc.currency || 'TRY' };
        this.formError.set('');
        this.showCashModal.set(true);
    }

    saveCashAccount(): void {
        if (!this.cashForm.name.trim()) { this.formError.set('Kasa adı zorunludur.'); return; }
        if (!this.cashForm.code.trim()) { this.formError.set('Kasa kodu zorunludur.'); return; }
        this.isSaving.set(true);
        this.formError.set('');
        const req: UpsertCashAccountRequest = { code: this.cashForm.code.trim(), name: this.cashForm.name.trim(), currency: this.cashForm.currency || 'TRY' };
        const editing = this.editingCashId();
        if (editing) {
            this.accountingService.updateCashAccount(editing, req).subscribe({
                next: () => { this.isSaving.set(false); this.showCashModal.set(false); this.loadCashAccounts(); this.toastService.success('Başarılı', 'Kasa güncellendi.'); },
                error: (err: any) => { this.isSaving.set(false); this.formError.set(err.error?.detail || err.error || 'İşlem başarısız.'); }
            });
            return;
        }

        this.accountingService.createCashAccount(req).subscribe({
            next: () => { this.isSaving.set(false); this.showCashModal.set(false); this.loadCashAccounts(); this.toastService.success('Başarılı', 'Kasa oluşturuldu.'); },
            error: (err: any) => { this.isSaving.set(false); this.formError.set(err.error?.detail || err.error || 'İşlem başarısız.'); }
        });
    }

    async deleteCashAccount(acc: CashAccountDto): Promise<void> {
        const confirmed = await this.confirmService.confirm({ title: 'Silme Onayı', message: `"${acc.name}" kasasını silmek istediğinize emin misiniz?`, confirmText: 'Sil', type: 'danger' });
        if (!confirmed) return;
        this.accountingService.deleteCashAccount(acc.id).subscribe({
            next: () => { this.loadCashAccounts(); this.toastService.success('Silindi', 'Kasa silindi.'); },
            error: (err) => this.toastService.error('Hata', err.error?.detail || 'Silme başarısız.')
        });
    }

    // ── Bank Transactions ─────────────────────────────────────
    selectBankAccount(acc: BankAccountDto): void {
        this.matchingTransaction.set(null);
        if (this.selectedBankAccount()?.id !== acc.id) this.statementPreview.set(null);
        if (this.selectedBankAccount()?.id !== acc.id) this.onlyUnmatched.set(false);
        this.selectedBankAccount.set(acc);
        this.bankTransactionsLoaded.set(false);
        this.bankTransactions.set([]);
        this.accountingService.getBankTransactions(acc.id).subscribe({
            next: data => {
                if (this.selectedBankAccount() !== acc) return;
                this.bankTransactions.set(data);
                this.bankTransactionsLoaded.set(true);
            },
            error: () => this.toastService.error('Hata', 'Banka hareketleri yüklenemedi.')
        });
    }

    openBankTxModal(): void {
        this.bankTxForm = { type: BankTransactionType.Deposit, amount: 0, description: '', referenceNo: '', transactionDateUtc: new Date().toISOString().split('T')[0] };
        this.formError.set('');
        this.showBankTxModal.set(true);
    }

    saveBankTx(): void {
        if (this.bankTxForm.amount <= 0) { this.formError.set('Tutar sıfırdan büyük olmalıdır.'); return; }
        const acc = this.selectedBankAccount();
        if (!acc) return;
        this.isSaving.set(true);
        this.formError.set('');
        const req: CreateBankTransactionRequest = {
            type: this.bankTxForm.type,
            amount: this.bankTxForm.amount,
            description: this.bankTxForm.description || undefined,
            referenceNo: this.bankTxForm.referenceNo || undefined,
            transactionDateUtc: this.bankTxForm.transactionDateUtc || undefined
        };
        this.accountingService.createBankTransaction(acc.id, req).subscribe({
            next: () => { this.isSaving.set(false); this.showBankTxModal.set(false); this.selectBankAccount(acc); this.loadBankAccounts(); this.toastService.success('Kaydedildi', 'Banka hareketi oluşturuldu.'); },
            error: (err) => { this.isSaving.set(false); this.formError.set(err.error?.detail || err.error || 'İşlem başarısız.'); }
        });
    }

    bankTxTypeLabel(type: BankTransactionType): string {
        const m: Record<number, string> = { [BankTransactionType.Deposit]: 'Yatırma', [BankTransactionType.Withdrawal]: 'Çekim', [BankTransactionType.TransferIn]: 'Virman girişi', [BankTransactionType.TransferOut]: 'Virman çıkışı' };
        return m[type] ?? '—';
    }

    // ── Cash Transactions ─────────────────────────────────────
    selectCashAccount(acc: CashAccountDto): void {
        this.selectedCashAccount.set(acc);
        this.matchingCashTransaction.set(null);
        this.cashMatchCandidates.set(null);
        this.selectedCashCandidate = '';
        this.cashTransactions.set([]);
        this.accountingService.getCashTransactions(acc.id).subscribe({
            next: data => { if (this.selectedCashAccount()?.id === acc.id) this.cashTransactions.set(data); },
            error: () => this.toastService.error('Hata', 'Kasa hareketleri yüklenemedi.')
        });
    }

    openCashTxModal(): void {
        this.cashTxForm = { type: CashTransactionType.Income, amount: 0, description: '', referenceNo: '', transactionDateUtc: new Date().toISOString().split('T')[0] };
        this.formError.set('');
        this.showCashTxModal.set(true);
    }

    saveCashTx(): void {
        if (this.cashTxForm.amount <= 0) { this.formError.set('Tutar sıfırdan büyük olmalıdır.'); return; }
        const acc = this.selectedCashAccount();
        if (!acc) return;
        this.isSaving.set(true);
        this.formError.set('');
        const req: CreateCashTransactionRequest = {
            type: this.cashTxForm.type,
            amount: this.cashTxForm.amount,
            description: this.cashTxForm.description || undefined,
            referenceNo: this.cashTxForm.referenceNo || undefined,
            transactionDateUtc: this.cashTxForm.transactionDateUtc || undefined
        };
        this.accountingService.createCashTransaction(acc.id, req).subscribe({
            next: () => { this.isSaving.set(false); this.showCashTxModal.set(false); this.selectCashAccount(acc); this.loadCashAccounts(); this.toastService.success('Kaydedildi', 'Kasa hareketi oluşturuldu.'); },
            error: (err) => { this.isSaving.set(false); this.formError.set(err.error?.detail || err.error || 'İşlem başarısız.'); }
        });
    }

    cashTxTypeLabel(type: CashTransactionType): string {
        const m: Record<number, string> = { [CashTransactionType.Income]: 'Gelir', [CashTransactionType.Expense]: 'Gider', [CashTransactionType.TransferIn]: 'Virman girişi', [CashTransactionType.TransferOut]: 'Virman çıkışı' };
        return m[type] ?? '—';
    }

    // Helpers
    fc(n: number, currency = 'TRY'): string { return n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ' + currency; }
}
