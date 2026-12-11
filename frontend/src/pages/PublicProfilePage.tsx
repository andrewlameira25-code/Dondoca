import {
  AlertCircle,
  BadgeCheck,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  CreditCard,
  Instagram,
  MapPin,
  MessageCircle,
  Share2,
  ShoppingCart,
  Star,
  Trash2,
  X
} from 'lucide-react';
import { FormEvent, ReactNode, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ThemeToggleButton } from '../components/ThemeToggleButton';
import { CATEGORIAS_CATALOGO } from '../data/categorias';
import '../features/landing/landing.css';
import { getCachedClientProfile, getClientToken, saveClientSession } from '../lib/clientApi';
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
  HorariosFuncionamento,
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

function formatPhoneBR(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

function isOpenNowBelem(horarios?: HorariosFuncionamento): boolean {
  if (!horarios) return false;
  const now = new Date();
  const belemYMD = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Belem',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(now);
  const dayOfWeek = String(new Date(`${belemYMD}T12:00:00-03:00`).getUTCDay());
  const dia = horarios[dayOfWeek];
  if (!dia || !dia.ativo) return false;

  const hm = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Belem',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(now);

  if (hm < dia.inicio || hm >= dia.fim) return false;
  if (dia.almocoInicio && dia.almocoFim && hm >= dia.almocoInicio && hm < dia.almocoFim) {
    return false;
  }
  return true;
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
  const [copiedShare, setCopiedShare] = useState(false);
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedMembroId, setSelectedMembroId] = useState<string>('qualquer');
  const [lightboxPhoto, setLightboxPhoto] = useState<PortfolioItem | null>(null);

  // Modal de agendamento (suporta 1 serviço ou Combo com múltiplos serviços)
  const days = useMemo(() => getNextDays(14), []);
  const [comboServices, setComboServices] = useState<Servico[]>([]);
  const [selectedService, setSelectedService] = useState<Servico | null>(null);
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>(days[0].ymd);
  const [slots, setSlots] = useState<AvailableSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const cachedClient = useMemo(() => getCachedClientProfile(), []);
  const isClientLoggedIn = useMemo(() => Boolean(getClientToken()), []);
  const [selectedHora, setSelectedHora] = useState<string>('');
  const [nome, setNome] = useState(() => cachedClient?.nome || '');
  const [whatsapp, setWhatsapp] = useState(() =>
    cachedClient?.whatsapp ? formatPhoneBR(cachedClient.whatsapp.replace(/^55/, '')) : ''
  );
  const [pin, setPin] = useState('');
  const [modalidadeEscolhida, setModalidadeEscolhida] = useState<'espaco_proprio' | 'domicilio'>(
    'espaco_proprio'
  );
  const [enderecoDomicilio, setEnderecoDomicilio] = useState('');
  const [respostasTriagem, setRespostasTriagem] = useState<Record<string, string>>({});
  const [consentimentoLGPD, setConsentimentoLGPD] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState('');

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    setError('');

    fetchPublicProfile(slug)
      .then(({ profissional }) => {
        setProfile(profissional);
        setModalidadeEscolhida(
          profissional.modalidadeAtendimento === 'domicilio' ? 'domicilio' : 'espaco_proprio'
        );
      })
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
    if (!profile || selectedServiceIds.length === 0 || !selectedDate) return;

    setLoadingSlots(true);
    setSelectedHora('');
    setBookingError('');

    fetchAvailableSlots(
      profile.slug,
      selectedDate,
      selectedServiceIds,
      (profile.equipe?.length || 0) > 1 ? selectedMembroId : undefined
    )
      .then(({ slots: available }) => setSlots(available))
      .catch((err) => {
        setSlots([]);
        setBookingError(err instanceof ApiError ? err.message : 'Erro ao buscar horários.');
      })
      .finally(() => setLoadingSlots(false));
  }, [profile, selectedServiceIds, selectedDate, selectedMembroId]);

  async function handleSharePage() {
    if (!profile) return;
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${profile.nomeFantasia} — Agendamento Online`,
          text: `Agende seu horário com ${profile.nomeFantasia}:`,
          url
        });
        return;
      } catch {
        // Fallback para copiar
      }
    }
    navigator.clipboard.writeText(url);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2000);
  }

  async function handleBookingSubmit(e: FormEvent) {
    e.preventDefault();
    if (!profile || !selectedService?._id || !selectedHora) return;

    if (!isClientLoggedIn && !/^\d{4}$/.test(pin)) {
      setBookingError('Escolha sua senha (PIN) com exatamente 4 números para acompanhar seus horários.');
      return;
    }

    if (!consentimentoLGPD) {
      setBookingError('Marque o aceite de privacidade (LGPD) para concluir.');
      return;
    }

    setSubmitting(true);
    setBookingError('');

    try {
      const respostasPreTriagem = (profile.perguntasPreTriagem || [])
        .map((pergunta) => ({
          pergunta,
          resposta: (respostasTriagem[pergunta] || '').trim()
        }))
        .filter((item) => item.resposta.length > 0);

      const res = await createPublicBooking(profile.slug, {
        servicoIds: selectedServiceIds,
        membroEquipeId: (profile.equipe?.length || 0) > 1 ? selectedMembroId : undefined,
        data: selectedDate,
        hora: selectedHora,
        nome,
        whatsapp,
        pin: !isClientLoggedIn ? pin : undefined,
        modalidade: modalidadeEscolhida,
        enderecoDomicilio: modalidadeEscolhida === 'domicilio' ? enderecoDomicilio : undefined,
        respostasPreTriagem,
        consentimentoLGPD: true
      });

      if (res.clientToken && res.clientePerfil) {
        saveClientSession(res.clientToken, res.clientePerfil);
      }

      if (res.agendamento.tokenConfirmacao) {
        navigate(`/agendamento/${res.agendamento.tokenConfirmacao}`, {
          state: { clientAccountCreated: Boolean(res.clientAccountCreated) }
        });
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setBookingError(err.message);
        if (err.status === 409) {
          fetchAvailableSlots(
            profile.slug,
            selectedDate,
            selectedServiceIds,
            (profile.equipe?.length || 0) > 1 ? selectedMembroId : undefined
          )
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
      <main className="dondoca-landing min-h-screen px-4 py-8">
        <div className="mx-auto max-w-lg animate-pulse space-y-4">
          <div className="h-52 rounded-3xl bg-[#EAE2DA]" />
          <div className="h-24 rounded-2xl bg-[#EAE2DA]" />
          <div className="h-44 rounded-2xl bg-[#EAE2DA]" />
        </div>
      </main>
    );
  }

  if (error || !profile) {
    return (
      <main className="dondoca-landing flex min-h-screen items-center justify-center p-6">
        <div className="dondoca-card-editorial max-w-sm p-6 text-center">
          <h1 className="dondoca-titulo text-xl font-bold text-[#1F1918]">Página não encontrada</h1>
          <p className="mt-2 text-sm text-[#635652]">
            {error || 'Verifique se o link da manicure foi digitado corretamente.'}
          </p>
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
  const abertaAgora = isOpenNowBelem(profile.horariosFuncionamento);

  const renderBlock = (bloco: BlocoPagina): ReactNode => {
    if (cfg.blocosOcultos.includes(bloco)) return null;

    if (bloco === 'especialidades') {
      if (profile.especialidades.length === 0) return null;
      return (
        <section
          key={bloco}
          className="dondoca-card-editorial flex flex-wrap justify-center gap-1.5 p-3.5"
        >
          {profile.especialidades.map((esp) => (
            <span
              key={esp}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${tema.badge}`}
            >
              {esp}
            </span>
          ))}
        </section>
      );
    }

    if (bloco === 'servicos') {
      const hasCategorias = profile.servicos.some((s) => Boolean(s.categoria?.trim()));
      const orderedGroups: { nome: string; items: Servico[] }[] = [];

      if (hasCategorias) {
        const catOrder: string[] = [];
        for (const c of profile.categoriasServicos || []) {
          const clean = c.trim();
          if (clean && !catOrder.some((x) => x.toLowerCase() === clean.toLowerCase())) {
            catOrder.push(clean);
          }
        }
        for (const s of profile.servicos) {
          const clean = s.categoria?.trim() || 'Outros';
          if (!catOrder.some((x) => x.toLowerCase() === clean.toLowerCase())) {
            catOrder.push(clean);
          }
        }

        for (const catName of catOrder) {
          const items = profile.servicos.filter(
            (s) => (s.categoria?.trim() || 'Outros').toLowerCase() === catName.toLowerCase()
          );
          if (items.length > 0) {
            orderedGroups.push({ nome: catName, items });
          }
        }
      }

      const allExpanded =
        orderedGroups.length > 0 &&
        orderedGroups.every((g) => Boolean(expandedCategories[g.nome]));

      const toggleCategory = (catName: string) => {
        setExpandedCategories((prev) => ({
          ...prev,
          [catName]: !prev[catName]
        }));
      };

      const toggleAllCategories = () => {
        if (allExpanded) {
          setExpandedCategories({});
        } else {
          const next: Record<string, boolean> = {};
          for (const g of orderedGroups) {
            next[g.nome] = true;
          }
          setExpandedCategories(next);
        }
      };

      const renderServicoCard = (servico: Servico, idx: number) => {
        const inCart = Boolean(
          servico._id && comboServices.some((c) => c._id === servico._id)
        );
        return (
          <div
            key={servico._id || `${servico.nome}-${idx}`}
            className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 transition ${
              inCart
                ? 'border-[#B81D4E] bg-[#FFF7F9]'
                : 'border-[#EAE2DA] bg-[#FAF7F4] hover:border-[#C98A5B]'
            }`}
          >
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-[#1F1918]">{servico.nome}</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#635652]">
                <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {formatDuration(servico.duracaoMin)} •{' '}
                  <strong className="text-[#1F1918]">{formatCurrency(servico.preco)}</strong>
                </span>
              </p>
              {(servico.sinalPixValor ?? 0) > 0 && profile.temChavePix && (
                <p className="mt-1 inline-block rounded-full bg-[#EBF7F0] px-2 py-0.5 text-[10px] font-semibold text-[#177245]">
                  Sinal Pix: {formatCurrency(servico.sinalPixValor || 0)}
                </p>
              )}
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (!servico._id) return;
                  const list = inCart ? comboServices : [servico];
                  const combined: Servico = {
                    _id: list.map((s) => s._id).join(','),
                    nome: list.map((s) => s.nome).join(' + '),
                    duracaoMin: Math.min(
                      480,
                      list.reduce((acc, s) => acc + s.duracaoMin, 0)
                    ),
                    preco: list.reduce((acc, s) => acc + s.preco, 0),
                    sinalPixValor: list.reduce((acc, s) => acc + (s.sinalPixValor || 0), 0),
                    ativo: true,
                    ordem: 0
                  };
                  setSelectedServiceIds(list.map((s) => String(s._id)));
                  setSelectedService(combined);
                  setCartOpen(false);
                  setBookingError('');
                }}
                className={`rounded-md px-3.5 py-2 text-xs font-semibold shadow-sm transition ${tema.button}`}
              >
                {cfg.textoBotaoAgendar || 'Agendar'}
              </button>
              {profile.servicos.length > 1 && servico._id && (
                <button
                  type="button"
                  onClick={() => {
                    setComboServices((prev) =>
                      inCart
                        ? prev.filter((c) => c._id !== servico._id)
                        : prev.length < 6
                          ? [...prev, servico]
                          : prev
                    );
                  }}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                    inCart
                      ? 'border-[#B81D4E] bg-[#FDF1F5] text-[#B81D4E]'
                      : 'border-[#EAE2DA] bg-white text-[#635652] hover:border-[#B81D4E] hover:text-[#1F1918]'
                  }`}
                >
                  {inCart ? (
                    <>
                      <Check className="h-3 w-3" aria-hidden="true" /> No carrinho
                    </>
                  ) : (
                    <>
                      <ShoppingCart className="h-3 w-3" aria-hidden="true" /> + Carrinho
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        );
      };

      return (
        <section key={bloco} className="dondoca-card-editorial space-y-3.5 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="dondoca-titulo text-xl font-bold text-[#1F1918]">Serviços</h2>
              <p className="text-[11px] font-medium text-[#635652]">
                {hasCategorias && orderedGroups.length > 0
                  ? 'Toque na categoria para expandir e adicione ao carrinho'
                  : 'Agende direto ou adicione serviços ao carrinho'}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {comboServices.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCartOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-full bg-[#B81D4E] px-2.5 py-1 text-[11px] font-bold text-white shadow-sm"
                >
                  <ShoppingCart className="h-3 w-3" aria-hidden="true" />
                  {comboServices.length}
                </button>
              )}
              {hasCategorias && orderedGroups.length > 1 && (
                <button
                  type="button"
                  onClick={toggleAllCategories}
                  className="rounded-full border border-[#EAE2DA] bg-[#FAF7F4] px-2.5 py-1 text-[11px] font-semibold text-[#635652] transition hover:border-[#C98A5B] hover:text-[#1F1918]"
                >
                  {allExpanded ? 'Recolher todas' : 'Expandir todas'}
                </button>
              )}
            </div>
          </div>

          {profile.servicos.length === 0 ? (
            <p className="text-xs text-[#635652]">Nenhum serviço cadastrado ainda.</p>
          ) : hasCategorias && orderedGroups.length > 0 ? (
            <div className="space-y-2.5">
              {orderedGroups.map((group) => {
                const isExpanded = Boolean(expandedCategories[group.nome]);
                const minPreco = Math.min(...group.items.map((s) => s.preco));
                const cartCountInGroup = group.items.filter(
                  (s) => s._id && comboServices.some((c) => c._id === s._id)
                ).length;

                return (
                  <div
                    key={group.nome}
                    className={`rounded-2xl border transition ${
                      isExpanded
                        ? 'border-[#C98A5B]/60 bg-white'
                        : 'border-[#EAE2DA] bg-[#FAF7F4] hover:border-[#C98A5B]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleCategory(group.nome)}
                      aria-expanded={isExpanded}
                      className="flex w-full items-center justify-between gap-2 px-3.5 py-3 text-left"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white text-[#B81D4E] shadow-sm">
                          {isExpanded ? (
                            <ChevronDown className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <ChevronRight className="h-4 w-4" aria-hidden="true" />
                          )}
                        </span>
                        <span className="truncate text-sm font-bold text-[#1F1918]">
                          {group.nome}
                        </span>
                        <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-[#635652]">
                          {group.items.length}
                        </span>
                        {cartCountInGroup > 0 && (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FDF1F5] px-2 py-0.5 text-[10px] font-bold text-[#B81D4E]">
                            <ShoppingCart className="h-2.5 w-2.5" aria-hidden="true" />
                            {cartCountInGroup}
                          </span>
                        )}
                      </div>
                      <span className="shrink-0 text-[11px] font-semibold text-[#635652]">
                        a partir de{' '}
                        <strong className="text-[#1F1918]">{formatCurrency(minPreco)}</strong>
                      </span>
                    </button>

                    {isExpanded && (
                      <div className="px-3 pb-3 pt-1">
                        <div className="space-y-2.5 border-l-2 border-[#B81D4E]/25 pl-3">
                          {group.items.map((servico, idx) => renderServicoCard(servico, idx))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2.5">
              {profile.servicos.map((servico, idx) => renderServicoCard(servico, idx))}
            </div>
          )}
        </section>
      );
    }

    if (bloco === 'portfolio') {
      if (!profile.portfolio || profile.portfolio.length === 0) return null;
      return (
        <section key={bloco} className="dondoca-card-editorial space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h2 className="dondoca-titulo text-xl font-bold text-[#1F1918]">Meus Trabalhos</h2>
            <span className="text-[11px] text-[#635652]">Toque para ampliar</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {profile.portfolio.map((photo, idx) => (
              <button
                key={photo._id || idx}
                type="button"
                onClick={() => setLightboxPhoto(photo)}
                className="group relative aspect-square overflow-hidden rounded-xl border border-[#EAE2DA] bg-[#FAF7F4]"
              >
                <img
                  src={photo.imagemUrl}
                  alt={photo.legenda || `Trabalho ${idx + 1} de ${profile.nomeFantasia}`}
                  loading="lazy"
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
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
          className="dondoca-card-editorial flex flex-wrap items-center justify-between gap-2 px-4 py-3.5"
        >
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F1918]">
            <CreditCard className="h-4 w-4 text-[#C98A5B]" aria-hidden="true" /> Formas de pagamento
          </span>
          <div className="flex gap-1.5">
            {cfg.formasPagamento.map((m) => (
              <span
                key={m}
                className="rounded-full bg-[#EBF7F0] px-2.5 py-0.5 text-[11px] font-semibold text-[#177245]"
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
          className="flex items-start gap-2.5 rounded-2xl border border-[#F5D0A9] bg-[#FEF6E7] p-4 text-xs text-[#92400E]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" aria-hidden="true" />
          <p className="leading-relaxed">{cfg.avisoImportante}</p>
        </section>
      );
    }

    if (bloco === 'horarios') {
      return (
        <section key={bloco} className="dondoca-card-editorial space-y-2.5 p-5">
          <h2 className="dondoca-titulo inline-flex items-center gap-2 text-xl font-bold text-[#1F1918]">
            <Calendar className="h-4 w-4 text-[#C98A5B]" aria-hidden="true" /> Horários
          </h2>
          <div className="divide-y divide-[#F4EEE8] text-xs">
            {DIAS_SEMANA.map(({ key, label }) => {
              const dia = profile.horariosFuncionamento?.[key];
              return (
                <div key={key} className="flex items-center justify-between py-2">
                  <span className="text-[#635652]">{label}</span>
                  {dia?.ativo ? (
                    <span className="font-semibold text-[#1F1918]">
                      {dia.inicio} às {dia.fim}
                    </span>
                  ) : (
                    <span className="text-[#9E918B]">Fechado</span>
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
    <main className="dondoca-landing min-h-screen pb-14">
      {/* Faixa promocional no topo */}
      {cfg.chamadaTopo.trim() && (
        <div className="bg-[#1F1918] px-4 py-2 text-center text-xs font-semibold text-[#F9A8C3]">
          {cfg.chamadaTopo}
        </div>
      )}

      {/* Cabeçalho boutique */}
      <header
        className={
          isMinimal
            ? 'border-b border-[#EAE2DA] bg-white px-4 pb-8 pt-6 text-[#1F1918]'
            : useCapa
              ? 'relative overflow-hidden px-4 pb-12 pt-6 text-white'
              : `bg-gradient-to-br ${tema.headerBg} px-4 pb-12 pt-6 text-white`
        }
      >
        {useCapa && profile.capaUrl && (
          <>
            <img
              src={profile.capaUrl}
              alt={`Capa de ${profile.nomeFantasia}`}
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-[#1F1918]/55" />
          </>
        )}

        <div className="relative mx-auto max-w-lg">
          {/* Barra superior: status aberta/fechada + compartilhar */}
          <div className="mb-4 flex items-center justify-between">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                abertaAgora
                  ? isMinimal
                    ? 'bg-[#EBF7F0] text-[#177245]'
                    : 'bg-emerald-500/25 text-white backdrop-blur-sm'
                  : isMinimal
                    ? 'bg-[#F4EEE8] text-[#635652]'
                    : 'bg-black/25 text-white/90 backdrop-blur-sm'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${abertaAgora ? 'bg-emerald-400' : 'bg-amber-300'}`}
              />
              {abertaAgora ? 'Aberta agora' : 'Agenda online 24h'}
            </span>

            <div className="flex items-center gap-1.5">
              <ThemeToggleButton variant={isMinimal ? 'default' : 'overlay'} />
              <button
                type="button"
                onClick={handleSharePage}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                  isMinimal
                    ? 'border border-[#EAE2DA] bg-[#FAF7F4] text-[#1F1918]'
                    : 'bg-white/20 text-white backdrop-blur-sm hover:bg-white/30'
                }`}
              >
                {copiedShare ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" /> Copiado
                  </>
                ) : (
                  <>
                    <Share2 className="h-3.5 w-3.5" aria-hidden="true" /> Compartilhar
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="text-center">
            <div
              className={`mx-auto flex h-24 w-24 items-center justify-center overflow-hidden border-4 text-2xl font-bold shadow-md ${avatarRadius} ${
                isMinimal
                  ? 'border-[#EAE2DA] bg-[#FAF7F4] text-[#1F1918]'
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

            <h1 className="dondoca-titulo mt-3 inline-flex items-center justify-center gap-1.5 text-3xl font-bold">
              {profile.nomeFantasia}
              {profile.seloVerificado && <BadgeCheck className="h-5 w-5" aria-label="Verificada" />}
            </h1>

            <p
              className={`mt-1 inline-flex flex-wrap items-center justify-center gap-1.5 text-xs ${
                isMinimal ? 'text-[#635652]' : 'text-white/90'
              }`}
            >
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              {profile.bairro}
              {profile.rua ? ` • ${profile.rua}` : ''}
              {profile.categoria && CATEGORIAS_CATALOGO[profile.categoria]
                ? ` • ${CATEGORIAS_CATALOGO[profile.categoria].label}`
                : ''}
            </p>
            {profile.modalidadeAtendimento && profile.modalidadeAtendimento !== 'espaco_proprio' && (
              <p
                className={`mt-1 text-[11px] font-semibold ${
                  isMinimal ? 'text-[#B81D4E]' : 'text-white/95'
                }`}
              >
                {profile.modalidadeAtendimento === 'domicilio'
                  ? 'Atendimento a domicílio'
                  : 'Atendimento no espaço ou a domicílio'}
                {profile.taxaDeslocamento && profile.taxaDeslocamento > 0
                  ? ` (taxa ${formatCurrency(profile.taxaDeslocamento)})`
                  : ''}
              </p>
            )}

            {profile.bio && (
              <p
                className={`mx-auto mt-3 max-w-sm text-sm leading-relaxed ${
                  isMinimal ? 'text-[#635652]' : 'text-white/95'
                }`}
              >
                {profile.bio}
              </p>
            )}

            {(instagramHandle || profile.whatsappPublico) && (
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                {profile.whatsappPublico && (
                  <a
                    href={`https://wa.me/${profile.whatsappPublico}?text=${encodeURIComponent(
                      `Oi ${profile.nomeFantasia}! Vim pela sua página de agendamento.`
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#177245] px-4 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-[#125a36]"
                  >
                    <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" /> WhatsApp
                  </a>
                )}
                {instagramHandle && (
                  <a
                    href={`https://instagram.com/${instagramHandle}`}
                    target="_blank"
                    rel="noreferrer"
                    className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold ${
                      isMinimal
                        ? 'border border-[#EAE2DA] bg-[#FAF7F4] text-[#1F1918]'
                        : 'bg-white/20 text-white backdrop-blur-sm hover:bg-white/30'
                    }`}
                  >
                    <Instagram className="h-3.5 w-3.5" aria-hidden="true" /> @{instagramHandle}
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Blocos dinâmicos */}
      <div className={`mx-auto max-w-lg space-y-4 px-4 ${isMinimal ? 'mt-5' : '-mt-6 relative'}`}>
        {cfg.ordemBlocos.map((bloco) => renderBlock(bloco))}

        {/* Prova social — Avaliações reais de clientes */}
        {profile.totalAvaliacoes > 0 && (
          <section className="dondoca-card-editorial space-y-3 p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="dondoca-titulo text-base font-bold text-[#1F1918]">
                Avaliações de clientes
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF6E7] px-2.5 py-1 text-xs font-bold text-[#B45309]">
                <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" aria-hidden="true" />
                {profile.notaMedia.toFixed(1)} ({profile.totalAvaliacoes})
              </span>
            </div>
            {profile.avaliacoesRecentes && profile.avaliacoesRecentes.length > 0 && (
              <div className="space-y-2.5">
                {profile.avaliacoesRecentes.map((av) => (
                  <article
                    key={av._id}
                    className="rounded-xl border border-[#F1EAE3] bg-[#FAF7F4] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-[#1F1918]">{av.clienteNome}</strong>
                      <span className="inline-flex items-center gap-0.5 text-[#F59E0B]">
                        {Array.from({ length: av.nota }).map((_, idx) => (
                          <Star key={idx} className="h-3 w-3 fill-current" aria-hidden="true" />
                        ))}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#8E817C]">{av.servicoNome}</p>
                    {av.comentario && (
                      <p className="mt-1 text-xs text-[#4A3F3D]">“{av.comentario}”</p>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        <footer className="space-y-1.5 pt-3 text-center text-[11px] text-[#8E817C]">
          <p>
            Agenda inteligente por <strong className="text-[#1F1918]">Dondocca</strong>
          </p>
          <p>
            <Link to="/cliente" className="font-semibold text-[#B81D4E] hover:underline">
              Já agendou aqui? Ver meus horários
            </Link>
          </p>
        </footer>
      </div>

      {/* Carrinho flutuante (quando cliente adicionou 1+ serviços) */}
      {comboServices.length > 0 && !selectedService && (
        <div className="fixed bottom-4 left-1/2 z-40 w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 space-y-2">
          {cartOpen && (
            <div className="rounded-2xl border border-[#EAE2DA] bg-white p-4 shadow-2xl">
              <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-[#F4EEE8] pb-2">
                <p className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1F1918]">
                  <ShoppingCart className="h-4 w-4 text-[#B81D4E]" aria-hidden="true" />
                  Seu carrinho ({comboServices.length})
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setComboServices([]);
                      setCartOpen(false);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 hover:underline"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" /> Limpar
                  </button>
                  <button
                    type="button"
                    onClick={() => setCartOpen(false)}
                    aria-label="Fechar carrinho"
                    className="rounded-lg p-1 text-[#635652] hover:bg-[#FAF7F4]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="max-h-52 space-y-2 overflow-y-auto pr-0.5">
                {comboServices.map((item) => (
                  <div
                    key={item._id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#F1EAE3] bg-[#FAF7F4] px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#1F1918]">{item.nome}</p>
                      <p className="text-[11px] text-[#635652]">
                        {formatDuration(item.duracaoMin)} •{' '}
                        <strong className="text-[#1F1918]">{formatCurrency(item.preco)}</strong>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setComboServices((prev) => {
                          const next = prev.filter((c) => c._id !== item._id);
                          if (next.length === 0) setCartOpen(false);
                          return next;
                        });
                      }}
                      aria-label={`Remover ${item.nome} do carrinho`}
                      className="shrink-0 rounded-lg p-1.5 text-[#635652] hover:bg-red-50 hover:text-red-600"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-[#B81D4E]/30 bg-[#1F1918] p-3.5 text-white shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setCartOpen((prev) => !prev)}
                className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
              >
                <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#B81D4E]/25 text-[#F9A8C3]">
                  <ShoppingCart className="h-5 w-5" aria-hidden="true" />
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#B81D4E] px-1 text-[10px] font-bold text-white">
                    {comboServices.length}
                  </span>
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#F9A8C3]">
                    Carrinho •{' '}
                    {formatDuration(
                      Math.min(
                        480,
                        comboServices.reduce((acc, s) => acc + s.duracaoMin, 0)
                      )
                    )}{' '}
                    • {cartOpen ? 'Ocultar itens' : 'Ver itens'}
                  </p>
                  <p className="truncate text-sm font-bold">
                    {formatCurrency(comboServices.reduce((acc, s) => acc + s.preco, 0))}
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  const combined: Servico = {
                    _id: comboServices.map((s) => s._id).join(','),
                    nome: comboServices.map((s) => s.nome).join(' + '),
                    duracaoMin: Math.min(
                      480,
                      comboServices.reduce((acc, s) => acc + s.duracaoMin, 0)
                    ),
                    preco: comboServices.reduce((acc, s) => acc + s.preco, 0),
                    sinalPixValor: comboServices.reduce((acc, s) => acc + (s.sinalPixValor || 0), 0),
                    ativo: true,
                    ordem: 0
                  };
                  setSelectedServiceIds(comboServices.map((s) => String(s._id)));
                  setSelectedService(combined);
                  setCartOpen(false);
                  setBookingError('');
                }}
                className="shrink-0 rounded-xl bg-[#B81D4E] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#99173F]"
              >
                Escolher horário →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox do Portfólio */}
      {lightboxPhoto && (
        <div
          onClick={() => setLightboxPhoto(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1918]/90 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-md overflow-hidden rounded-2xl bg-[#1F1918]"
          >
            <button
              type="button"
              onClick={() => setLightboxPhoto(null)}
              className="absolute right-2.5 top-2.5 rounded-full bg-black/60 p-1.5 text-white"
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
              <p className="px-4 py-3 text-center text-xs text-[#EAE2DA]">
                {lightboxPhoto.legenda}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Modal de Agendamento sem login */}
      {selectedService && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-modal-agendar"
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#1F1918]/55 p-0 sm:items-center sm:p-4"
        >
          <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-[#EAE2DA] bg-white p-5 shadow-2xl sm:rounded-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#C98A5B]">
                  Agendar horário
                </p>
                <h3
                  id="titulo-modal-agendar"
                  className="dondoca-titulo text-xl font-bold text-[#1F1918]"
                >
                  {selectedService.nome}
                </h3>
                <p className="text-xs text-[#635652]">
                  {formatDuration(selectedService.duracaoMin)} •{' '}
                  <strong className="text-[#1F1918]">{formatCurrency(selectedService.preco)}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedService(null)}
                className="rounded-lg p-1.5 text-[#635652] hover:bg-[#FAF7F4]"
                aria-label="Fechar"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleBookingSubmit} className="mt-4 space-y-4">
              {bookingError && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
                >
                  {bookingError}
                </div>
              )}

              {profile.equipe && profile.equipe.length > 1 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#1F1918]">
                    Com quem você quer agendar?
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedMembroId('qualquer')}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                        selectedMembroId === 'qualquer'
                          ? 'border-[#B81D4E] bg-[#FDF1F5] text-[#B81D4E]'
                          : 'border-[#EAE2DA] bg-[#FAF7F4] text-[#1F1918] hover:border-[#C98A5B]'
                      }`}
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-[10px] font-bold text-[#B81D4E]">
                        ★
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate">Tanto faz</span>
                        <span className="block text-[10px] font-normal text-[#635652]">
                          Primeira livre
                        </span>
                      </span>
                    </button>
                    {profile.equipe.map((m) => {
                      const memberId = m._id || 'owner';
                      const active = selectedMembroId === memberId;
                      return (
                        <button
                          key={memberId}
                          type="button"
                          onClick={() => setSelectedMembroId(memberId)}
                          className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                            active
                              ? 'border-[#B81D4E] bg-[#FDF1F5] text-[#B81D4E]'
                              : 'border-[#EAE2DA] bg-[#FAF7F4] text-[#1F1918] hover:border-[#C98A5B]'
                          }`}
                        >
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-[10px] font-bold text-[#1F1918]">
                            {m.nome.trim().slice(0, 2).toUpperCase()}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate">{m.nome}</span>
                            {m.cargo && (
                              <span className="block truncate text-[10px] font-normal text-[#635652]">
                                {m.cargo}
                              </span>
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#1F1918]">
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
                        className={`flex min-w-[66px] flex-col items-center rounded-xl border px-2.5 py-2 text-xs transition ${
                          active
                            ? 'border-[#1F1918] bg-[#1F1918] text-white'
                            : 'border-[#EAE2DA] bg-[#FAF7F4] text-[#1F1918]'
                        }`}
                      >
                        <span className="capitalize opacity-75">{d.weekLabel}</span>
                        <span className="font-bold">{d.dayNum}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#1F1918]">
                  2. Horários disponíveis
                </label>
                {loadingSlots ? (
                  <div className="grid grid-cols-3 gap-2 animate-pulse sm:grid-cols-4">
                    {[1, 2, 3, 4].map((n) => (
                      <div key={n} className="h-9 rounded-xl bg-[#EAE2DA]" />
                    ))}
                  </div>
                ) : slots.length === 0 ? (
                  <p className="rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] p-3 text-xs text-[#635652]">
                    Nenhum horário livre nesta data. Tente outro dia acima.
                  </p>
                ) : (
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {slots.map((slot) => {
                      const active = slot.hora === selectedHora;
                      return (
                        <button
                          key={slot.hora}
                          type="button"
                          onClick={() => setSelectedHora(slot.hora)}
                          className={`rounded-lg border py-2 text-xs font-semibold transition ${
                            active
                              ? 'border-[#1F1918] bg-[#1F1918] text-white'
                              : 'border-[#EAE2DA] bg-white text-[#1F1918] hover:bg-[#FAF7F4]'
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
                <div className="space-y-3 border-t border-[#EAE2DA] pt-3.5">
                  <p className="text-xs font-bold text-[#1F1918]">
                    {isClientLoggedIn ? '3. Confirme seus dados' : '3. Seus dados e senha de acesso'}
                  </p>
                  <input
                    type="text"
                    required
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    placeholder="Seu nome"
                    className="w-full rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2.5 text-sm text-[#1F1918] focus:border-[#B81D4E] focus:bg-white focus:outline-none"
                  />
                  <input
                    type="tel"
                    required
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(formatPhoneBR(e.target.value))}
                    placeholder="(91) 99999-9999"
                    className="w-full rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2.5 text-sm text-[#1F1918] focus:border-[#B81D4E] focus:bg-white focus:outline-none"
                  />

                  {!isClientLoggedIn && (
                    <div className="space-y-1.5 rounded-xl border border-[#B81D4E]/20 bg-[#FFF7F9] p-3">
                      <label
                        htmlFor="pin-agendamento"
                        className="block text-xs font-bold text-[#1F1918]"
                      >
                        Escolha sua senha de 4 números (PIN)
                      </label>
                      <input
                        id="pin-agendamento"
                        type="password"
                        inputMode="numeric"
                        pattern="[0-9]{4}"
                        maxLength={4}
                        required
                        value={pin}
                        onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder="Ex: 1234"
                        className="w-full rounded-lg border border-[#EAE2DA] bg-white px-3 py-2 text-center text-base font-bold tracking-[0.5em] text-[#1F1918] focus:border-[#B81D4E] focus:outline-none"
                      />
                      <p className="text-[11px] leading-snug text-[#635652]">
                        Você vai usar seu WhatsApp e essa senha na área <strong>Meus Horários</strong>{' '}
                        para acompanhar ou cancelar seus agendamentos. Se já tiver conta, sua senha
                        antiga continua valendo.
                      </p>
                    </div>
                  )}

                  {/* Escolha de modalidade (RF43) */}
                  {profile.modalidadeAtendimento === 'ambos' && (
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          { id: 'espaco_proprio', label: 'No espaço' },
                          { id: 'domicilio', label: 'Em domicílio' }
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setModalidadeEscolhida(opt.id)}
                          className={`rounded-lg border py-2 text-xs font-semibold ${
                            modalidadeEscolhida === opt.id
                              ? 'border-[#1F1918] bg-[#1F1918] text-white'
                              : 'border-[#EAE2DA] bg-[#FAF7F4] text-[#635652]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  )}

                  {modalidadeEscolhida === 'domicilio' && (
                    <input
                      type="text"
                      required
                      value={enderecoDomicilio}
                      onChange={(e) => setEnderecoDomicilio(e.target.value)}
                      placeholder="Endereço completo para atendimento em domicílio"
                      className="w-full rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2.5 text-sm text-[#1F1918]"
                    />
                  )}

                  {/* Perguntas de pré-triagem (RF44) */}
                  {(profile.perguntasPreTriagem || []).map((pergunta) => (
                    <div key={pergunta} className="space-y-1">
                      <label className="block text-[11px] font-semibold text-[#635652]">
                        {pergunta}
                      </label>
                      <input
                        type="text"
                        maxLength={300}
                        value={respostasTriagem[pergunta] || ''}
                        onChange={(e) =>
                          setRespostasTriagem((prev) => ({ ...prev, [pergunta]: e.target.value }))
                        }
                        placeholder="Sua resposta..."
                        className="w-full rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2 text-xs text-[#1F1918]"
                      />
                    </div>
                  ))}

                  {(selectedService.sinalPixValor ?? 0) > 0 && profile.temChavePix && (
                      <div className="rounded-xl border border-[#CBEAD7] bg-[#EBF7F0] p-3 text-xs text-[#177245]">
                        Este serviço solicita <strong>sinal via Pix de {formatCurrency(selectedService.sinalPixValor || 0)}</strong>{' '}
                        direto para {profile.nomeFantasia} na próxima tela.
                      </div>
                    )}

                  <label className="flex items-start gap-2 text-[11px] text-[#635652]">
                    <input
                      type="checkbox"
                      checked={consentimentoLGPD}
                      onChange={(e) => setConsentimentoLGPD(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-[#B81D4E]"
                    />
                    <span>
                      Autorizo o uso do meu nome e WhatsApp para confirmação e lembretes deste
                      agendamento com {profile.nomeFantasia} (LGPD).
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={submitting}
                    className={`w-full rounded-md py-3 text-sm font-semibold shadow-sm transition disabled:opacity-60 ${tema.button}`}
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
