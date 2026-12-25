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
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { Subscription, finalize } from 'rxjs';
import { isApiError } from '../../../../core/api';
import { AuthService } from '../../../../core/auth';
import { DialogService } from '../../../../core/dialog';
import { ToastService } from '../../../../core/toast';
import { formatarTelefoneBr } from '../../../../core/whatsapp/whatsapp.service';
import { PdpCurrencyPipe } from '../../../../shared/pipes';
import { PdpStatusBadge } from '../../../../shared/ui/badges/status-badge/status-badge';
import { PdpOrderSteps } from '../../../../shared/ui/order-steps/order-steps';
import { PERMITIR_ADMIN_SEM_LOGIN } from '../../guards/admin.guard';
import {
  PedidoAdmin,
  construirLinkWhatsappCliente,
  formatarHoraCurtaFortaleza,
  formatarTempoRelativo,
  normalizarNumeroPedido,
  podeCancelar,
  proximoStatus,
  rotuloProximaAcao,
} from '../../data/admin-pedidos.model';
import { AdminPedidosService } from '../../data/admin-pedidos.service';

@Component({
  selector: 'pdp-pedido-detalhe',
  standalone: true,
  imports: [CdkTrapFocus, PdpStatusBadge, PdpOrderSteps, PdpCurrencyPipe],
  templateUrl: './pdp-pedido-detalhe.html',
  styleUrl: './pdp-pedido-detalhe.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PdpPedidoDetalhe implements AfterViewInit {
  private readonly adminPedidosService = inject(AdminPedidosService);
  private readonly authService = inject(AuthService);
  private readonly permitirAdminSemLogin = inject(PERMITIR_ADMIN_SEM_LOGIN);
  private readonly router = inject(Router);
  private readonly dialogService = inject(DialogService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly document = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  readonly pedidoId = input.required<string>();
  readonly pedidoDoQuadro = input<PedidoAdmin | null>(null);
  readonly agora = input.required<Date>();

  readonly fechar = output<void>();
  readonly pedidoAtualizado = output<PedidoAdmin>();
  readonly recarregarQuadro = output<void>();

  readonly pedido = signal<PedidoAdmin | null>(null);
  readonly carregando = signal<boolean>(false);
  readonly naoEncontrado = signal<boolean>(false);
  readonly erroCarregamento = signal<string | null>(null);
  readonly acaoEmAndamento = signal<'avancar' | 'cancelar' | null>(null);
  readonly anuncioLive = signal<string>('');

  readonly salvando = computed<boolean>(() => this.acaoEmAndamento() !== null);

  readonly numeroFormatado = computed<string>(() =>
    normalizarNumeroPedido(this.pedido()?.numero)
  );

  readonly tempoRelativo = computed<string>(() => {
    const p = this.pedido();
    return p ? formatarTempoRelativo(p.criadoEm, this.agora()) : '';
  });

  readonly horaCriacao = computed<string>(() => {
    const p = this.pedido();
    return p ? formatarHoraCurtaFortaleza(p.criadoEm) : '';
  });

  readonly horaAtualizacao = computed<string>(() => {
    const atualizado = this.pedido()?.atualizadoEm;
    return atualizado ? formatarHoraCurtaFortaleza(atualizado) : '';
  });

  readonly telefoneFormatado = computed<string>(() => {
    const tel = this.pedido()?.telefone ?? '';
    return formatarTelefoneBr(tel) || tel;
  });

  readonly linkWhatsappCliente = computed<string | null>(() =>
    construirLinkWhatsappCliente(this.pedido()?.telefone)
  );

  readonly rotuloTipoEntrega = computed<string>(() => {
    const tipo = this.pedido()?.tipoEntrega;
    if (tipo === 'entrega') return 'Entrega';
    if (tipo === 'retirada') return 'Retirada no balcão';
    return '';
  });

  readonly temDadosEntrega = computed<boolean>(() => {
    const p = this.pedido();
    return Boolean(p?.tipoEntrega || p?.endereco?.trim() || p?.complemento?.trim());
  });

  readonly temDadosPagamento = computed<boolean>(() => {
    const p = this.pedido();
    return Boolean(p?.formaPagamento?.trim() || (p?.trocoPara !== undefined && p?.trocoPara !== null));
  });

  readonly proximoRotulo = computed<string>(() => {
    const status = this.pedido()?.status;
    return status ? rotuloProximaAcao(status) : '';
  });

  readonly podeAvancar = computed<boolean>(() => {
    const status = this.pedido()?.status;
    return status ? proximoStatus(status) !== null : false;
  });

  readonly permiteCancelar = computed<boolean>(() => {
    const status = this.pedido()?.status;
    return status ? podeCancelar(status) : false;
  });

  private readonly tituloRef = viewChild<ElementRef<HTMLElement>>('tituloEl');
  private readonly fecharBtnRef = viewChild<ElementRef<HTMLButtonElement>>('fecharBtn');

  private buscaSub: Subscription | null = null;
  private acaoSub: Subscription | null = null;
  private bodyOverflowAnterior = '';
  private scrollTravado = false;

  constructor() {
    this.travarScrollBody();

    effect(() => {
      const id = this.pedidoId();
      untracked(() => {
        const doQuadro = this.pedidoDoQuadro();
        if (doQuadro && doQuadro.id === id) {
          this.pedido.set(doQuadro);
          this.carregando.set(false);
        } else {
          this.pedido.set(null);
          this.carregando.set(true);
        }
        this.naoEncontrado.set(false);
        this.erroCarregamento.set(null);
        this.buscarDoServidor(id);
      });
    });

    effect(() => {
      const doQuadro = this.pedidoDoQuadro();
      const idAtual = untracked(() => this.pedidoId());
      if (doQuadro && doQuadro.id === idAtual) {
        untracked(() => {
          const atual = this.pedido();
          if (!atual || atual.id !== doQuadro.id) {
            this.pedido.set(doQuadro);
          } else {
            this.pedido.set({ ...atual, ...doQuadro });
          }
          this.naoEncontrado.set(false);
          this.erroCarregamento.set(null);
        });
      }
    });

    this.destroyRef.onDestroy(() => {
      this.buscaSub?.unsubscribe();
      this.acaoSub?.unsubscribe();
      this.destravarScrollBody();
    });
  }

  ngAfterViewInit(): void {
    if (!this.isBrowser) {
      return;
    }
    queueMicrotask(() => {
      (this.tituloRef()?.nativeElement ?? this.fecharBtnRef()?.nativeElement)?.focus();
    });
  }

  @HostListener('document:keydown.escape', ['$event'])
  aoPressionarEscape(event: Event): void {
    if (this.dialogService.aberto()) {
      return;
    }
    event.preventDefault();
    this.fechar.emit();
  }

  tentarNovamente(): void {
    const id = this.pedidoId();
    this.naoEncontrado.set(false);
    this.erroCarregamento.set(null);
    this.carregando.set(true);
    this.buscarDoServidor(id);
  }

  avancarStatus(): void {
    const atual = this.pedido();
    if (!atual || this.salvando()) {
      return;
    }
    const destino = proximoStatus(atual.status);
    if (!destino) {
      return;
    }

    const numero = normalizarNumeroPedido(atual.numero);
    this.acaoEmAndamento.set('avancar');
    this.acaoSub?.unsubscribe();
    this.acaoSub = this.adminPedidosService
      .atualizarStatus(atual.id, destino)
      .pipe(finalize(() => this.acaoEmAndamento.set(null)))
      .subscribe({
        next: (atualizado) => {
          this.pedido.set(atualizado);
          this.pedidoAtualizado.emit(atualizado);
          this.anunciar(`Pedido #${numero} atualizado.`);
        },
        error: (err: unknown) => this.tratarErroAcao(err, atual),
      });
  }

  async cancelarPedido(): Promise<void> {
    const atual = this.pedido();
    if (!atual || this.salvando() || !podeCancelar(atual.status)) {
      return;
    }

    const numero = normalizarNumeroPedido(atual.numero);
    const confirmado = await this.dialogService.confirmar({
      titulo: `Cancelar o pedido #${numero}?`,
      mensagem: 'O pedido sairá do quadro e esta ação não pode ser desfeita.',
      textoCancelar: 'Manter pedido',
      textoConfirmar: 'Cancelar pedido',
      variante: 'perigo',
    });

    if (!confirmado) {
      return;
    }

    this.acaoEmAndamento.set('cancelar');
    this.acaoSub?.unsubscribe();
    this.acaoSub = this.adminPedidosService
      .atualizarStatus(atual.id, 'cancelado')
      .pipe(finalize(() => this.acaoEmAndamento.set(null)))
      .subscribe({
        next: (atualizado) => {
          this.pedido.set(atualizado);
          this.pedidoAtualizado.emit(atualizado);
          this.toastService.aviso(`Pedido #${numero} cancelado`);
          this.anunciar(`Pedido #${numero} cancelado.`);
        },
        error: (err: unknown) => this.tratarErroAcao(err, atual),
      });
  }

  private buscarDoServidor(id: string): void {
    if (!this.isBrowser) {
      return;
    }
    this.buscaSub?.unsubscribe();
    this.buscaSub = this.adminPedidosService
      .buscar(id)
      .pipe(finalize(() => this.carregando.set(false)))
      .subscribe({
        next: (encontrado) => {
          if (id !== this.pedidoId()) {
            return;
          }
          this.pedido.set(encontrado);
          this.naoEncontrado.set(false);
          this.erroCarregamento.set(null);
          this.pedidoAtualizado.emit(encontrado);
        },
        error: (err: unknown) => {
          if (id !== this.pedidoId()) {
            return;
          }
          if (isApiError(err) && err.status === 401) {
            this.authService.sair();
            if (!this.permitirAdminSemLogin) {
              this.fechar.emit();
              void this.router.navigate(['/login'], {
                queryParams: { redirect: this.router.url || '/admin/pedidos' },
              });
              return;
            }
          }
          if (isApiError(err) && err.status === 403) {
            this.fechar.emit();
            void this.router.navigate(['/admin/sem-permissao']);
            return;
          }
          if (isApiError(err) && err.status === 404) {
            this.pedido.set(null);
            this.naoEncontrado.set(true);
            this.erroCarregamento.set(null);
            return;
          }
          if (!this.pedido()) {
            const msg = isApiError(err)
              ? err.mensagem
              : 'Não foi possível carregar o pedido. Verifique sua conexão e tente de novo.';
            this.erroCarregamento.set(msg);
          }
        },
      });
  }

  private tratarErroAcao(err: unknown, atual: PedidoAdmin): void {
    const numero = normalizarNumeroPedido(atual.numero);
    if (isApiError(err) && err.status === 401) {
      this.authService.sair();
      if (!this.permitirAdminSemLogin) {
        this.fechar.emit();
        void this.router.navigate(['/login'], {
          queryParams: { redirect: this.router.url || '/admin/pedidos' },
        });
        return;
      }
    }
    if (isApiError(err) && err.status === 403) {
      this.fechar.emit();
      void this.router.navigate(['/admin/sem-permissao']);
      return;
    }
    if (isApiError(err) && err.status === 409) {
      const msg = err.mensagem?.trim() || 'O pedido já foi alterado por outra pessoa.';
      this.toastService.aviso(msg);
      this.anunciar(msg);
      this.buscarDoServidor(atual.id);
      this.recarregarQuadro.emit();
      return;
    }
    const msgPadrao = `Não foi possível atualizar o pedido #${numero}. Tente de novo.`;
    this.toastService.erro(msgPadrao);
    this.anunciar(msgPadrao);
  }

  private anunciar(texto: string): void {
    this.anuncioLive.set('');
    queueMicrotask(() => this.anuncioLive.set(texto));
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
