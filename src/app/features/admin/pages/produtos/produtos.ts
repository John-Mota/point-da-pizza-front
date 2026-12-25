import { ChangeDetectionStrategy, Component } from '@angular/core';
import { PdpEmptyStateCard } from '../../../../shared/ui';
import { PdpAdminPageHeader } from '../../components/pdp-admin-page-header/pdp-admin-page-header';

@Component({
  selector: 'pdp-admin-produtos-page',
  standalone: true,
  imports: [PdpAdminPageHeader, PdpEmptyStateCard],
  templateUrl: './produtos.html',
  styleUrl: './produtos.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PdpAdminProdutosPage {}
