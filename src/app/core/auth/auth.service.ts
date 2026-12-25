import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { DestroyRef, Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import {
  CadastroPayload,
  LoginPayload,
  LoginResponse,
  UsuarioLogado,
} from '../../shared/models';
import { API_BASE_URL, construirUrlApi } from '../api';
import { formatarTelefoneBr } from '../whatsapp/whatsapp.service';

export const USUARIO_LOGADO_STORAGE_KEY = 'pdp-usuario-logado';
export const AUTH_TOKEN_STORAGE_KEY = 'pdp-auth-token';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  readonly redeOnline = signal<boolean>(this.lerRedeOnlineInicial());
  readonly usuario = signal<UsuarioLogado | null>(this.carregarUsuarioInicial());
  readonly token = signal<string | null>(this.carregarTokenInicial());

  /** Indica se o cliente está autenticado com token e usuário ativos. */
  readonly estaAutenticado = computed<boolean>(() => Boolean(this.token() && this.usuario()));

  /** Indica se o cliente está online (conectado e com sessão autenticada). */
  readonly estaOnline = computed<boolean>(() => this.redeOnline() && this.usuario() !== null);

  /** Indica se o usuário autenticado possui papel de administrador. */
  readonly ehAdmin = computed<boolean>(() => this.possuiPapel('ADMIN'));

  constructor() {
    if (this.isBrowser) {
      const win = this.document.defaultView;
      if (win) {
        const onOnline = () => this.redeOnline.set(true);
        const onOffline = () => this.redeOnline.set(false);
        win.addEventListener('online', onOnline);
        win.addEventListener('offline', onOffline);
        this.destroyRef.onDestroy(() => {
          win.removeEventListener('online', onOnline);
          win.removeEventListener('offline', onOffline);
        });
      }
    }
  }

  cadastrar(
    dados: Omit<CadastroPayload, 'foto'>,
    foto?: File | null
  ): Observable<{ mensagem: string }> {
    const url = construirUrlApi(this.apiBaseUrl, '/auth/cadastro');

    if (foto) {
      const formData = new FormData();
      formData.append(
        'dados',
        new Blob([JSON.stringify(dados)], { type: 'application/json' }),
        'dados.json'
      );
      formData.append('foto', foto, foto.name);
      return this.http.post<{ mensagem: string }>(url, formData);
    }

    return this.http.post<{ mensagem: string }>(url, dados);
  }

  login(payload: LoginPayload): Observable<LoginResponse> {
    const url = construirUrlApi(this.apiBaseUrl, '/auth/login');
    const persistirLocal = payload.lembrarMe !== false;

    return this.http.post<LoginResponse>(url, payload).pipe(
      tap((resposta) => {
        const papeis = this.extrairPapeisResposta(resposta);
        if (resposta.usuario) {
          const usuarioComPapeis: UsuarioLogado = {
            ...resposta.usuario,
            ...(papeis ? { papeis } : {}),
          };
          this.definirSessao(usuarioComPapeis, resposta.token, persistirLocal);
        } else if (resposta.token) {
          this.definirToken(resposta.token, persistirLocal);
        }
      })
    );
  }

  obterToken(): string {
    return this.token() ?? '';
  }

  definirToken(token: string | null | undefined, persistirLocal = true): void {
    const limpo = token?.trim() || null;
    this.token.set(limpo);
    if (!this.isBrowser) {
      return;
    }
    try {
      localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
      sessionStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
      if (limpo) {
        const storage = persistirLocal ? localStorage : sessionStorage;
        storage.setItem(AUTH_TOKEN_STORAGE_KEY, limpo);
      }
    } catch {
      // Ignora falhas de Web Storage
    }
  }

  definirSessao(usuario: UsuarioLogado, token?: string, persistirLocal = true): void {
    const telefoneBruto = (usuario.telefone ?? '').trim();
    const papeis = this.normalizarPapeis(usuario.papeis);
    const normalizado: UsuarioLogado = {
      nome: (usuario.nome ?? '').trim(),
      telefone: formatarTelefoneBr(telefoneBruto) || telefoneBruto,
      email: usuario.email?.trim().toLowerCase() || undefined,
      endereco: (usuario.endereco ?? '').trim(),
      complemento: usuario.complemento?.trim() || undefined,
      fotoUrl: usuario.fotoUrl?.trim() || undefined,
      ...(papeis ? { papeis } : {}),
    };
    this.usuario.set(normalizado);
    this.salvarSessao(normalizado, persistirLocal);
    if (token !== undefined) {
      this.definirToken(token, persistirLocal);
    }
  }

  possuiPapel(papel: string): boolean {
    const alvo = this.normalizarNomePapel(papel);
    if (!alvo) {
      return false;
    }
    const papeisUsuario = this.usuario()?.papeis;
    const lista =
      Array.isArray(papeisUsuario) && papeisUsuario.length > 0
        ? papeisUsuario
        : (this.extrairPapeisDoToken(this.token()) ?? []);

    return lista.some((item) => this.normalizarNomePapel(item) === alvo);
  }

  atualizarPerfil(dados: Partial<UsuarioLogado>): void {
    const atual = this.usuario();
    if (!atual) {
      return;
    }

    const atualizado: UsuarioLogado = {
      ...atual,
      ...(dados.nome?.trim() ? { nome: dados.nome.trim() } : {}),
      ...(dados.telefone?.trim() ? { telefone: dados.telefone.trim() } : {}),
      ...(dados.endereco?.trim() ? { endereco: dados.endereco.trim() } : {}),
      ...(dados.complemento !== undefined
        ? { complemento: dados.complemento?.trim() || undefined }
        : {}),
    };

    this.usuario.set(atualizado);
    this.salvarSessao(atualizado, true);
  }

  logout(): void {
    this.sair();
  }

  sair(): void {
    this.usuario.set(null);
    this.token.set(null);
    if (!this.isBrowser) {
      return;
    }
    try {
      localStorage.removeItem(USUARIO_LOGADO_STORAGE_KEY);
      localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
      sessionStorage.removeItem(USUARIO_LOGADO_STORAGE_KEY);
      sessionStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    } catch {
      // Ignora falhas de Web Storage
    }
  }

  private lerRedeOnlineInicial(): boolean {
    if (!this.isBrowser) {
      return true;
    }
    const nav = this.document.defaultView?.navigator;
    return nav ? nav.onLine !== false : true;
  }

  private carregarUsuarioInicial(): UsuarioLogado | null {
    if (!this.isBrowser) {
      return null;
    }
    try {
      const bruto =
        localStorage.getItem(USUARIO_LOGADO_STORAGE_KEY) ??
        sessionStorage.getItem(USUARIO_LOGADO_STORAGE_KEY);
      if (!bruto) {
        return null;
      }
      const lido = JSON.parse(bruto) as Partial<UsuarioLogado>;
      if (lido && typeof lido.nome === 'string' && lido.nome.trim()) {
        const papeis = this.normalizarPapeis(lido.papeis);
        return {
          nome: lido.nome.trim(),
          telefone: (lido.telefone ?? '').trim(),
          email: lido.email ?? undefined,
          endereco: (lido.endereco ?? '').trim(),
          complemento: lido.complemento ?? undefined,
          fotoUrl: lido.fotoUrl ?? undefined,
          ...(papeis ? { papeis } : {}),
        };
      }
      return null;
    } catch {
      return null;
    }
  }

  private carregarTokenInicial(): string | null {
    if (!this.isBrowser) {
      return null;
    }
    try {
      const lido =
        localStorage.getItem(AUTH_TOKEN_STORAGE_KEY) ??
        sessionStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
      return lido?.trim() || null;
    } catch {
      return null;
    }
  }

  private normalizarNomePapel(papel: unknown): string {
    if (typeof papel !== 'string') {
      return '';
    }
    return papel.trim().toUpperCase().replace(/^ROLE_/, '');
  }

  private extrairPapeisResposta(resposta: LoginResponse): string[] | undefined {
    const respObj = resposta as unknown as Record<string, unknown>;
    const userObj =
      resposta.usuario && typeof resposta.usuario === 'object'
        ? (resposta.usuario as unknown as Record<string, unknown>)
        : undefined;

    const doUsuario = this.extrairPapeisDeObjeto(userObj);
    if (doUsuario && doUsuario.length > 0) {
      return doUsuario;
    }

    const daResposta = this.extrairPapeisDeObjeto(respObj);
    if (daResposta && daResposta.length > 0) {
      return daResposta;
    }

    const doToken = this.extrairPapeisDoToken(resposta.token);
    if (doToken && doToken.length > 0) {
      return doToken;
    }

    return doUsuario;
  }

  private extrairPapeisDeObjeto(obj: Record<string, unknown> | undefined): string[] | undefined {
    if (!obj) {
      return undefined;
    }
    const chavesLista = ['papeis', 'roles', 'groups', 'grupos', 'authorities'];
    for (const chave of chavesLista) {
      const normalizados = this.normalizarPapeis(obj[chave]);
      if (normalizados) {
        return normalizados;
      }
    }
    const chavesUnicas = ['papel', 'role', 'perfil'];
    for (const chave of chavesUnicas) {
      const valor = obj[chave];
      if (typeof valor === 'string' && valor.trim()) {
        return [valor.trim()];
      }
    }
    return undefined;
  }

  private extrairPapeisDoToken(token: string | null | undefined): string[] | undefined {
    if (!token) {
      return undefined;
    }
    const partes = token.split('.');
    if (partes.length < 2) {
      return undefined;
    }
    try {
      const base64 = partes[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
      const decodificado =
        typeof atob === 'function'
          ? atob(padded)
          : (globalThis as { Buffer?: { from(s: string, enc: string): { toString(enc: string): string } } })
              .Buffer?.from(padded, 'base64')
              .toString('utf-8');
      if (!decodificado) {
        return undefined;
      }
      const payload = JSON.parse(decodificado) as Record<string, unknown>;
      return this.extrairPapeisDeObjeto(payload);
    } catch {
      return undefined;
    }
  }

  private normalizarPapeis(papeis: unknown): string[] | undefined {
    if (!Array.isArray(papeis)) {
      return undefined;
    }
    const validos = papeis
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim())
      .filter((item) => item.length > 0);
    return validos;
  }

  private salvarSessao(usuario: UsuarioLogado, persistirLocal = true): void {
    if (!this.isBrowser) {
      return;
    }
    try {
      localStorage.removeItem(USUARIO_LOGADO_STORAGE_KEY);
      sessionStorage.removeItem(USUARIO_LOGADO_STORAGE_KEY);
      const storage = persistirLocal ? localStorage : sessionStorage;
      storage.setItem(USUARIO_LOGADO_STORAGE_KEY, JSON.stringify(usuario));
    } catch {
      // Ignora falhas de Web Storage
    }
  }
}
