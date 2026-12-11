import { Ban, Plus, Trash2 } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { BloqueioItem } from '../../lib/api';
import { MembroEquipe } from '../../types/profile';

interface BloqueiosViewProps {
  defaultDate: string;
  bloqueios: BloqueioItem[];
  equipe?: MembroEquipe[];
  onCreate: (payload: {
    data: string;
    horaInicio: string;
    horaFim: string;
    motivo?: string;
    membroEquipeId?: string | null;
  }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

function formatarIntervalo(inicio: string, fim: string): string {
  const iniStr = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Belem',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  }).format(new Date(inicio));

  const fimStr = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Belem',
    hour: '2-digit',
    minute: '2-digit'
  }).format(new Date(fim));

  return `${iniStr} até ${fimStr}`;
}

export function BloqueiosView({
  defaultDate,
  bloqueios,
  equipe,
  onCreate,
  onDelete
}: BloqueiosViewProps) {
  const [data, setData] = useState(defaultDate);
  const [horaInicio, setHoraInicio] = useState('14:00');
  const [horaFim, setHoraFim] = useState('18:00');
  const [motivo, setMotivo] = useState('');
  const [membroEquipeId, setMembroEquipeId] = useState<string>('todos');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onCreate({
        data,
        horaInicio,
        horaFim,
        motivo,
        membroEquipeId: membroEquipeId === 'todos' ? null : membroEquipeId
      });
      setMotivo('');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="grid gap-5 lg:grid-cols-12">
      <form
        onSubmit={handleSubmit}
        className="dondoca-card-editorial space-y-3.5 p-5 lg:col-span-5"
      >
        <div>
          <h2 className="dondoca-titulo text-xl font-bold text-[#1F1918]">Bloquear horário</h2>
          <p className="text-xs text-[#635652]">
            Compromisso pessoal, curso ou folga? Bloqueie aqui e ninguém consegue marcar nesse
            período.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <div className="col-span-2 sm:col-span-1">
            <label htmlFor="bloq-data" className="mb-1 block text-[11px] font-semibold text-[#635652]">
              Data
            </label>
            <input
              id="bloq-data"
              type="date"
              required
              value={data}
              onChange={(e) => setData(e.target.value)}
              className="w-full rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-2 py-2 text-xs text-[#1F1918]"
            />
          </div>
          <div>
            <label htmlFor="bloq-inicio" className="mb-1 block text-[11px] font-semibold text-[#635652]">
              Das
            </label>
            <input
              id="bloq-inicio"
              type="time"
              required
              value={horaInicio}
              onChange={(e) => setHoraInicio(e.target.value)}
              className="w-full rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-2 py-2 text-xs text-[#1F1918]"
            />
          </div>
          <div>
            <label htmlFor="bloq-fim" className="mb-1 block text-[11px] font-semibold text-[#635652]">
              Até
            </label>
            <input
              id="bloq-fim"
              type="time"
              required
              value={horaFim}
              onChange={(e) => setHoraFim(e.target.value)}
              className="w-full rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-2 py-2 text-xs text-[#1F1918]"
            />
          </div>
        </div>

        {equipe && equipe.length > 1 && (
          <div>
            <label htmlFor="bloq-membro" className="mb-1 block text-[11px] font-semibold text-[#635652]">
              Aplicar bloqueio a
            </label>
            <select
              id="bloq-membro"
              value={membroEquipeId}
              onChange={(e) => setMembroEquipeId(e.target.value)}
              className="w-full rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2 text-xs text-[#1F1918]"
            >
              <option value="todos">Salão inteiro (todas as profissionais)</option>
              {equipe.map((m) => (
                <option key={m._id} value={m._id}>
                  Apenas {m.nome}
                </option>
              ))}
            </select>
          </div>
        )}

        <input
          type="text"
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          placeholder="Motivo opcional (ex: Curso de fibra, médico)"
          className="w-full rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2.5 text-xs text-[#1F1918]"
        />

        <button
          type="submit"
          disabled={submitting}
          className="dondoca-cta-primario inline-flex w-full items-center justify-center gap-1.5 py-2.5 text-xs font-semibold disabled:opacity-50"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {submitting ? 'Bloqueando...' : 'Adicionar bloqueio'}
        </button>
      </form>

      <div className="space-y-2.5 lg:col-span-7">
        <h3 className="text-sm font-bold text-[#1F1918]">
          Bloqueios futuros ({bloqueios.length})
        </h3>
        {bloqueios.length === 0 ? (
          <div className="dondoca-card-editorial p-6 text-center">
            <Ban className="mx-auto h-5 w-5 text-[#C98A5B]" aria-hidden="true" />
            <p className="mt-2 text-sm font-semibold text-[#1F1918]">Agenda livre de bloqueios</p>
            <p className="mt-1 text-xs text-[#635652]">
              Todos os seus horários de funcionamento estão abertos normalmente.
            </p>
          </div>
        ) : (
          bloqueios.map((b) => (
            <div
              key={b._id}
              className="dondoca-card-editorial flex items-center justify-between gap-3 px-4 py-3"
            >
              <div>
                <p className="text-sm font-semibold text-[#1F1918]">
                  {formatarIntervalo(b.inicio, b.fim)}
                </p>
                {equipe && equipe.length > 1 && (
                  <span className="mt-0.5 inline-block rounded-full bg-[#FDF1F5] px-2 py-0.5 text-[10px] font-bold text-[#B81D4E]">
                    {b.membroEquipeNome ? `Profissional: ${b.membroEquipeNome}` : 'Salão inteiro'}
                  </span>
                )}
                {b.motivo && <p className="text-xs text-[#635652]">{b.motivo}</p>}
              </div>
              <button
                type="button"
                onClick={() => onDelete(b._id)}
                aria-label="Remover bloqueio"
                className="rounded-lg border border-[#EAE2DA] p-2 text-[#635652] hover:border-red-200 hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
