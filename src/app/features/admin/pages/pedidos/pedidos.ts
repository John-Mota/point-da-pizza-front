import { ChangeDetectionStrategy, Component } from '@angular/core';
import { PdpEmptyStateCard } from '../../../../shared/ui';
import { PdpAdminPageHeader } from '../../components/pdp-admin-page-header/pdp-admin-page-header';

@Component({
  selector: 'pdp-admin-pedidos-page',
  standalone: true,
  imports: [PdpAdminPageHeader, PdpEmptyStateCard],
  templateUrl: './pedidos.html',
  styleUrl: './pedidos.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PdpAdminPedidosPage {}
