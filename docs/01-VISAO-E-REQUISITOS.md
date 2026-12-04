# 01 — Visão de Produto, Decisões e Requisitos

> Documento de referência para desenvolvedores e IAs. Consolida o escopo aprovado pelo Gerente do Projeto (Andrew).

## 1. Posicionamento

- **Marca oficial:** `Dondocca` | Repo: `Dondoca`
- **Proposta de valor:** Ferramenta individual com cara de profissional para **pequenas empreendedoras autônomas de beleza e bem-estar** (9 categorias — ver `07-EXPANSAO-MULTI-CATEGORIAS.md`) por **R$ 10/mês**, sem comissão sobre serviços.
- **O que NÃO é:** Marketplace de guerra de preços, app que a cliente final precisa baixar ou ERP complexo de salão.
- **O que É:** Página própria com link e QR (`/m/:slug`), agenda anti-conflito (até 8h + buffer + domicílio + pré-triagem), sinal Pix direto, lembrete automático no WhatsApp (com suporte a WhatsApp próprio via Evolution API), área opcional da cliente (`/cliente` com PIN de 4 dígitos) e carteira de clientes isolada (LGPD).

## 2. Decisões Estratégicas Fechadas

| Decisão | Definição Aprovada |
|---|---|
| Marca | Nacional com hub por bairro |
| Hub do Bairro | Apenas na **Fase 3** (após 20 manicures ativas) |
| Moderação de Avaliações | Automática (filtro de palavrões) + denúncia para revisão manual |
| Cobrança dos R$ 10/mês | Pix manual no Mês 1 → InfinitePay recorrente no Mês 2 |
| Comissão sobre serviço | **Zero** (R$ 10 fixo) |
| Duração do Trial | **14 dias** sem cartão, com aviso de renovação no **Dia 11** |
| Ativação (Métrica-Chave) | Pelo menos **1 cliente agendada nos primeiros 7 dias** |

### Régua de Comunicação do Trial (14 dias)
- **Dia 0:** Boas-vindas + link da página + convite para configurar.
- **Dia 3:** Gatilho de ativação ("Você já teve seu 1º agendamento?").
- **Dia 7:** Balanço de metade do trial (se 0 agendamentos → alerta para onboarding assistido).
- **Dia 11:** Aviso de renovação ("Seu trial acaba em 3 dias + resumo do movimento").
- **Dia 13:** Última chamada para garantir R$ 10/mês.
- **Dia 14:** Migra para plano Free limitado (dados preservados).

## 3. Atores do Sistema

1. **Manicure (Pro / Tenant):** Assina, configura serviços/horários, divulga link/QR e opera o painel "Hoje" no celular.
2. **Cliente Final:** Acessa `/m/:slug`, agenda sem login (nome + WhatsApp + consentimento LGPD) e confirma/cancela via WhatsApp/link.
3. **Hub do Bairro (Fase 3):** Vitrine opt-in por bairro, ordenada por nota/disponibilidade (nunca por preço).
4. **Admin da Plataforma:** Gerencia assinaturas, MRR, ativação e suspensões.

## 4. Requisitos Funcionais por Fase

### Fase 1 — MVP (Foco Atual)
- **RF01/RF02:** Slug único (`/m/:slug`) + página pública com foto, nome fantasia, bio, especialidades, serviços (preço/duração), horários e botão "Agendar".
- **RF07/RF08/RF09:** Horários por dia da semana (com almoço/dias fechados), duração de serviço bloqueando slots proporcionais e bloqueios manuais.
- **RF10/RF11/RF12:** Agendamento público sem login (nome + WhatsApp + LGPD), anti-conflito atômico e cancelamento/reagendamento via token até X horas antes.
- **RF14:** Painel "Hoje" mobile-first (dia/semana/mês).
- **RF15/RF16/RF17:** Confirmação automática no WhatsApp (expira slot em 2h sem resposta), lembrete 2h antes (opcional 24h) e mensagem assinada com o nome da manicure.
- **RF21/RF22/RF23/RF25:** Carteira de clientes isolada, notas pessoais, contador de faltas (2 faltas → confirmação em 1h) e exportação/exclusão LGPD em 1 clique.
- **RF26/RF28:** Caixa do dia + registro de forma de pagamento (Pix/dinheiro/cartão) ao concluir.
- **RF35/RF36/RF37:** Controle de status de assinatura (`trial` 14d, `free` até 15 agendamentos/mês, `pro` R$ 10/mês).

### Fase 2 — Diferenciação
- **RF03/RF04/RF05/RF06:** 6 temas de cor + capa, QR Code em PDF/PNG, cartão digital para status do WhatsApp e selo de verificação do bairro.
- **RF13/RF18/RF19/RF20:** Lista de espera, pedido de avaliação 1–5 estrelas pós-serviço, aviso de atraso em massa (próximas 2h) e modo férias/ausente.
- **RF24/RF27/RF39/RF40:** Lista de clientes sumidas (45+ dias), resumo financeiro mensal, cobrança recorrente InfinitePay e painel admin completo.

### Fase 3 — Bairro como Rede
- **RF29–RF34/RF38:** Hub do bairro (`/coqueiro`), filtros, badge de disponibilidade real, ranking por avaliações, campanhas coletivas e plano Pro+ (R$ 19,90/mês).

## 5. Requisitos Não Funcionais Críticos

- **RNF01:** Mobile-first absoluto (PWA instalável).
- **RNF02:** Página pública `/m/:slug` carrega em < 3s no 3G.
- **RNF03/RNF04:** Fuso horário travado em `America/Belem` em todos os agendamentos/crons; tolerância máxima de ±2 minutos nos lembretes.
- **RNF05/RNF06:** Isolamento multi-inquilino estrito por `profissionalId` em todas as queries + testes automatizados anti-vazamento + consentimento LGPD registrado.
- **RNF07:** Rate limit nos endpoints públicos de agendamento.
- **RNF08:** Slug imutável após travamento (com suporte a redirecionamento permanente se alterado).
- **RNF09/RNF10:** Custo de mensageria controlado (somente templates utilitários na Cloud API) + backup diário e exportação por inquilino.
