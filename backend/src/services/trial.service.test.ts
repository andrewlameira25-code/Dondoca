import { describe, expect, it } from 'vitest';
import { evaluateTrialMilestone } from './trial.service';

describe('services/trial.service (Régua 14 dias — sem plano Free)', () => {
  const baseDate = new Date('2026-12-01T12:00:00-03:00');
  const addDays = (days: number) => new Date(baseDate.getTime() + days * 24 * 60 * 60 * 1000);

  it('dispara gatilho de ativação no dia 3 apenas quando há 0 agendamentos', () => {
    const semAgendamento = evaluateTrialMilestone({
      createdAt: baseDate,
      nomeFantasia: 'Ana Unhas',
      totalAgendamentos: 0,
      now: addDays(3)
    });
    expect(semAgendamento?.day).toBe(3);
    expect(semAgendamento?.shouldSuspendTrial).toBe(false);

    const comAgendamento = evaluateTrialMilestone({
      createdAt: baseDate,
      nomeFantasia: 'Ana Unhas',
      totalAgendamentos: 2,
      now: addDays(3)
    });
    expect(comAgendamento).toBeNull();
  });

  it('dispara aviso de renovação no dia 11 (3 dias antes do fim) com preço R$ 14,50', () => {
    const action = evaluateTrialMilestone({
      createdAt: baseDate,
      nomeFantasia: 'Ana Unhas',
      totalAgendamentos: 9,
      now: addDays(11)
    });
    expect(action?.day).toBe(11);
    expect(action?.shouldSuspendTrial).toBe(false);
    expect(action?.message).toContain('acaba em 3 dias');
    expect(action?.message).toContain('9 agendamento(s)');
    expect(action?.message).toContain('R$ 14,50/mês');
  });

  it('pausa agenda pública no dia 14 (suspenso) preservando dados e sem plano Free', () => {
    const action = evaluateTrialMilestone({
      createdAt: baseDate,
      nomeFantasia: 'Ana Unhas',
      totalAgendamentos: 5,
      now: addDays(14)
    });
    expect(action?.day).toBe(14);
    expect(action?.shouldSuspendTrial).toBe(true);
    expect(action?.message).toContain('pausada temporariamente');
    expect(action?.message).toContain('R$ 14,50/mês');
  });
});
