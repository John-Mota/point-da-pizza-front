import { ChangeDetectionStrategy, Component } from '@angular/core';
import { PdpEmptyStateCard } from '../../../../shared/ui';
import { PdpAdminPageHeader } from '../../components/pdp-admin-page-header/pdp-admin-page-header';

@Component({
  selector: 'pdp-admin-loja-page',
  standalone: true,
  imports: [PdpAdminPageHeader, PdpEmptyStateCard],
  templateUrl: './loja.html',
  styleUrl: './loja.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PdpAdminLojaPage {}
