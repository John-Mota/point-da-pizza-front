import { InjectionToken, inject } from '@angular/core';
import { CanActivateChildFn, CanActivateFn, Router } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../core/auth';

export const PERMITIR_ADMIN_SEM_LOGIN = new InjectionToken<boolean>('PERMITIR_ADMIN_SEM_LOGIN', {
  providedIn: 'root',
  factory: () => environment.permitirAdminSemLogin,
});

function avaliarAcessoAdmin(destinoUrl: string) {
  const authService = inject(AuthService);
  const router = inject(Router);
  const permitirSemLogin = inject(PERMITIR_ADMIN_SEM_LOGIN);

  if (!authService.estaAutenticado()) {
    if (permitirSemLogin) {
      return true;
    }
    const destino = destinoUrl && destinoUrl.startsWith('/') ? destinoUrl : '/admin/pedidos';
    return router.createUrlTree(['/login'], {
      queryParams: { redirect: destino },
    });
  }

  if (!authService.ehAdmin()) {
    return router.createUrlTree(['/admin/sem-permissao']);
  }

  return true;
}

export const adminGuard: CanActivateFn = (_route, state) => avaliarAcessoAdmin(state.url);

export const adminChildGuard: CanActivateChildFn = (_childRoute, state) =>
  avaliarAcessoAdmin(state.url);
