import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs';
import { isApiError } from '../../../../core/api';
import { AuthService } from '../../../../core/auth';
import { ClockService } from '../../../../core/clock';
import { ToastService } from '../../../../core/toast';
import { StatusPedido } from '../../../../shared/models';
import { PdpEmptyStateCard } from '../../../../shared/ui';
import { PdpAdminPageHeader } from '../../components/pdp-admin-page-header/pdp-admin-page-header';
import { PdpAdminPedidosColuna } from '../../components/pdp-admin-pedidos-coluna/pdp-admin-pedidos-coluna';
import { PdpPedidoDetalhe } from '../../components/pdp-pedido-detalhe/pdp-pedido-detalhe';
import { PERMITIR_ADMIN_SEM_LOGIN } from '../../guards/admin.guard';
import {
  COLUNAS_PRINCIPAIS_PEDIDOS,
  COLUNA_CANCELADOS_PEDIDOS,
  ColunaQuadroPedidos,
  PedidoAdmin,
  formatarHoraFortaleza,
  normalizarNumeroPedido,
  obterDataHojeFortaleza,
  ordenarPedidosMaisAntigosPrimeiro,
  proximoStatus,
} from '../../data/admin-pedidos.model';
import {
  AdminPedidosService,
  INTERVALO_ATUALIZACAO_MS,
} from '../../data/admin-pedidos.service';

const INTERVALO_RELOGIO_MS = 30_000;
const DURACAO_SELO_NOVO_MS = 15_000;
const TITULO_BASE_PEDIDOS = 'Pedidos · Admin · Point da Pizza';

@Component({
  selector: 'pdp-admin-pedidos-page',
  standalone: true,
  imports: [PdpAdminPageHeader, PdpAdminPedidosColuna, PdpPedidoDetalhe, PdpEmptyStateCard],
  templateUrl: './pedidos.html',
  styleUrl: './pedidos.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PdpAdminPedidosPage implements OnInit {
  private readonly adminPedidosService = inject(AdminPedidosService);
  private readonly authService = inject(AuthService);
  private readonly permitirAdminSemLogin = inject(PERMITIR_ADMIN_SEM_LOGIN);
  private readonly clockService = inject(ClockService);
  private readonly toastService = inject(ToastService);
  private readonly title = inject(Title);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly document = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly hostRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  private requisicaoEmAndamento = false;
  private cargaInicialDoDiaConcluida = false;
  private pollingBloqueado = false;
  private dataFiltradaExplicitamente = this.possuiDataExplicitaNaUrl();

  readonly agora = signal<Date>(this.clockService.now());
  readonly dataSelecionada = signal<string>(this.lerDataInicialDaUrl());
  readonly mostrarCancelados = signal<boolean>(this.lerCanceladosInicialDaUrl());
  readonly pedidoDetalheId = signal<string | null>(this.lerPedidoInicialDaUrl());
  readonly abaAtiva = signal<StatusPedido>('recebido');

  readonly pedidos = signal<PedidoAdmin[]>([]);
  readonly carregandoInicial = signal<boolean>(true);
  readonly atualizando = signal<boolean>(false);
  readonly erroInicial = signal<string | null>(null);
  readonly semConexaoPolling = signal<boolean>(false);
  readonly ultimaAtualizacao = signal<Date | null>(null);

  readonly idsAvancando = signal<ReadonlySet<string>>(new Set());
  readonly idsNovos = signal<ReadonlySet<string>>(new Set());
  readonly anuncioNovoPedido = signal<string>('');

  readonly dataHoje = computed<string>(() => obterDataHojeFortaleza(this.agora()));
  readonly ehHoje = computed<boolean>(() => this.dataSelecionada() === this.dataHoje());

  readonly ultimaAtualizacaoTexto = computed<string>(() => {
    const dt = this.ultimaAtualizacao();
    return dt ? formatarHoraFortaleza(dt) : '';
  });

  readonly colunasVisiveis = computed<readonly ColunaQuadroPedidos[]>(() =>
    this.mostrarCancelados()
      ? [...COLUNAS_PRINCIPAIS_PEDIDOS, COLUNA_CANCELADOS_PEDIDOS]
      : COLUNAS_PRINCIPAIS_PEDIDOS
  );

  readonly pedidosPorStatus = computed<Record<StatusPedido, PedidoAdmin[]>>(() => {
    const grupos: Record<StatusPedido, PedidoAdmin[]> = {
      recebido: [],
      'em-producao': [],
      'a-caminho': [],
      entregue: [],
      cancelado: [],
    };
    for (const pedido of ordenarPedidosMaisAntigosPrimeiro(this.pedidos())) {
      if (grupos[pedido.status]) {
        grupos[pedido.status].push(pedido);
      }
    }
    return grupos;
  });

  readonly contagemRecebidos = computed<number>(() => this.pedidosPorStatus().recebido.length);

  readonly pedidoDetalheDoQuadro = computed<PedidoAdmin | null>(() => {
    const id = this.pedidoDetalheId();
    if (!id) {
      return null;
    }
    return this.pedidos().find((p) => p.id === id) ?? null;
  });

  readonly diaSemPedidos = computed<boolean>(
    () => !this.carregandoInicial() && !this.erroInicial() && this.pedidos().length === 0
  );

  private readonly idsConhecidos = new Set<string>();
  private readonly timersSeloNovo = new Map<string, ReturnType<typeof setTimeout>>();

  constructor() {
    effect(() => {
      const qtdRecebidos = this.contagemRecebidos();
      if (this.isBrowser) {
        this.title.setTitle(
          qtdRecebidos > 0 ? `(${qtdRecebidos}) ${TITULO_BASE_PEDIDOS}` : TITULO_BASE_PEDIDOS
        );
      }
    });

    this.destroyRef.onDestroy(() => {
      this.limparTimersSeloNovo();
      if (this.isBrowser) {
        this.title.setTitle(TITULO_BASE_PEDIDOS);
      }
    });
  }

  ngOnInit(): void {
    if (!this.isBrowser) {
      return;
    }

    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const pedidoParam = params.get('pedido')?.trim() || null;
        if (pedidoParam !== this.pedidoDetalheId()) {
          this.pedidoDetalheId.set(pedidoParam);
        }
      });

    this.carregarPedidos(false);

    const relogioId = setInterval(() => {
      this.agora.set(this.clockService.now());
    }, INTERVALO_RELOGIO_MS);

    const pollingId = setInterval(() => {
      if (!this.pollingBloqueado && this.ehHoje() && this.document.visibilityState === 'visible') {
        this.carregarPedidos(true);
      }
    }, INTERVALO_ATUALIZACAO_MS);

    const aoMudarVisibilidade = () => {
      if (this.document.visibilityState === 'visible') {
        this.agora.set(this.clockService.now());
        if (!this.pollingBloqueado && this.ehHoje()) {
          this.carregarPedidos(true);
        }
      }
    };
    this.document.addEventListener('visibilitychange', aoMudarVisibilidade);

    this.destroyRef.onDestroy(() => {
      clearInterval(relogioId);
      clearInterval(pollingId);
      this.document.removeEventListener('visibilitychange', aoMudarVisibilidade);
    });
  }

  aoMudarData(event: Event): void {
    const input = event.target as HTMLInputElement | null;
    const novaData = input?.value?.trim() ?? '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(novaData) || novaData === this.dataSelecionada()) {
      return;
    }
    this.trocarData(novaData);
  }

  irParaHoje(): void {
    const hoje = this.dataHoje();
    if (this.dataSelecionada() !== hoje) {
      this.dataFiltradaExplicitamente = false;
      this.trocarData(hoje, false);
    }
  }

  atualizarManualmente(): void {
    this.pollingBloqueado = false;
    this.carregarPedidos(this.cargaInicialDoDiaConcluida);
  }

  tentarNovamente(): void {
    this.pollingBloqueado = false;
    this.carregarPedidos(false);
  }

  alternarMostrarCancelados(): void {
    const proximo = !this.mostrarCancelados();
    this.mostrarCancelados.set(proximo);
    if (!proximo && this.abaAtiva() === 'cancelado') {
      this.abaAtiva.set('recebido');
    }
    this.sincronizarQueryParams();
  }

  selecionarAba(status: StatusPedido): void {
    this.abaAtiva.set(status);
  }

  aoTeclarAba(event: KeyboardEvent, indiceAtual: number): void {
    const colunas = this.colunasVisiveis();
    let proximoIndice: number | null = null;

    if (event.key === 'ArrowRight') {
      proximoIndice = (indiceAtual + 1) % colunas.length;
    } else if (event.key === 'ArrowLeft') {
      proximoIndice = (indiceAtual - 1 + colunas.length) % colunas.length;
    } else if (event.key === 'Home') {
      proximoIndice = 0;
    } else if (event.key === 'End') {
      proximoIndice = colunas.length - 1;
    }

    if (proximoIndice === null) {
      return;
    }

    event.preventDefault();
    const proximoStatusAba = colunas[proximoIndice].status;
    this.abaAtiva.set(proximoStatusAba);
    queueMicrotask(() => {
      const btn = this.hostRef.nativeElement.querySelector<HTMLButtonElement>(
        `[data-tab-status="${proximoStatusAba}"]`
      );
      btn?.focus();
    });
  }

  aoAbrirDetalhe(pedidoId: string): void {
    if (!pedidoId) {
      return;
    }
    this.pedidoDetalheId.set(pedidoId);
    this.sincronizarQueryParams(false);
  }

  aoFecharDetalhe(): void {
    const idAnterior = this.pedidoDetalheId();
    this.pedidoDetalheId.set(null);
    this.sincronizarQueryParams(true);

    if (this.isBrowser && idAnterior) {
      queueMicrotask(() => {
        const cardEl = this.hostRef.nativeElement.querySelector<HTMLElement>(
          `[data-pedido-id="${idAnterior}"]`
        );
        if (cardEl && cardEl.offsetParent !== null) {
          cardEl.focus();
        }
      });
    }
  }

  aoPedidoAtualizadoNoDetalhe(atualizado: PedidoAdmin): void {
    this.pedidos.update((atuais) => {
      const existe = atuais.some((item) => item.id === atualizado.id);
      if (!existe) {
        return atuais;
      }
      return ordenarPedidosMaisAntigosPrimeiro(
        atuais.map((item) => (item.id === atualizado.id ? atualizado : item))
      );
    });
    this.ultimaAtualizacao.set(this.clockService.now());
  }

  aoRecarregarPeloDetalhe(): void {
    this.carregarPedidos(true);
  }

  aoAvancarPedido(pedido: PedidoAdmin): void {
    const destino = proximoStatus(pedido.status);
    if (!destino || this.idsAvancando().has(pedido.id)) {
      return;
    }

    this.marcarAvancando(pedido.id, true);

    this.adminPedidosService
      .atualizarStatus(pedido.id, destino)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.marcarAvancando(pedido.id, false))
      )
      .subscribe({
        next: (pedidoAtualizado) => {
          this.pedidos.update((atuais) =>
            ordenarPedidosMaisAntigosPrimeiro(
              atuais.map((item) => (item.id === pedidoAtualizado.id ? pedidoAtualizado : item))
            )
          );
          this.ultimaAtualizacao.set(this.clockService.now());
          this.restaurarFocoAposAvancar(pedidoAtualizado.id, pedidoAtualizado.status);
        },
        error: (err: unknown) => {
          if (isApiError(err) && err.status === 409) {
            this.toastService.aviso('O pedido já foi alterado por outra pessoa.');
            this.carregarPedidos(true);
            return;
          }
          this.toastService.erro(
            `Não foi possível atualizar o pedido #${normalizarNumeroPedido(pedido.numero)}. Tente de novo.`
          );
        },
      });
  }

  private trocarData(novaData: string, explicita = true): void {
    this.dataFiltradaExplicitamente = explicita;
    this.pollingBloqueado = false;
    this.dataSelecionada.set(novaData);
    this.cargaInicialDoDiaConcluida = false;
    this.idsConhecidos.clear();
    this.limparTimersSeloNovo();
    this.idsNovos.set(new Set());
    this.semConexaoPolling.set(false);
    this.erroInicial.set(null);
    this.pedidos.set([]);
    this.sincronizarQueryParams();
    this.carregarPedidos(false);
  }

  private carregarPedidos(silencioso: boolean): void {
    if (this.requisicaoEmAndamento) {
      return;
    }

    const dataRequisitada = this.dataSelecionada();
    const enviarParamData = this.dataFiltradaExplicitamente || !this.ehHoje();
    this.requisicaoEmAndamento = true;

    if (silencioso && this.cargaInicialDoDiaConcluida) {
      this.atualizando.set(true);
    } else {
      this.carregandoInicial.set(true);
      this.erroInicial.set(null);
    }

    this.adminPedidosService
      .listar(enviarParamData ? { data: dataRequisitada } : undefined)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.requisicaoEmAndamento = false;
          this.carregandoInicial.set(false);
          this.atualizando.set(false);
        })
      )
      .subscribe({
        next: (lista) => {
          if (dataRequisitada !== this.dataSelecionada()) {
            return;
          }
          const agora = this.clockService.now();
          this.agora.set(agora);
          this.ultimaAtualizacao.set(agora);
          this.erroInicial.set(null);
          this.semConexaoPolling.set(false);
          this.pollingBloqueado = false;

          if (this.cargaInicialDoDiaConcluida) {
            this.registrarNovosPedidos(lista);
          } else {
            this.idsConhecidos.clear();
            for (const item of lista) {
              this.idsConhecidos.add(item.id);
            }
            this.cargaInicialDoDiaConcluida = true;
          }

          this.pedidos.set(lista);
        },
        error: (err: unknown) => {
          if (dataRequisitada !== this.dataSelecionada()) {
            return;
          }

          if (isApiError(err) && err.status === 401) {
            this.pollingBloqueado = true;
            this.authService.sair();
            if (!this.permitirAdminSemLogin) {
              void this.router.navigate(['/login'], {
                queryParams: { redirect: this.router.url || '/admin/pedidos' },
              });
              return;
            }
            this.cargaInicialDoDiaConcluida = false;
            this.erroInicial.set(
              err.mensagem || 'Sessão expirada ou não autenticada. Faça login como administrador.'
            );
            return;
          }

          if (isApiError(err) && err.status === 403) {
            this.pollingBloqueado = true;
            void this.router.navigate(['/admin/sem-permissao']);
            return;
          }

          if (isApiError(err) && err.status === 400) {
            this.pollingBloqueado = true;
            this.erroInicial.set(
              err.mensagem || 'Parâmetros de filtro inválidos. Verifique a data selecionada.'
            );
            return;
          }

          if (this.cargaInicialDoDiaConcluida) {
            this.semConexaoPolling.set(true);
            return;
          }
          const mensagem = isApiError(err)
            ? err.mensagem
            : 'Não foi possível carregar os pedidos. Verifique sua conexão e tente de novo.';
          this.erroInicial.set(mensagem);
        },
      });
  }

  private registrarNovosPedidos(lista: readonly PedidoAdmin[]): void {
    const recemChegados: PedidoAdmin[] = [];
    for (const pedido of lista) {
      if (!this.idsConhecidos.has(pedido.id)) {
        this.idsConhecidos.add(pedido.id);
        recemChegados.push(pedido);
        this.ativarSeloNovo(pedido.id);
      }
    }

    if (recemChegados.length > 0) {
      const anuncio = recemChegados
        .map((p) => `Novo pedido #${normalizarNumeroPedido(p.numero)}`)
        .join('. ');
      this.anuncioNovoPedido.set('');
      queueMicrotask(() => {
        this.anuncioNovoPedido.set(anuncio);
      });
    }
  }

  private ativarSeloNovo(pedidoId: string): void {
    const timerAnterior = this.timersSeloNovo.get(pedidoId);
    if (timerAnterior) {
      clearTimeout(timerAnterior);
    }

    this.idsNovos.update((atuais) => {
      const proximo = new Set(atuais);
      proximo.add(pedidoId);
      return proximo;
    });

    const timer = setTimeout(() => {
      this.timersSeloNovo.delete(pedidoId);
      this.idsNovos.update((atuais) => {
        if (!atuais.has(pedidoId)) {
          return atuais;
        }
        const proximo = new Set(atuais);
        proximo.delete(pedidoId);
        return proximo;
      });
    }, DURACAO_SELO_NOVO_MS);

    this.timersSeloNovo.set(pedidoId, timer);
  }

  private limparTimersSeloNovo(): void {
    for (const timer of this.timersSeloNovo.values()) {
      clearTimeout(timer);
    }
    this.timersSeloNovo.clear();
  }

  private marcarAvancando(pedidoId: string, ativo: boolean): void {
    this.idsAvancando.update((atuais) => {
      const proximo = new Set(atuais);
      if (ativo) {
        proximo.add(pedidoId);
      } else {
        proximo.delete(pedidoId);
      }
      return proximo;
    });
  }

  private restaurarFocoAposAvancar(pedidoId: string, novoStatus: StatusPedido): void {
    if (!this.isBrowser) {
      return;
    }
    queueMicrotask(() => {
      const root = this.hostRef.nativeElement;
      const cardEl = root.querySelector<HTMLElement>(`[data-pedido-id="${pedidoId}"]`);
      if (cardEl && cardEl.offsetParent !== null) {
        cardEl.focus();
        return;
      }
      const tabEl = root.querySelector<HTMLButtonElement>(`[data-tab-status="${novoStatus}"]`);
      tabEl?.focus();
    });
  }

  private possuiDataExplicitaNaUrl(): boolean {
    const param = this.route.snapshot.queryParamMap.get('data')?.trim() ?? '';
    return /^\d{4}-\d{2}-\d{2}$/.test(param);
  }

  private lerDataInicialDaUrl(): string {
    const param = this.route.snapshot.queryParamMap.get('data')?.trim() ?? '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(param)) {
      return param;
    }
    return obterDataHojeFortaleza(this.clockService.now());
  }

  private lerCanceladosInicialDaUrl(): boolean {
    const param = this.route.snapshot.queryParamMap.get('cancelados')?.trim();
    return param === '1' || param === 'true';
  }

  private lerPedidoInicialDaUrl(): string | null {
    const param = this.route.snapshot.queryParamMap.get('pedido')?.trim();
    return param || null;
  }

  private sincronizarQueryParams(replaceUrl = true): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        data: this.dataSelecionada(),
        cancelados: this.mostrarCancelados() ? '1' : null,
        pedido: this.pedidoDetalheId() ?? null,
      },
      queryParamsHandling: 'merge',
      replaceUrl,
    });
  }
}
