import { Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CariAccountService } from '../../../core/services/cari-account.service';
import { CariCardImportResult } from '../../../core/models/cari-account.model';
import { ToastService } from '../../../core/services/toast.service';

@Component({
    selector: 'app-cari-card-import',
    standalone: true,
    imports: [FormsModule],
    templateUrl: './cari-card-import.component.html',
    styleUrls: ['./cari-card-import.component.css', '../../styles/crud-page.css']
})
export class CariCardImportComponent {
    private readonly service = inject(CariAccountService);
    private readonly toast = inject(ToastService);
    readonly defaultType = input.required<'BuyerBch' | 'Supplier'>();
    readonly closed = output<void>();
    readonly imported = output<void>();

    file = signal<File | null>(null);
    upsertExisting = false;
    busy = signal(false);
    downloading = signal(false);
    preview = signal<CariCardImportResult | null>(null);
    result = signal<CariCardImportResult | null>(null);

    selectFile(event: Event): void {
        const input = event.target as HTMLInputElement;
        this.resetResults();
        this.file.set(null);
        const file = input.files?.[0];
        if (!file) return;
        if (!file.name.toLowerCase().endsWith('.xlsx') || file.size === 0 || file.size > 10 * 1024 * 1024) {
            this.toast.error('Geçersiz dosya', 'En fazla 10 MB boyutunda bir .xlsx dosyası seçin.');
            input.value = '';
            return;
        }
        this.file.set(file);
    }

    resetResults(): void {
        this.preview.set(null);
        this.result.set(null);
    }

    downloadTemplate(): void {
        if (this.downloading()) return;
        this.downloading.set(true);
        this.service.downloadCariCardTemplate().subscribe({
            next: blob => {
                this.saveDownload(blob, 'cari-kart-aktarim-sablonu.xlsx');
                this.downloading.set(false);
            },
            error: () => {
                this.downloading.set(false);
                this.toast.error('Hata', 'Şablon indirilemedi.');
            }
        });
    }

    downloadErrors(errors: string[]): void {
        this.saveDownload(new Blob([errors.join('\n')], { type: 'text/plain;charset=utf-8' }), 'cari-aktarim-hatalari.txt');
    }

    submit(previewOnly: boolean): void {
        const file = this.file();
        const preview = this.preview();
        if (!file || this.busy() || (!previewOnly && (!preview || preview.createdCount + preview.updatedCount === 0 || this.result()))) return;
        this.busy.set(true);
        if (previewOnly) this.resetResults();
        this.service.importCariCards(file, this.defaultType(), this.upsertExisting, previewOnly).subscribe({
            next: response => {
                this.busy.set(false);
                if (previewOnly) this.preview.set(response);
                else {
                    this.result.set(response);
                    this.imported.emit();
                }
            },
            error: () => {
                this.busy.set(false);
                this.toast.error('Aktarım hatası', 'Dosya işlenemedi. Dosya biçimini ve erişim yetkinizi kontrol edin.');
            }
        });
    }

    close(): void {
        if (!this.busy()) this.closed.emit();
    }

    private saveDownload(blob: Blob, filename: string): void {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
}
