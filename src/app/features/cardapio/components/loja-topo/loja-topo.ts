import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  OnInit,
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
import { Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { RippleModule } from 'primeng/ripple';
import { TagModule } from 'primeng/tag';
import { AuthService } from '../../../../core/auth';
import { ClockService } from '../../../../core/clock';
import { ThemeService } from '../../../../core/theme';
import { WhatsappService, formatarTelefoneBr } from '../../../../core/whatsapp/whatsapp.service';
import { DiaSemana, Loja } from '../../../../shared/models';
import {
  NOMES_DIAS_SEMANA,
  StatusLojaResult,
  calcularStatusLoja,
  formatarProximaAbertura,
  obterAgoraFortaleza,
} from './loja-status.util';

export interface HorarioDiaView {
  dia: DiaSemana;
  nomeDia: string;
  hoje: boolean;
  abertoNoDia: boolean;
  descricaoHorario: string;
}

const ORDEM_DIAS_SEMANA: readonly DiaSemana[] = [1, 2, 3, 4, 5, 6, 0];

@Component({
  selector: 'pdp-loja-topo',
  standalone: true,
  imports: [RouterLink, ButtonModule, TagModule, RippleModule],
  templateUrl: './loja-topo.html',
  styleUrl: './loja-topo.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PdpLojaTopo implements OnInit {
  readonly loja = input<Loja | null>(null);
  readonly erroLoja = input<string | null>(null);
  readonly usuarioFotoUrl = input<string | null>(null);
  readonly usuarioNome = input<string>('Cliente');

  readonly configurar = output<void>();
  readonly sair = output<void>();

  protected readonly themeService = inject(ThemeService);
  protected readonly whatsappService = inject(WhatsappService);
  protected readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly clockService = inject(ClockService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  private readonly userWrapRef = viewChild<ElementRef<HTMLElement>>('userWrap');
  private avisoFechadoExibido = false;

  readonly painelAberto = signal<boolean>(false);
  readonly menuUsuarioAberto = signal<boolean>(false);
  readonly erroLogo = signal<boolean>(false);
  readonly erroFotoUsuario = signal<boolean>(false);
  readonly agora = signal<Date>(this.clockService.now());

  readonly estaLogado = computed<boolean>(() => this.authService.estaAutenticado());

  readonly fotoUsuarioEfetiva = computed<string | null>(() => {
    if (!this.estaLogado()) {
      return null;
    }
    return this.usuarioFotoUrl() ?? this.authService.usuario()?.fotoUrl ?? null;
  });

  readonly temHorarios = computed<boolean>(() => (this.loja()?.horarios?.length ?? 0) > 0);

  readonly statusLoja = computed<StatusLojaResult>(() => {
    const dados = this.loja();
    if (!dados || !dados.horarios || dados.horarios.length === 0) {
      return { aberta: false };
    }
    return calcularStatusLoja(dados.horarios, this.agora());
  });

  readonly textoProximaAbertura = computed<string>(() => {
    const status = this.statusLoja();
    if (status.aberta || !status.proximaAbertura) {
      return '';
    }
    return formatarProximaAbertura(status.proximaAbertura);
  });

  readonly whatsappDisponivel = computed<boolean>(() => this.whatsappService.disponivel);

  readonly whatsappUrl = computed<string>(() => this.whatsappService.link());

  readonly telefoneLimpo = computed<string>(() => {
    const bruto = (this.loja()?.telefone ?? '').replace(/\D/g, '');
    return bruto || this.whatsappService.digitosLocais;
  });

  readonly telefoneFormatado = computed<string>(() => {
    const bruto = (this.loja()?.telefone ?? '').replace(/\D/g, '');
    if (bruto) {
      return formatarTelefoneBr(bruto) || (this.loja()?.telefone ?? '');
    }
    return this.whatsappService.numeroFormatado;
  });

  readonly horariosSemana = computed<HorarioDiaView[]>(() => {
    const dados = this.loja();
    const horarios = dados?.horarios ?? [];
    const { dia: diaHoje } = obterAgoraFortaleza(this.agora());

    return ORDEM_DIAS_SEMANA.map((dia) => {
      const turnos = horarios.filter((h) => h.dia === dia);
      const abertoNoDia = turnos.length > 0;
      const descricaoHorario = abertoNoDia
        ? turnos.map((t) => `${t.abre} às ${t.fecha}`).join(' / ')
        : 'Fechado';

      return {
        dia,
        nomeDia: NOMES_DIAS_SEMANA[dia],
        hoje: dia === diaHoje,
        abertoNoDia,
        descricaoHorario,
      };
    });
  });

  constructor() {
    effect(() => {
      const dados = this.loja();
      const temHorarios = this.temHorarios();
      const status = this.statusLoja();

      untracked(() => {
        if (!this.isBrowser || this.avisoFechadoExibido || !dados || !temHorarios) {
          return;
        }
        this.avisoFechadoExibido = true;
        if (!status.aberta) {
          this.painelAberto.set(true);
        }
      });
    });
  }

  ngOnInit(): void {
    this.atualizarRelogio();

    if (this.isBrowser) {
      const timerId = setInterval(() => {
        this.atualizarRelogio();
      }, 60_000);

      this.destroyRef.onDestroy(() => {
        clearInterval(timerId);
      });
    }
  }

  @HostListener('document:keydown.escape')
  aoPressionarEscape(): void {
    if (this.painelAberto()) {
      this.painelAberto.set(false);
    }
    if (this.menuUsuarioAberto()) {
      this.menuUsuarioAberto.set(false);
    }
  }

  @HostListener('document:click', ['$event'])
  aoClicarFora(event: MouseEvent): void {
    if (!this.menuUsuarioAberto()) {
      return;
    }
    const alvo = event.target as Node | null;
    const wrap = this.userWrapRef()?.nativeElement;
    if (wrap && alvo && !wrap.contains(alvo)) {
      this.menuUsuarioAberto.set(false);
    }
  }

  atualizarRelogio(): void {
    this.agora.set(this.clockService.now());
  }

  alternarPainelInfo(): void {
    this.menuUsuarioAberto.set(false);
    this.painelAberto.update((aberto) => !aberto);
  }

  fecharPainelInfo(): void {
    this.painelAberto.set(false);
  }

  alternarMenuUsuario(): void {
    this.painelAberto.set(false);
    this.menuUsuarioAberto.update((aberto) => !aberto);
  }

  fecharMenuUsuario(): void {
    this.menuUsuarioAberto.set(false);
  }

  aoClicarConfigurar(): void {
    this.menuUsuarioAberto.set(false);
    this.configurar.emit();
  }

  aoClicarSair(): void {
    this.menuUsuarioAberto.set(false);
    this.authService.sair();
    this.sair.emit();
    void this.router.navigate(['/login']);
  }

  alternarTema(): void {
    this.themeService.toggleTheme();
  }
}
