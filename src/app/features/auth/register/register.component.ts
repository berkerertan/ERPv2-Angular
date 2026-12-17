import { Component, signal, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule, ActivatedRoute } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { SocialAuthService } from '../../../core/services/social-auth.service';
import { SubscriptionPlan } from '../../../core/models/user.model';
import { isStrongPassword } from '../../../core/security/security.util';
import { SectorId, SectorProfile, SectorProfileService } from '../../../core/services/sector-profile.service';

interface RegisterForm {
    fullName: string;
    email: string;
    phone: string;
    companyName: string;
    selectedSector: SectorId;
    password: string;
    passwordConfirm: string;
    selectedPlan: string;
    agreeTerms: boolean;
}

@Component({
    selector: 'app-register',
    standalone: true,
    imports: [CommonModule, FormsModule, RouterModule],
    templateUrl: './register.component.html',
    styleUrl: './register.component.css'
})
export class RegisterComponent implements OnInit, OnDestroy {
    currentStep = signal(1);
    isLoading = signal(false);
    errorMessage = signal('');
    showPassword = signal(false);
    showPasswordConfirm = signal(false);

    private socialAuth = inject(SocialAuthService);
    public sectorService = inject(SectorProfileService);
    registerWithGoogle(): void { this.socialAuth.initiateGoogle(); }
    registerWithGithub(): void { this.socialAuth.initiateGithub(); }

    form: RegisterForm = {
        fullName: '',
        email: '',
        phone: '',
        companyName: '',
        selectedSector: 'bakkal-market',
        password: '',
        passwordConfirm: '',
        selectedPlan: 'pro',
        agreeTerms: false
    };

    plans = [
        {
            id: 'starter',
            name: 'Başlangıç',
            icon: 'rocket_launch',
            price: 299,
            description: '1 şube • 3 kullanıcı',
            color: 'blue'
        },
        {
            id: 'pro',
            name: 'Profesyonel',
            icon: 'workspace_premium',
            price: 699,
            description: '3 şube • 10 kullanıcı',
            color: 'purple',
            popular: true
        },
        {
            id: 'enterprise',
            name: 'Kurumsal',
            icon: 'domain',
            price: 1499,
            description: 'Sınırsız şube & kullanıcı',
            color: 'gold'
        }
    ];

    readonly totalSteps = 4;

    constructor(
        private router: Router,
        private route: ActivatedRoute,
        private authService: AuthService
    ) {}

    ngOnInit() {
        this.route.queryParams.subscribe(params => {
            if (params['plan'] && ['starter', 'pro', 'enterprise'].includes(params['plan'])) {
                this.form.selectedPlan = params['plan'];
            }
            if (params['sector']) {
                const match = this.sectorService.getProfileById(params['sector']);
                if (match && match.id !== 'all') {
                    this.form.selectedSector = match.id;
                }
            }
        });
    }

    get selectedSectorProfile(): SectorProfile {
        return this.sectorService.getProfileById(this.form.selectedSector) ?? this.sectorService.sectors[0];
    }

    get selectedPlan() {
        return this.plans.find(p => p.id === this.form.selectedPlan)!;
    }

    nextStep() {
        this.errorMessage.set('');
        if (this.currentStep() === 1) {
            if (!this.form.fullName.trim() || !this.form.email.trim() || !this.form.phone.trim()) {
                this.errorMessage.set('Lütfen tüm alanları doldurun.');
                return;
            }
            if (!this.isValidEmail(this.form.email)) {
                this.errorMessage.set('Geçerli bir e-posta adresi girin.');
                return;
            }
        }
        if (this.currentStep() === 2) {
            if (!this.form.companyName.trim()) {
                this.errorMessage.set('İşletme adını girin.');
                return;
            }
            if (!isStrongPassword(this.form.password)) {
                this.errorMessage.set('Şifre en az 8 karakter olmalı ve en az bir büyük harf, bir küçük harf ve bir rakam içermelidir.');
                return;
            }
            if (this.form.password !== this.form.passwordConfirm) {
                this.errorMessage.set('Şifreler eşleşmiyor.');
                return;
            }
        }
        // Step 3 (Ödeme) has no mandatory validation — skip is allowed
        this.currentStep.update(s => s + 1);
    }

    prevStep() {
        this.errorMessage.set('');
        this.currentStep.update(s => s - 1);
    }

    /** Skip payment step entirely */
    skipPayment(): void {
        this.errorMessage.set('');
        this.currentStep.update(s => s + 1);
    }

    onSubmit() {
        this.errorMessage.set('');
        if (!this.form.agreeTerms) {
            this.errorMessage.set('Kullanım şartlarını kabul etmeniz gerekmektedir.');
            return;
        }

        this.isLoading.set(true);

        const planMap: Record<string, SubscriptionPlan> = {
            starter: SubscriptionPlan.Starter,
            pro: SubscriptionPlan.Pro,
            enterprise: SubscriptionPlan.Enterprise
        };

        this.sectorService.setSector(this.form.selectedSector);

        this.authService.registerSaas({
            userName: this.form.email,
            email: this.form.email,
            password: this.form.password,
            companyName: this.form.companyName,
            plan: planMap[this.form.selectedPlan] || SubscriptionPlan.Starter
        }).subscribe({
            next: () => {
                this.isLoading.set(false);
                this.form.password = '';
                this.form.passwordConfirm = '';
                this.router.navigate(['/auth/login'], {
                    queryParams: {
                        verifyEmailPending: '1',
                        email: this.form.email
                    }
                });
            },
            error: (err) => {
                this.isLoading.set(false);
                this.errorMessage.set(err.error?.detail || err.error?.message || 'Kayıt başarısız. Lütfen bilgilerinizi kontrol edin.');
            }
        });
    }

    ngOnDestroy(): void {
        // Bileşen kapanırken şifre verilerini bellekten temizle
        this.form.password = '';
        this.form.passwordConfirm = '';
    }

    private isValidEmail(email: string): boolean {
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    }

    getStepLabel(step: number): string {
        const labels = ['Kişisel Bilgiler', 'İşletme & Şifre', 'Güvenli Ödeme', 'Plan Seçimi'];
        return labels[step - 1];
    }

    getStepIcon(step: number): string {
        const icons = ['person', 'business', 'verified_user', 'verified'];
        return icons[step - 1];
    }
}
