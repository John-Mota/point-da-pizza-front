import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE_URL, construirUrlApi } from '../../../core/api';
import { ClockService } from '../../../core/clock';
import { StatusPedido } from '../../../shared/models';
import {
  PedidoAdmin,
  obterDataHojeFortaleza,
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
  private readonly clockService = inject(ClockService);

  listar(data?: string): Observable<PedidoAdmin[]> {
    const dataEfetiva =
      data && /^\d{4}-\d{2}-\d{2}$/.test(data.trim())
        ? data.trim()
        : obterDataHojeFortaleza(this.clockService.now());

    const url = construirUrlApi(this.apiBaseUrl, '/admin/pedidos');
    const params = new HttpParams().set('data', dataEfetiva);

    return this.http
      .get<PedidoAdmin[]>(url, { params })
      .pipe(map((lista) => ordenarPedidosMaisAntigosPrimeiro(Array.isArray(lista) ? lista : [])));
  }

  buscar(id: string): Observable<PedidoAdmin> {
    const url = construirUrlApi(this.apiBaseUrl, `/admin/pedidos/${encodeURIComponent(id)}`);
    return this.http.get<PedidoAdmin>(url);
  }

  atualizarStatus(id: string, status: StatusPedido): Observable<PedidoAdmin> {
    const url = construirUrlApi(
      this.apiBaseUrl,
      `/admin/pedidos/${encodeURIComponent(id)}/status`
    );
    return this.http.patch<PedidoAdmin>(url, { status });
  }
}
