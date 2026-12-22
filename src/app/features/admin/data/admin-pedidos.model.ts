import { ItemPedido, Pedido, StatusPedido, TipoEntrega } from '../../../shared/models';

export interface ClientePedidoAdmin {
  nome: string;
  telefone: string;
}

export interface ItemPedidoAdmin {
  produtoId: string;
  nome: string;
  quantidade: number;
  tamanho?: string;
  borda?: string;
  observacao?: string;
  precoUnitario: number;
  total: number;
}

export interface PedidoAdmin {
  id: string;
  numero: string;
  cliente: ClientePedidoAdmin;
  tipoEntrega?: TipoEntrega;
  endereco?: string;
  complemento?: string;
  formaPagamento?: string;
  trocoPara?: number;
  observacaoGeral?: string;
  itens: ItemPedidoAdmin[];
  total: number;
  status: StatusPedido;
  criadoEm: string;
  atualizadoEm?: string;
}

export interface ColunaQuadroPedidos {
  readonly status: StatusPedido;
  readonly titulo: string;
  readonly somenteLeitura?: boolean;
}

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

const FORTALEZA_UTC_OFFSET_MS = -3 * 60 * 60 * 1000;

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
  const local = new Date(agora.getTime() + FORTALEZA_UTC_OFFSET_MS);
  const ano = local.getUTCFullYear();
  const mes = String(local.getUTCMonth() + 1).padStart(2, '0');
  const dia = String(local.getUTCDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

export function formatarHoraFortaleza(data: Date): string {
  const local = new Date(data.getTime() + FORTALEZA_UTC_OFFSET_MS);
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
  const local = new Date(data.getTime() + FORTALEZA_UTC_OFFSET_MS);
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

export function paraPedidoCard(pedido: PedidoAdmin): Pedido {
  const itens: ItemPedido[] = pedido.itens.map((item) => {
    const nomeComTamanho = item.tamanho?.trim()
      ? `${item.nome} ${item.tamanho.trim()}`
      : item.nome;
    const opcoes: string[] = [];
    if (item.borda?.trim()) {
      opcoes.push(`Borda ${item.borda.trim()}`);
    }
    if (item.observacao?.trim()) {
      opcoes.push(item.observacao.trim());
    }
    return {
      nome: nomeComTamanho,
      quantidade: item.quantidade,
      ...(opcoes.length > 0 ? { opcoes } : {}),
    };
  });

  return {
    id: pedido.id,
    numero: normalizarNumeroPedido(pedido.numero),
    cliente: pedido.cliente.nome,
    telefone: pedido.cliente.telefone,
    ...(pedido.tipoEntrega ? { tipoEntrega: pedido.tipoEntrega } : {}),
    ...(pedido.endereco ? { endereco: pedido.endereco } : {}),
    ...(pedido.formaPagamento ? { formaPagamento: pedido.formaPagamento } : {}),
    ...(pedido.trocoPara !== undefined ? { trocoPara: pedido.trocoPara } : {}),
    itens,
    total: pedido.total,
    status: pedido.status,
    criadoEm: new Date(pedido.criadoEm),
  };
}
