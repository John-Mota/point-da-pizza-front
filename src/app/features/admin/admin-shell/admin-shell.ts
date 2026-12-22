import { CdkTrapFocus } from '@angular/cdk/a11y';
import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Meta } from '@angular/platform-browser';
import {
  ActivatedRoute,
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from '../../../core/auth';
import { ThemeService } from '../../../core/theme';
import { registrarRobotsAdmin } from '../admin.routes';
import { PERMITIR_ADMIN_SEM_LOGIN } from '../guards/admin.guard';

export type AdminNavIcon = 'pedidos' | 'produtos' | 'destaques' | 'loja' | 'funcionarios';

export interface AdminNavItem {
  readonly id: AdminNavIcon;
  readonly rotulo: string;
  readonly rota: string;
}

export const ADMIN_SIDEBAR_STORAGE_KEY = 'pdp-admin-sidebar-recolhido';

export const ADMIN_NAV_ITEMS: readonly AdminNavItem[] = [
  { id: 'pedidos', rotulo: 'Pedidos', rota: '/admin/pedidos' },
  { id: 'produtos', rotulo: 'Produtos', rota: '/admin/produtos' },
  { id: 'destaques', rotulo: 'Destaques', rota: '/admin/destaques' },
  { id: 'loja', rotulo: 'Loja', rota: '/admin/loja' },
  { id: 'funcionarios', rotulo: 'Funcionários', rota: '/admin/funcionarios' },
];

@Component({
  selector: 'pdp-admin-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, CdkTrapFocus],
  templateUrl: './admin-shell.html',
  styleUrl: './admin-shell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PdpAdminShell implements AfterViewInit {
  protected readonly authService = inject(AuthService);
  protected readonly themeService = inject(ThemeService);
  protected readonly modoDevSemLogin = inject(PERMITIR_ADMIN_SEM_LOGIN);

  private readonly router = inject(Router);
  private readonly activatedRoute = inject(ActivatedRoute);
  private readonly meta = inject(Meta);
  private readonly destroyRef = inject(DestroyRef);
  private readonly document = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  protected readonly itensMenu = ADMIN_NAV_ITEMS;

  readonly menuRecolhido = signal<boolean>(this.lerEstadoSidebarInicial());
  readonly gavetaAberta = signal<boolean>(false);
  readonly menuUsuarioAberto = signal<boolean>(false);
  readonly erroLogo = signal<boolean>(false);
  readonly ehDesktop = signal<boolean>(this.ehViewportDesktop());
  readonly tituloPagina = signal<string>(this.obterTituloRotaAtual());

  readonly menuVisivel = computed<boolean>(() =>
    this.ehDesktop() ? !this.menuRecolhido() : this.gavetaAberta()
  );

  readonly nomeUsuario = computed<string>(() => {
    const nome = this.authService.usuario()?.nome?.trim();
    return nome || 'Administrador';
  });

  readonly iniciaisUsuario = computed<string>(() => {
    const partes = this.nomeUsuario()
      .split(/\s+/)
      .filter((p) => p.length > 0);
    if (partes.length === 0) {
      return 'AD';
    }
    if (partes.length === 1) {
      return partes[0].slice(0, 2).toUpperCase();
    }
    return `${partes[0][0]}${partes[partes.length - 1][0]}`.toUpperCase();
  });

  private readonly mainRef = viewChild<ElementRef<HTMLElement>>('mainConteudo');
  private readonly menuToggleRef = viewChild<ElementRef<HTMLButtonElement>>('menuToggleBtn');
  private readonly userMenuWrapRef = viewChild<ElementRef<HTMLElement>>('userMenuWrap');
  private readonly userMenuBtnRef = viewChild<ElementRef<HTMLButtonElement>>('userMenuBtn');

  private bodyOverflowAnterior = '';
  private scrollTravado = false;
  private primeiraRenderizacaoConcluida = false;

  constructor() {
    registrarRobotsAdmin(this.meta, this.destroyRef);

    this.router.events
      .pipe(
        filter((evento): evento is NavigationEnd => evento instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(() => {
        this.tituloPagina.set(this.obterTituloRotaAtual());
        this.fecharGaveta(false);
        this.menuUsuarioAberto.set(false);
        this.focarTituloPagina();
      });

    effect(() => {
      const aberta = this.gavetaAberta();
      untracked(() => {
        if (aberta) {
          this.travarScrollBody();
        } else {
          this.destravarScrollBody();
        }
      });
    });

    if (this.isBrowser) {
      const win = this.document.defaultView;
      if (win?.matchMedia) {
        try {
          const mediaDesktop = win.matchMedia('(min-width: 1024px)');
          const aoMudarViewport = (e: MediaQueryListEvent) => {
            this.ehDesktop.set(e.matches);
            if (e.matches && this.gavetaAberta()) {
              this.fecharGaveta(false);
            }
          };
          mediaDesktop.addEventListener?.('change', aoMudarViewport);
          this.destroyRef.onDestroy(() => {
            mediaDesktop.removeEventListener?.('change', aoMudarViewport);
          });
        } catch {
          // Ignora ambientes sem matchMedia listener
        }
      }
    }

    this.destroyRef.onDestroy(() => {
      this.destravarScrollBody();
    });
  }

  ngAfterViewInit(): void {
    this.primeiraRenderizacaoConcluida = true;
    this.tituloPagina.set(this.obterTituloRotaAtual());
    this.focarTituloPagina();
  }

  @HostListener('document:keydown.escape')
  aoPressionarEscape(): void {
    if (this.gavetaAberta()) {
      this.fecharGaveta(true);
    }
    if (this.menuUsuarioAberto()) {
      this.menuUsuarioAberto.set(false);
      this.userMenuBtnRef()?.nativeElement.focus();
    }
  }

  @HostListener('document:click', ['$event'])
  aoClicarDocumento(event: MouseEvent): void {
    if (!this.menuUsuarioAberto()) {
      return;
    }
    const alvo = event.target as Node | null;
    const container = this.userMenuWrapRef()?.nativeElement;
    if (container && alvo && !container.contains(alvo)) {
      this.menuUsuarioAberto.set(false);
    }
  }

  alternarMenuRecolhido(): void {
    const proximo = !this.menuRecolhido();
    this.menuRecolhido.set(proximo);
    this.salvarEstadoSidebar(proximo);
  }

  abrirMenuPeloCabecalho(): void {
    if (this.ehDesktop()) {
      this.menuRecolhido.set(false);
      this.salvarEstadoSidebar(false);
    } else {
      this.alternarGaveta();
    }
  }

  fecharMenuLateral(): void {
    if (this.gavetaAberta()) {
      this.fecharGaveta(true);
      return;
    }
    this.menuRecolhido.set(true);
    this.salvarEstadoSidebar(true);
    queueMicrotask(() => {
      this.menuToggleRef()?.nativeElement.focus();
    });
  }

  private ehViewportDesktop(): boolean {
    if (!this.isBrowser) {
      return false;
    }
    try {
      return Boolean(this.document.defaultView?.matchMedia?.('(min-width: 1024px)').matches);
    } catch {
      return false;
    }
  }

  alternarGaveta(): void {
    if (this.gavetaAberta()) {
      this.fecharGaveta(true);
    } else {
      this.menuUsuarioAberto.set(false);
      this.gavetaAberta.set(true);
    }
  }

  fecharGaveta(restaurarFoco = false): void {
    if (!this.gavetaAberta()) {
      return;
    }
    this.gavetaAberta.set(false);
    if (restaurarFoco) {
      queueMicrotask(() => {
        this.menuToggleRef()?.nativeElement.focus();
      });
    }
  }

  aoNavegarPeloMenu(): void {
    this.fecharGaveta(false);
  }

  alternarMenuUsuario(): void {
    this.menuUsuarioAberto.update((aberto) => !aberto);
  }

  alternarTema(): void {
    this.themeService.toggleTheme();
  }

  sair(): void {
    this.menuUsuarioAberto.set(false);
    this.fecharGaveta(false);
    this.authService.logout();
    void this.router.navigate(['/login']);
  }

  pularParaConteudo(event: Event): void {
    event.preventDefault();
    const main = this.mainRef()?.nativeElement;
    if (!main) {
      return;
    }
    const h1 = main.querySelector<HTMLElement>('h1');
    (h1 ?? main).focus();
  }

  private focarTituloPagina(): void {
    if (!this.isBrowser || !this.primeiraRenderizacaoConcluida) {
      return;
    }
    queueMicrotask(() => {
      const main = this.mainRef()?.nativeElement;
      if (!main) {
        return;
      }
      main.scrollTop = 0;
      const h1 = main.querySelector<HTMLElement>('h1');
      h1?.focus();
    });
  }

  private obterTituloRotaAtual(): string {
    let rotaAtual: ActivatedRoute | null = this.activatedRoute;
    let titulo = 'Admin';
    while (rotaAtual) {
      const dadosTitulo = rotaAtual.snapshot?.data?.['adminTitle'];
      if (typeof dadosTitulo === 'string' && dadosTitulo.trim()) {
        titulo = dadosTitulo.trim();
      }
      rotaAtual = rotaAtual.firstChild;
    }
    return titulo;
  }

  private lerEstadoSidebarInicial(): boolean {
    if (!this.isBrowser || typeof localStorage === 'undefined') {
      return false;
    }
    try {
      return localStorage.getItem(ADMIN_SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  }

  private salvarEstadoSidebar(recolhido: boolean): void {
    if (!this.isBrowser || typeof localStorage === 'undefined') {
      return;
    }
    try {
      localStorage.setItem(ADMIN_SIDEBAR_STORAGE_KEY, String(recolhido));
    } catch {
      // Ignora falhas de Web Storage
    }
  }

  private travarScrollBody(): void {
    if (!this.isBrowser || this.scrollTravado) {
      return;
    }
    const body = this.document.body;
    if (body) {
      this.bodyOverflowAnterior = body.style.overflow;
      body.style.overflow = 'hidden';
      this.scrollTravado = true;
    }
  }

  private destravarScrollBody(): void {
    if (!this.isBrowser || !this.scrollTravado) {
      return;
    }
    const body = this.document.body;
    if (body) {
      body.style.overflow = this.bodyOverflowAnterior;
    }
    this.scrollTravado = false;
  }
}
