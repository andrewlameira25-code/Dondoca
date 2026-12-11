# 04 — API e Contratos REST

Base URL local: `http://localhost:4000/api`
Formato: JSON (`Content-Type: application/json`)

## 1. Saúde e Diagnóstico

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| `GET` | `/health` | Pública | Retorna status da API, fuso (`America/Belem`), status do MongoDB e provider WhatsApp ativo. |

## 2. Autenticação e Onboarding da Manicure

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| `POST` | `/auth/register` | Pública | Cria conta da manicure (nome, nomeFantasia, whatsapp, senha, bairro), gera slug único e inicia Trial de 14 dias. |
| `POST` | `/auth/login` | Pública | Autentica por WhatsApp + senha e retorna JWT. |
| `GET` | `/pro/me` | JWT | Retorna perfil completo, serviços, horários e status da assinatura. |
| `PUT` | `/pro/me` | JWT | Atualiza perfil, bio, especialidades, tema, slug (se não travado), serviços e horários. |

## 3. Página Pública e Agendamento (Sem Login)

*Rate limit aplicado em todas as rotas de escrita.*

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| `GET` | `/public/m/:slug` | Pública | Dados públicos da manicure (perfil, serviços ativos, horários). Nunca retorna dados de clientes. |
| `GET` | `/public/m/:slug/slots?data=YYYY-MM-DD&servicoId=...` | Pública | Retorna lista de horários disponíveis em `America/Belem` já descontando almoço, bloqueios e agendamentos. |
| `POST` | `/public/m/:slug/agendamentos` | Pública | Cria agendamento `pendente` (nome, whatsapp, servicoId, dataHora, consentimentoLGPD=true). Retorna `409` se houver conflito. |
| `GET` | `/public/agendamentos/:token` | Pública | Consulta resumo do agendamento pelo `tokenConfirmacao`. |
| `POST` | `/public/agendamentos/:token/confirmar` | Pública | Confirma o agendamento (`pendente` → `confirmado`). |
| `POST` | `/public/agendamentos/:token/cancelar` | Pública | Cancela respeitando `limiteCancelamentoHoras`. |

## 4. Painel da Manicure (Multi-Tenant por `req.tenantId`)

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| `GET` | `/pro/agendamentos?inicio=...&fim=...` | JWT | Lista agendamentos do período (Hoje / Semana / Mês). |
| `PATCH` | `/pro/agendamentos/:id/status` | JWT | Atualiza status (`confirmado`, `concluido` + pagamento Pix/dinheiro/cartão, `cancelado`, `falta`). |
| `POST` | `/pro/bloqueios` | JWT | Cria bloqueio manual de agenda. |
| `GET` | `/pro/bloqueios` | JWT | Lista bloqueios futuros. |
| `DELETE` | `/pro/bloqueios/:id` | JWT | Remove bloqueio. |
| `GET` | `/pro/clientes` | JWT | Lista carteira de clientes da manicure. |
| `GET` | `/pro/clientes/:id` | JWT | Ficha completa da cliente (histórico, faltas, total gasto, notas). |
| `POST` | `/pro/clientes/:id/notas` | JWT | Adiciona nota pessoal à ficha da cliente. |
| `GET` | `/pro/clientes/export/lgpd` | JWT | Exporta toda a carteira do inquilino em JSON (RF25). |
| `GET` | `/pro/financeiro/hoje` | JWT | Caixa do dia (total concluído por forma de pagamento). |
| `GET` | `/pro/mensagens` | JWT | Histórico de disparos de WhatsApp (`MensagemLog`) do inquilino. |
| `GET` | `/pro/whatsapp/status` | JWT | Status da instância própria (`dondocca_<tenantId>`) na Evolution API + últimos 10 logs. |
| `POST` | `/pro/whatsapp/connect` | JWT | Cria/conecta instância Evolution API e retorna QR Code (base64) e/ou código de 8 dígitos. |
| `POST` | `/pro/whatsapp/disconnect` | JWT | Faz logout da instância própria na Evolution API. |
| `POST` | `/pro/whatsapp/test` | JWT | Envia mensagem de teste para o WhatsApp da própria profissional. |

## 5. Área da Cliente (`/api/client/*` — PIN 4 dígitos)

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| `POST` | `/client/auth/register` | Pública (rate limit) | Cria acesso rápido da cliente (nome, whatsapp, pin de 4 dígitos) e retorna JWT `client`. |
| `POST` | `/client/auth/login` | Pública (rate limit) | Autentica por WhatsApp + PIN de 4 dígitos (bloqueia 15 min após 5 erros). |
| `GET` | `/client/me` | JWT `client` | Retorna nome e WhatsApp da cliente conectada (para auto-preenchimento em `/m/:slug`). |
| `GET` | `/client/agendamentos` | JWT `client` | Retorna `{ proximos, historico }` em todas as lojas onde a titular agendou. |
| `GET` | `/client/lojas` | JWT `client` | Retorna lista de lojas/profissionais onde ela já agendou para re-agendar em 1 toque. |

## 6. Painel Admin (`/api/admin/*` — Acesso por link `/admin`)

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| `POST` | `/admin/login` | Pública (rate limit) | Valida `ADMIN_PASSWORD` e retorna JWT exclusivo `admin`. |
| `GET` | `/admin/overview` | JWT `admin` | Retorna KPIs (MRR, planos, ativação), lista de empreendedoras (com contagem de agendamentos) e contas de clientes. |
| `PATCH` | `/admin/profissionais/:id/plano` | JWT `admin` | Altera `statusAssinatura` (`trial`/`free`/`pro`/`pro_plus`/`suspenso`). |
| `PATCH` | `/admin/profissionais/:id/selo` | JWT `admin` | Alterna `seloVerificado` (RF06). |
| `POST` | `/admin/profissionais/:id/reset-senha` | JWT `admin` | Redefine a senha da empreendedora (suporte). |
| `POST` | `/admin/clientes/:id/reset-pin` | JWT `admin` | Redefine PIN de 4 dígitos da cliente e remove bloqueio de tentativas. |

## 7. Padrão de Erros

```json
{
  "error": "SLOT_CONFLICT",
  "message": "Esse horário acabou de ser preenchido, escolha outro."
}
```


## Login Unificado (`/api/auth/identify`)
- `POST /api/auth/identify` *(público, com rate limit 30 req/15 min)*: recebe `{ whatsapp }`, normaliza para `55...` e retorna `{ isPro: boolean, isClient: boolean }` sem expor dados pessoais. Usado em `/entrar` para reconhecer automaticamente se é Cliente, Empreendedora ou abrir o modal de escolha quando possuir ambos os perfis.


## Configurações Públicas em Tempo Real (`/api/public/config`)
- `GET /api/public/config` *(público)*: retorna `{ precoAssinaturaCentavos, diasTrial, suporteWhatsapp }` direto da coleção `system_config` configurada pelo Super Admin, atualizando automaticamente a Página de Vendas Raiz (`/`), o FAQ e o Cadastro (`/cadastro`).

## Open Graph Dinâmico por Empreendedora (`/m/:slug`)
- `GET /api/public/m/:slug/og` *(público, acionado por rewrite condicional na Vercel apenas para bots de preview como WhatsApp, Facebook, Instagram, Telegram, Twitter, LinkedIn e Discord)*: retorna HTML mínimo com `og:title` (`[Nome do Espaço] — Agende seu horário online`), `og:description` (bio ou serviços ativos + bairro, sem texto comercial do Dondocca) e `og:image` versionado (`?v=[hash]`). Suporta `slugsAnteriores`.
- `GET /api/public/m/:slug/og-image` *(público, exposto também via rewrite em `/m/:slug/og-image` na Vercel)*: decodifica a `fotoUrl` (foto de perfil / logomarca) da empreendedora salva em base64 no MongoDB e converte via `sharp` para **`image/jpeg` 600×600** (garantindo compatibilidade total com WhatsApp, que ignora `image/webp`), com `Cache-Control` e `Cross-Origin-Resource-Policy: cross-origin`. Fallback automático: `capaUrl` → 1ª foto do `portfolio` → `/og-dondocca.jpg` (`1200×630` JPEG).

## Categorias e Ordenação de Serviços (`PUT /api/pro/me` e `GET /api/public/m/:slug`)
- Cada item em `servicos[]` aceita `categoria` (string opcional, máx. 40 chars) e `ordem` (int).
- `Profissional.categoriasServicos` (`string[]`, máx. 20) armazena a lista e a ordem personalizada das categorias da profissional (com presets iniciais para cada uma das 9 áreas — Manicure inicia com `Alongamento`, `Postiça`, `Manutenção`, `Outros`), sendo retornada em `GET /api/public/m/:slug` para agrupar e filtrar o cardápio público.

## Multi-Profissional / Equipe de Salão (`docs/13-MULTI-PROFISSIONAL-EQUIPE.md`)
- `Profissional.equipe` (máx. **5 profissionais**): retorna sempre a proprietária como 1ª profissional ativa (`isProprietaria: true`), inclusive nos cadastros antigos. Atualizável via `PUT /api/pro/me`.
- `GET /api/public/m/:slug/slots?data=...&servicoIds=...&membroId=...`: aceita `membroId` específico ou `'qualquer'` (união de horários livres entre todas as profissionais ativas).
- `POST /api/public/m/:slug/agendamentos` e `POST /api/pro/agendamentos/manual`: aceitam `membroEquipeId` (com balanceamento automático para quem tem menos agendamentos no dia quando `'qualquer'`) e salvam `membroEquipeId` + `membroEquipeNome`.
- `POST /api/pro/bloqueios`: aceita `membroEquipeId` opcional (`null` = salão inteiro, ou ID da profissional).
