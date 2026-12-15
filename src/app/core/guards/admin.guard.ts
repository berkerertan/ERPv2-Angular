import { inject } from '@angular/core';
import { Router, CanActivateFn } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const adminGuard: CanActivateFn = () => {
    const authService = inject(AuthService);
    const router = inject(Router);

    if (!authService.isAuthenticated()) {
        router.navigate(['/auth/login']);
        return false;
    }

    const user = authService.currentUser();
    if (!user || (user.role !== 'SuperAdmin' && user.role !== 'Admin')) {
        router.navigate(['/dashboard']);
        return false;
    }

    return true;
};
