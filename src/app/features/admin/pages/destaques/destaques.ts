import { ChangeDetectionStrategy, Component } from '@angular/core';
import { PdpEmptyStateCard } from '../../../../shared/ui';
import { PdpAdminPageHeader } from '../../components/pdp-admin-page-header/pdp-admin-page-header';

@Component({
  selector: 'pdp-admin-destaques-page',
  standalone: true,
  imports: [PdpAdminPageHeader, PdpEmptyStateCard],
  templateUrl: './destaques.html',
  styleUrl: './destaques.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PdpAdminDestaquesPage {}
