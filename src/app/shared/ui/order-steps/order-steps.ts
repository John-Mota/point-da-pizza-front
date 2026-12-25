import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { StatusPedido } from '../../models';

interface EtapaPedido {
  readonly status: StatusPedido;
  readonly rotulo: string;
}

const ETAPAS_PEDIDO: readonly EtapaPedido[] = [
  { status: 'recebido', rotulo: 'Recebido' },
  { status: 'em-producao', rotulo: 'Em produção' },
  { status: 'a-caminho', rotulo: 'A caminho' },
  { status: 'entregue', rotulo: 'Entregue' },
];

@Component({
  selector: 'pdp-order-steps',
  standalone: true,
  templateUrl: './order-steps.html',
  styleUrl: './order-steps.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PdpOrderSteps {
  readonly status = input.required<StatusPedido>();

  protected readonly etapas = ETAPAS_PEDIDO;

  protected readonly indiceAtual = computed<number>(() =>
    this.etapas.findIndex((etapa) => etapa.status === this.status())
  );
}
