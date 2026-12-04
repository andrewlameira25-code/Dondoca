import { BadgeCheck, Calendar, Clock, MapPin, X } from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ApiError,
  AvailableSlot,
  createPublicBooking,
  fetchAvailableSlots,
  fetchPublicProfile
} from '../lib/api';
import { DIAS_SEMANA, PublicProfissional, Servico, TEMAS } from '../types/profile';

function formatCurrency(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h}h`;
  return `${h}h${m}`;
}

function getNextDays(count = 14): { ymd: string; weekLabel: string; dayNum: string }[] {
  const result: { ymd: string; weekLabel: string; dayNum: string }[] = [];
  const base = new Date();
  for (let i = 0; i < count; i += 1) {
    const d = new Date(base.getTime() + i * 24 * 60 * 60 * 1000);
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Belem',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(d);
    const weekLabel = new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Belem',
      weekday: 'short'
    })
      .format(d)
      .replace('.', '');
    const dayNum = parts.slice(8, 10) + '/' + parts.slice(5, 7);
    result.push({ ymd: parts, weekLabel, dayNum });
  }
  return result;
}

export function PublicProfilePage() {
  const { slug } = useParams();
  const navigate = useNavigate();

  const [profile, setProfile] = useState<PublicProfissional | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Estado do modal de agendamento
  const days = useMemo(() => getNextDays(14), []);
  const [selectedService, setSelectedService] = useState<Servico | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(days[0].ymd);
  const [slots, setSlots] = useState<AvailableSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedHora, setSelectedHora] = useState<string>('');
  const [nome, setNome] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [consentimentoLGPD, setConsentimentoLGPD] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState('');

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    setError('');

    fetchPublicProfile(slug)
      .then(({ profissional }) => setProfile(profissional))
      .catch((err) => {
        if (err instanceof ApiError && err.status === 301 && err.redirectSlug) {
          navigate(`/m/${err.redirectSlug}`, { replace: true });
          return;
        }
        setError(err instanceof ApiError ? err.message : 'Não foi possível carregar esta página.');
      })
      .finally(() => setLoading(false));
  }, [slug, navigate]);

  useEffect(() => {
    if (!profile || !selectedService?._id || !selectedDate) return;

    setLoadingSlots(true);
    setSelectedHora('');
    setBookingError('');

    fetchAvailableSlots(profile.slug, selectedDate, selectedService._id)
      .then(({ slots: available }) => setSlots(available))
      .catch((err) => {
        setSlots([]);
        setBookingError(err instanceof ApiError ? err.message : 'Erro ao buscar horários.');
      })
      .finally(() => setLoadingSlots(false));
  }, [profile, selectedService, selectedDate]);

  async function handleBookingSubmit(e: FormEvent) {
    e.preventDefault();
    if (!profile || !selectedService?._id || !selectedHora) return;

    if (!consentimentoLGPD) {
      setBookingError('Marque o aceite de privacidade (LGPD) para concluir.');
      return;
    }

    setSubmitting(true);
    setBookingError('');

    try {
      const { agendamento } = await createPublicBooking(profile.slug, {
        servicoId: selectedService._id,
        data: selectedDate,
        hora: selectedHora,
        nome,
        whatsapp,
        consentimentoLGPD: true
      });

      if (agendamento.tokenConfirmacao) {
        navigate(`/agendamento/${agendamento.tokenConfirmacao}`);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setBookingError(err.message);
        if (err.status === 409) {
          // Recarrega os slots livres se houve conflito
          fetchAvailableSlots(profile.slug, selectedDate, selectedService._id)
            .then(({ slots: available }) => {
              setSlots(available);
              setSelectedHora('');
            })
            .catch(() => {});
        }
      } else {
        setBookingError('Não foi possível concluir seu agendamento.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-sm text-slate-500">
        Carregando agenda...
      </main>
    );
  }

  if (error || !profile) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <h1 className="text-lg font-bold text-slate-900">Ops!</h1>
          <p className="mt-1 text-sm text-slate-600">{error || 'Página não encontrada.'}</p>
        </div>
      </main>
    );
  }

  const tema = TEMAS[profile.temaCor] || TEMAS.rose;
  const initials = profile.nomeFantasia
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  return (
    <main className="min-h-screen bg-slate-50 pb-12">
      <header className={`bg-gradient-to-br ${tema.headerBg} px-4 pb-10 pt-8 text-white`}>
        <div className="mx-auto max-w-md text-center">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full border-4 border-white/30 bg-white/20 text-2xl font-bold shadow-sm">
            {profile.fotoUrl ? (
              <img
                src={profile.fotoUrl}
                alt={profile.nomeFantasia}
                className="h-full w-full rounded-full object-cover"
              />
            ) : (
              initials
            )}
          </div>

          <h1 className="mt-3 inline-flex items-center justify-center gap-1.5 text-2xl font-bold">
            {profile.nomeFantasia}
            {profile.seloVerificado && <BadgeCheck className="h-5 w-5 text-white" />}
          </h1>

          <p className="mt-1 inline-flex items-center justify-center gap-1 text-xs text-white/90">
            <MapPin className="h-3.5 w-3.5" />
            {profile.bairro}
            {profile.rua ? ` • ${profile.rua}` : ''}
          </p>

          {profile.bio && <p className="mt-3 text-sm text-white/95">{profile.bio}</p>}
        </div>
      </header>

      <div className="mx-auto -mt-5 max-w-md space-y-4 px-4">
        {profile.especialidades.length > 0 && (
          <section className="flex flex-wrap justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            {profile.especialidades.map((esp) => (
              <span
                key={esp}
                className={`rounded-full px-2.5 py-1 text-xs font-medium ${tema.badge}`}
              >
                {esp}
              </span>
            ))}
          </section>
        )}

        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">Escolha o serviço</h2>

          {profile.servicos.length === 0 ? (
            <p className="text-xs text-slate-500">Nenhum serviço cadastrado ainda.</p>
          ) : (
            <div className="space-y-2.5">
              {profile.servicos.map((servico, idx) => (
                <div
                  key={servico._id || idx}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{servico.nome}</p>
                    <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-500">
                      <Clock className="h-3.5 w-3.5" />
                      {formatDuration(servico.duracaoMin)} •{' '}
                      <strong className="text-slate-800">{formatCurrency(servico.preco)}</strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedService(servico);
                      setBookingError('');
                    }}
                    className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${tema.button}`}
                  >
                    Agendar
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="inline-flex items-center gap-1.5 text-base font-bold text-slate-900">
            <Calendar className="h-4 w-4 text-slate-500" /> Horários de atendimento
          </h2>
          <div className="divide-y divide-slate-100 text-xs">
            {DIAS_SEMANA.map(({ key, label }) => {
              const dia = profile.horariosFuncionamento?.[key];
              return (
                <div key={key} className="flex items-center justify-between py-1.5">
                  <span className="text-slate-600">{label}</span>
                  {dia?.ativo ? (
                    <span className="font-medium text-slate-900">
                      {dia.inicio} às {dia.fim}
                    </span>
                  ) : (
                    <span className="text-slate-400">Fechado</span>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <footer className="pt-2 text-center text-[11px] text-slate-400">
          Agenda inteligente por <strong>Dondoca</strong>
        </footer>
      </div>

      {/* Modal de Agendamento Real (sem login) */}
      {selectedService && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
          <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Agendar horário
                </p>
                <h3 className="text-base font-bold text-slate-900">{selectedService.nome}</h3>
                <p className="text-xs text-slate-600">
                  {formatDuration(selectedService.duracaoMin)} •{' '}
                  {formatCurrency(selectedService.preco)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedService(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Fechar"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleBookingSubmit} className="mt-4 space-y-4">
              {bookingError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {bookingError}
                </div>
              )}

              {/* 1. Data */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  1. Escolha o dia
                </label>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {days.map((d) => {
                    const active = d.ymd === selectedDate;
                    return (
                      <button
                        key={d.ymd}
                        type="button"
                        onClick={() => setSelectedDate(d.ymd)}
                        className={`flex min-w-[64px] flex-col items-center rounded-xl border px-2.5 py-2 text-xs transition ${
                          active
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-700'
                        }`}
                      >
                        <span className="capitalize opacity-80">{d.weekLabel}</span>
                        <span className="font-bold">{d.dayNum}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Horários livres */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  2. Horários disponíveis
                </label>
                {loadingSlots ? (
                  <p className="text-xs text-slate-500">Buscando horários livres...</p>
                ) : slots.length === 0 ? (
                  <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
                    Nenhum horário livre nesta data. Tente outro dia acima.
                  </p>
                ) : (
                  <div className="grid grid-cols-4 gap-2">
                    {slots.map((slot) => {
                      const active = slot.hora === selectedHora;
                      return (
                        <button
                          key={slot.hora}
                          type="button"
                          onClick={() => setSelectedHora(slot.hora)}
                          className={`rounded-xl border py-2 text-xs font-semibold transition ${
                            active
                              ? 'border-slate-900 bg-slate-900 text-white'
                              : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                          }`}
                        >
                          {slot.hora}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 3. Dados da cliente sem login */}
              {selectedHora && (
                <div className="space-y-3 border-t border-slate-100 pt-3">
                  <p className="text-xs font-semibold text-slate-700">
                    3. Seus dados (sem precisar criar senha)
                  </p>
                  <input
                    type="text"
                    required
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    placeholder="Seu nome"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                  />
                  <input
                    type="tel"
                    required
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="Seu WhatsApp com DDD (ex: 91 99999-9999)"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                  />

                  <label className="flex items-start gap-2 text-[11px] text-slate-600">
                    <input
                      type="checkbox"
                      checked={consentimentoLGPD}
                      onChange={(e) => setConsentimentoLGPD(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-brand-600"
                    />
                    <span>
                      Autorizo o uso do meu nome e WhatsApp para confirmação e lembretes deste
                      agendamento com {profile.nomeFantasia} (LGPD).
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={submitting}
                    className={`w-full rounded-xl py-3 text-sm font-semibold transition disabled:opacity-60 ${tema.button}`}
                  >
                    {submitting ? 'Reservando horário...' : `Reservar para ${selectedHora}`}
                  </button>
                </div>
              )}
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
