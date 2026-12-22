import { DestroyRef } from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { Routes } from '@angular/router';
import { adminChildGuard, adminGuard } from './guards/admin.guard';

let referenciasNoIndexAtivas = 0;

/**
 * Aplica `<meta name="robots" content="noindex, nofollow">` enquanto qualquer tela do admin
 * estiver montada e remove a meta tag ao sair da área administrativa.
 */
export function registrarRobotsAdmin(meta: Meta, destroyRef: DestroyRef): void {
  referenciasNoIndexAtivas += 1;
  meta.updateTag({ name: 'robots', content: 'noindex, nofollow' });

  destroyRef.onDestroy(() => {
    referenciasNoIndexAtivas = Math.max(0, referenciasNoIndexAtivas - 1);
    if (referenciasNoIndexAtivas === 0) {
      meta.removeTag("name='robots'");
    }
  });
}

export const ADMIN_ROUTES: Routes = [
  {
    path: 'sem-permissao',
    title: 'Sem permissão · Admin · Point da Pizza',
    data: { adminTitle: 'Sem permissão' },
    loadComponent: () =>
      import('./pages/sem-permissao/sem-permissao').then((m) => m.PdpAdminSemPermissaoPage),
  },
  {
    path: '',
    loadComponent: () => import('./admin-shell/admin-shell').then((m) => m.PdpAdminShell),
    canActivate: [adminGuard],
    canActivateChild: [adminChildGuard],
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'pedidos',
      },
      {
        path: 'pedidos',
        title: 'Pedidos · Admin · Point da Pizza',
        data: { adminTitle: 'Pedidos' },
        loadComponent: () =>
          import('./pages/pedidos/pedidos').then((m) => m.PdpAdminPedidosPage),
      },
      {
        path: 'produtos',
        title: 'Produtos · Admin · Point da Pizza',
        data: { adminTitle: 'Produtos' },
        loadComponent: () =>
          import('./pages/produtos/produtos').then((m) => m.PdpAdminProdutosPage),
      },
      {
        path: 'destaques',
        title: 'Destaques · Admin · Point da Pizza',
        data: { adminTitle: 'Destaques' },
        loadComponent: () =>
          import('./pages/destaques/destaques').then((m) => m.PdpAdminDestaquesPage),
      },
      {
        path: 'loja',
        title: 'Loja · Admin · Point da Pizza',
        data: { adminTitle: 'Loja' },
        loadComponent: () => import('./pages/loja/loja').then((m) => m.PdpAdminLojaPage),
      },
      {
        path: 'funcionarios',
        title: 'Funcionários · Admin · Point da Pizza',
        data: { adminTitle: 'Funcionários' },
        loadComponent: () =>
          import('./pages/funcionarios/funcionarios').then((m) => m.PdpAdminFuncionariosPage),
      },
    ],
  },
];
