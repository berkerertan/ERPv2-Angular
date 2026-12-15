import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { AuthService } from '../services/auth.service';
import { environment } from '../../../environments/environment';
import { isSameApiOrigin } from '../security/security.util';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
    const authService = inject(AuthService);
    const token = authService.getToken();

    // Bearer token yalnızca kendi API origin'imize gönderilir; 3. parti adreslere sızdırılmaz
    if (token && isSameApiOrigin(req.url, environment.apiUrl)) {
        const cloned = req.clone({
            setHeaders: {
                Authorization: `Bearer ${token}`
            }
        });
        return next(cloned);
    }

    return next(req);
};
