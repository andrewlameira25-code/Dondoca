import { IMembroEquipe } from '../models/Profissional';
import { AvailableSlot, calculateAvailableSlots } from './slots.service';
import { IHorarioDia } from '../models/Profissional';

export const MAX_EQUIPE_PROFISSIONAIS = 5;
export const FALLBACK_OWNER_MEMBER_ID = 'owner';

export interface NormalizedMembroEquipe {
  _id: string;
  nome: string;
  cargo: string;
  fotoUrl: string;
  ativo: boolean;
  isProprietaria: boolean;
}

export interface ProfissionalTeamSource {
  nome?: string;
  fotoUrl?: string;
  equipe?: IMembroEquipe[];
}

/**
 * Garante que toda página (mesmo cadastros antigos sem `equipe`)
 * tenha sempre a proprietária como 1ª profissional ativa.
 */
export function getNormalizedEquipe(prof: ProfissionalTeamSource): NormalizedMembroEquipe[] {
  const raw = Array.isArray(prof.equipe) ? prof.equipe : [];

  if (raw.length === 0) {
    return [
      {
        _id: FALLBACK_OWNER_MEMBER_ID,
        nome: (prof.nome || 'Proprietária').trim(),
        cargo: 'Proprietária',
        fotoUrl: prof.fotoUrl || '',
        ativo: true,
        isProprietaria: true
      }
    ];
  }

  const normalized: NormalizedMembroEquipe[] = raw.slice(0, MAX_EQUIPE_PROFISSIONAIS).map((m, idx) => ({
    _id: m._id ? String(m._id) : idx === 0 ? FALLBACK_OWNER_MEMBER_ID : `member_${idx}`,
    nome: (m.nome || prof.nome || 'Profissional').trim(),
    cargo: (m.cargo || '').trim(),
    fotoUrl: (m.fotoUrl || (m.isProprietaria ? prof.fotoUrl || '' : '')).trim(),
    ativo: m.isProprietaria ? true : m.ativo !== false,
    isProprietaria: Boolean(m.isProprietaria)
  }));

  if (!normalized.some((m) => m.isProprietaria)) {
    normalized[0].isProprietaria = true;
    normalized[0].ativo = true;
  }

  return normalized;
}

export function getActiveEquipe(prof: ProfissionalTeamSource): NormalizedMembroEquipe[] {
  return getNormalizedEquipe(prof).filter((m) => m.ativo);
}

export function getOwnerMember(prof: ProfissionalTeamSource): NormalizedMembroEquipe {
  const list = getNormalizedEquipe(prof);
  return list.find((m) => m.isProprietaria) || list[0];
}

/**
 * Normaliza o membroEquipeId de um agendamento:
 * agendamentos antigos (sem membroEquipeId) pertencem à proprietária.
 */
export function normalizeBookingMemberId(
  bookingMemberId: string | null | undefined,
  ownerId: string
): string {
  const clean = (bookingMemberId || '').trim();
  if (!clean || clean === FALLBACK_OWNER_MEMBER_ID) return ownerId;
  return clean;
}

export function doesBookingBelongToMember(
  bookingMemberId: string | null | undefined,
  targetMember: NormalizedMembroEquipe,
  ownerId: string
): boolean {
  const normalizedBookingOwner = normalizeBookingMemberId(bookingMemberId, ownerId);
  return normalizedBookingOwner === targetMember._id;
}

export function doesBloqueioApplyToMember(
  bloqueioMemberId: string | null | undefined,
  targetMember: NormalizedMembroEquipe,
  ownerId: string
): boolean {
  const clean = (bloqueioMemberId || '').trim();
  // Bloqueio global (salão inteiro) aplica-se a todas as profissionais
  if (!clean) return true;
  if (clean === FALLBACK_OWNER_MEMBER_ID) return targetMember._id === ownerId;
  return clean === targetMember._id;
}

export function hasIntervalConflict(
  start: Date,
  end: Date,
  intervals: { inicio: Date; fim: Date }[]
): boolean {
  const s = start.getTime();
  const e = end.getTime();
  return intervals.some((i) => i.inicio.getTime() < e && i.fim.getTime() > s);
}

export interface DayBookingLite {
  membroEquipeId?: string | null;
  dataHora: Date;
  dataFim: Date;
}

export interface DayBloqueioLite {
  membroEquipeId?: string | null;
  inicio: Date;
  fim: Date;
}

/**
 * Calcula slots disponíveis para 1 profissional específica OU
 * para "qualquer" (união de slots livres entre todas as profissionais ativas).
 */
export function calculateTeamAvailableSlots(params: {
  dateYMD: string;
  horarioDia?: IHorarioDia;
  duracaoMin: number;
  bufferMin: number;
  now: Date;
  activeMembers: NormalizedMembroEquipe[];
  ownerId: string;
  requestedMemberId?: string;
  bookings: DayBookingLite[];
  bloqueios: DayBloqueioLite[];
}): AvailableSlot[] {
  const {
    dateYMD,
    horarioDia,
    duracaoMin,
    bufferMin,
    now,
    activeMembers,
    ownerId,
    requestedMemberId,
    bookings,
    bloqueios
  } = params;

  const isAny =
    !requestedMemberId ||
    requestedMemberId === 'qualquer' ||
    activeMembers.length <= 1;

  const targetMembers = isAny
    ? activeMembers
    : activeMembers.filter((m) => m._id === requestedMemberId);

  if (targetMembers.length === 0) return [];

  const slotMap = new Map<string, AvailableSlot>();

  for (const member of targetMembers) {
    const memberBookings = bookings.filter((b) =>
      doesBookingBelongToMember(b.membroEquipeId, member, ownerId)
    );
    const memberBloqueios = bloqueios.filter((b) =>
      doesBloqueioApplyToMember(b.membroEquipeId, member, ownerId)
    );

    const occupiedIntervals = [
      ...memberBookings.map((b) => ({ inicio: new Date(b.dataHora), fim: new Date(b.dataFim) })),
      ...memberBloqueios.map((b) => ({ inicio: new Date(b.inicio), fim: new Date(b.fim) }))
    ];

    const slots = calculateAvailableSlots({
      dateYMD,
      horarioDia,
      duracaoMin,
      bufferMin,
      occupiedIntervals,
      now
    });

    for (const slot of slots) {
      if (!slotMap.has(slot.hora)) {
        slotMap.set(slot.hora, slot);
      }
    }
  }

  return Array.from(slotMap.values()).sort((a, b) => a.hora.localeCompare(b.hora));
}

/**
 * Escolhe qual profissional da equipe vai receber o agendamento no intervalo [start, end).
 * - Se `requestedMemberId` for específico, valida se ela está livre.
 * - Se for "qualquer" (ou omitido), escolhe entre as profissionais livres aquela com
 *   MENOS agendamentos ativos no dia (balanceamento de carga), desempatando pela ordem.
 */
export function selectAvailableMemberForBooking(params: {
  activeMembers: NormalizedMembroEquipe[];
  ownerId: string;
  requestedMemberId?: string;
  start: Date;
  end: Date;
  dayBookings: DayBookingLite[];
  dayBloqueios: DayBloqueioLite[];
}): NormalizedMembroEquipe | null {
  const { activeMembers, ownerId, requestedMemberId, start, end, dayBookings, dayBloqueios } =
    params;

  const isAny = !requestedMemberId || requestedMemberId === 'qualquer';
  const candidates = isAny
    ? activeMembers
    : activeMembers.filter((m) => m._id === requestedMemberId);

  if (candidates.length === 0) return null;

  const freeWithLoad: { member: NormalizedMembroEquipe; load: number; order: number }[] = [];

  candidates.forEach((member, order) => {
    const memberBookings = dayBookings.filter((b) =>
      doesBookingBelongToMember(b.membroEquipeId, member, ownerId)
    );
    const memberBloqueios = dayBloqueios.filter((b) =>
      doesBloqueioApplyToMember(b.membroEquipeId, member, ownerId)
    );

    const occupied = [
      ...memberBookings.map((b) => ({ inicio: new Date(b.dataHora), fim: new Date(b.dataFim) })),
      ...memberBloqueios.map((b) => ({ inicio: new Date(b.inicio), fim: new Date(b.fim) }))
    ];

    if (!hasIntervalConflict(start, end, occupied)) {
      freeWithLoad.push({
        member,
        load: memberBookings.length,
        order
      });
    }
  });

  if (freeWithLoad.length === 0) return null;

  freeWithLoad.sort((a, b) => a.load - b.load || a.order - b.order);
  return freeWithLoad[0].member;
}
