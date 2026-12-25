import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE_URL, construirUrlApi } from '../../../core/api';
import { StatusPedido } from '../../../shared/models';
import {
  FiltrosAdminPedidos,
  PedidoAdmin,
  STATUS_PEDIDO_VALIDOS,
  normalizarPedidoAdmin,
  ordenarPedidosMaisAntigosPrimeiro,
} from './admin-pedidos.model';

/** Intervalo de atualização automática do quadro de pedidos (em milissegundos). */
export const INTERVALO_ATUALIZACAO_MS = 15_000;

@Injectable({
  providedIn: 'root',
})
export class AdminPedidosService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);

  /**
   * Lista pedidos no painel admin (`GET /api/admin/pedidos`).
   * Sem query params, o back-end retorna por padrão os pedidos do dia atual (`America/Sao_Paulo`).
   * Nunca envia `usuarioId`.
   */
  listar(filtros?: FiltrosAdminPedidos | string): Observable<PedidoAdmin[]> {
    const url = construirUrlApi(this.apiBaseUrl, '/admin/pedidos');
    const opcoes: FiltrosAdminPedidos =
      typeof filtros === 'string' ? { data: filtros } : (filtros ?? {});

    let params = new HttpParams();
    const dataLimpa = opcoes.data?.trim();
    if (dataLimpa && /^\d{4}-\d{2}-\d{2}$/.test(dataLimpa)) {
      params = params.set('data', dataLimpa);
    }
    if (opcoes.status && STATUS_PEDIDO_VALIDOS.includes(opcoes.status)) {
      params = params.set('status', opcoes.status);
    }

    const httpOptions = params.keys().length > 0 ? { params } : {};

    return this.http.get<unknown[]>(url, httpOptions).pipe(
      map((lista) =>
        ordenarPedidosMaisAntigosPrimeiro(
          Array.isArray(lista) ? lista.map((item) => normalizarPedidoAdmin(item)) : []
        )
      )
    );
  }

  buscar(id: string): Observable<PedidoAdmin> {
    const url = construirUrlApi(this.apiBaseUrl, `/admin/pedidos/${encodeURIComponent(id)}`);
    return this.http.get<unknown>(url).pipe(map((item) => normalizarPedidoAdmin(item)));
  }

  atualizarStatus(id: string, status: StatusPedido): Observable<PedidoAdmin> {
    const url = construirUrlApi(
      this.apiBaseUrl,
      `/admin/pedidos/${encodeURIComponent(id)}/status`
    );
    return this.http
      .patch<unknown>(url, { status })
      .pipe(map((item) => normalizarPedidoAdmin(item)));
  }
}
