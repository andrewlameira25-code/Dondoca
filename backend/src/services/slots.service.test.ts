import { describe, expect, it } from 'vitest';
import {
  calculateAvailableSlots,
  getBelemDayOfWeek,
  intervalsOverlap,
  parseBelemDateTime
} from './slots.service';

describe('services/slots.service', () => {
  const horarioPadrao = {
    ativo: true,
    inicio: '09:00',
    fim: '18:00',
    almocoInicio: '12:00',
    almocoFim: '13:00'
  };

  it('retorna vazio quando o dia está fechado', () => {
    const slots = calculateAvailableSlots({
      dateYMD: '2026-12-10',
      horarioDia: { ativo: false, inicio: '09:00', fim: '18:00' },
      duracaoMin: 60,
      occupiedIntervals: [],
      now: parseBelemDateTime('2026-12-09', '10:00')
    });
    expect(slots).toEqual([]);
  });

  it('respeita intervalo de almoço e duração de 90 minutos (RF08)', () => {
    const slots = calculateAvailableSlots({
      dateYMD: '2026-12-10',
      horarioDia: horarioPadrao,
      duracaoMin: 90,
      occupiedIntervals: [],
      now: parseBelemDateTime('2026-12-09', '10:00')
    });

    const horas = slots.map((s) => s.hora);
    // 10:30 + 90min = 12:00 (cabe antes do almoço)
    expect(horas).toContain('10:30');
    // 11:00 + 90min = 12:30 (invade o almoço -> bloqueado)
    expect(horas).not.toContain('11:00');
    expect(horas).not.toContain('12:00');
    // 13:00 volta livre
    expect(horas).toContain('13:00');
    // 16:30 + 90min = 18:00 (último slot válido)
    expect(horas).toContain('16:30');
    expect(horas).not.toContain('17:00');
  });

  it('remove slots que colidem com agendamentos ou bloqueios existentes (RF11)', () => {
    const occupied = [
      {
        inicio: parseBelemDateTime('2026-12-10', '14:00'),
        fim: parseBelemDateTime('2026-12-10', '15:30')
      }
    ];

    const slots = calculateAvailableSlots({
      dateYMD: '2026-12-10',
      horarioDia: horarioPadrao,
      duracaoMin: 60,
      occupiedIntervals: occupied,
      now: parseBelemDateTime('2026-12-09', '10:00')
    });

    const horas = slots.map((s) => s.hora);
    expect(horas).toContain('13:00');
    expect(horas).not.toContain('13:30'); // 13:30–14:30 colide com 14:00
    expect(horas).not.toContain('14:00');
    expect(horas).not.toContain('15:00');
    expect(horas).toContain('15:30'); // exatamente no término do anterior -> livre
  });

  it('detecta corretamente sobreposição de intervalos e dia da semana em America/Belem', () => {
    expect(
      intervalsOverlap(
        { inicio: parseBelemDateTime('2026-12-10', '14:00'), fim: parseBelemDateTime('2026-12-10', '15:00') },
        { inicio: parseBelemDateTime('2026-12-10', '15:00'), fim: parseBelemDateTime('2026-12-10', '16:00') }
      )
    ).toBe(false);

    expect(
      intervalsOverlap(
        { inicio: parseBelemDateTime('2026-12-10', '14:00'), fim: parseBelemDateTime('2026-12-10', '15:01') },
        { inicio: parseBelemDateTime('2026-12-10', '15:00'), fim: parseBelemDateTime('2026-12-10', '16:00') }
      )
    ).toBe(true);

    // 2026-12-04 é sexta-feira (5)
    expect(getBelemDayOfWeek('2026-12-04')).toBe('5');
  });

  it('respeita buffer entre atendimentos (RF42 - estética/massoterapia) e serviços longos de 6h-8h (trancista)', () => {
    const occupied = [
      {
        inicio: parseBelemDateTime('2026-12-10', '14:00'),
        fim: parseBelemDateTime('2026-12-10', '15:00')
      }
    ];

    const slotsComBuffer = calculateAvailableSlots({
      dateYMD: '2026-12-10',
      horarioDia: { ativo: true, inicio: '13:00', fim: '18:00' },
      duracaoMin: 60,
      bufferMin: 15,
      occupiedIntervals: occupied,
      now: parseBelemDateTime('2026-12-09', '10:00')
    });

    const horas = slotsComBuffer.map((s) => s.hora);
    // 15:00 está dentro do buffer de 15 min após o atendimento das 14:00–15:00
    expect(horas).not.toContain('15:00');
    expect(horas).toContain('15:30');

    // Serviço de 8h (480 min) para trancista
    const slotsTrancista = calculateAvailableSlots({
      dateYMD: '2026-12-10',
      horarioDia: { ativo: true, inicio: '08:00', fim: '18:00' },
      duracaoMin: 480,
      occupiedIntervals: [],
      now: parseBelemDateTime('2026-12-09', '10:00')
    });
    expect(slotsTrancista.map((s) => s.hora)).toEqual(['08:00', '08:30', '09:00', '09:30', '10:00']);
  });
});
