import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { RippleModule } from 'primeng/ripple';
import { ClockService } from '../../../../core/clock';
import { Pedido } from '../../../models';
import { PdpCurrencyPipe } from '../../../pipes';
import { PdpStatusBadge } from '../../badges';
import { PdpCard } from '../card/card';

@Component({
  selector: 'pdp-order-card',
  standalone: true,
  imports: [ButtonModule, RippleModule, PdpCard, PdpStatusBadge, PdpCurrencyPipe],
  templateUrl: './order-card.html',
  styleUrl: './order-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PdpOrderCard {
  private readonly clockService = inject(ClockService);

  readonly pedido = input.required<Pedido>();
  readonly loading = input<boolean>(false);
  readonly agora = input<Date | null>(null);
  readonly avancando = input<boolean>(false);
  readonly novo = input<boolean>(false);
  readonly modoQuadro = input<boolean>(false);

  readonly details = output<Pedido>();
  readonly advance = output<Pedido>();
  readonly abrirDetalhe = output<string>();

  readonly tempoRelativo = computed(() => {
    const referencia = (this.agora() ?? this.clockService.now()).getTime();
    const criado = new Date(this.pedido().criadoEm).getTime();
    const diffSegundos = Math.max(0, Math.floor((referencia - criado) / 1000));

    if (diffSegundos < 60) {
      return 'agora mesmo';
    }
    const diffMinutos = Math.floor(diffSegundos / 60);
    if (diffMinutos < 60) {
      return `há ${diffMinutos} min`;
    }
    const diffHoras = Math.floor(diffMinutos / 60);
    if (diffHoras < 24) {
      return `há ${diffHoras} h`;
    }
    const diffDias = Math.floor(diffHoras / 24);
    return `há ${diffDias} d`;
  });

  readonly resumoItens = computed(() =>
    this.pedido()
      .itens.map((item) => `${item.quantidade}× ${item.nome}`)
      .join(', ')
  );

  readonly podeAvancar = computed(() => {
    const s = this.pedido().status;
    return s !== 'entregue' && s !== 'cancelado';
  });

  readonly proximoRotulo = computed(() => {
    switch (this.pedido().status) {
      case 'recebido':
        return 'Iniciar produção';
      case 'em-producao':
        return 'Enviar para entrega';
      case 'a-caminho':
        return 'Concluir entrega';
      default:
        return '';
    }
  });

  onDetailsClick(): void {
    if (!this.loading()) {
      this.details.emit(this.pedido());
      this.abrirDetalhe.emit(this.pedido().id);
    }
  }

  onCardBodyClick(): void {
    if (!this.loading() && this.modoQuadro()) {
      this.abrirDetalhe.emit(this.pedido().id);
    }
  }

  onCardBodyKeydown(event: KeyboardEvent): void {
    if (!this.modoQuadro() || this.loading()) {
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.abrirDetalhe.emit(this.pedido().id);
    }
  }

  onAdvanceClick(event?: Event): void {
    event?.stopPropagation();
    if (!this.loading() && !this.avancando() && this.podeAvancar()) {
      this.advance.emit(this.pedido());
    }
  }
}
