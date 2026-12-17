import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import {
    WarehouseLayoutService,
    calculateOccupancyPct
} from '../../core/services/warehouse-layout.service';
import { WarehouseMapComponent } from '../warehouse-map/warehouse-map.component';
import { ToastService } from '../../core/services/toast.service';

interface WarehouseRow {
    id: string;
    name: string;
    branchName: string;
    address: string;
    isActive: boolean;
}

@Component({
    selector: 'app-warehouses',
    standalone: true,
    imports: [CommonModule, FormsModule, WarehouseMapComponent],
    templateUrl: './warehouses.component.html',
    styleUrls: ['./warehouses.component.css', '../../shared/styles/crud-page.css']
})
export class WarehousesComponent implements OnInit {
    private readonly layoutService = inject(WarehouseLayoutService);
    private readonly toast = inject(ToastService);
    private readonly route = inject(ActivatedRoute);

    activeTab = signal<'list' | 'locator' | 'design'>('list');
    activeMapWarehouseId = signal<string>('wh-1');

    ngOnInit(): void {
        const qp = this.route.snapshot.queryParamMap;
        const wh = qp.get('warehouseId');
        if (wh) this.activeMapWarehouseId.set(wh);
        if (qp.get('find')) {
            this.activeTab.set('locator');
        } else if (qp.get('mode') === 'design') {
            this.activeTab.set('design');
        }
    }

    searchTerm = '';
    showModal = signal(false);
    editingItem = signal<WarehouseRow | null>(null);
    formData = { name: '', branchName: 'İstanbul Merkez Şube', address: '' };
    sortColumn = '';
    sortDir: 'asc' | 'desc' = 'asc';

    items = signal<WarehouseRow[]>([
        { id: 'wh-1', name: 'Merkez Ana Depo', branchName: 'İstanbul Tuzla Lojistik', address: 'İstanbul, Tuzla OSB 4. Cadde', isActive: true },
        { id: 'wh-2', name: 'Ankara Bölge Deposu', branchName: 'Ankara OSTİM Şube', address: 'Ankara, OSTİM 100. Yıl Bulvarı', isActive: true },
        { id: 'wh-3', name: 'İade & Kalite Kontrol Deposu', branchName: 'İstanbul Tuzla Ek Bina', address: 'İstanbul, Tuzla Ek Tesis', isActive: true }
    ]);

    sort(col: string): void {
        if (this.sortColumn === col) {
            this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc';
        } else {
            this.sortColumn = col;
            this.sortDir = 'asc';
        }
    }

    get filteredItems(): WarehouseRow[] {
        const t = this.searchTerm.toLowerCase().trim();
        let list = !t
            ? this.items()
            : this.items().filter(i =>
                i.name.toLowerCase().includes(t) ||
                i.branchName.toLowerCase().includes(t) ||
                i.address.toLowerCase().includes(t)
            );
        if (this.sortColumn) {
            const dir = this.sortDir === 'asc' ? 1 : -1;
            const col = this.sortColumn as keyof WarehouseRow;
            list = [...list].sort((a, b) =>
                dir * String(a[col] ?? '').localeCompare(String(b[col] ?? ''), 'tr')
            );
        }
        return list;
    }

    warehouseStats(whId: string): { floors: number; elements: number; skus: number; occupancy: number } {
        const plan = this.layoutService.getPlan(whId);
        if (!plan) return { floors: 1, elements: 0, skus: 0, occupancy: 0 };
        const storables = plan.elements.filter(e => e.capacity > 0);
        const occupancy = storables.length
            ? Math.round(storables.reduce((s, e) => s + calculateOccupancyPct(e), 0) / storables.length)
            : 0;
        const skus = plan.elements.reduce((s, e) => s + e.items.length, 0);
        return {
            floors: plan.floors?.length || 1,
            elements: storables.length,
            skus,
            occupancy
        };
    }

    openWarehouseView(wh: WarehouseRow, targetMode: 'locator' | 'design'): void {
        this.layoutService.ensurePlan(wh.id, wh.name, wh.branchName);
        this.activeMapWarehouseId.set(wh.id);
        this.activeTab.set(targetMode);
    }

    openAddModal(): void {
        this.editingItem.set(null);
        this.formData = { name: '', branchName: 'İstanbul Merkez Şube', address: '' };
        this.showModal.set(true);
    }

    openEditModal(item: WarehouseRow): void {
        this.editingItem.set(item);
        this.formData = { name: item.name, branchName: item.branchName, address: item.address };
        this.showModal.set(true);
    }

    closeModal(): void {
        this.showModal.set(false);
    }

    save(): void {
        const name = this.formData.name.trim();
        if (!name) return;
        const editing = this.editingItem();
        if (editing) {
            this.items.update(l => l.map(i => i.id === editing.id ? { ...i, ...this.formData, name } : i));
            const existingPlan = this.layoutService.getPlan(editing.id);
            if (existingPlan) {
                this.layoutService.savePlan({ ...existingPlan, warehouseName: name, branchName: this.formData.branchName });
            }
            this.toast.success('Depo Güncellendi', `${name} bilgileri kaydedildi.`);
        } else {
            const newId = `wh-${Date.now()}`;
            this.items.update(l => [...l, { id: newId, name, branchName: this.formData.branchName || 'Merkez Şube', address: this.formData.address, isActive: true }]);
            this.layoutService.ensurePlan(newId, name, this.formData.branchName || 'Merkez Şube');
            this.toast.success('Yeni Depo Oluşturuldu', `${name} eklendi ve 2D krokisi tasarıma hazır.`);
        }
        this.closeModal();
    }

    deleteItem(id: string): void {
        this.items.update(l => l.filter(i => i.id !== id));
    }
}
