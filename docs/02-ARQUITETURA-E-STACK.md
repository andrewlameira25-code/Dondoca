# 02 — Arquitetura e Stack Técnica

> Stack alinhada ao ecossistema G4 para máximo reaproveitamento de código, velocidade de deploy e custo mínimo de infraestrutura.

## 1. Stack Tecnológica

### Backend (`backend/`)
- **Runtime & Linguagem:** Node.js + TypeScript
- **Framework HTTP:** Express 4
- **Banco de Dados:** MongoDB Atlas + Mongoose
- **Validação:** Zod
- **Segurança:** Helmet, CORS configurado, `express-rate-limit`, JWT (`jsonwebtoken`) + `bcryptjs`
- **Agendamento de Jobs:** `node-cron` com fuso `America/Belem` e trava de execução no MongoDB (evita duplicidade e dispensa Redis no MVP)
- **Testes:** Vitest
- **Deploy alvo:** Render

### Frontend (`frontend/`)
- **Framework:** React 18 + Vite 5 + TypeScript
- **Estilização & UI:** Tailwind CSS (base preparada para componentes Shadcn/UI)
- **PWA:** `manifest.webmanifest` + ícones + otimização de bundle para 3G (< 3s)
- **Roteamento:** React Router DOM v6
- **Deploy alvo:** Vercel

## 2. Isolamento Multi-Inquilino (Multi-Tenancy)

O sistema utiliza **isolamento lógico por `profissionalId`** no MongoDB:

1. Toda rota privada exige JWT contendo `{ profissionalId, role }`.
2. O middleware `requireAuth` injeta `req.tenantId = decoded.profissionalId`.
3. Todas as queries de `Cliente`, `Agendamento`, `BloqueioAgenda`, `Avaliacao` e `MensagemLog` **devem obrigatoriamente** incluir `{ profissionalId: req.tenantId }`.
4. Rotas públicas (`/api/public/m/:slug/*`) resolvem primeiro o `Profissional` pelo `slug` e propagam apenas o `_id` desse profissional como escopo da operação — nunca aceitam `profissionalId` arbitrário do cliente para listar dados.
5. **Teste obrigatório de regressão:** Suíte automatizada verificando que um token do Tenant A nunca consegue ler, editar ou excluir recursos do Tenant B.

## 3. Arquitetura de WhatsApp Desacoplada (`IWhatsAppProvider`)

Para equilibrar **velocidade/custo zero no Beta (5–20 manicures)** com **escala segura (50–1000+ manicures)**, a camada de mensageria implementa o padrão Strategy:

```text
AgendamentoService / CronWorker
            │
            ▼
    IWhatsAppProvider (interface)
      ├── MockWhatsAppProvider      (DEV / Testes locais — loga e persiste em MensagemLog)
      ├── HybridWorkerProvider      (BETA central — worker HTTP dedicado)
      ├── EvolutionApiProvider      (BETA/ESCALA multi-instância — 1 WhatsApp por empreendedora via Baileys, ver docs/10)
      └── MetaCloudApiProvider      (ESCALA oficial — Meta WhatsApp Cloud API, templates utilitários)
```

A seleção do provedor é feita exclusivamente pela variável de ambiente `WHATSAPP_PROVIDER` (`mock` | `hybrid` | `evolution` | `meta_cloud`), sem alterar regras de negócio.

## 4. Fluxo Anti-Conflito de Horários

1. O cálculo de slots livres considera:
   - `horariosFuncionamento` do dia da semana (respeitando intervalo de almoço).
   - `BloqueioAgenda` que sobreponha o dia.
   - `Agendamento` com status `pendente` ou `confirmado` cujo intervalo `[dataHora, dataHora + duracaoMin]` colida com o slot desejado.
2. Ao criar um agendamento:
   - Executa validação de sobreposição de intervalo no banco antes da gravação + controle de concorrência por janela de tempo do profissional.
   - Se o slot já foi tomado, retorna HTTP `409 Conflict` com mensagem amigável ("Esse horário acabou de ser preenchido, escolha outro").
3. Expiração de pendentes:
   - Cron roda a cada 2 minutos (`America/Belem`) e marca como `cancelado` (motivo `expirado_sem_confirmacao`) agendamentos `pendente` criados há mais de 2h (ou 1h para clientes com `faltas >= 2`).

## 5. Variáveis de Ambiente Esperadas

### Backend (`backend/.env`)
- `PORT` (padrão `4000`)
- `NODE_ENV` (`development` | `production` | `test`)
- `MONGODB_URI` (string de conexão Atlas)
- `JWT_SECRET` (chave forte)
- `APP_TIMEZONE` (`America/Belem`)
- `CORS_ORIGIN` (URL do frontend na Vercel / localhost)
- `WHATSAPP_PROVIDER` (`mock` | `hybrid` | `meta_cloud`)
- `WHATSAPP_HYBRID_URL` / `WHATSAPP_HYBRID_TOKEN` (quando `hybrid`)
- `META_WA_TOKEN` / `META_WA_PHONE_ID` (quando `meta_cloud`)

### Frontend (`frontend/.env`)
- `VITE_API_URL` (ex.: `http://localhost:4000/api`)
