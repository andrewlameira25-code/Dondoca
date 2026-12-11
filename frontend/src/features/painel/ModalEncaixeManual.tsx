import { Plus, X } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { ApiError, createManualBooking } from '../../lib/api';
import { MembroEquipe, Servico } from '../../types/profile';

interface ModalEncaixeManualProps {
  defaultDate: string;
  servicos: Servico[];
  equipe?: MembroEquipe[];
  onClose: () => void;
  onSuccess: (mensagem: string) => void;
}

export function ModalEncaixeManual({
  defaultDate,
  servicos,
  equipe,
  onClose,
  onSuccess
}: ModalEncaixeManualProps) {
  const ativos = servicos.filter((s) => s.ativo);
  const equipeAtiva = (equipe || []).filter((m) => m.ativo);
  const [servicoId, setServicoId] = useState(ativos[0]?._id || '');
  const [membroEquipeId, setMembroEquipeId] = useState(equipeAtiva[0]?._id || '');
  const [data, setData] = useState(defaultDate);
  const [hora, setHora] = useState('14:00');
  const [nomeCliente, setNomeCliente] = useState('');
  const [whatsappCliente, setWhatsappCliente] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!servicoId) {
      setError('Cadastre pelo menos 1 serviço nas configurações antes de encaixar.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await createManualBooking({
        servicoId,
        membroEquipeId: equipeAtiva.length > 1 ? membroEquipeId : undefined,
        data,
        hora,
        nomeCliente,
        whatsappCliente,
        status: 'confirmado'
      });
      onSuccess(`Encaixe de ${nomeCliente} confirmado para ${hora}!`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível salvar o encaixe.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-encaixe-manual"
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#1F1918]/50 p-0 sm:items-center sm:p-4"
    >
      <div className="w-full max-w-md rounded-t-3xl border border-[#EAE2DA] bg-white p-5 shadow-2xl sm:rounded-2xl">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#C98A5B]">
              Encaixe rápido
            </p>
            <h2 id="titulo-encaixe-manual" className="dondoca-titulo text-xl font-bold text-[#1F1918]">
              Novo agendamento manual
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="rounded-lg p-1.5 text-[#635652] hover:bg-[#FAF7F4]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="encaixe-cliente" className="mb-1 block text-xs font-semibold text-[#1F1918]">
              Nome da cliente
            </label>
            <input
              id="encaixe-cliente"
              type="text"
              required
              value={nomeCliente}
              onChange={(e) => setNomeCliente(e.target.value)}
              placeholder="Ex: Juliana Costa"
              className="w-full rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2.5 text-sm text-[#1F1918] focus:border-[#B81D4E] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="encaixe-whatsapp" className="mb-1 block text-xs font-semibold text-[#1F1918]">
              WhatsApp (com DDD)
            </label>
            <input
              id="encaixe-whatsapp"
              type="tel"
              required
              value={whatsappCliente}
              onChange={(e) => setWhatsappCliente(e.target.value)}
              placeholder="(91) 99999-8888"
              className="w-full rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2.5 text-sm text-[#1F1918] focus:border-[#B81D4E] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="encaixe-servico" className="mb-1 block text-xs font-semibold text-[#1F1918]">
              Serviço
            </label>
            <select
              id="encaixe-servico"
              value={servicoId}
              onChange={(e) => setServicoId(e.target.value)}
              className="w-full rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2.5 text-sm text-[#1F1918] focus:border-[#B81D4E] focus:bg-white focus:outline-none"
            >
              {ativos.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.nome} ({s.duracaoMin} min • R$ {s.preco})
                </option>
              ))}
            </select>
          </div>

          {equipeAtiva.length > 1 && (
            <div>
              <label htmlFor="encaixe-membro" className="mb-1 block text-xs font-semibold text-[#1F1918]">
                Profissional que vai atender
              </label>
              <select
                id="encaixe-membro"
                value={membroEquipeId}
                onChange={(e) => setMembroEquipeId(e.target.value)}
                className="w-full rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2.5 text-sm text-[#1F1918] focus:border-[#B81D4E] focus:bg-white focus:outline-none"
              >
                {equipeAtiva.map((m) => (
                  <option key={m._id} value={m._id}>
                    {m.nome}
                    {m.cargo ? ` (${m.cargo})` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="encaixe-data" className="mb-1 block text-xs font-semibold text-[#1F1918]">
                Data
              </label>
              <input
                id="encaixe-data"
                type="date"
                required
                value={data}
                onChange={(e) => setData(e.target.value)}
                className="w-full rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2 text-sm text-[#1F1918]"
              />
            </div>
            <div>
              <label htmlFor="encaixe-hora" className="mb-1 block text-xs font-semibold text-[#1F1918]">
                Horário
              </label>
              <input
                id="encaixe-hora"
                type="time"
                required
                value={hora}
                onChange={(e) => setHora(e.target.value)}
                className="w-full rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2 text-sm text-[#1F1918]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || ativos.length === 0}
            className="dondoca-cta-primario mt-2 inline-flex w-full items-center justify-center gap-1.5 py-3 text-sm font-semibold disabled:opacity-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {submitting ? 'Salvando encaixe...' : 'Confirmar encaixe na agenda'}
          </button>
        </form>
      </div>
    </div>
  );
}
