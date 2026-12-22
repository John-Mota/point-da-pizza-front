import { ChangeDetectionStrategy, Component } from '@angular/core';
import { PdpEmptyStateCard } from '../../../../shared/ui';
import { PdpAdminPageHeader } from '../../components/pdp-admin-page-header/pdp-admin-page-header';

@Component({
  selector: 'pdp-admin-funcionarios-page',
  standalone: true,
  imports: [PdpAdminPageHeader, PdpEmptyStateCard],
  templateUrl: './funcionarios.html',
  styleUrl: './funcionarios.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PdpAdminFuncionariosPage {}
