# Contrato de API — Pedidos (Cliente e Painel Administrativo)

## Cabeçalhos e erros padrão

- **Autenticação**: `Authorization: Bearer <token>`
- **Formato padrão de erro** (`400`, `401`, `403`, `404`, `409`):

```json
{
  "mensagem": "Descrição amigável do erro.",
  "campos": [
    {
      "campo": "status",
      "mensagem": "Detalhe opcional por campo."
    }
  ]
}
```

---

## Formato padrão de pedido (`200 OK`)

Usado tanto em `GET /api/pedidos` quanto em `GET /api/admin/pedidos`:

```json
[
  {
    "id": "uuid",
    "numero": "#101",
    "usuarioId": "uuid-ou-null",
    "cliente": "Nome do Cliente",
    "telefone": "(85) 99999-1122",
    "tipoEntrega": "entrega",
    "endereco": "Rua das Flores, 120",
    "complemento": "Apto 202",
    "formaPagamento": "Pix",
    "trocoPara": 100.0,
    "itens": [
      {
        "nome": "Pizza Calabresa Acebolada",
        "quantidade": 2,
        "opcoes": [
          "Tamanho: Grande (G)",
          "Borda: Requeijão",
          "Obs: Sem cebola"
        ]
      }
    ],
    "total": 82.8,
    "status": "recebido",
    "criadoEm": "2026-12-22T20:00:00-03:00"
  }
]
```

---

## Cliente: pedidos

### 1. Listar pedidos do usuário logado

- **Endpoint**: `GET /api/pedidos`
- **Headers obrigatórios**: `Authorization: Bearer <token>`
- **Comportamento**: retorna todos os pedidos do usuário autenticado (todos os status), ordenados do mais recente para o mais antigo.
- **Filtro local no frontend**:
  - Em andamento: `['recebido', 'em-producao', 'a-caminho']`
  - Finalizados: `['entregue', 'cancelado']`
- **Erros**: `401 Unauthorized`.

### 2. Criar pedido

- **Endpoint**: `POST /api/pedidos`
- **Headers**: `Idempotency-Key` e `Authorization: Bearer <token>` quando o usuário estiver logado (para vincular ao `usuarioId`).

---

## Admin: pedidos

### 1. Listar pedidos no painel Admin

- **Endpoint**: `GET /api/admin/pedidos`
- **Headers obrigatórios**: `Authorization: Bearer <token>` (papel `ADMIN`)
- **Query params opcionais** (nunca enviar `usuarioId`):
  - `data`: `YYYY-MM-DD` (padrão no back-end: dia atual em `America/Sao_Paulo`).
  - `status`: `'recebido' | 'em-producao' | 'a-caminho' | 'entregue' | 'cancelado'`.
- **Erros**:
  - `400 Bad Request`: `data` fora de `YYYY-MM-DD` ou `status` inválido.
  - `401 Unauthorized`: sessão ausente ou expirada.
  - `403 Forbidden`: usuário sem papel `ADMIN`.

### 2. Buscar detalhe do pedido por ID

- **Endpoint**: `GET /api/admin/pedidos/{id}`
- **Headers obrigatórios**: `Authorization: Bearer <token>` (papel `ADMIN`)
- **Respostas**: `200 OK`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found`.

### 3. Atualizar status do pedido (avançar ou cancelar)

- **Endpoint**: `PATCH /api/admin/pedidos/{id}/status`
- **Headers obrigatórios**: `Authorization: Bearer <token>` (papel `ADMIN`)
- **Corpo**: `{ "status": "em-producao" | "a-caminho" | "entregue" | "cancelado" }`
- **Regras**:
  - Avanço sequencial: `recebido` → `em-producao` → `a-caminho` → `entregue`.
  - Cancelamento permitido somente em `recebido` ou `em-producao`; nos demais status responde `409 Conflict`.
- **Respostas**: `200 OK`, `401`, `403`, `404`, `409`.
