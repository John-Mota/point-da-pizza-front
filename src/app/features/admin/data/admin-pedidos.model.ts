import { ItemPedido, Pedido, StatusPedido, TipoEntrega } from '../../../shared/models';

export interface ItemPedidoAdmin {
  produtoId?: string;
  nome: string;
  quantidade: number;
  opcoes?: string[];
  tamanho?: string;
  borda?: string;
  observacao?: string;
  precoUnitario?: number;
  total?: number;
}

export interface PedidoAdmin {
  id: string;
  numero: string;
  usuarioId?: string | null;
  cliente: string;
  telefone?: string | null;
  tipoEntrega?: TipoEntrega | null;
  endereco?: string | null;
  complemento?: string | null;
  formaPagamento?: string | null;
  trocoPara?: number | null;
  observacaoGeral?: string | null;
  itens: ItemPedidoAdmin[];
  total: number;
  status: StatusPedido;
  criadoEm: string;
  atualizadoEm?: string | null;
}

export interface FiltrosAdminPedidos {
  data?: string;
  status?: StatusPedido;
}

export interface ColunaQuadroPedidos {
  readonly status: StatusPedido;
  readonly titulo: string;
  readonly somenteLeitura?: boolean;
}

export const STATUS_PEDIDO_VALIDOS: readonly StatusPedido[] = [
  'recebido',
  'em-producao',
  'a-caminho',
  'entregue',
  'cancelado',
];

export const COLUNAS_PRINCIPAIS_PEDIDOS: readonly ColunaQuadroPedidos[] = [
  { status: 'recebido', titulo: 'Recebido' },
  { status: 'em-producao', titulo: 'Em produção' },
  { status: 'a-caminho', titulo: 'A caminho' },
  { status: 'entregue', titulo: 'Entregue' },
];

export const COLUNA_CANCELADOS_PEDIDOS: ColunaQuadroPedidos = {
  status: 'cancelado',
  titulo: 'Cancelados',
  somenteLeitura: true,
};

export const STATUS_CANCELAVEIS: readonly StatusPedido[] = ['recebido', 'em-producao'];

export function podeCancelar(status: StatusPedido): boolean {
  return STATUS_CANCELAVEIS.includes(status);
}

const BRT_UTC_OFFSET_MS = -3 * 60 * 60 * 1000;

/**
 * Retorna o próximo status permitido no fluxo operacional.
 * `entregue` e `cancelado` são estados finais e retornam `null`.
 */
export function proximoStatus(status: StatusPedido): StatusPedido | null {
  switch (status) {
    case 'recebido':
      return 'em-producao';
    case 'em-producao':
      return 'a-caminho';
    case 'a-caminho':
      return 'entregue';
    case 'entregue':
    case 'cancelado':
      return null;
  }
}

export function rotuloProximaAcao(status: StatusPedido): string {
  switch (status) {
    case 'recebido':
      return 'Iniciar produção';
    case 'em-producao':
      return 'Enviar para entrega';
    case 'a-caminho':
      return 'Concluir entrega';
    default:
      return '';
  }
}

export function normalizarNumeroPedido(numero: string | number | null | undefined): string {
  return String(numero ?? '').trim().replace(/^#/, '');
}

export function obterDataHojeFortaleza(agora: Date): string {
  const local = new Date(agora.getTime() + BRT_UTC_OFFSET_MS);
  const ano = local.getUTCFullYear();
  const mes = String(local.getUTCMonth() + 1).padStart(2, '0');
  const dia = String(local.getUTCDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

export function formatarHoraFortaleza(data: Date): string {
  const local = new Date(data.getTime() + BRT_UTC_OFFSET_MS);
  const horas = String(local.getUTCHours()).padStart(2, '0');
  const minutos = String(local.getUTCMinutes()).padStart(2, '0');
  const segundos = String(local.getUTCSeconds()).padStart(2, '0');
  return `${horas}:${minutos}:${segundos}`;
}

export function formatarHoraCurtaFortaleza(iso: string | Date): string {
  const data = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(data.getTime())) {
    return '';
  }
  const local = new Date(data.getTime() + BRT_UTC_OFFSET_MS);
  const horas = String(local.getUTCHours()).padStart(2, '0');
  const minutos = String(local.getUTCMinutes()).padStart(2, '0');
  return `${horas}:${minutos}`;
}

export function formatarTempoRelativo(iso: string | Date, agora: Date): string {
  const criado = (iso instanceof Date ? iso : new Date(iso)).getTime();
  if (Number.isNaN(criado)) {
    return '';
  }
  const diffSegundos = Math.max(0, Math.floor((agora.getTime() - criado) / 1000));
  if (diffSegundos < 60) {
    return 'agora mesmo';
  }
  const diffMinutos = Math.floor(diffSegundos / 60);
  if (diffMinutos < 60) {
    return `há ${diffMinutos} min`;
  }
  const diffHoras = Math.floor(diffMinutos / 60);
  if (diffHoras < 24) {
    return `há ${diffHoras} h`;
  }
  const diffDias = Math.floor(diffHoras / 24);
  return `há ${diffDias} d`;
}

export function construirLinkWhatsappCliente(telefone: string | null | undefined): string | null {
  const digitos = (telefone ?? '').replace(/\D/g, '');
  if (digitos.length === 10 || digitos.length === 11) {
    return `https://wa.me/55${digitos}`;
  }
  if ((digitos.length === 12 || digitos.length === 13) && digitos.startsWith('55')) {
    return `https://wa.me/${digitos}`;
  }
  return null;
}

export function ordenarPedidosMaisAntigosPrimeiro(pedidos: readonly PedidoAdmin[]): PedidoAdmin[] {
  return [...pedidos].sort(
    (a, b) => new Date(a.criadoEm).getTime() - new Date(b.criadoEm).getTime()
  );
}

function normalizarItemPedidoAdmin(bruto: unknown): ItemPedidoAdmin {
  const obj = (bruto && typeof bruto === 'object' ? bruto : {}) as Record<string, unknown>;
  const opcoesBrutas = Array.isArray(obj['opcoes'])
    ? obj['opcoes']
        .filter((o): o is string => typeof o === 'string')
        .map((o) => o.trim())
        .filter((o) => o.length > 0)
    : [];

  let tamanho = typeof obj['tamanho'] === 'string' ? obj['tamanho'].trim() || undefined : undefined;
  let borda = typeof obj['borda'] === 'string' ? obj['borda'].trim() || undefined : undefined;
  let observacao =
    typeof obj['observacao'] === 'string' ? obj['observacao'].trim() || undefined : undefined;
  const opcoesExtras: string[] = [];

  for (const opcao of opcoesBrutas) {
    if (!tamanho && /^tamanho\s*:/i.test(opcao)) {
      tamanho = opcao.replace(/^tamanho\s*:/i, '').trim() || undefined;
    } else if (!borda && /^borda\s*:/i.test(opcao)) {
      borda = opcao.replace(/^borda\s*:/i, '').trim() || undefined;
    } else if (!observacao && /^(obs|observa[cç][aã]o)\s*:/i.test(opcao)) {
      observacao = opcao.replace(/^(obs|observa[cç][aã]o)\s*:/i, '').trim() || undefined;
    } else {
      opcoesExtras.push(opcao);
    }
  }

  const precoUnitario =
    typeof obj['precoUnitario'] === 'number' && Number.isFinite(obj['precoUnitario'])
      ? obj['precoUnitario']
      : undefined;
  const total =
    typeof obj['total'] === 'number' && Number.isFinite(obj['total']) ? obj['total'] : undefined;

  return {
    ...(typeof obj['produtoId'] === 'string' && obj['produtoId'].trim()
      ? { produtoId: obj['produtoId'].trim() }
      : {}),
    nome: String(obj['nome'] ?? '').trim(),
    quantidade: Number(obj['quantidade'] ?? 1),
    ...(opcoesExtras.length > 0 ? { opcoes: opcoesExtras } : {}),
    ...(tamanho ? { tamanho } : {}),
    ...(borda ? { borda } : {}),
    ...(observacao ? { observacao } : {}),
    ...(precoUnitario !== undefined ? { precoUnitario } : {}),
    ...(total !== undefined ? { total } : {}),
  };
}

/**
 * Normaliza o DTO retornado por `GET /api/admin/pedidos`, `GET /api/admin/pedidos/{id}`
 * e `PATCH /api/admin/pedidos/{id}/status` para `PedidoAdmin`.
 */
export function normalizarPedidoAdmin(bruto: unknown): PedidoAdmin {
  const obj = (bruto && typeof bruto === 'object' ? bruto : {}) as Record<string, unknown>;
  const clienteCampo = obj['cliente'];
  const clienteObj =
    clienteCampo && typeof clienteCampo === 'object'
      ? (clienteCampo as Record<string, unknown>)
      : null;

  const clienteNome =
    typeof clienteCampo === 'string'
      ? clienteCampo.trim()
      : String(clienteObj?.['nome'] ?? '').trim();

  const telefoneBruto =
    typeof obj['telefone'] === 'string'
      ? obj['telefone']
      : typeof clienteObj?.['telefone'] === 'string'
        ? clienteObj['telefone']
        : null;

  const tipoEntregaRaw = obj['tipoEntrega'];
  const tipoEntrega: TipoEntrega | null =
    tipoEntregaRaw === 'entrega' || tipoEntregaRaw === 'retirada' ? tipoEntregaRaw : null;

  const trocoBruto = obj['trocoPara'];
  const trocoPara =
    typeof trocoBruto === 'number' && Number.isFinite(trocoBruto) ? trocoBruto : null;

  const statusBruto = String(obj['status'] ?? 'recebido') as StatusPedido;
  const status: StatusPedido = STATUS_PEDIDO_VALIDOS.includes(statusBruto)
    ? statusBruto
    : 'recebido';

  const itens = Array.isArray(obj['itens'])
    ? obj['itens'].map((item) => normalizarItemPedidoAdmin(item))
    : [];

  return {
    id: String(obj['id'] ?? '').trim(),
    numero: String(obj['numero'] ?? '').trim(),
    usuarioId: typeof obj['usuarioId'] === 'string' ? obj['usuarioId'].trim() || null : null,
    cliente: clienteNome,
    telefone: telefoneBruto ? telefoneBruto.trim() : null,
    tipoEntrega,
    endereco: typeof obj['endereco'] === 'string' ? obj['endereco'].trim() || null : null,
    complemento:
      typeof obj['complemento'] === 'string' ? obj['complemento'].trim() || null : null,
    formaPagamento:
      typeof obj['formaPagamento'] === 'string' ? obj['formaPagamento'].trim() || null : null,
    trocoPara,
    observacaoGeral:
      typeof obj['observacaoGeral'] === 'string' ? obj['observacaoGeral'].trim() || null : null,
    itens,
    total: Number(obj['total'] ?? 0),
    status,
    criadoEm: String(obj['criadoEm'] ?? ''),
    atualizadoEm:
      typeof obj['atualizadoEm'] === 'string' ? obj['atualizadoEm'].trim() || null : null,
  };
}

export function paraPedidoCard(pedido: PedidoAdmin): Pedido {
  const itens: ItemPedido[] = pedido.itens.map((item) => {
    const opcoes: string[] = [];
    if (item.tamanho?.trim()) {
      opcoes.push(item.tamanho.trim());
    }
    if (item.borda?.trim()) {
      opcoes.push(`Borda ${item.borda.trim()}`);
    }
    if (item.observacao?.trim()) {
      opcoes.push(item.observacao.trim());
    }
    if (item.opcoes?.length) {
      opcoes.push(...item.opcoes);
    }
    return {
      nome: item.nome,
      quantidade: item.quantidade,
      ...(opcoes.length > 0 ? { opcoes } : {}),
    };
  });

  return {
    id: pedido.id,
    numero: normalizarNumeroPedido(pedido.numero),
    usuarioId: pedido.usuarioId ?? null,
    cliente: pedido.cliente,
    telefone: pedido.telefone ?? null,
    tipoEntrega: pedido.tipoEntrega ?? null,
    endereco: pedido.endereco ?? null,
    complemento: pedido.complemento ?? null,
    formaPagamento: pedido.formaPagamento ?? null,
    trocoPara: pedido.trocoPara ?? null,
    itens,
    total: pedido.total,
    status: pedido.status,
    criadoEm: new Date(pedido.criadoEm),
  };
}
