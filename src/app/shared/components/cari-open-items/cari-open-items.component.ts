import { Component, inject, input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { AccountingService } from '../../../core/services/accounting.service';
import { ChartOfAccountDto, AccountType } from '../../../core/models/accounting.model';
import { forkJoin, Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

interface OpenItem {
    id: string; invoiceId?: string; documentNo: string; dueDate: string; currency: string;
    originalAmount: number; remainingAmount: number; settledAmount: number; exchangeRate: number;
}
interface Candidate { id: string; referenceNo?: string; movementDateUtc: string; available: number; }
interface Settlement { id: string; journalEntryId?: string; amount: number; bookedTryAmount: number; settlementTryAmount: number; exchangeDifference: number; }

interface ValuationRow {
    id: string; documentNo: string; currency: string; dueDate: string; remainingAmount: number;
    bookedTryAmount: number; rate: number | null; valuedTryAmount: number | null; difference: number | null;
}
interface Valuation {
    rateDate: string; asOfUtc: string; rows: ValuationRow[]; totalBookedTry: number;
    missingRateCount: number; totalValuedTry: number | null; totalDifference: number | null;
}

@Component({
    selector: 'app-cari-open-items',
    standalone: true,
    imports: [CommonModule, FormsModule],
    templateUrl: './cari-open-items.component.html',
    styleUrls: ['../../styles/crud-page.css']
})
export class CariOpenItemsComponent {
    private http = inject(HttpClient);
    private accounting = inject(AccountingService);
    readonly cariAccountId = input.required<string>();
    readonly settlementType = input.required<number>();
    readonly items = signal<OpenItem[]>([]);
    readonly selected = signal<OpenItem | null>(null);
    readonly candidates = signal<Candidate[]>([]);
    readonly settlements = signal<Settlement[]>([]);
    readonly busy = signal(false);
    readonly opened = signal(false);
    readonly error = signal('');
    readonly today = new Date().toISOString().slice(0, 10);
    form = { documentNo: '', documentDate: this.today, dueDate: this.today, currency: 'TRY', amount: 0, exchangeRate: 1 };
    rateDate = this.today;
    readonly valuation = signal<Valuation | null>(null);

    loadValuation(): void {
        if (!this.rateDate) return;
        this.valuation.set(null);
        this.run(this.http.get<Valuation>(this.url + '/valuation', { params: { date: this.rateDate } }), result => this.valuation.set(result));
    }

    journalSettlement = signal<Settlement | null>(null);
    ledgers = signal<ChartOfAccountDto[]>([]);
    entryDate = this.today;
    cariLedgerId = '';
    differenceLedgerId = '';

    openJournal(settlement: Settlement): void {
        this.journalSettlement.set(settlement);
        this.cariLedgerId = '';
        this.differenceLedgerId = '';
        this.entryDate = this.today;
        this.run(this.accounting.getChartOfAccounts(undefined, undefined, true), rows => this.ledgers.set(rows));
    }

    get cariLedgers(): ChartOfAccountDto[] {
        const type = this.settlementType() === 1 ? AccountType.Asset : AccountType.Liability;
        return this.ledgers().filter(x => x.type === type);
    }

    get differenceLedgers(): ChartOfAccountDto[] {
        const difference = this.journalSettlement()?.exchangeDifference ?? 0;
        const signed = this.settlementType() === 1 ? difference : -difference;
        return this.ledgers().filter(x => x.type === (signed > 0 ? AccountType.Revenue : AccountType.Expense));
    }

    createJournal(): void {
        const item = this.selected();
        const settlement = this.journalSettlement();
        if (!item || !settlement || !this.cariLedgerId || !this.differenceLedgerId || !this.entryDate) return;
        this.run(this.http.post(this.url + '/' + item.id + '/settlements/' + settlement.id + '/journal', {
            cariAccountLedgerId: this.cariLedgerId, differenceLedgerId: this.differenceLedgerId, entryDate: this.entryDate
        }), () => { this.journalSettlement.set(null); this.reload(); });
    }

    financeMovementId = '';
    allocation = 0;

    private get url(): string { return environment.apiUrl + '/api/cari-accounts/' + this.cariAccountId() + '/open-items'; }

    open(): void { this.opened.set(true); this.reload(); }
    reload(): void {
        this.valuation.set(null);
        this.run(this.http.get<OpenItem[]>(this.url), rows => {
            this.items.set(rows);
            const current = this.selected();
            if (current) {
                const updated = rows.find(row => row.id === current.id);
                if (updated) this.select(updated);
                else this.selected.set(null);
            }
        });
    }

    create(): void {
        if (!this.form.documentNo.trim() || !this.form.amount || !this.form.documentDate || !this.form.dueDate) {
            this.error.set('Belge numarası, tarih, vade ve tutarı girin.');
            return;
        }
        this.run(this.http.post(this.url, { ...this.form, currency: this.form.currency.toUpperCase(), settlementType: this.settlementType() }), () => {
            this.form.documentNo = '';
            this.form.amount = 0;
            this.reload();
        });
    }

    select(item: OpenItem): void {
        this.selected.set(item);
        this.journalSettlement.set(null);
        this.financeMovementId = '';
        this.allocation = 0;
        this.candidates.set([]);
        this.settlements.set([]);
        this.run(forkJoin({
            candidates: this.http.get<Candidate[]>(this.url + '/' + item.id + '/candidates'),
            settlements: this.http.get<Settlement[]>(this.url + '/' + item.id + '/settlements')
        }), result => {
            this.candidates.set(result.candidates);
            this.settlements.set(result.settlements);
        });
    }

    allocate(): void {
        const item = this.selected();
        if (!item || !this.financeMovementId || this.allocation <= 0) return;
        this.run(this.http.post(this.url + '/' + item.id + '/settlements', {
            financeMovementId: this.financeMovementId, amount: this.allocation
        }), () => this.reload());
    }

    undo(settlement: Settlement): void {
        const item = this.selected();
        if (item) this.run(this.http.delete(this.url + '/' + item.id + '/settlements/' + settlement.id), () => this.reload());
    }

    remove(item: OpenItem): void {
        this.run(this.http.delete(this.url + '/' + item.id), () => this.reload());
    }

    private run<T>(operation: Observable<T>, next: (value: T) => void): void {
        if (this.busy()) return;
        this.busy.set(true);
        this.error.set('');
        operation.subscribe({
            next: value => { this.busy.set(false); next(value); },
            error: err => {
                this.busy.set(false);
                this.error.set(err.error?.detail || (typeof err.error === 'string' ? err.error : 'İşlem tamamlanamadı.'));
            }
        });
    }
}
