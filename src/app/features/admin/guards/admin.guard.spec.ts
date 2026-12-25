import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';
import { environment as prodEnvironment } from '../../../../environments/environment.production';
import { API_BASE_URL } from '../../../core/api';
import { AuthService } from '../../../core/auth';
import { criarUsuarioLogado } from '../../../testing';
import { PERMITIR_ADMIN_SEM_LOGIN, adminGuard } from './admin.guard';

describe('adminGuard', () => {
  const criarEstado = (url: string): RouterStateSnapshot =>
    ({ url }) as RouterStateSnapshot;

  const rotaVazia = {} as ActivatedRouteSnapshot;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  function configurar(permitirSemLogin: boolean): {
    authService: AuthService;
    router: Router;
  } {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: '' },
        { provide: PERMITIR_ADMIN_SEM_LOGIN, useValue: permitirSemLogin },
      ],
    });

    return {
      authService: TestBed.inject(AuthService),
      router: TestBed.inject(Router),
    };
  }

  it('deve garantir que o environment de produção tenha permitirAdminSemLogin como false', () => {
    expect(prodEnvironment.production).toBe(true);
    expect(prodEnvironment.permitirAdminSemLogin).toBe(false);
  });

  it('deve redirecionar para /login com query param redirect quando não houver sessão', () => {
    const { router } = configurar(false);

    const resultado = TestBed.runInInjectionContext(() =>
      adminGuard(rotaVazia, criarEstado('/admin/pedidos'))
    );

    expect(resultado).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(resultado as UrlTree)).toBe(
      '/login?redirect=%2Fadmin%2Fpedidos'
    );
  });

  it('deve redirecionar para /admin/sem-permissao quando usuário autenticado não tiver papel ADMIN', () => {
    const { authService, router } = configurar(false);
    authService.definirSessao(criarUsuarioLogado({ papeis: ['CLIENTE'] }), 'token-cliente');

    const resultado = TestBed.runInInjectionContext(() =>
      adminGuard(rotaVazia, criarEstado('/admin/produtos'))
    );

    expect(resultado).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(resultado as UrlTree)).toBe('/admin/sem-permissao');
  });

  it('deve tratar usuário autenticado sem o campo papeis como NÃO administrador', () => {
    const { authService, router } = configurar(false);
    authService.definirSessao(criarUsuarioLogado(), 'token-sem-papel');

    const resultado = TestBed.runInInjectionContext(() =>
      adminGuard(rotaVazia, criarEstado('/admin/pedidos'))
    );

    expect(resultado).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(resultado as UrlTree)).toBe('/admin/sem-permissao');
  });

  it('deve liberar o acesso quando usuário autenticado possuir papel ADMIN', () => {
    const { authService } = configurar(false);
    authService.definirSessao(criarUsuarioLogado({ papeis: ['ADMIN'] }), 'token-admin');

    const resultado = TestBed.runInInjectionContext(() =>
      adminGuard(rotaVazia, criarEstado('/admin/pedidos'))
    );

    expect(resultado).toBe(true);
  });

  it('deve liberar o acesso sem sessão quando a flag de desenvolvimento estiver ativa', () => {
    configurar(true);

    const resultado = TestBed.runInInjectionContext(() =>
      adminGuard(rotaVazia, criarEstado('/admin/pedidos'))
    );

    expect(resultado).toBe(true);
  });
});
