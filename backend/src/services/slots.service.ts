import { IHorarioDia } from '../models/Profissional';

export interface TimeInterval {
  inicio: Date;
  fim: Date;
}

export interface AvailableSlot {
  hora: string; // HH:mm em America/Belem
  dataHoraISO: string; // ISO com offset -03:00
}

const BELEM_OFFSET = '-03:00';
const SLOT_STEP_MIN = 30;
const MIN_LEAD_TIME_MS = 15 * 60 * 1000;

export function parseBelemDateTime(dateYMD: string, timeHM: string): Date {
  return new Date(`${dateYMD}T${timeHM}:00${BELEM_OFFSET}`);
}

export function getBelemDayOfWeek(dateYMD: string): string {
  // Meio-dia em Belém = 15:00 UTC (nunca troca o dia da semana)
  const date = new Date(`${dateYMD}T12:00:00${BELEM_OFFSET}`);
  return String(date.getUTCDay());
}

export function getBelemDayBounds(dateYMD: string): TimeInterval {
  return {
    inicio: new Date(`${dateYMD}T00:00:00.000${BELEM_OFFSET}`),
    fim: new Date(`${dateYMD}T23:59:59.999${BELEM_OFFSET}`)
  };
}

export function intervalsOverlap(a: TimeInterval, b: TimeInterval): boolean {
  return a.inicio < b.fim && a.fim > b.inicio;
}

function hmToMinutes(hm: string): number {
  const [h, m] = hm.split(':').map(Number);
  return h * 60 + m;
}

function minutesToHM(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function calculateAvailableSlots(params: {
  dateYMD: string;
  horarioDia?: IHorarioDia;
  duracaoMin: number;
  bufferMin?: number;
  occupiedIntervals: TimeInterval[];
  now?: Date;
}): AvailableSlot[] {
  const {
    dateYMD,
    horarioDia,
    duracaoMin,
    bufferMin = 0,
    occupiedIntervals,
    now = new Date()
  } = params;

  if (!horarioDia || !horarioDia.ativo) {
    return [];
  }

  const startMin = hmToMinutes(horarioDia.inicio);
  const endMin = hmToMinutes(horarioDia.fim);
  if (Number.isNaN(startMin) || Number.isNaN(endMin) || startMin >= endMin) {
    return [];
  }

  // Expande cada intervalo ocupado com o buffer de higienização/preparo entre atendimentos
  const busy: TimeInterval[] = occupiedIntervals.map((interval) => ({
    inicio: interval.inicio,
    fim: new Date(interval.fim.getTime() + bufferMin * 60 * 1000)
  }));

  if (horarioDia.almocoInicio && horarioDia.almocoFim) {
    const almocoStart = parseBelemDateTime(dateYMD, horarioDia.almocoInicio);
    const almocoEnd = parseBelemDateTime(dateYMD, horarioDia.almocoFim);
    if (almocoStart < almocoEnd) {
      busy.push({ inicio: almocoStart, fim: almocoEnd });
    }
  }

  const minAllowedStart = new Date(now.getTime() + MIN_LEAD_TIME_MS);
  const slots: AvailableSlot[] = [];

  for (let current = startMin; current + duracaoMin <= endMin; current += SLOT_STEP_MIN) {
    const hora = minutesToHM(current);
    const slotInicio = parseBelemDateTime(dateYMD, hora);
    const slotFimComBuffer = new Date(slotInicio.getTime() + (duracaoMin + bufferMin) * 60 * 1000);

    if (slotInicio < minAllowedStart) {
      continue;
    }

    const hasConflict = busy.some((interval) =>
      intervalsOverlap({ inicio: slotInicio, fim: slotFimComBuffer }, interval)
    );

    if (!hasConflict) {
      slots.push({
        hora,
        dataHoraISO: `${dateYMD}T${hora}:00${BELEM_OFFSET}`
      });
    }
  }

  return slots;
}

export function formatBelemDateTimePtBR(date: Date): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Belem',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date);
}
