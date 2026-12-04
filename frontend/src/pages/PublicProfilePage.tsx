import {
  AlertCircle,
  BadgeCheck,
  Calendar,
  Clock,
  CreditCard,
  Instagram,
  MapPin,
  MessageCircle,
  X
} from 'lucide-react';
import { FormEvent, ReactNode, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ApiError,
  AvailableSlot,
  createPublicBooking,
  fetchAvailableSlots,
  fetchPublicProfile
} from '../lib/api';
import {
  BlocoPagina,
  DEFAULT_PAGINA_CONFIG,
  DIAS_SEMANA,
  PortfolioItem,
  PublicProfissional,
  Servico,
  TEMAS
} from '../types/profile';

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
  const [lightboxPhoto, setLightboxPhoto] = useState<PortfolioItem | null>(null);

  // Modal de agendamento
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
  const cfg = {
    ...DEFAULT_PAGINA_CONFIG,
    ...(profile.paginaConfig || {}),
    ordemBlocos: profile.paginaConfig?.ordemBlocos?.length
      ? profile.paginaConfig.ordemBlocos
      : DEFAULT_PAGINA_CONFIG.ordemBlocos,
    blocosOcultos: profile.paginaConfig?.blocosOcultos || []
  };

  const initials = profile.nomeFantasia
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  const avatarRadius = cfg.formatoFoto === 'quadrado' ? 'rounded-2xl' : 'rounded-full';
  const instagramHandle = cfg.instagram.replace(/^@/, '').trim();
  const isMinimal = cfg.estiloCabecalho === 'minimal';
  const useCapa = cfg.estiloCabecalho === 'capa' && Boolean(profile.capaUrl);

  const renderBlock = (bloco: BlocoPagina): ReactNode => {
    if (cfg.blocosOcultos.includes(bloco)) return null;

    if (bloco === 'especialidades') {
      if (profile.especialidades.length === 0) return null;
      return (
        <section
          key={bloco}
          className="flex flex-wrap justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm"
        >
          {profile.especialidades.map((esp) => (
            <span
              key={esp}
              className={`rounded-full px-2.5 py-1 text-xs font-medium ${tema.badge}`}
            >
              {esp}
            </span>
          ))}
        </section>
      );
    }

    if (bloco === 'servicos') {
      return (
        <section
          key={bloco}
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
        >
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
                    className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${tema.button}`}
                  >
                    {cfg.textoBotaoAgendar || 'Agendar'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      );
    }

    if (bloco === 'portfolio') {
      if (!profile.portfolio || profile.portfolio.length === 0) return null;
      return (
        <section
          key={bloco}
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
        >
          <h2 className="text-base font-bold text-slate-900">Meus Trabalhos</h2>
          <div className="grid grid-cols-3 gap-2">
            {profile.portfolio.map((photo, idx) => (
              <button
                key={photo._id || idx}
                type="button"
                onClick={() => setLightboxPhoto(photo)}
                className="group relative aspect-square overflow-hidden rounded-xl bg-slate-100"
              >
                <img
                  src={photo.imagemUrl}
                  alt={photo.legenda || `Trabalho ${idx + 1}`}
                  loading="lazy"
                  className="h-full w-full object-cover transition group-hover:scale-105"
                />
              </button>
            ))}
          </div>
        </section>
      );
    }

    if (bloco === 'pagamento') {
      if (!cfg.formasPagamento || cfg.formasPagamento.length === 0) return null;
      const labels: Record<string, string> = {
        pix: 'Pix',
        dinheiro: 'Dinheiro',
        cartao: 'Cartão'
      };
      return (
        <section
          key={bloco}
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm"
        >
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <CreditCard className="h-4 w-4 text-slate-400" /> Formas de pagamento
          </span>
          <div className="flex gap-1.5">
            {cfg.formasPagamento.map((m) => (
              <span
                key={m}
                className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700"
              >
                {labels[m] || m}
              </span>
            ))}
          </div>
        </section>
      );
    }

    if (bloco === 'aviso') {
      if (!cfg.avisoImportante.trim()) return null;
      return (
        <section
          key={bloco}
          className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <p className="leading-relaxed">{cfg.avisoImportante}</p>
        </section>
      );
    }

    if (bloco === 'horarios') {
      return (
        <section
          key={bloco}
          className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
        >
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
      );
    }

    return null;
  };

  return (
    <main className="min-h-screen bg-slate-50 pb-12">
      {/* Faixa promocional no topo */}
      {cfg.chamadaTopo.trim() && (
        <div className="bg-slate-900 px-4 py-2 text-center text-xs font-semibold text-white">
          {cfg.chamadaTopo}
        </div>
      )}

      {/* Cabeçalho configurável (Clássico / Com Capa / Minimalista) */}
      <header
        className={
          isMinimal
            ? 'border-b border-slate-200 bg-white px-4 pb-8 pt-8 text-slate-900'
            : useCapa
              ? 'relative overflow-hidden px-4 pb-10 pt-10 text-white'
              : `bg-gradient-to-br ${tema.headerBg} px-4 pb-10 pt-8 text-white`
        }
      >
        {useCapa && profile.capaUrl && (
          <>
            <img
              src={profile.capaUrl}
              alt="Capa"
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-black/55" />
          </>
        )}

        <div className="relative mx-auto max-w-md text-center">
          <div
            className={`mx-auto flex h-20 w-20 items-center justify-center overflow-hidden border-4 text-2xl font-bold shadow-sm ${avatarRadius} ${
              isMinimal
                ? 'border-slate-200 bg-slate-100 text-slate-700'
                : 'border-white/40 bg-white/20 text-white'
            }`}
          >
            {profile.fotoUrl ? (
              <img
                src={profile.fotoUrl}
                alt={profile.nomeFantasia}
                className="h-full w-full object-cover"
              />
            ) : (
              initials
            )}
          </div>

          <h1 className="mt-3 inline-flex items-center justify-center gap-1.5 text-2xl font-bold">
            {profile.nomeFantasia}
            {profile.seloVerificado && <BadgeCheck className="h-5 w-5" />}
          </h1>

          <p
            className={`mt-1 inline-flex items-center justify-center gap-1 text-xs ${
              isMinimal ? 'text-slate-500' : 'text-white/90'
            }`}
          >
            <MapPin className="h-3.5 w-3.5" />
            {profile.bairro}
            {profile.rua ? ` • ${profile.rua}` : ''}
          </p>

          {profile.bio && (
            <p className={`mt-3 text-sm ${isMinimal ? 'text-slate-600' : 'text-white/95'}`}>
              {profile.bio}
            </p>
          )}

          {/* Atalhos rápidos (WhatsApp e Instagram) */}
          {(instagramHandle || profile.whatsappPublico) && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {profile.whatsappPublico && (
                <a
                  href={`https://wa.me/${profile.whatsappPublico}?text=${encodeURIComponent(
                    `Oi ${profile.nomeFantasia}! Vim pela sua página de agendamento.`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700"
                >
                  <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                </a>
              )}
              {instagramHandle && (
                <a
                  href={`https://instagram.com/${instagramHandle}`}
                  target="_blank"
                  rel="noreferrer"
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                    isMinimal
                      ? 'border border-slate-300 bg-white text-slate-800'
                      : 'bg-white/20 text-white backdrop-blur-sm hover:bg-white/30'
                  }`}
                >
                  <Instagram className="h-3.5 w-3.5" /> @{instagramHandle}
                </a>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Blocos dinâmicos na ordem definida pela manicure */}
      <div className={`mx-auto max-w-md space-y-4 px-4 ${isMinimal ? 'mt-4' : '-mt-5 relative'}`}>
        {cfg.ordemBlocos.map((bloco) => renderBlock(bloco))}

        <footer className="pt-2 text-center text-[11px] text-slate-400">
          Agenda inteligente por <strong>Dondocca</strong>
        </footer>
      </div>

      {/* Lightbox do Portfólio */}
      {lightboxPhoto && (
        <div
          onClick={() => setLightboxPhoto(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-md overflow-hidden rounded-2xl bg-slate-900"
          >
            <button
              type="button"
              onClick={() => setLightboxPhoto(null)}
              className="absolute right-2 top-2 rounded-full bg-black/60 p-1.5 text-white"
              aria-label="Fechar foto"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={lightboxPhoto.imagemUrl}
              alt={lightboxPhoto.legenda || 'Portfólio'}
              className="max-h-[75vh] w-full object-contain"
            />
            {lightboxPhoto.legenda && (
              <p className="px-4 py-3 text-center text-xs text-slate-200">
                {lightboxPhoto.legenda}
              </p>
            )}
          </div>
        </div>
      )}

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
