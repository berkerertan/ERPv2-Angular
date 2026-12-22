import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
    AccountType,
    ChartOfAccountDto,
    UpsertChartOfAccountRequest,
    JournalEntryDto,
    TrialBalanceRow,
    AccountingPeriod,
    PeriodChecklist,
    AccountLedgerPage,
    JournalEntryStatus,
    UpsertJournalEntryRequest,
    CashAccountDto,
    UpsertCashAccountRequest,
    CashTransactionDto,
    CreateCashTransactionRequest,
    BankAccountDto,
    UpsertBankAccountRequest,
    BankTransactionDto,
    CreateBankTransactionRequest,
    CreateCollectionPaymentRequest,
    CreateTreasuryTransferRequest,
    CollectionPaymentResultDto
} from '../models/accounting.model';

export interface OfficialExchangeRate {
    currency: string;
    buying: number;
    selling: number;
}

export interface DailyExchangeRate {
    rateDate: string;
    sourceCurrency: string;
    targetCurrency: string;
    rate: number;
}

@Injectable({ providedIn: 'root' })
export class AccountingService {
    private readonly apiUrl = `${environment.apiUrl}/api/accounting`;

    constructor(private http: HttpClient) {}

    getOfficialExchangeRates(date: string): Observable<OfficialExchangeRate[]> {
        return this.http.get<OfficialExchangeRate[]>(this.apiUrl + '/exchange-rates/tcmb', { params: new HttpParams().set('date', date) });
    }

    getExchangeRates(date: string): Observable<DailyExchangeRate[]> {
        const params = new HttpParams().set('from', date).set('to', date);
        return this.http.get<DailyExchangeRate[]>(this.apiUrl + '/exchange-rates', { params });
    }

    saveExchangeRate(rate: DailyExchangeRate): Observable<DailyExchangeRate> {
        return this.http.put<DailyExchangeRate>(this.apiUrl + '/exchange-rates', rate);
    }

    createTreasuryTransfer(request: CreateTreasuryTransferRequest): Observable<string> {
        return this.http.post<string>(this.apiUrl + '/treasury-transfers', request);
    }

    cancelTreasuryTransfer(id: string): Observable<void> {
        return this.http.delete<void>(this.apiUrl + '/treasury-transfers/' + id);
    }

    getAccountingPeriods(): Observable<AccountingPeriod[]> {
        return this.http.get<AccountingPeriod[]>(`${this.apiUrl}/periods`);
    }

    getPeriodChecklist(year: number, month: number): Observable<PeriodChecklist> {
        return this.http.get<PeriodChecklist>(`${this.apiUrl}/periods/${year}/${month}/checklist`);
    }

    setAccountingPeriod(year: number, month: number, isClosed: boolean, reason: string): Observable<void> {
        return this.http.put<void>(`${this.apiUrl}/periods/${year}/${month}`, { isClosed, reason });
    }

    getTrialBalance(from?: string, to?: string): Observable<TrialBalanceRow[]> {
        let params = new HttpParams();
        if (from) params = params.set('from', from);
        if (to) params = params.set('to', to);
        return this.http.get<TrialBalanceRow[]>(`${this.apiUrl}/trial-balance`, { params });
    }

    exportTrialBalance(from?: string, to?: string): Observable<Blob> {
        let params = new HttpParams();
        if (from) params = params.set('from', from);
        if (to) params = params.set('to', to);
        return this.http.get(`${this.apiUrl}/trial-balance/export`, { params, responseType: 'blob' });
    }

    getAccountLedger(id: string, page: number, from?: string, to?: string): Observable<AccountLedgerPage> {
        let params = new HttpParams().set('page', page);
        if (from) params = params.set('from', from);
        if (to) params = params.set('to', to);
        return this.http.get<AccountLedgerPage>(`${this.apiUrl}/chart-of-accounts/${id}/ledger`, { params });
    }

    exportAccountLedger(id: string, from?: string, to?: string): Observable<Blob> {
        let params = new HttpParams();
        if (from) params = params.set('from', from);
        if (to) params = params.set('to', to);
        return this.http.get(`${this.apiUrl}/chart-of-accounts/${id}/ledger/export`, { params, responseType: 'blob' });
    }

    // ── Chart of Accounts ──────────────────────────────────────────────
    getChartOfAccounts(q?: string, type?: AccountType, isActive?: boolean): Observable<ChartOfAccountDto[]> {
        let params = new HttpParams();
        if (q) params = params.set('q', q);
        if (type !== undefined) params = params.set('type', type.toString());
        if (isActive !== undefined) params = params.set('isActive', isActive.toString());
        return this.http.get<ChartOfAccountDto[]>(`${this.apiUrl}/chart-of-accounts`, { params });
    }

    getChartOfAccount(id: string): Observable<ChartOfAccountDto> {
        return this.http.get<ChartOfAccountDto>(`${this.apiUrl}/chart-of-accounts/${id}`);
    }

    // Backend returns Guid (string) on 201 Created
    createChartOfAccount(req: UpsertChartOfAccountRequest): Observable<string> {
        return this.http.post<string>(`${this.apiUrl}/chart-of-accounts`, req);
    }

    updateChartOfAccount(id: string, req: UpsertChartOfAccountRequest): Observable<void> {
        return this.http.put<void>(`${this.apiUrl}/chart-of-accounts/${id}`, req);
    }

    deleteChartOfAccount(id: string): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/chart-of-accounts/${id}`);
    }

    // ── Journal Entries ────────────────────────────────────────────────
    // Backend uses startDateUtc / endDateUtc (not fromDateUtc / toDateUtc)
    getJournalEntries(q?: string, status?: JournalEntryStatus, startDateUtc?: string, endDateUtc?: string, page?: number, pageSize?: number): Observable<JournalEntryDto[]> {
        let params = new HttpParams();
        if (q) params = params.set('q', q);
        if (status !== undefined) params = params.set('status', status.toString());
        if (startDateUtc) params = params.set('startDateUtc', startDateUtc);
        if (endDateUtc) params = params.set('endDateUtc', endDateUtc);
        if (page) params = params.set('page', page.toString());
        if (pageSize) params = params.set('pageSize', pageSize.toString());
        return this.http.get<JournalEntryDto[]>(`${this.apiUrl}/journal-entries`, { params });
    }

    getJournalEntry(id: string): Observable<JournalEntryDto> {
        return this.http.get<JournalEntryDto>(`${this.apiUrl}/journal-entries/${id}`);
    }

    createJournalEntry(req: UpsertJournalEntryRequest): Observable<string> {
        return this.http.post<string>(`${this.apiUrl}/journal-entries`, req);
    }

    updateJournalEntry(id: string, req: UpsertJournalEntryRequest): Observable<void> {
        return this.http.put<void>(`${this.apiUrl}/journal-entries/${id}`, req);
    }

    deleteJournalEntry(id: string): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/journal-entries/${id}`);
    }

    postJournalEntry(id: string): Observable<void> {
        return this.http.post<void>(`${this.apiUrl}/journal-entries/${id}/post`, {});
    }

    // Backend returns 201 Created with new entry Guid
    reverseJournalEntry(id: string): Observable<string> {
        return this.http.post<string>(`${this.apiUrl}/journal-entries/${id}/reverse`, {});
    }

    // ── Cash Accounts ──────────────────────────────────────────────────
    getCashAccounts(): Observable<CashAccountDto[]> {
        return this.http.get<CashAccountDto[]>(`${this.apiUrl}/cash-accounts`);
    }

    getCashAccount(id: string): Observable<CashAccountDto> {
        return this.http.get<CashAccountDto>(`${this.apiUrl}/cash-accounts/${id}`);
    }

    // Backend returns Guid (string) on 201 Created
    createCashAccount(req: UpsertCashAccountRequest): Observable<string> {
        return this.http.post<string>(`${this.apiUrl}/cash-accounts`, req);
    }

    updateCashAccount(id: string, req: UpsertCashAccountRequest): Observable<void> {
        return this.http.put<void>(`${this.apiUrl}/cash-accounts/${id}`, req);
    }

    deleteCashAccount(id: string): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/cash-accounts/${id}`);
    }

    // ── Cash Transactions ──────────────────────────────────────────────
    // Backend uses startDateUtc / endDateUtc
    getCashTransactions(cashAccountId?: string, startDateUtc?: string, endDateUtc?: string, page?: number, pageSize?: number): Observable<CashTransactionDto[]> {
        let params = new HttpParams();
        if (cashAccountId) params = params.set('cashAccountId', cashAccountId);
        if (startDateUtc) params = params.set('startDateUtc', startDateUtc);
        if (endDateUtc) params = params.set('endDateUtc', endDateUtc);
        if (page) params = params.set('page', page.toString());
        if (pageSize) params = params.set('pageSize', pageSize.toString());
        return this.http.get<CashTransactionDto[]>(`${this.apiUrl}/cash-transactions`, { params });
    }

    // Backend returns Guid (string) on 201 Created
    createCashTransaction(cashAccountId: string, req: CreateCashTransactionRequest): Observable<string> {
        return this.http.post<string>(`${this.apiUrl}/cash-accounts/${cashAccountId}/transactions`, req);
    }

    deleteCashTransaction(id: string): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/cash-transactions/${id}`);
    }

    getCashMatchCandidates(id: string): Observable<BankMatchCandidate[]> {
        return this.http.get<BankMatchCandidate[]>(this.apiUrl + '/cash-transactions/' + id + '/match-candidates');
    }

    unmatchCashTransaction(id: string): Observable<void> {
        return this.http.delete<void>(this.apiUrl + '/cash-transactions/' + id + '/match-finance-movement');
    }

    matchCashTransactionToFinanceMovement(cashTransactionId: string, financeMovementId: string): Observable<void> {
        return this.http.post<void>(`${this.apiUrl}/cash-transactions/${cashTransactionId}/match-finance-movement/${financeMovementId}`, {});
    }

    // ── Bank Accounts ──────────────────────────────────────────────────
    getBankAccounts(): Observable<BankAccountDto[]> {
        return this.http.get<BankAccountDto[]>(`${this.apiUrl}/bank-accounts`);
    }

    getBankAccount(id: string): Observable<BankAccountDto> {
        return this.http.get<BankAccountDto>(`${this.apiUrl}/bank-accounts/${id}`);
    }

    // Backend returns Guid (string) on 201 Created
    createBankAccount(req: UpsertBankAccountRequest): Observable<string> {
        return this.http.post<string>(`${this.apiUrl}/bank-accounts`, req);
    }

    updateBankAccount(id: string, req: UpsertBankAccountRequest): Observable<void> {
        return this.http.put<void>(`${this.apiUrl}/bank-accounts/${id}`, req);
    }

    deleteBankAccount(id: string): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/bank-accounts/${id}`);
    }

    // ── Bank Transactions ──────────────────────────────────────────────
    // Backend uses startDateUtc / endDateUtc
    getBankTransactions(bankAccountId?: string, startDateUtc?: string, endDateUtc?: string, page?: number, pageSize?: number): Observable<BankTransactionDto[]> {
        let params = new HttpParams();
        if (bankAccountId) params = params.set('bankAccountId', bankAccountId);
        if (startDateUtc) params = params.set('startDateUtc', startDateUtc);
        if (endDateUtc) params = params.set('endDateUtc', endDateUtc);
        if (page) params = params.set('page', page.toString());
        if (pageSize) params = params.set('pageSize', pageSize.toString());
        return this.http.get<BankTransactionDto[]>(`${this.apiUrl}/bank-transactions`, { params });
    }

    // Backend returns Guid (string) on 201 Created
    createBankTransaction(bankAccountId: string, req: CreateBankTransactionRequest): Observable<string> {
        return this.http.post<string>(`${this.apiUrl}/bank-accounts/${bankAccountId}/transactions`, req);
    }

    deleteBankTransaction(id: string): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/bank-transactions/${id}`);
    }

    matchBankTransactionToFinanceMovement(bankTransactionId: string, financeMovementId: string): Observable<void> {
        return this.http.post<void>(`${this.apiUrl}/bank-transactions/${bankTransactionId}/match-finance-movement/${financeMovementId}`, {});
    }

    getBankMatchCandidates(id: string): Observable<BankMatchCandidate[]> {
        return this.http.get<BankMatchCandidate[]>(this.apiUrl + '/bank-transactions/' + id + '/match-candidates');
    }

    importBankStatement(accountId: string, file: File): Observable<{ imported: number; skipped: number }> {
        const data = new FormData();
        data.append('file', file);
        return this.http.post<{ imported: number; skipped: number }>(
            this.apiUrl + '/bank-accounts/' + accountId + '/statement-import', data
        );
    }

    previewBankStatement(accountId: string, file: File): Observable<BankStatementPreview> {
        const data = new FormData();
        data.append('file', file);
        return this.http.post<BankStatementPreview>(
            this.apiUrl + '/bank-accounts/' + accountId + '/statement-import', data, { params: { preview: true } }
        );
    }

    unmatchBankTransaction(id: string): Observable<void> {
        return this.http.delete<void>(this.apiUrl + '/bank-transactions/' + id + '/match-finance-movement');
    }

    // ── Collections & Payments (Tahsilat/Ödeme) ────────────────────────
    createCollectionPayment(req: CreateCollectionPaymentRequest): Observable<CollectionPaymentResultDto> {
        return this.http.post<CollectionPaymentResultDto>(`${this.apiUrl}/collections-payments`, req);
    }
}

export interface BankMatchCandidate {
    id: string;
    cariName: string;
    movementDateUtc: string;
    referenceNo?: string;
}

export interface BankStatementPreview {
    pending: number;
    skipped: number;
    currentBalance: number;
    projectedBalance: number;
}
