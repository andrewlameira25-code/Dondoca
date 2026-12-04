# 08 — Área da Cliente (`/cliente`) e Canal de Suporte Oficial

> Especificação aprovada pelo Gerente do Projeto (Andrew). Preserva o agendamento 100% sem login (RF10) e adiciona uma área opcional para a cliente acompanhar seus horários e as lojas onde já agendou.

## 1. Regras de Acesso da Cliente Final

- **Opcional:** Agendar em `/m/:slug` continua sem precisar de login ou senha.
- **Credenciais da Área da Cliente (`/cliente`):**
  - `nome` (no cadastro rápido)
  - `whatsapp` (telefone com DDD, normalizado em E.164 `55...`)
  - `pin` — **senha numérica de exatamente 4 dígitos (`/^\d{4}$/`)**
- **Segurança Obrigatória para PIN de 4 dígitos:**
  - Hash com `bcryptjs` (`select: false`).
  - Rate limit dedicado em `/api/client/auth/*` (máx. 15 requisições por 15 minutos por IP).
  - Bloqueio temporário por 15 minutos após 5 erros consecutivos na mesma conta (`tentativasFalhas` / `bloqueadoAte`).
- **Isolamento Multi-Inquilino & LGPD:**
  - A empreendedora continua vendo exclusivamente seus próprios registros em `clientes`.
  - A cliente autenticada (`role: 'client'`) consulta apenas os registros ligados ao seu próprio `whatsapp`, exibindo seus horários e somente as lojas onde ela já agendou (sem sugerir concorrentes).

## 2. Funcionalidades da Área da Cliente (`/cliente`)

1. **Próximos Horários:** Lista de agendamentos `pendente`/`confirmado`, status do Sinal Pix e atalhos para `/agendamento/:token` e WhatsApp da loja.
2. **Meus Espaços ("Onde já agendei"):** Cards consolidados de todas as lojas/profissionais onde ela já agendou (foto, categoria, bairro, total de visitas, última visita) com botão **"Agendar novamente"** (`/m/:slug`).
3. **Histórico:** Lista de atendimentos concluídos/anteriores.
4. **Auto-preenchimento em `/m/:slug`:** Quando a cliente está conectada na `/cliente`, nome e WhatsApp já vêm preenchidos automaticamente ao agendar.

## 3. Canal de Suporte Oficial (Atendente Suporte)

- **WhatsApp Oficial de Suporte:** `(91) 98764-2600` (`5591987642600`).
- **Pontos de entrada no app:**
  - Tela de Login da Empreendedora (`/entrar`): *"Esqueci minha senha — falar com o Suporte"*.
  - Tela de Login da Cliente (`/cliente`): *"Esqueci minha senha de 4 dígitos — falar com o Suporte"*.
  - Painel da Empreendedora (`/painel`) e Área da Cliente (`/cliente`): botão direto **"Suporte"** para dúvidas do app e reset de senha.
