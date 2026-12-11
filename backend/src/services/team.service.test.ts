import { describe, expect, it } from 'vitest';
import {
  calculateTeamAvailableSlots,
  getNormalizedEquipe,
  MAX_EQUIPE_PROFISSIONAIS,
  selectAvailableMemberForBooking
} from './team.service';
import { parseBelemDateTime } from './slots.service';

describe('team.service (Multi-Profissional / Salão)', () => {
  const horarioPadrao = {
    ativo: true,
    inicio: '09:00',
    fim: '12:00'
  };

  const now = parseBelemDateTime('2026-12-20', '07:00');

  it('gera automaticamente a proprietária como 1ª profissional em cadastros antigos sem equipe', () => {
    const equipe = getNormalizedEquipe({
      nome: 'Cilene Silva',
      fotoUrl: 'https://exemplo.com/cilene.jpg',
      equipe: []
    });

    expect(equipe).toHaveLength(1);
    expect(equipe[0].nome).toBe('Cilene Silva');
    expect(equipe[0].isProprietaria).toBe(true);
    expect(equipe[0].ativo).toBe(true);
  });

  it('respeita o limite máximo de 5 profissionais por página', () => {
    const raw = Array.from({ length: 8 }, (_, idx) => ({
      nome: `Prof ${idx + 1}`,
      ativo: true,
      isProprietaria: idx === 0
    }));
    const equipe = getNormalizedEquipe({ nome: 'Dona', equipe: raw });
    expect(equipe).toHaveLength(MAX_EQUIPE_PROFISSIONAIS);
    expect(MAX_EQUIPE_PROFISSIONAIS).toBe(5);
  });

  it('permite 2 agendamentos simultâneos para profissionais diferentes e bloqueia para a mesma', () => {
    const members = [
      { _id: 'm1', nome: 'Cilene', cargo: 'Proprietária', fotoUrl: '', ativo: true, isProprietaria: true },
      { _id: 'm2', nome: 'Juliana', cargo: 'Nail Designer', fotoUrl: '', ativo: true, isProprietaria: false }
    ];

    const start10 = parseBelemDateTime('2026-12-20', '10:00');
    const end11 = parseBelemDateTime('2026-12-20', '11:00');

    // Cilene ocupada às 10:00 (inclusive agendamento legado sem membroEquipeId)
    const dayBookings = [{ membroEquipeId: undefined, dataHora: start10, dataFim: end11 }];

    // Mesma profissional (Cilene) às 10:00 → bloqueada (null)
    const retryOwner = selectAvailableMemberForBooking({
      activeMembers: members,
      ownerId: 'm1',
      requestedMemberId: 'm1',
      start: start10,
      end: end11,
      dayBookings,
      dayBloqueios: []
    });
    expect(retryOwner).toBeNull();

    // Outra profissional (Juliana) às 10:00 → liberada!
    const otherMember = selectAvailableMemberForBooking({
      activeMembers: members,
      ownerId: 'm1',
      requestedMemberId: 'm2',
      start: start10,
      end: end11,
      dayBookings,
      dayBloqueios: []
    });
    expect(otherMember?._id).toBe('m2');
  });

  it('na opção "qualquer", aloca a profissional livre com MENOS agendamentos no dia', () => {
    const members = [
      { _id: 'm1', nome: 'Cilene', cargo: '', fotoUrl: '', ativo: true, isProprietaria: true },
      { _id: 'm2', nome: 'Juliana', cargo: '', fotoUrl: '', ativo: true, isProprietaria: false }
    ];

    // Cilene já tem 1 agendamento às 09:00; Juliana tem 0 agendamentos no dia
    const dayBookings = [
      {
        membroEquipeId: 'm1',
        dataHora: parseBelemDateTime('2026-12-20', '09:00'),
        dataFim: parseBelemDateTime('2026-12-20', '10:00')
      }
    ];

    // Ambas estão livres às 10:00 → deve escolher Juliana (load 0 < load 1)
    const chosen = selectAvailableMemberForBooking({
      activeMembers: members,
      ownerId: 'm1',
      requestedMemberId: 'qualquer',
      start: parseBelemDateTime('2026-12-20', '10:00'),
      end: parseBelemDateTime('2026-12-20', '11:00'),
      dayBookings,
      dayBloqueios: []
    });

    expect(chosen?._id).toBe('m2');
  });

  it('bloqueio individual trava apenas 1 profissional; bloqueio global trava todas', () => {
    const members = [
      { _id: 'm1', nome: 'Cilene', cargo: '', fotoUrl: '', ativo: true, isProprietaria: true },
      { _id: 'm2', nome: 'Juliana', cargo: '', fotoUrl: '', ativo: true, isProprietaria: false }
    ];

    const start10 = parseBelemDateTime('2026-12-20', '10:00');
    const end11 = parseBelemDateTime('2026-12-20', '11:00');

    // Bloqueio individual apenas na Cilene (m1)
    const slotsAnyWithIndividualBlock = calculateTeamAvailableSlots({
      dateYMD: '2026-12-20',
      horarioDia: horarioPadrao,
      duracaoMin: 60,
      bufferMin: 0,
      now,
      activeMembers: members,
      ownerId: 'm1',
      requestedMemberId: 'qualquer',
      bookings: [],
      bloqueios: [{ membroEquipeId: 'm1', inicio: start10, fim: end11 }]
    });
    expect(slotsAnyWithIndividualBlock.some((s) => s.hora === '10:00')).toBe(true);

    // Bloqueio global (membroEquipeId: null) → ninguém disponível às 10:00
    const slotsAnyWithGlobalBlock = calculateTeamAvailableSlots({
      dateYMD: '2026-12-20',
      horarioDia: horarioPadrao,
      duracaoMin: 60,
      bufferMin: 0,
      now,
      activeMembers: members,
      ownerId: 'm1',
      requestedMemberId: 'qualquer',
      bookings: [],
      bloqueios: [{ membroEquipeId: null, inicio: start10, fim: end11 }]
    });
    expect(slotsAnyWithGlobalBlock.some((s) => s.hora === '10:00')).toBe(false);
  });
});
