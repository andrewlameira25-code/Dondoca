# 05 — Roadmap e Controle de Entregas

> Documento vivo atualizado a cada entrega (commit + push).

## Legenda
- `[x]` Concluído e versionado
- `[/]` Em andamento
- `[ ]` Pendente

---

## Fase 1 — MVP

### Entrega 0 — Fundação, Documentação e Scaffolding
- [x] Inicialização do repositório `Dondoca.git` (`main`)
- [x] Documentação completa em `docs/` (`01` a `05`)
- [x] Scaffolding `backend/` (Express + TS + Mongoose + Zod + `IWhatsAppProvider` + `/api/health`)
- [x] Scaffolding `frontend/` (React 18 + Vite 5 + TS + Tailwind + PWA manifest)
- [x] Build verificado + Commit & Push inicial

### Entrega 1 — Cadastro, Onboarding e Página Pública (`/m/:slug`)
- [x] Model `Profissional` + Auth JWT (`/auth/register`, `/auth/login`, `/pro/me`)
- [x] Wizard de onboarding em 4 telas no frontend (serviços, horários, perfil, slug)
- [x] Página pública `/m/:slug` mobile-first otimizada para 3G
- [x] Conexão MongoDB Atlas validada + testes unitários + Commit & Push

### Entrega 2 — Motor de Agendamento e Anti-Conflito
- [x] Models `Cliente`, `Agendamento`, `BloqueioAgenda`
- [x] Serviço de cálculo de slots livres (`America/Belem`)
- [x] Agendamento público sem login + consentimento LGPD + trava anti-conflito (`409`)
- [x] Tela pública de confirmação/cancelamento via `tokenConfirmacao` (`/agendamento/:token`)
- [x] Testes automatizados (Vitest): cálculo de slots, almoço, duração e anti-conflito + Commit & Push

### Entrega 3 — WhatsApp (`IWhatsAppProvider`) e Workers (`America/Belem`)
- [x] Model `MensagemLog` + auditoria e custo estimado por inquilino (`GET /api/pro/mensagens`)
- [x] Provedores `mock`, `hybrid` (base G4) e `meta_cloud` selecionáveis por `WHATSAPP_PROVIDER`
- [x] Cron de expiração de pendentes (2h / 1h para reincidente de faltas) com aviso à manicure
- [x] Cron de lembretes 2h antes (e 24h opcional) + régua de Trial 14 dias + script raiz `npm run dev` + Commit & Push

### Entrega 4 — Painel "Hoje", Carteira de Clientes e Caixa do Dia
- [x] Tela "Hoje" mobile-first (`/painel` — confirmar, concluir + pagamento Pix/dinheiro/cartão, marcar falta, cancelar)
- [x] Gestão de bloqueios manuais (`/pro/bloqueios`)
- [x] Ficha da cliente (notas pessoais, contador de faltas, total gasto) + exportação LGPD em 1 clique (`/pro/clientes/export/lgpd`)
- [x] Resumo de caixa do dia (`/pro/financeiro/hoje`) + testes de isolamento multi-inquilino + Commit & Push (MVP Fase 1 concluído!)

---

## Fase 2 — Diferenciação (Pós-Beta)
- [x] Construtor "Melhorar página de vendas" (`/painel/pagina`): 6 paletas, foto de perfil/capa, estilos de cabeçalho, portfólio (12 fotos Trial/Pro, 5 Free) com compressão 3G, reordenação/ocultação de blocos, CTA personalizado, Instagram/WhatsApp, formas de pagamento e avisos
- [x] QR Code em PNG + impressão/PDF para espelho + Cartão Digital 1080×1920 para Status do WhatsApp (`/painel/divulgar`)
- [x] Preparação Deploy Beta (`frontend/vercel.json`, `render.yaml`, `docs/06-DEPLOY-BETA.md`)
- [x] Landing Page de alta conversão na raiz (`/`): identidade Framboesa Verniz + Fraunces/Plus Jakarta Sans, preview interativo de celular com link ao vivo, simulador de prejuízo com faltas, comparativo assimétrico, FAQ acessível WCAG AA e lazy loading de rotas internas
- [x] Novo Painel `/painel` responsivo (mobile + desktop 2 colunas): identidade editorial unificada, Encaixe Manual rápido (`POST /pro/agendamentos/manual`), Caixa do Dia (Recebido + Previsto + barra proporcional), Card Próxima Cliente, filtros na Carteira de Clientes, WhatsApp 1-toque, skeletons e toasts
- [x] Redesign editorial de `/onboarding` (serviços 1-toque, copiar Seg para Ter–Sex + almoço, stepper numerado) e `/m/:slug` (badge Aberta agora em `America/Belem`, compartilhar nativo, skeletons e máscara de WhatsApp)
- [x] Expansão Multi-Categorias (Pequenas Empreendedoras Autônomas — 9 áreas) + Duração até 8h + Buffer entre atendimentos + Domicílio + Pré-triagem + Sinal Pix direto (Onda 1 + RF46, `docs/07-EXPANSAO-MULTI-CATEGORIAS.md`)
- [x] Área da Cliente (`/cliente`) com acesso opcional por Nome + Telefone + PIN numérico de 4 dígitos (Próximos Horários, Meus Espaços, Histórico e auto-preenchimento em `/m/:slug`) + Canal de Suporte Oficial `(91) 98764-2600` (`docs/08-AREA-DO-CLIENTE.md`)
- [x] Painel Admin (`/admin`, acesso exclusivo por link direto, protegido por `ADMIN_PASSWORD` + JWT `admin`): KPIs/MRR, alerta Trial 0 agendamentos, alterar planos, Selo Verificado e Reset de Senha/PIN com envio direto no WhatsApp (`docs/09-PAINEL-ADMIN.md`)
- [x] WhatsApp próprio por empreendedora via Evolution API (Baileys): 1 instância isolada por profissional (`dondocca_<id>`), QR Code + código de 8 dígitos em `/painel/whatsapp` e `infra/evolution/docker-compose.yml` (`docs/10-WHATSAPP-EVOLUTION-MULTI-INSTANCIA.md`)
- [ ] Avaliações 1–5 estrelas com filtro automático + denúncia
- [ ] Lista de espera + aviso de atraso em massa + modo férias
- [ ] Clientes sumidas (45+ dias) + resumo mensal + InfinitePay recorrente

## Fase 3 — Bairro como Rede (Após 20 manicures ativas)
- [ ] Hub do bairro (`/coqueiro`) opt-in com badge de disponibilidade real
- [ ] Ranking mensal por avaliações + campanhas coletivas + Plano Pro+ (R$ 19,90)


## Entregas Pós-Beta Concluídas
- [x] **Notificações Push Nativas (W3C Web Push + VAPID, custo zero)** para Empreendedora (`/painel`) e Cliente (`/cliente` e `/agendamento/:token`), com banner persistente solicitando ativação ao entrar enquanto a permissão não estiver concedida.
- [x] **PIN de 4 números escolhido pela própria cliente no agendamento (`/m/:slug`)** + auto-login em `/cliente` + card destacado de rotina para acompanhar horários em `/agendamento/:token` e link `/cliente` na mensagem WhatsApp.
- [x] **Página de Vendas Raiz (`/`) atualizada** com proposta completa multi-categorias (9 áreas), WhatsApp conectado + Notificações Push, Área da Cliente (`/cliente`) com PIN de 4 números, Sinal Pix direto sem taxas, Prazo de Cancelamento, Encaixe Manual, FAQ atualizado e Suporte Oficial no rodapé.
- [x] **Assinatura Mensal Automatizada via InfinitePay Checkout API** (Pix e Cartão, validação dupla server-to-server via `/payment_check`, liberação automática de 30 dias + Push de confirmação + banner no `/painel`).
- [x] **Tour Guiado Interativo** na 1ª visita + botão `? Tour` em `/onboarding`, `/painel` e `/cliente`.
- [x] **Pacote Completo de Melhorias Beta (9 entregas):**
  1. Edição de Nome do Espaço (`nomeFantasia`), Seu Nome e Bairro em `/painel/pagina` e `/onboarding`.
  2. Troca livre do link (`/m/slug`) com redirecionamento 301 automático dos links antigos (`slugsAnteriores`).
  3. PWA Instalável (`manifest.webmanifest` + ícones Dondocca + meta tags Apple iOS).
  4. QR Code Pix Copia e Cola (BR Code EMV padrão Banco Central com valor preenchido, custo R$ 0) no Sinal da Profissional.
  5. Redefinição de senha (empreendedora) e PIN (cliente) em **2 etapas** via código OTP de 6 dígitos no WhatsApp.
  6. Lembrete automático de renovação de assinatura (3 dias antes de vencer, Push + WhatsApp).
  7. Avaliação pós-atendimento (1 a 5 estrelas) solicitada 2h após conclusão + prova social real em `/m/:slug`.
  8. Relatório financeiro **Hoje | 7 dias | Mês** com ticket médio e serviço campeão no Painel.
  9. Reagendamento em 1 clique tanto pela cliente (`/agendamento/:token`) quanto pela profissional (`/painel`).
- [x] **Página de Vendas Raiz (`/`) atualizada pós-pacote Beta** destacando PWA instalável, QR Code Pix EMV com valor automático, Avaliações 1–5★, Relatório Hoje/7d/Mês, Reagendamento 1 clique, Tour Guiado, Reset 2FA no WhatsApp e assinatura R$ 10/mês (Pix ou Cartão).
- [x] **Instalação PWA automatizada + Push de convite:** ícones PNG oficiais (`192x192` e `512x512`), `PwaInstallBanner` com captura de `beforeinstallprompt` em 1 toque (Android) + guia iOS Safari em `/painel`, `/cliente` e `/agendamento/:token`, e Push automático na 1ª inscrição de aparelho novo convidando a instalar o App.
- [x] **7 Notificações Push de Alto Impacto:** Resumo Matinal (`07:30`), Próxima Cliente 15m, Último Chamado 30m antes de expirar, Resgate Automático de Cliente Sumida (25–45 dias), Fechamento do Caixa (`20:00`), Nova Avaliação Recebida e Vaga Relâmpago em cancelamento no mesmo dia.
- [x] **Login Unificado Inteligente (`/entrar`):** reconhece automaticamente pelo WhatsApp (`POST /api/auth/identify`) se o acesso é de Empreendedora (senha → `/painel`), Cliente (PIN de 4 números → `/cliente`) ou ambos (abre modal perguntando qual painel acessar).
- [x] **Bloco 1 + Bloco 2 Concluídos (Combos, Indique e Ganhe, Card 5★ Status e Super Admin Sem Código):**
  - Agendamento com **Múltiplos Serviços (Combo/Carrinho)** somando duração, preço e Sinal Pix automaticamente.
  - Programa **Indique e Ganhe (`/cadastro?ref=slug`)** gravando `indicadoPor` permanentemente no MongoDB e creditando bônus de dias automaticamente após a 1ª assinatura paga na InfinitePay (mesmo após os 14 dias de trial).
  - **Card Pronto de Avaliação 5★ para Status/Stories** (Canvas 1080×1920) no `/painel`.
  - **Super Painel `/admin` (5 abas sem mexer no código):** Dashboard Executivo + Saúde ao vivo (Worker/VAPID/InfinitePay), gestão de Empreendedoras (+30d cortesia, excluir conta de teste), Extrato InfinitePay com revalidação, Configurações Globais (`SystemConfig`: preço, dias trial, bônus indicação, suporte, aviso global broadcast) e Push em massa.
- [x] **Otimização de Performance no Login e Painel:** payload leve (`?lite=1` sem fotos base64 no login e no boot do `/painel`), carregamento paralelo sem cascata, troca de data sem recarregar perfil/clientes e warm-up silencioso do Render ao abrir `/entrar`.
- [x] **Otimização v2 (Login Instantâneo + Keep-Alive Render):** `POST /api/auth/login` com `.lean()` sem `fotoUrl`/base64, prefetch automático de `PainelPage`/`ClienteAreaPage` no `/entrar`, abertura instantânea por cache de perfil pós-login (Empreendedora e Cliente) e ping automático anti-hibernação (10 min) no `whatsapp-worker`.
- [x] **Aba "Detalhes" no Painel da Empreendedora (`/painel`):** Checklist automático de configuração (8 passos, barra 0%→100% com redirecionamento direto), Grade Semanal Visual (Seg–Dom clicável), Raio-X dos últimos 30 dias (comparecimento vs faltas, Top 5 serviços, dia/turno de pico), Modo Férias/Pausar Agenda em 1 toque e resumo da assinatura/indicações (`GET /api/pro/detalhes` + `PATCH /api/pro/pausa-agenda`).
- [x] **Modo Escuro Individual ("Ônix Luxo") em todo o site:** preferência salva individualmente no navegador (`dondocca_theme`, padrão Claro), sem flash de carregamento, com botão 🌙/☀️ presente na Landing, Login/Cadastro, Painel, Onboarding, Área da Cliente, Vitrine `/m/:slug` e Super Admin.
- [x] **Preço e Trial Dinâmicos em Tempo Real na Página Raiz (`/`) e Cadastro (`/cadastro`):** alimentados por `GET /api/public/config` direto das Configurações Globais do `/admin`, sem precisar mexer no código.
- [x] **Link Preview / Open Graph Dinâmico por Empreendedora (`/m/:slug`):** ao compartilhar o link no Status do WhatsApp, conversas, Instagram ou Facebook, o card exibe automaticamente a **foto de perfil / logomarca da empreendedora**, o **nome do espaço dela** e a **bio/serviços** (sem texto comercial do Dondocca), via endpoints `GET /api/public/m/:slug/og` e `GET /api/public/m/:slug/og-image` + rewrite condicional por `User-Agent` no `frontend/vercel.json`. Também corrigido `og:image` da página raiz para URL absoluta.
- [x] **Categorias de Serviços + Arrastar e Soltar (`/onboarding` e `/m/:slug`):** cada uma das 9 áreas já inicia com categorias próprias (Manicure: `Alongamento`, `Postiça`, `Manutenção`, `Outros`), a empreendedora pode criar/remover/reordenar categorias e **arrastar e soltar** serviços (ou usar botões ↑/↓ e seletor no celular) para ordenar ou mover entre categorias, e a página pública `/m/:slug` exibe os serviços em **lista hierárquica colapsar/expandir (iniciando todas colapsadas por padrão)** com botão `Expandir todas / Recolher todas` e **função Carrinho** flutuante com gaveta de itens, remoção individual e agendamento somado.
- [x] **Multi-Profissional / Equipe para Salões — Fase 1 (`docs/13-MULTI-PROFISSIONAL-EQUIPE.md`):** até **5 profissionais** por página com **agendas paralelas no mesmo horário**, proprietária preenchida automaticamente como 1ª profissional nos cadastros antigos, escolha da profissional em `/m/:slug` (ou **"Tanto faz — primeira livre"** com balanceamento automático para quem tem menos agendamentos no dia), gestão de Equipe na aba **Detalhes**, filtro por profissional na agenda `/painel`, bloqueio global vs individual, encaixe manual por profissional e exibição no WhatsApp, `/agendamento/:token` e `/cliente` (28/28 testes Vitest).
- [x] **Simplificação UX do Cadastro & Onboarding (Onda 1):** botão mostrar/ocultar senha e labels humanos em `/cadastro`; **Modo Simples** no Passo 1 (apenas Nome, Preço e Tempo; Categorias/Drag-and-Drop/Sinal Pix recolhidos em 1 toque e abertos automaticamente para quem já usa 2+ categorias); atalhos de expediente em 1 toque (`Seg a Sex`, `Seg a Sáb`, `Ter a Sáb`) + regras avançadas recolhíveis no Passo 2; Cor/Link/Pix em destaque + extras recolhíveis no Passo 3; **auto-salvamento ao clicar nas abas**, **barra fixa inferior** sempre visível e botão **`Ajuda Zap`** direto para o suporte no topo.
- [x] **Incentivos Discretos para "Melhorar Página" (`MelhorarPaginaNudge.tsx`):** card persuasivo na tela *"Sua página está no ar!"* e faixas sutis auto-ocultáveis no `/painel`, `/painel/divulgar` e `/painel/whatsapp` destacando exatamente o que falta (foto/logo, portfólio, bio) e desaparecendo automaticamente assim que a vitrine estiver completa.
- [x] **Remoção do Plano Free e Alinhamento Pro (R$ 14,50/mês):** ao encerrar o trial de 14 dias sem pagamento, a agenda pública pausa (`suspenso`) mantendo o `/painel` e todos os dados intactos para assinatura imediata via InfinitePay; defaults do backend/frontend e mensagens automáticas alinhados para **R$ 14,50/mês** (sempre editáveis no `/admin`).
- [x] **Central de Notificações & Avisos no `/painel` (`CentralNotificacoesModal.tsx`):** botão **Sininho (`🔔`)** com badge contador no cabeçalho concentrando Comunicado Dondocca, Assinatura/Trial, Melhorar Vitrine, Instalar App (PWA) e Ativar Push — mantendo a tela inicial do `/painel` 100% limpa (exibindo banner de assinatura no topo apenas quando `suspenso`, nos últimos 2 dias ou no retorno do checkout InfinitePay).
