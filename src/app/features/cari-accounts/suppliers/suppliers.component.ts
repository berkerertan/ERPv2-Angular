import { Component, signal, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { CariAccountService } from '../../../core/services/cari-account.service';
import { ConfirmService } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { ToastService } from '../../../core/services/toast.service';

interface ExcelUploadResult {
    totalRows: number;
    createdCount: number;
    failedCount: number;
    errors?: string[];
}

@Component({
    selector: 'app-suppliers',
    standalone: true,
    imports: [CommonModule, FormsModule],
    templateUrl: './suppliers.component.html',
    styleUrls: ['./suppliers.component.css', '../../../shared/styles/crud-page.css']
})
export class SuppliersComponent implements OnInit {
    private confirmService = inject(ConfirmService);
    private toastService = inject(ToastService);

    searchTerm = '';
    sortColumn = '';
    sortDir: 'asc' | 'desc' = 'asc';
    statusUpdating = signal<string | null>(null);
    statusFilter = signal<'all' | 'active' | 'inactive'>('all');
    showModal = signal(false);
    showDetailModal = signal(false);
    editingAccount = signal<any>(null);
    selectedAccount = signal<any>(null);
    saveError = signal('');

    // Excel upload state
    showExcelModal = signal(false);
    excelFile = signal<File | null>(null);
    excelUploading = signal(false);
    excelResult = signal<ExcelUploadResult | null>(null);
    isDragOver = signal(false);

    formData = {
        code: '', name: '', phone: '', email: '', address: '',
        taxNumber: '', taxOffice: '', city: '', contactPerson: '', notes: '', supplierLeadTimeDays: 0, riskLimit: 0, maturityDays: 0
    };

    accounts = signal<any[]>([]);
    page = signal(1);
    hasMore = signal(false);
    loading = signal(false);
    private loadVersion = 0;

    constructor(private cariService: CariAccountService, private router: Router) {}

    ngOnInit(): void {
        this.loadAccounts();
    }

    changePage(page: number): void {
        this.page.set(page);
        this.loadAccounts();
    }

    loadAccounts(): void {
        const version = ++this.loadVersion;
        const isActive = this.statusFilter() === 'all' ? undefined : this.statusFilter() === 'active';
        this.loading.set(true);
        this.cariService.getSuppliers({ page: this.page(), pageSize: 50, q: this.searchTerm, isActive }).subscribe({
            next: (data) => {
                if (version !== this.loadVersion) return;
                this.loading.set(false);
                this.hasMore.set(data.length === 50);
                this.accounts.set(data.map(a => ({
                    id: a.id,
                    code: a.code || '',
                    name: a.name,
                    phone: a.phone ?? '',
                    email: a.email ?? '',
                    address: a.address ?? '',
                    taxNumber: a.taxNumber ?? '',
                    taxOffice: a.taxOffice ?? '',
                    city: a.city ?? '',
                    contactPerson: a.contactPerson ?? '',
                    supplierLeadTimeDays: a.supplierLeadTimeDays ?? 0,
                    type: a.type, riskLimit: a.riskLimit, maturityDays: a.maturityDays, notes: a.notes ?? '',
                    balance: a.currentBalance,
                    totalPurchase: 0,
                    totalPayments: 0,
                    remainingDebt: Math.abs(a.currentBalance),
                    orderCount: 0,
                    lastOrder: '-',
                    isActive: a.isActive ?? true,
                    rating: 0
                })));
            },
            error: () => {
                if (version !== this.loadVersion) return;
                this.loading.set(false);
                this.hasMore.set(false);
                this.accounts.set([]);
                this.toastService.error('Hata', 'Tedarikçiler yüklenemedi.');
            }
        });
    }

    sort(col: string): void {
        if (this.sortColumn === col) { this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc'; }
        else { this.sortColumn = col; this.sortDir = 'asc'; }
    }

    get filteredAccounts() {
        let items = this.accounts();
        if (this.statusFilter() === 'active') items = items.filter(a => a.isActive);
        if (this.statusFilter() === 'inactive') items = items.filter(a => !a.isActive);
        if (this.sortColumn) {
            const dir = this.sortDir === 'asc' ? 1 : -1;
            const col = this.sortColumn;
            items = [...items].sort((a, b) => typeof a[col] === 'number' ? dir * (a[col] - b[col]) : dir * String(a[col]).localeCompare(String(b[col]), 'tr'));
        }
        return items;
    }

    get totalBalance() { return this.accounts().reduce((s, a) => s + a.balance, 0); }
    get activeCount() { return this.accounts().filter(a => a.isActive).length; }
    get totalPurchaseSum() { return this.accounts().reduce((s, a) => s + a.totalPurchase, 0); }
    get totalPaymentsSum() { return this.accounts().reduce((s, a) => s + a.totalPayments, 0); }
    get totalDebtSum() { return this.accounts().reduce((s, a) => s + a.remainingDebt, 0); }

    getRatingStars(rating: number): string {
        return '★'.repeat(Math.round(rating)) + '☆'.repeat(5 - Math.round(rating));
    }

    openAddModal(): void {
        this.editingAccount.set(null);
        this.saveError.set('');
        this.formData = { code: '', name: '', phone: '', email: '', address: '', taxNumber: '', taxOffice: '', city: '', contactPerson: '', notes: '', supplierLeadTimeDays: 0, riskLimit: 0, maturityDays: 0 };
        this.showModal.set(true);
    }

    openEditModal(account: any): void {
        this.editingAccount.set(account);
        this.saveError.set('');
        this.formData = {
            code: account.code || '', name: account.name, phone: account.phone, email: account.email, address: account.address,
            taxNumber: account.taxNumber, taxOffice: account.taxOffice, city: account.city,
            contactPerson: account.contactPerson, notes: account.notes, supplierLeadTimeDays: account.supplierLeadTimeDays ?? 0,
            riskLimit: account.riskLimit ?? 0, maturityDays: account.maturityDays ?? 0
        };
        this.showModal.set(true);
    }

    closeModal(): void { this.showModal.set(false); }

    save(): void {
        if (!this.formData.name.trim()) return;
        this.saveError.set('');

        const code = this.formData.code.trim() || ('TED-' + Date.now().toString(36).toUpperCase());

        const { riskLimit, maturityDays, supplierLeadTimeDays } = this.formData;
        if (!Number.isFinite(riskLimit) || riskLimit < 0 || !Number.isInteger(maturityDays) || maturityDays < 0 || maturityDays > 365 ||
            !Number.isInteger(supplierLeadTimeDays) || supplierLeadTimeDays < 0 || supplierLeadTimeDays > 120) {
            this.saveError.set('Risk limiti, vade ve teslim süresini kontrol edin.');
            return;
        }
        const payload = { ...this.formData, code, name: this.formData.name.trim() };
        if (this.editingAccount()) {
            this.cariService.update(this.editingAccount().id, {
                ...payload, type: this.editingAccount().type ?? 2
            }).subscribe({
                next: () => { this.loadAccounts(); this.closeModal(); },
                error: (err) => this.saveError.set(err.error?.detail || 'Güncelleme başarısız.')
            });
        } else {
            this.cariService.create({
                ...payload, type: 2
            }).subscribe({
                next: () => { this.loadAccounts(); this.closeModal(); },
                error: (err) => this.saveError.set(err.error?.detail || 'Kayıt başarısız.')
            });
        }
    }

    viewDetail(account: any): void {
        this.router.navigate(['/cari-accounts/suppliers', account.id], { state: { account } });
    }

    closeDetailModal(): void { this.showDetailModal.set(false); }

    toggleStatus(id: string): void {
        const account = this.accounts().find(item => item.id === id);
        if (!account || this.statusUpdating()) return;
        const nextStatus = !account.isActive;
        this.statusUpdating.set(id);
        this.cariService.setStatus(id, nextStatus).subscribe({
            next: () => {
                this.statusUpdating.set(null);
                this.changePage(1);
                this.toastService.success('Cari durumu', nextStatus ? 'Cari aktif hale getirildi.' : 'Cari pasife alındı.');
            },
            error: () => {
                this.statusUpdating.set(null);
                this.toastService.error('Hata', 'Cari durumu güncellenemedi.');
            }
        });
    }

    async deleteAccount(id: string): Promise<void> {
        const confirmed = await this.confirmService.confirm({
            title: 'Silme Onayı',
            message: 'Bu tedarikçiyi silmek istediğinize emin misiniz?',
            confirmText: 'Sil',
            type: 'danger'
        });
        if (!confirmed) return;
        this.cariService.delete(id).subscribe({
            next: () => { this.loadAccounts(); this.toastService.success('Silindi', 'Tedarikçi silindi'); },
            error: (err) => this.toastService.error('Hata', err.error?.detail || 'Silme işlemi başarısız.')
        });
    }

    // ═══════════ Excel Upload ═══════════

    openExcelModal(): void {
        this.excelFile.set(null);
        this.excelResult.set(null);
        this.excelUploading.set(false);
        this.isDragOver.set(false);
        this.showExcelModal.set(true);
    }

    closeExcelModal(): void { this.showExcelModal.set(false); }

    onFileSelected(event: Event): void {
        const input = event.target as HTMLInputElement;
        if (input.files && input.files.length > 0) this.setFile(input.files[0]);
    }

    onDragOver(event: DragEvent): void { event.preventDefault(); event.stopPropagation(); this.isDragOver.set(true); }
    onDragLeave(event: DragEvent): void { event.preventDefault(); event.stopPropagation(); this.isDragOver.set(false); }

    onDrop(event: DragEvent): void {
        event.preventDefault(); event.stopPropagation(); this.isDragOver.set(false);
        if (event.dataTransfer?.files && event.dataTransfer.files.length > 0) this.setFile(event.dataTransfer.files[0]);
    }

    private setFile(file: File): void {
        const ext = file.name.split('.').pop()?.toLowerCase();
        if (!['xlsx', 'xls', 'csv'].includes(ext || '') || file.size > 5 * 1024 * 1024) return;
        this.excelFile.set(file);
        this.excelResult.set(null);
    }

    removeExcelFile(): void { this.excelFile.set(null); this.excelResult.set(null); }

    uploadExcel(): void {
        if (!this.excelFile()) return;
        this.excelUploading.set(true);
        setTimeout(() => {
            this.excelResult.set({ totalRows: 12, createdCount: 10, failedCount: 2, errors: ['Satır 5: "Firma Adı" boş bırakılamaz.', 'Satır 11: VKN formatı geçersiz.'] });
            this.excelUploading.set(false);
        }, 2000);
    }

    formatFileSize(bytes: number): string {
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
        return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    }
}

