# 09 — Painel Admin (`/admin` — Acesso Exclusivo por Link)

> Especificação aprovada pelo Gerente do Projeto (Andrew). Sem nenhum link público na interface; acesso exclusivamente pela URL direta `/admin` protegido por `ADMIN_PASSWORD`.

## 1. Segurança e Autenticação

- **Acesso oculto:** Nenhum menu, rodapé ou tela da Dondocca aponta para `/admin`.
- **Variável obrigatória em produção:** `ADMIN_PASSWORD` no Render (e `backend/.env` local).
- **Rate Limit:** Máximo de 10 tentativas de login a cada 15 minutos por IP em `POST /api/admin/login`.
- **Isolamento de Roles:** JWT exclusivo `role: 'admin'` validado pelo middleware `requireAdminAuth` (tokens de `pro` e `client` são rejeitados com `401`).

## 2. Funcionalidades

1. **KPIs em Tempo Real (`GET /api/admin/overview`):**
   - Empreendedoras totais e por plano (`trial`, `free`, `pro`, `pro_plus`, `suspenso`)
   - MRR estimado (`pro * R$ 10 + pro_plus * R$ 19,90`)
   - Total de contas na Área da Cliente (`/cliente`) e total de agendamentos
   - Destaque de empreendedoras em **Trial com 0 agendamentos** (ativação)
2. **Gestão de Empreendedoras:**
   - Alterar plano em 1 toque (`PATCH /api/admin/profissionais/:id/plano`) — ex.: ativar `pro` após Pix manual
   - Ligar/desligar **Selo Verificado** (`PATCH /api/admin/profissionais/:id/selo`)
   - **Resetar senha** (`POST /api/admin/profissionais/:id/reset-senha`) + botão direto para enviar a nova senha no WhatsApp
3. **Suporte a Clientes (`/cliente`):**
   - **Resetar PIN de 4 dígitos + Desbloquear conta** (`POST /api/admin/clientes/:id/reset-pin`) + botão direto para enviar o novo PIN no WhatsApp da cliente
