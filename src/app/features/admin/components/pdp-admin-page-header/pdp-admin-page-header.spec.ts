import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PdpAdminPageHeader } from './pdp-admin-page-header';

@Component({
  standalone: true,
  imports: [PdpAdminPageHeader],
  template: `
    <pdp-admin-page-header [titulo]="titulo()" [descricao]="descricao()">
      @if (mostrarAcao()) {
        <button type="button" class="acao-teste">Nova ação</button>
      }
    </pdp-admin-page-header>
  `,
})
class HostPageHeaderComponent {
  readonly titulo = signal('Pedidos');
  readonly descricao = signal<string | undefined>('Resumo dos pedidos.');
  readonly mostrarAcao = signal(true);
}

describe('PdpAdminPageHeader', () => {
  let fixture: ComponentFixture<HostPageHeaderComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HostPageHeaderComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(HostPageHeaderComponent);
    fixture.detectChanges();
  });

  it('deve renderizar h1 focável programaticamente, descrição e slot de ações', () => {
    const el = fixture.nativeElement as HTMLElement;
    const h1 = el.querySelector('h1');
    const desc = el.querySelector('.pdp-admin-page-header__description');
    const btn = el.querySelector('.acao-teste');

    expect(h1?.textContent?.trim()).toBe('Pedidos');
    expect(h1?.getAttribute('tabindex')).toBe('-1');
    expect(desc?.textContent?.trim()).toBe('Resumo dos pedidos.');
    expect(btn?.textContent?.trim()).toBe('Nova ação');
  });

  it('deve omitir a descrição quando não for informada', () => {
    fixture.componentInstance.descricao.set(undefined);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.pdp-admin-page-header__description')).toBeNull();
  });
});
