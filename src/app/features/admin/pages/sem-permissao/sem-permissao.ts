import { isPlatformBrowser } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  inject,
} from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../../core/auth';
import { registrarRobotsAdmin } from '../../admin.routes';
import { PdpAdminPageHeader } from '../../components/pdp-admin-page-header/pdp-admin-page-header';

@Component({
  selector: 'pdp-admin-sem-permissao-page',
  standalone: true,
  imports: [RouterLink, PdpAdminPageHeader],
  templateUrl: './sem-permissao.html',
  styleUrl: './sem-permissao.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PdpAdminSemPermissaoPage implements AfterViewInit {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly meta = inject(Meta);
  private readonly destroyRef = inject(DestroyRef);
  private readonly hostRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly platformId = inject(PLATFORM_ID);

  constructor() {
    registrarRobotsAdmin(this.meta, this.destroyRef);
  }

  ngAfterViewInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      queueMicrotask(() => {
        this.hostRef.nativeElement.querySelector<HTMLElement>('h1')?.focus();
      });
    }
  }

  trocarConta(): void {
    this.authService.logout();
    void this.router.navigate(['/login'], {
      queryParams: { redirect: '/admin/pedidos' },
    });
  }
}
