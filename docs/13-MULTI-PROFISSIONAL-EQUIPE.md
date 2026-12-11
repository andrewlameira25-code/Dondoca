# 13 — Multi-Profissional (Equipe / Salão) — Fase 1

> Especificação técnica e funcional aprovada em 11/12/2026.

## 1. Objetivo
Permitir que salões e estúdios com até **5 profissionais** operem sob uma única página (`/m/:slug`), com **agendas paralelas no mesmo horário**, escolha de profissional pela cliente (ou opção **"Tanto faz — qualquer livre"** com balanceamento automático) e gestão completa da equipe no `/painel` — mantendo **zero atrito** para empreendedoras que trabalham sozinhas e **100% de retrocompatibilidade** com contas existentes.

## 2. Regras de Negócio Aprovadas
1. **Proprietária automática:** toda conta já existente (sem `equipe`) ou recém-criada recebe automaticamente a 1ª profissional com o `nome` e `fotoUrl` da proprietária (`isProprietaria: true`, `ativo: true`). Ela não pode ser removida nem desativada.
2. **Limite no Beta:** até **5 profissionais** por página (`MAX_EQUIPE = 5`).
3. **Retrocompatibilidade de agendamentos antigos:** agendamentos sem `membroEquipeId` pertencem automaticamente à proprietária da página.
4. **Agendas paralelas:** dois ou mais agendamentos no mesmo horário são permitidos desde que pertençam a profissionais diferentes (`membroEquipeId` distintos). Conflito (`409`) ocorre apenas na mesma profissional ou em bloqueio global do salão.
5. **Bloqueios:** podem ser **do salão inteiro** (`membroEquipeId: null`, ex.: feriado) ou **individuais** (`membroEquipeId: <id>`, ex.: folga/médico).
6. **Opção "Tanto faz (qualquer livre)":** calcula a união de horários disponíveis entre todas as profissionais ativas. No ato do agendamento, aloca automaticamente a profissional livre que tiver **menos agendamentos ativos no dia** (equilíbrio de carga).
7. **Zero atrito para autônomas (1 profissional ativa):** a vitrine `/m/:slug`, o `/painel` e o WhatsApp ocultam o seletor de profissional quando houver apenas 1 profissional ativa.
8. **Snapshot imutável:** `membroEquipeNome` é salvo no `Agendamento` no momento da criação para preservar histórico mesmo se a profissional for removida no futuro.

## 3. Alterações de Modelagem
- `Profissional.equipe`: `[{ _id, nome, cargo?, fotoUrl?, ativo, isProprietaria }]` (máx. 5).
- `Agendamento`: `membroEquipeId?: string`, `membroEquipeNome?: string`.
- `BloqueioAgenda`: `membroEquipeId?: string | null`, `membroEquipeNome?: string`.

## 4. Evolução Futura (Fase 2 — Planejada)
- Horários de expediente individuais por profissional.
- Serviços específicos por profissional (`servicosIds`).
- Relatório financeiro e comissões individuais por profissional.
