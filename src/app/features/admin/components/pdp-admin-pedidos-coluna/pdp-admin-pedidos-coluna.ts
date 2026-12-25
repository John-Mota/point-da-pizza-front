import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Pedido, StatusPedido } from '../../../../shared/models';
import { PdpOrderCard } from '../../../../shared/ui';
import { PedidoAdmin, paraPedidoCard } from '../../data/admin-pedidos.model';

const PEDIDO_SKELETON_BASE: Pedido = {
  id: 'skeleton',
  numero: '0',
  cliente: '',
  itens: [],
  total: 0,
  status: 'recebido',
  criadoEm: new Date(0),
};

@Component({
  selector: 'pdp-admin-pedidos-coluna',
  standalone: true,
  imports: [PdpOrderCard],
  templateUrl: './pdp-admin-pedidos-coluna.html',
  styleUrl: './pdp-admin-pedidos-coluna.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PdpAdminPedidosColuna {
  readonly status = input.required<StatusPedido>();
  readonly titulo = input.required<string>();
  readonly pedidos = input.required<readonly PedidoAdmin[]>();
  readonly agora = input.required<Date>();
  readonly carregando = input<boolean>(false);
  readonly idsAvancando = input<ReadonlySet<string>>(new Set());
  readonly idsNovos = input<ReadonlySet<string>>(new Set());
  readonly somenteLeitura = input<boolean>(false);

  readonly avancar = output<PedidoAdmin>();
  readonly abrirDetalhe = output<string>();

  protected readonly skeletonBase = PEDIDO_SKELETON_BASE;
  protected readonly skeletonItens = [1, 2];

  protected paraCard(pedido: PedidoAdmin): Pedido {
    return paraPedidoCard(pedido);
  }
}
