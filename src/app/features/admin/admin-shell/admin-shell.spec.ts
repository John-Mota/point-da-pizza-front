import { DOCUMENT } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Meta } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { vi } from 'vitest';
import { API_BASE_URL } from '../../../core/api';
import { AuthService } from '../../../core/auth';
import { criarUsuarioLogado } from '../../../testing';
import { ADMIN_ROUTES } from '../admin.routes';
import { PERMITIR_ADMIN_SEM_LOGIN } from '../guards/admin.guard';
import { ADMIN_SIDEBAR_STORAGE_KEY, PdpAdminShell } from './admin-shell';

@Component({
  selector: 'test-dummy-login',
  standalone: true,
  template: '<p>Login</p>',
})
class DummyLoginComponent {}

@Component({
  selector: 'test-dummy-home',
  standalone: true,
  template: '<p>Cardápio</p>',
})
class DummyHomeComponent {}

describe('PdpAdminShell', () => {
  let router: Router;
  let authService: AuthService;
  let doc: Document;
  let meta: Meta;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    document.body.style.overflow = '';
    vi.restoreAllMocks();
  });

  async function inicializar(permitirSemLogin = false): Promise<{
    harness: RouterTestingHarness;
    shell: PdpAdminShell;
    el: HTMLElement;
  }> {
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: '' },
        { provide: PERMITIR_ADMIN_SEM_LOGIN, useValue: permitirSemLogin },
        provideRouter([
          { path: '', component: DummyHomeComponent },
          { path: 'login', component: DummyLoginComponent },
          { path: 'admin', children: ADMIN_ROUTES },
        ]),
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    authService = TestBed.inject(AuthService);
    doc = TestBed.inject(DOCUMENT);
    meta = TestBed.inject(Meta);

    if (!permitirSemLogin) {
      authService.definirSessao(
        criarUsuarioLogado({ nome: 'Ana Admin', papeis: ['ADMIN'] }),
        'token-admin'
      );
    }

    const harness = await RouterTestingHarness.create();
    const shell = await harness.navigateByUrl('/admin/pedidos', PdpAdminShell);
    harness.detectChanges();

    return {
      harness,
      shell,
      el: harness.routeNativeElement as HTMLElement,
    };
  }

  it('deve exibir exatamente os quatro itens de menu e marcar o ativo com aria-current="page"', async () => {
    const { harness, el } = await inicializar(false);

    const nav = el.querySelector('nav[aria-label="Menu do admin"]');
    expect(nav).toBeTruthy();

    const links = Array.from(el.querySelectorAll<HTMLAnchorElement>('.adm-link'));
    const rotulos = links.map((a) => a.querySelector('.adm-lbl')?.textContent?.trim());
    expect(rotulos).toEqual(['Pedidos', 'Produtos', 'Destaques', 'Loja']);

    expect(links[0].getAttribute('aria-current')).toBe('page');
    expect(links[1].getAttribute('aria-current')).toBeNull();

    await harness.navigateByUrl('/admin/produtos');
    harness.detectChanges();

    expect(links[0].getAttribute('aria-current')).toBeNull();
    expect(links[1].getAttribute('aria-current')).toBe('page');
    expect(el.querySelector('.adm-title')?.textContent?.trim()).toBe('Produtos');
    expect(doc.title).toBe('Produtos · Admin · Point da Pizza');
  });

  it('deve recolher e expandir o menu lateral persistindo no localStorage com tooltips acessíveis', async () => {
    const { harness, shell, el } = await inicializar(false);
    const collapseBtn = el.querySelector<HTMLButtonElement>('.adm-collapse');

    expect(collapseBtn).toBeTruthy();
    expect(shell.menuRecolhido()).toBe(false);
    expect(collapseBtn?.getAttribute('aria-expanded')).toBe('true');

    collapseBtn?.click();
    harness.detectChanges();

    expect(shell.menuRecolhido()).toBe(true);
    expect(localStorage.getItem(ADMIN_SIDEBAR_STORAGE_KEY)).toBe('true');
    expect(collapseBtn?.getAttribute('aria-expanded')).toBe('false');
    expect(el.querySelectorAll('.adm-tip').length).toBeGreaterThanOrEqual(4);

    collapseBtn?.click();
    harness.detectChanges();

    expect(shell.menuRecolhido()).toBe(false);
    expect(localStorage.getItem(ADMIN_SIDEBAR_STORAGE_KEY)).toBe('false');
  });

  it('deve abrir e fechar a gaveta no celular, travar o scroll do body e fechar com Esc', async () => {
    const { harness, shell, el } = await inicializar(false);
    const toggleBtn = el.querySelector<HTMLButtonElement>('.adm-menu-btn');
    const sidebar = el.querySelector<HTMLElement>('#pdp-admin-sidebar');

    expect(toggleBtn?.getAttribute('aria-expanded')).toBe('false');
    expect(toggleBtn?.getAttribute('aria-controls')).toBe('pdp-admin-sidebar');

    toggleBtn?.click();
    harness.detectChanges();

    expect(shell.gavetaAberta()).toBe(true);
    expect(toggleBtn?.getAttribute('aria-expanded')).toBe('true');
    expect(sidebar?.classList.contains('is-open')).toBe(true);
    expect(doc.body.style.overflow).toBe('hidden');

    doc.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    harness.detectChanges();

    expect(shell.gavetaAberta()).toBe(false);
    expect(toggleBtn?.getAttribute('aria-expanded')).toBe('false');
    expect(doc.body.style.overflow).toBe('');
  });

  it('deve chamar logout no AuthService e navegar para /login ao clicar em Sair', async () => {
    const { harness, el } = await inicializar(false);

    const logoutSpy = vi.spyOn(authService, 'logout');
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const userTrigger = el.querySelector<HTMLButtonElement>('.adm-usr-btn');
    userTrigger?.click();
    harness.detectChanges();

    const sairBtn = el.querySelector<HTMLButtonElement>('.adm-logout');
    expect(sairBtn?.textContent?.trim()).toContain('Sair');

    sairBtn?.click();
    harness.detectChanges();

    expect(logoutSpy).toHaveBeenCalledTimes(1);
    expect(navSpy).toHaveBeenCalledWith(['/login']);
  });

  it('deve exibir aviso de modo desenvolvimento apenas quando permitirAdminSemLogin estiver ativo', async () => {
    const dev = await inicializar(true);
    expect(dev.el.querySelector('.adm-dev')?.textContent?.trim()).toBe(
      'Modo desenvolvimento: acesso sem login'
    );
    expect(dev.el.querySelector('.adm-usr-name')?.textContent?.trim()).toBe(
      'Administrador'
    );
    dev.harness.fixture.destroy();

    TestBed.resetTestingModule();

    const prod = await inicializar(false);
    expect(prod.el.querySelector('.adm-dev')).toBeNull();
    expect(prod.el.querySelector('.adm-usr-name')?.textContent?.trim()).toBe('Ana Admin');
  });

  it('deve aplicar meta robots noindex, nofollow no admin e remover ao sair', async () => {
    const { harness } = await inicializar(false);
    expect(meta.getTag('name="robots"')?.content).toBe('noindex, nofollow');

    await harness.navigateByUrl('/');
    harness.detectChanges();
    expect(meta.getTag('name="robots"')).toBeNull();
  });
});
