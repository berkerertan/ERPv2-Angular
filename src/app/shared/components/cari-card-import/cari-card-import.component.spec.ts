import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { CariAccountService } from '../../../core/services/cari-account.service';
import { ToastService } from '../../../core/services/toast.service';
import { CariCardImportComponent } from './cari-card-import.component';

describe('Cari kart aktarımı', () => {
    it('önizlemeden aktarım yapmaz, geçerli satırları API ile kaydeder', () => {
        const summary = { totalRows: 3, createdCount: 1, updatedCount: 1, skippedCount: 0, failedCount: 1, errors: ['Satır 4: Hatalı VKN'] };
        const importCariCards = vi.fn(() => of(summary));
        TestBed.configureTestingModule({
            imports: [CariCardImportComponent],
            providers: [
                { provide: CariAccountService, useValue: { importCariCards } },
                { provide: ToastService, useValue: { error: vi.fn() } }
            ]
        });
        const fixture = TestBed.createComponent(CariCardImportComponent);
        fixture.componentRef.setInput('defaultType', 'Supplier');
        const component = fixture.componentInstance;
        const imported = vi.fn();
        component.imported.subscribe(imported);
        const file = new File(['demo'], 'cards.xlsx');
        component.file.set(file);
        component.upsertExisting = true;

        component.submit(false);
        expect(importCariCards).not.toHaveBeenCalled();
        component.submit(true);
        expect(importCariCards).toHaveBeenLastCalledWith(file, 'Supplier', true, true);
        expect(component.preview()).toEqual(summary);
        expect(imported).not.toHaveBeenCalled();

        component.submit(false);
        expect(importCariCards).toHaveBeenLastCalledWith(file, 'Supplier', true, false);
        expect(component.result()).toEqual(summary);
        expect(imported).toHaveBeenCalledOnce();
        component.submit(false);
        expect(importCariCards).toHaveBeenCalledTimes(2);
    });
});
