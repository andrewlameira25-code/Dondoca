import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  MapPin,
  MessageCircle,
  Wallet,
  XCircle
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { NotificationPromptBanner } from '../components/NotificationPromptBanner';
import '../features/landing/landing.css';
import {
  ApiError,
  BookingSummary,
  cancelBookingByToken,
  confirmBookingByToken,
  fetchBookingByToken
} from '../lib/api';
import { getClientToken } from '../lib/clientApi';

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
  const location = useLocation();
  const clientAccountCreated = Boolean(
    (location.state as { clientAccountCreated?: boolean } | null)?.clientAccountCreated
  );
  const hasClientSession = Boolean(getClientToken());
  const [booking, setBooking] = useState<BookingSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [copiedPix, setCopiedPix] = useState(false);
  const [cancelBlocked, setCancelBlocked] = useState(false);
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
      if (err instanceof ApiError) {
        setError(err.message);
        if (err.code === 'CANCEL_WINDOW_EXCEEDED') {
          setCancelBlocked(true);
        }
      } else {
        setError('Erro ao cancelar horário.');
      }
    } finally {
      setActionLoading(false);
    }
  }

  if (loading) {
    return (
      <main className="dondoca-landing flex min-h-screen items-center justify-center p-6 text-sm text-[#635652]">
        Carregando detalhes do agendamento...
      </main>
    );
  }

  if (!booking) {
    return (
      <main className="dondoca-landing flex min-h-screen items-center justify-center p-6">
        <div className="dondoca-card-editorial max-w-sm p-6 text-center">
          <h1 className="dondoca-titulo text-xl font-bold text-[#1F1918]">Link inválido</h1>
          <p className="mt-1 text-sm text-[#635652]">{error || 'Agendamento não encontrado.'}</p>
        </div>
      </main>
    );
  }

  const statusBadge = {
    pendente: 'bg-[#FEF6E7] text-[#B45309]',
    confirmado: 'bg-[#EBF7F0] text-[#177245]',
    concluido: 'bg-[#EEF2FF] text-[#3730A3]',
    cancelado: 'bg-red-50 text-red-700',
    falta: 'bg-[#F4EEE8] text-[#635652]'
  }[booking.status];

  const statusLabel = {
    pendente: 'Aguardando confirmação',
    confirmado: 'Horário confirmado',
    concluido: 'Atendimento concluído',
    cancelado: 'Cancelado',
    falta: 'Falta registrada'
  }[booking.status];

  const whatsappComprovanteUrl = booking.profissional.whatsapp
    ? `https://wa.me/${booking.profissional.whatsapp}?text=${encodeURIComponent(
        `Oi ${booking.profissional.nomeFantasia}! Segue o comprovante do sinal Pix (${formatCurrency(
          booking.sinalPix?.valor || 0
        )}) para meu horário de ${booking.servico.nome} em ${formatBelemDateTime(booking.dataHora)}.`
      )}`
    : null;

  const limiteHoras = booking.profissional.limiteCancelamentoHoras ?? 6;
  const msRestantes = new Date(booking.dataHora).getTime() - Date.now();
  const dentroJanelaBloqueada =
    booking.status === 'confirmado' && msRestantes < limiteHoras * 60 * 60 * 1000;
  const mostrarWhatsappCancelamento = cancelBlocked || dentroJanelaBloqueada;

  const whatsappCancelUrl = booking.profissional.whatsapp
    ? `https://wa.me/${booking.profissional.whatsapp}?text=${encodeURIComponent(
        `Oi ${booking.profissional.nomeFantasia}! Preciso cancelar ou reagendar meu horário de ${booking.servico.nome} (${formatBelemDateTime(
          booking.dataHora
        )}).`
      )}`
    : null;

  return (
    <main className="dondoca-landing min-h-screen px-4 py-8">
      <div className="mx-auto max-w-md space-y-4">
        {hasClientSession && <NotificationPromptBanner role="client" compact />}

        <div className="dondoca-card-editorial space-y-4 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusBadge}`}>
              {statusLabel}
            </span>
            <span className="text-xs font-semibold text-[#8E817C]">Dondocca</span>
          </div>

          <div>
            <h1 className="dondoca-titulo text-2xl font-bold text-[#1F1918]">
              {booking.profissional.nomeFantasia}
            </h1>
            <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-[#635652]">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              {booking.modalidade === 'domicilio'
                ? `Domicílio: ${booking.enderecoDomicilio || booking.profissional.bairro}`
                : `${booking.profissional.bairro}${booking.profissional.rua ? ` • ${booking.profissional.rua}` : ''}`}
            </p>
          </div>

          <div className="space-y-2 rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] p-3.5 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-[#635652]">Serviço</span>
              <strong className="text-[#1F1918]">{booking.servico.nome}</strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#635652]">Valor total</span>
              <strong className="text-[#1F1918]">{formatCurrency(booking.servico.preco)}</strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-[#635652]">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" /> Quando
              </span>
              <strong className="capitalize text-[#1F1918]">
                {formatBelemDateTime(booking.dataHora)}
              </strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-[#635652]">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" /> Duração
              </span>
              <span className="text-[#1F1918]">{booking.servico.duracaoMin} min</span>
            </div>
          </div>

          {/* Bloco Sinal de Garantia via Pix (RF46) */}
          {booking.sinalPix && booking.sinalPix.valor > 0 && booking.profissional.chavePix && (
            <section className="space-y-3 rounded-2xl border border-[#CBEAD7] bg-[#EBF7F0] p-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#177245]">
                  <Wallet className="h-4 w-4" aria-hidden="true" /> Sinal de Garantia via Pix
                </span>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#177245]">
                  {booking.sinalPix.status === 'confirmado'
                    ? '✓ Sinal confirmado'
                    : formatCurrency(booking.sinalPix.valor)}
                </span>
              </div>

              {booking.sinalPix.status === 'aguardando' && (
                <>
                  <p className="text-xs text-[#177245]">
                    Para segurar este horário, faça o Pix de{' '}
                    <strong>{formatCurrency(booking.sinalPix.valor)}</strong> direto para a chave
                    abaixo e envie o comprovante no WhatsApp:
                  </p>
                  <div className="rounded-lg border border-[#CBEAD7] bg-white px-3 py-2 font-mono text-xs font-semibold text-[#1F1918] break-all">
                    {booking.profissional.chavePix}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(booking.profissional.chavePix || '');
                        setCopiedPix(true);
                        setTimeout(() => setCopiedPix(false), 2000);
                      }}
                      className="inline-flex items-center justify-center gap-1 rounded-md bg-[#1F1918] py-2 text-xs font-semibold text-white"
                    >
                      {copiedPix ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedPix ? 'Chave copiada!' : 'Copiar chave Pix'}
                    </button>
                    {whatsappComprovanteUrl && (
                      <a
                        href={whatsappComprovanteUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center justify-center gap-1 rounded-md bg-[#177245] py-2 text-xs font-semibold text-white hover:bg-[#125a36]"
                      >
                        <MessageCircle className="h-3.5 w-3.5" /> Enviar comprovante
                      </a>
                    )}
                  </div>
                </>
              )}
            </section>
          )}

          {feedback && (
            <div className="rounded-xl border border-[#CBEAD7] bg-[#EBF7F0] px-3 py-2 text-xs font-medium text-[#177245]">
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
                className="dondoca-cta-primario inline-flex w-full items-center justify-center gap-2 py-3 text-sm font-semibold disabled:opacity-60"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                {actionLoading ? 'Processando...' : 'Confirmar meu horário'}
              </button>
              <p className="text-center text-[11px] text-[#635652]">
                Sem confirmação dentro do prazo, o horário volta a ficar livre automaticamente.
              </p>
            </div>
          )}

          {['pendente', 'confirmado'].includes(booking.status) &&
            (mostrarWhatsappCancelamento ? (
              <div className="space-y-2.5 rounded-xl border border-[#F5D0A9] bg-[#FEF6E7] p-3.5 text-center">
                <p className="text-xs font-medium text-[#92400E]">
                  Cancelamentos pelo link só são permitidos até{' '}
                  <strong>{limiteHoras}h antes</strong> do horário. Avise{' '}
                  <strong>{booking.profissional.nomeFantasia}</strong> direto no WhatsApp:
                </p>
                {whatsappCancelUrl && (
                  <a
                    href={whatsappCancelUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#177245] py-2.5 text-xs font-semibold text-white hover:bg-[#125a36]"
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    Avisar {booking.profissional.nomeFantasia} no WhatsApp
                  </a>
                )}
              </div>
            ) : (
              <button
                type="button"
                disabled={actionLoading}
                onClick={handleCancel}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-red-200 bg-white py-2.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
              >
                <XCircle className="h-4 w-4" aria-hidden="true" /> Cancelar agendamento
              </button>
            ))}

          <div className="rounded-2xl border border-[#B81D4E]/20 bg-[#FFF7F9] p-4 text-center space-y-2">
            <p className="text-xs font-bold text-[#1F1918]">
              {clientAccountCreated
                ? 'Sua área de agendamentos foi criada com sua senha!'
                : 'Acompanhe todos os seus horários'}
            </p>
            <p className="text-[11px] leading-relaxed text-[#635652]">
              {clientAccountCreated
                ? 'Sempre que quiser ver seus próximos horários, histórico ou profissionais favoritas, entre em Meus Horários com seu WhatsApp e a senha de 4 números que você escolheu.'
                : 'Veja todos os seus agendamentos, histórico e profissionais favoritas em um só lugar.'}
            </p>
            <Link
              to="/cliente"
              className="inline-flex w-full items-center justify-center rounded-xl bg-[#1F1918] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#3A2F2D]"
            >
              Ver todos os meus horários →
            </Link>
          </div>

          <div className="pt-2 text-center">
            <Link
              to={`/m/${booking.profissional.slug}`}
              className="text-xs font-semibold text-[#B81D4E] hover:underline"
            >
              ← Voltar para a página de {booking.profissional.nomeFantasia}
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
