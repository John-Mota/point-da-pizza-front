import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import {
  DadosFinalizacaoPedido,
  ItemCarrinho,
  ItemPedidoNovo,
  Pedido,
  PedidoCriado,
  PedidoNovo,
  StatusPedido,
} from '../../shared/models';
import { API_BASE_URL, construirUrlApi } from '../api';

export interface PedidoCriadoWire extends Omit<PedidoCriado, 'criadoEm'> {
  criadoEm: string | Date;
}

export const STATUS_PEDIDOS_ATUAIS: readonly StatusPedido[] = [
  'recebido',
  'em-producao',
  'a-caminho',
];

export const STATUS_PEDIDOS_FINALIZADOS: readonly StatusPedido[] = ['entregue', 'cancelado'];

export function filtrarPedidosAtuais(pedidos: readonly Pedido[]): Pedido[] {
  return pedidos.filter((p) => STATUS_PEDIDOS_ATUAIS.includes(p.status));
}

export function filtrarPedidosFinalizados(pedidos: readonly Pedido[]): Pedido[] {
  return pedidos.filter((p) => STATUS_PEDIDOS_FINALIZADOS.includes(p.status));
}

export function gerarIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const aleatorio = Math.random().toString(36).slice(2, 12);
  return `pdp-${Date.now()}-${aleatorio}`;
}

export function montarPedidoNovo(
  itensCarrinho: readonly ItemCarrinho[],
  dados: DadosFinalizacaoPedido,
  total: number
): PedidoNovo {
  const itens: ItemPedidoNovo[] = itensCarrinho.map((item) => ({
    produtoId: item.produto.id,
    nome: item.produto.nome,
    quantidade: item.quantidade,
    ...(item.tamanhoId ? { tamanhoId: item.tamanhoId } : {}),
    ...(item.tamanhoNome ? { tamanhoNome: item.tamanhoNome } : {}),
    ...(item.bordaId ? { bordaId: item.bordaId } : {}),
    ...(item.bordaNome ? { bordaNome: item.bordaNome } : {}),
    ...(item.observacao ? { observacao: item.observacao } : {}),
    precoUnitario: Number(item.precoUnitario.toFixed(2)),
    total: Number(item.total.toFixed(2)),
  }));

  return {
    clienteNome: dados.clienteNome.trim(),
    clienteTelefone: dados.clienteTelefone.trim(),
    tipoEntrega: dados.tipoEntrega,
    ...(dados.tipoEntrega === 'entrega' && dados.endereco?.trim()
      ? { endereco: dados.endereco.trim() }
      : {}),
    ...(dados.tipoEntrega === 'entrega' && dados.complemento?.trim()
      ? { complemento: dados.complemento.trim() }
      : {}),
    formaPagamento: dados.formaPagamento,
    ...(dados.formaPagamento === 'Dinheiro' && dados.trocoPara && dados.trocoPara > 0
      ? { trocoPara: Number(dados.trocoPara.toFixed(2)) }
      : {}),
    itens,
    total: Number(total.toFixed(2)),
  };
}

@Injectable({
  providedIn: 'root',
})
export class PedidoService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);

  private readonly lista = signal<PedidoCriado[]>([]);

  /** Todos os pedidos do usuário autenticado (mais recentes primeiro). */
  readonly pedidos = this.lista.asReadonly();

  /** Pedidos em andamento (`recebido`, `em-producao`, `a-caminho`). */
  readonly pedidosAtuais = computed<PedidoCriado[]>(() => filtrarPedidosAtuais(this.lista()));

  /** Pedidos finalizados (`entregue`, `cancelado`). */
  readonly pedidosFinalizados = computed<PedidoCriado[]>(() =>
    filtrarPedidosFinalizados(this.lista())
  );

  readonly totalPedidos = computed(() => this.lista().length);

  /**
   * Busca todos os pedidos do usuário autenticado (`GET /api/pedidos`).
   * O cabeçalho `Authorization: Bearer <token>` é adicionado automaticamente pelo `authInterceptor`.
   */
  listarMeusPedidos(): Observable<PedidoCriado[]> {
    const url = construirUrlApi(this.apiBaseUrl, '/pedidos');
    return this.http.get<PedidoCriadoWire[]>(url).pipe(
      map((lista) => (Array.isArray(lista) ? lista.map((item) => this.converterResposta(item)) : [])),
      tap((pedidos) => {
        this.lista.set(pedidos);
      })
    );
  }

  /**
   * Cria um novo pedido (`POST /api/pedidos`) com `Idempotency-Key`.
   * Quando o usuário estiver autenticado, o `authInterceptor` também anexa `Authorization: Bearer <token>`.
   */
  criarPedido(novo: PedidoNovo, idempotencyKey?: string): Observable<PedidoCriado> {
    const url = construirUrlApi(this.apiBaseUrl, '/pedidos');
    const chave = (idempotencyKey ?? '').trim() || gerarIdempotencyKey();
    const headers = new HttpHeaders({
      'Idempotency-Key': chave,
    });

    return this.http.post<PedidoCriadoWire>(url, novo, { headers }).pipe(
      map((resposta) => this.converterResposta(resposta)),
      tap((pedidoCriado) => {
        this.lista.update((atuais) => [pedidoCriado, ...atuais]);
      })
    );
  }

  atualizarStatus(id: string, status: StatusPedido): void {
    this.lista.update((atuais) => atuais.map((p) => (p.id === id ? { ...p, status } : p)));
  }

  limpar(): void {
    this.lista.set([]);
  }

  private converterResposta(wire: PedidoCriadoWire): PedidoCriado {
    return {
      ...wire,
      usuarioId: wire.usuarioId ?? null,
      complemento: wire.complemento ?? null,
      criadoEm: wire.criadoEm instanceof Date ? wire.criadoEm : new Date(wire.criadoEm),
    };
  }
}

export { PedidoService as PedidosService };
