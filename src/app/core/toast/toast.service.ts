import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';

export type ToastTipo = 'info' | 'sucesso' | 'aviso' | 'erro';

export interface ToastMensagem {
  readonly id: number;
  readonly tipo: ToastTipo;
  readonly texto: string;
}

const DURACAO_PADRAO_MS = 5000;

@Injectable({
  providedIn: 'root',
})
export class ToastService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);
  private readonly lista = signal<ToastMensagem[]>([]);
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();
  private proximoId = 1;

  readonly mensagens = this.lista.asReadonly();

  mostrar(texto: string, tipo: ToastTipo = 'info', duracaoMs = DURACAO_PADRAO_MS): number {
    const id = this.proximoId++;
    this.lista.update((atuais) => [...atuais.slice(-3), { id, tipo, texto }]);

    if (this.isBrowser && duracaoMs > 0) {
      const timer = setTimeout(() => {
        this.fechar(id);
      }, duracaoMs);
      this.timers.set(id, timer);
    }

    return id;
  }

  sucesso(texto: string, duracaoMs = DURACAO_PADRAO_MS): number {
    return this.mostrar(texto, 'sucesso', duracaoMs);
  }

  aviso(texto: string, duracaoMs = DURACAO_PADRAO_MS): number {
    return this.mostrar(texto, 'aviso', duracaoMs);
  }

  erro(texto: string, duracaoMs = DURACAO_PADRAO_MS): number {
    return this.mostrar(texto, 'erro', duracaoMs);
  }

  fechar(id: number): void {
    const timer = this.timers.get(id);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(id);
    }
    this.lista.update((atuais) => atuais.filter((item) => item.id !== id));
  }

  limpar(): void {
    for (const timer of this.timers.values()) {
      clearTimeout(timer);
    }
    this.timers.clear();
    this.lista.set([]);
  }
}
