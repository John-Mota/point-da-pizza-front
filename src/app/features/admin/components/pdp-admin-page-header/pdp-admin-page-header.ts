import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'pdp-admin-page-header',
  standalone: true,
  templateUrl: './pdp-admin-page-header.html',
  styleUrl: './pdp-admin-page-header.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PdpAdminPageHeader {
  readonly titulo = input.required<string>();
  readonly descricao = input<string | undefined>(undefined);
}
