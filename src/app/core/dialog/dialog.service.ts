import { Injectable, computed, signal } from '@angular/core';

export interface ConfirmDialogOptions {
  titulo: string;
  mensagem: string;
  textoCancelar?: string;
  textoConfirmar?: string;
  variante?: 'padrao' | 'perigo';
}

interface ConfirmDialogState {
  readonly opcoes: Required<ConfirmDialogOptions>;
  readonly resolver: (confirmado: boolean) => void;
}

@Injectable({
  providedIn: 'root',
})
export class DialogService {
  private readonly estadoAtual = signal<ConfirmDialogState | null>(null);

  readonly ativo = computed(() => this.estadoAtual()?.opcoes ?? null);
  readonly aberto = computed(() => this.estadoAtual() !== null);

  confirmar(opcoes: ConfirmDialogOptions): Promise<boolean> {
    const anterior = this.estadoAtual();
    if (anterior) {
      anterior.resolver(false);
    }

    return new Promise<boolean>((resolve) => {
      this.estadoAtual.set({
        opcoes: {
          titulo: opcoes.titulo,
          mensagem: opcoes.mensagem,
          textoCancelar: opcoes.textoCancelar ?? 'Cancelar',
          textoConfirmar: opcoes.textoConfirmar ?? 'Confirmar',
          variante: opcoes.variante ?? 'padrao',
        },
        resolver: resolve,
      });
    });
  }

  responder(confirmado: boolean): void {
    const atual = this.estadoAtual();
    if (!atual) {
      return;
    }
    this.estadoAtual.set(null);
    atual.resolver(confirmado);
  }
}
