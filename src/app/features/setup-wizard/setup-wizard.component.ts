import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import {
  ModuleKey,
  SectorId,
  SectorProfile,
  SectorProfileService
} from '../../core/services/sector-profile.service';
import { AuthService } from '../../core/services/auth.service';
import { ThemeService } from '../../core/services/theme.service';
import { ToastService } from '../../core/services/toast.service';
import { SubscriptionPlan } from '../../core/models/user.model';
import { isStrongPassword } from '../../core/security/security.util';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-setup-wizard',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './setup-wizard.component.html',
  styleUrl: './setup-wizard.component.css'
})
export class SetupWizardComponent implements OnInit {
  public sectorService = inject(SectorProfileService);
  public authService = inject(AuthService);
  public themeService = inject(ThemeService);
  private toast = inject(ToastService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  readonly step = signal<1 | 2 | 3 | 4>(1);
  readonly isSubmitting = signal(false);
  readonly errorMessage = signal('');

  // Step 1 — Business Type & Identity
  readonly selectedSectorId = signal<Exclude<SectorId, 'all'>>('hirdavat-nalbur');
  companyName = '';
  city = 'İstanbul';
  branchCount = 1;
  teamSize: '1-5' | '6-20' | '20+' = '6-20';

  // Step 2 — Modular Toggles
  readonly selectedModules = signal<Set<ModuleKey>>(new Set());

  // Step 3 — Preferences
  seedSampleData = true;
  defaultVatRate: 20 | 10 | 1 = 20;
  currency: 'TRY' | 'USD' | 'EUR' = 'TRY';
  selectedPlan: 'starter' | 'pro' | 'enterprise' = 'pro';

  // Step 4 — Account
  fullName = '';
  email = '';
  password = '';
  agreeTerms = true;

  readonly selectedProfile = computed<SectorProfile>(() =>
    this.sectorService.sectors.find(s => s.id === this.selectedSectorId()) ?? this.sectorService.sectors[0]
  );

  readonly recommendedModules = computed<Set<ModuleKey>>(() =>
    new Set(this.sectorService.getDefaultModulesForSector(this.selectedSectorId()))
  );

  readonly enabledModuleCount = computed(() => this.selectedModules().size);

  ngOnInit(): void {
    const existingCfg = this.sectorService.workspaceConfig();
    if (existingCfg.setupCompleted && existingCfg.companyName) {
      this.companyName = existingCfg.companyName;
      this.city = existingCfg.city;
      this.branchCount = existingCfg.branchCount;
      this.teamSize = existingCfg.teamSize;
      this.defaultVatRate = existingCfg.defaultVatRate;
      this.currency = existingCfg.currency;
      this.seedSampleData = existingCfg.seedSampleData;
    }

    this.route.queryParamMap.subscribe(params => {
      const qSector = params.get('sector') as SectorId | null;
      if (qSector && qSector !== 'all' && this.sectorService.sectors.some(s => s.id === qSector)) {
        this.selectSector(qSector);
      } else {
        const active = this.sectorService.activeSectorId();
        if (active !== 'all') {
          this.selectSector(active);
        } else {
          this.selectSector('hirdavat-nalbur');
        }
      }
      const qStep = Number(params.get('step'));
      if (qStep >= 1 && qStep <= 4) {
        this.step.set(qStep as 1 | 2 | 3 | 4);
      }
    });
  }

  selectSector(id: Exclude<SectorId, 'all'>): void {
    this.selectedSectorId.set(id);
    const defaults = this.sectorService.getDefaultModulesForSector(id);
    this.selectedModules.set(new Set(defaults));
  }

  isModuleSelected(key: ModuleKey): boolean {
    return this.selectedModules().has(key);
  }

  toggleModuleSelection(key: ModuleKey): void {
    const next = new Set(this.selectedModules());
    if (next.has(key)) next.delete(key);
    else next.add(key);
    this.selectedModules.set(next);
  }

  selectAllModules(): void {
    this.selectedModules.set(new Set(this.sectorService.moduleCatalog.map(m => m.key)));
  }

  resetToSectorRecommended(): void {
    this.selectedModules.set(new Set(this.sectorService.getDefaultModulesForSector(this.selectedSectorId())));
  }

  goToStep(target: 1 | 2 | 3 | 4): void {
    this.errorMessage.set('');
    this.step.set(target);
  }

  nextStep(): void {
    this.errorMessage.set('');
    const current = this.step();
    if (current === 1 && !this.companyName.trim()) {
      this.companyName = this.selectedProfile().sampleCompany;
    }
    if (current === 2 && this.selectedModules().size === 0) {
      this.errorMessage.set('En az bir ERP modülü seçmelisiniz.');
      return;
    }
    if (current < 4) {
      this.step.set((current + 1) as 1 | 2 | 3 | 4);
    }
  }

  prevStep(): void {
    this.errorMessage.set('');
    const current = this.step();
    if (current > 1) {
      this.step.set((current - 1) as 1 | 2 | 3 | 4);
    }
  }

  /** Mevcut oturumdaki ayarları anında günceller */
  applyToCurrentSession(): void {
    const finalCompany = this.companyName.trim() || this.selectedProfile().sampleCompany;
    this.sectorService.completeWorkspaceSetup(this.selectedSectorId(), {
      companyName: finalCompany,
      city: this.city.trim() || 'İstanbul',
      branchCount: Math.max(1, Number(this.branchCount) || 1),
      teamSize: this.teamSize,
      defaultVatRate: this.defaultVatRate,
      currency: this.currency,
      seedSampleData: this.seedSampleData,
      enabledModules: Array.from(this.selectedModules())
    });
    this.toast.success('Çalışma Alanı Güncellendi', `${finalCompany} (${this.selectedProfile().name}) — ${this.enabledModuleCount()} modül aktif.`);
    this.router.navigate(['/dashboard']);
  }

  /** Hesap oluşturup (veya önizleme ortamında yerel kiracı başlatıp) doğrudan kişiselleştirilmiş panele geçirir */
  launchWorkspace(instantPreview = false): void {
    this.errorMessage.set('');
    const finalCompany = this.companyName.trim() || this.selectedProfile().sampleCompany;
    const finalName = this.fullName.trim() || 'İşletme Sahibi';

    if (!instantPreview) {
      if (!this.fullName.trim() || !this.email.trim()) {
        this.errorMessage.set('Lütfen ad soyad ve e-posta adresinizi girin.');
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email.trim())) {
        this.errorMessage.set('Geçerli bir e-posta adresi girin.');
        return;
      }
      if (!isStrongPassword(this.password)) {
        this.errorMessage.set('Şifre en az 8 karakter, bir büyük harf, bir küçük harf ve bir rakam içermelidir.');
        return;
      }
      if (!this.agreeTerms) {
        this.errorMessage.set('Devam etmek için kullanım koşullarını onaylayın.');
        return;
      }
    }

    this.sectorService.completeWorkspaceSetup(this.selectedSectorId(), {
      companyName: finalCompany,
      city: this.city.trim() || 'İstanbul',
      branchCount: Math.max(1, Number(this.branchCount) || 1),
      teamSize: this.teamSize,
      defaultVatRate: this.defaultVatRate,
      currency: this.currency,
      seedSampleData: this.seedSampleData,
      enabledModules: Array.from(this.selectedModules())
    });

    const planMap: Record<string, SubscriptionPlan> = {
      starter: SubscriptionPlan.Starter,
      pro: SubscriptionPlan.Pro,
      enterprise: SubscriptionPlan.Enterprise
    };
    const chosenPlan = planMap[this.selectedPlan] ?? SubscriptionPlan.Pro;

    if (instantPreview && !environment.production) {
      this.authService.startGuidedWorkspaceSession(finalName, finalCompany, chosenPlan);
      this.toast.success('Multifo Çalışma Alanınız Hazır!', `${finalCompany} · ${this.selectedProfile().name} (${this.enabledModuleCount()} modül)`);
      this.router.navigate(['/dashboard']);
      return;
    }

    this.isSubmitting.set(true);
    this.authService.registerSaas({
      userName: this.email.trim(),
      email: this.email.trim(),
      password: this.password,
      companyName: finalCompany,
      plan: chosenPlan
    }).subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.password = '';
        this.router.navigate(['/auth/login'], {
          queryParams: { verifyEmailPending: '1', email: this.email.trim() }
        });
      },
      error: (err) => {
        this.isSubmitting.set(false);
        // Yerel önizleme/geliştirme ortamında backend kapalıysa kesintisiz çalışma alanını aç
        if (!environment.production) {
          this.password = '';
          this.authService.startGuidedWorkspaceSession(finalName, finalCompany, chosenPlan);
          this.toast.success('Önizleme Çalışma Alanı Açıldı', `${finalCompany} (${this.selectedProfile().name}) hazır.`);
          this.router.navigate(['/dashboard']);
          return;
        }
        this.errorMessage.set(err?.error?.detail || err?.error?.message || 'Kayıt sırasında bir hata oluştu.');
      }
    });
  }
}
