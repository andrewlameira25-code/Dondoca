import { Calendar, CheckCircle2, Clock, MapPin, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ApiError,
  BookingSummary,
  cancelBookingByToken,
  confirmBookingByToken,
  fetchBookingByToken
} from '../lib/api';

function formatBelemDateTime(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Belem',
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  }).format(new Date(iso));
}

function formatCurrency(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function BookingTokenPage() {
  const { token } = useParams();
  const [booking, setBooking] = useState<BookingSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) return;
    fetchBookingByToken(token)
      .then(({ agendamento }) => setBooking(agendamento))
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Agendamento não encontrado.'))
      .finally(() => setLoading(false));
  }, [token]);

  async function handleConfirm() {
    if (!token) return;
    setActionLoading(true);
    setError('');
    setFeedback('');
    try {
      const res = await confirmBookingByToken(token);
      setFeedback(res.message);
      setBooking((prev) => (prev ? { ...prev, status: 'confirmado' } : prev));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao confirmar horário.');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleCancel() {
    if (!token) return;
    setActionLoading(true);
    setError('');
    setFeedback('');
    try {
      const res = await cancelBookingByToken(token);
      setFeedback(res.message);
      setBooking((prev) => (prev ? { ...prev, status: 'cancelado' } : prev));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao cancelar horário.');
    } finally {
      setActionLoading(false);
    }
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-sm text-slate-500">
        Carregando detalhes do agendamento...
      </main>
    );
  }

  if (!booking) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <h1 className="text-lg font-bold text-slate-900">Link inválido</h1>
          <p className="mt-1 text-sm text-slate-600">{error || 'Agendamento não encontrado.'}</p>
        </div>
      </main>
    );
  }

  const statusBadge = {
    pendente: 'bg-amber-100 text-amber-800',
    confirmado: 'bg-emerald-100 text-emerald-800',
    concluido: 'bg-blue-100 text-blue-800',
    cancelado: 'bg-red-100 text-red-800',
    falta: 'bg-slate-200 text-slate-700'
  }[booking.status];

  const statusLabel = {
    pendente: 'Aguardando confirmação',
    confirmado: 'Horário confirmado',
    concluido: 'Atendimento concluído',
    cancelado: 'Cancelado',
    falta: 'Falta registrada'
  }[booking.status];

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8">
      <div className="mx-auto max-w-md space-y-4">
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusBadge}`}>
              {statusLabel}
            </span>
            <span className="text-xs text-slate-400">Dondocca</span>
          </div>

          <div>
            <h1 className="text-xl font-bold text-slate-900">{booking.profissional.nomeFantasia}</h1>
            <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-500">
              <MapPin className="h-3.5 w-3.5" />
              {booking.profissional.bairro}
              {booking.profissional.rua ? ` • ${booking.profissional.rua}` : ''}
            </p>
          </div>

          <div className="space-y-2 rounded-xl bg-slate-50 p-3.5 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Serviço</span>
              <strong className="text-slate-900">{booking.servico.nome}</strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Valor</span>
              <strong className="text-slate-900">{formatCurrency(booking.servico.preco)}</strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-slate-500">
                <Calendar className="h-3.5 w-3.5" /> Quando
              </span>
              <strong className="capitalize text-slate-900">
                {formatBelemDateTime(booking.dataHora)}
              </strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-slate-500">
                <Clock className="h-3.5 w-3.5" /> Duração
              </span>
              <span className="text-slate-800">{booking.servico.duracaoMin} min</span>
            </div>
          </div>

          {feedback && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
              {feedback}
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          {booking.status === 'pendente' && (
            <div className="space-y-2">
              <button
                type="button"
                disabled={actionLoading}
                onClick={handleConfirm}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                <CheckCircle2 className="h-4 w-4" />
                {actionLoading ? 'Processando...' : 'Confirmar meu horário'}
              </button>
              <p className="text-center text-[11px] text-slate-500">
                Sem confirmação dentro do prazo, o horário volta a ficar livre automaticamente.
              </p>
            </div>
          )}

          {['pendente', 'confirmado'].includes(booking.status) && (
            <button
              type="button"
              disabled={actionLoading}
              onClick={handleCancel}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-white py-2.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
            >
              <XCircle className="h-4 w-4" /> Cancelar agendamento
            </button>
          )}

          <div className="pt-2 text-center">
            <Link
              to={`/m/${booking.profissional.slug}`}
              className="text-xs font-semibold text-brand-600 hover:underline"
            >
              ← Voltar para a página de {booking.profissional.nomeFantasia}
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
