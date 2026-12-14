import {
  AlertTriangle,
  Ban,
  Bell,
  CalendarDays,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Headphones,
  HelpCircle,
  LayoutGrid,
  LogOut,
  MessageCircle,
  Plus,
  QrCode,
  Settings,
  Share2,
  Sparkles,
  Star,
  Users,
  Wallet
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  addClienteNota,
  ApiError,
  BloqueioItem,
  CaixaResumo,
  clearToken,
  ClienteItem,
  confirmSinalPixBooking,
  createBloqueio,
  deleteBloqueio,
  exportClientesLGPD,
  fetchBloqueios,
  fetchCaixaHoje,
  fetchClientes,
  fetchMyProfile,
  fetchProBookings,
  fetchProReviews,
  fetchProSystemMeta,
  getCachedProProfile,
  getToken,
  ProBookingItem,
  ProReviewItem,
  ProSystemMeta,
  rescheduleProBooking,
  saveCachedProProfile,
  updateProBookingStatus
} from '../../lib/api';
import { Profissional } from '../../types/profile';
import { GuidedTour, TourStep } from '../../components/GuidedTour';
import { ThemeToggleButton } from '../../components/ThemeToggleButton';
import { getSupportWhatsappUrl } from '../../lib/support';
import '../landing/landing.css';
import { AssinaturaBanner } from './AssinaturaBanner';
import { BloqueiosView } from './BloqueiosView';
import { CaixaDoDiaCard } from './CaixaDoDiaCard';
import { CardAvaliacaoStatusModal } from './CardAvaliacaoStatusModal';
import { CarteiraClientesView } from './CarteiraClientesView';
import {
  CentralNotificacoesModal,
  getPainelNotificationCount
} from './CentralNotificacoesModal';
import { DetalhesView } from './DetalhesView';
import { EquipeManagerCard } from '../../components/EquipeManagerCard';
import { IndiqueGanheCard } from './IndiqueGanheCard';
import { ModalEncaixeManual } from './ModalEncaixeManual';

type AbaPainel = 'hoje' | 'detalhes' | 'clientes' | 'bloqueios';

function getBelemYMD(offsetDays = 0): string {
  const target = new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Belem',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(target);
}

function getSaudacaoBelem(): string {
  const hourStr = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Belem',
    hour: '2-digit',
    hour12: false
  }).format(new Date());
  const hour = Number(hourStr);
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

function formatTimeBelem(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Belem',
    hour: '2-digit',
    minute: '2-digit'
  }).format(new Date(iso));
}

function formatarReais(val: number): string {
  return val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function PainelSkeleton() {
  return (
    <div className="dondoca-landing min-h-screen px-4 py-6">
      <div className="mx-auto max-w-5xl animate-pulse space-y-5">
        <div className="h-14 rounded-2xl bg-[#EAE2DA]" />
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div className="h-44 rounded-2xl bg-[#EAE2DA]" />
            <div className="h-28 rounded-2xl bg-[#EAE2DA]" />
          </div>
          <div className="space-y-3 lg:col-span-7">
            <div className="h-12 rounded-2xl bg-[#EAE2DA]" />
            <div className="h-28 rounded-2xl bg-[#EAE2DA]" />
            <div className="h-28 rounded-2xl bg-[#EAE2DA]" />
          </div>
        </div>
      </div>
    </div>
  );
}

const PAINEL_TOUR_STEPS: TourStep[] = [
  {
    target: '[data-tour="painel-link"]',
    title: '1. Seu link de agendamento',
    description:
      'Copie seu link aqui e coloque na bio do Instagram e nos Status do WhatsApp. Suas clientes escolhem o horário sozinhas!'
  },
  {
    target: '[data-tour="painel-zap"]',
    title: '2. Conecte seu WhatsApp',
    description:
      'Toque em "Meu Zap" para escanear o QR Code e enviar confirmações e lembretes 2h antes direto do seu próprio número.'
  },
  {
    target: '[data-tour="painel-caixa"]',
    title: '3. Caixa do Dia em tempo real',
    description:
      'Ao concluir cada atendimento, marque Pix, dinheiro ou cartão em 1 toque e acompanhe quanto já entrou no dia.'
  },
  {
    target: '[data-tour="painel-encaixe"]',
    title: '4. Encaixe Manual rápido',
    description:
      'Cliente pediu horário pelo WhatsApp ou no balcão? Use o botão "+ Encaixe" para lançar na fila em segundos.'
  },
  {
    target: '[data-tour="painel-crescimento"]',
    title: '5. Página de Vendas & Kit QR Code',
    description:
      'Personalize suas fotos, capa e cores em "Melhorar página" e baixe sua placa de QR Code pro espelho e cartão pros Status.'
  }
];

export function PainelPage() {
  const navigate = useNavigate();
  const [aba, setAba] = useState<AbaPainel>('hoje');
  const [pro, setPro] = useState<Profissional | null>(() => getCachedProProfile());
  const [loading, setLoading] = useState(() => !getCachedProProfile());
  const [tourOpen, setTourOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const ontemYMD = useMemo(() => getBelemYMD(-1), []);
  const hojeYMD = useMemo(() => getBelemYMD(0), []);
  const amanhaYMD = useMemo(() => getBelemYMD(1), []);

  const [selectedDate, setSelectedDate] = useState(hojeYMD);
  const [filtroMembroId, setFiltroMembroId] = useState<string>('todas');
  const [bookings, setBookings] = useState<ProBookingItem[]>([]);
  const [caixa, setCaixa] = useState<CaixaResumo | null>(null);
  const [concludingId, setConcludingId] = useState<string | null>(null);
  const [reschedulingId, setReschedulingId] = useState<string | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState(hojeYMD);
  const [rescheduleHora, setRescheduleHora] = useState('14:00');
  const [reviews, setReviews] = useState<ProReviewItem[]>([]);
  const [selectedReviewCard, setSelectedReviewCard] = useState<ProReviewItem | null>(null);
  const [sysMeta, setSysMeta] = useState<ProSystemMeta | null>(null);

  useEffect(() => {
    if (!pro) return;
    fetchProReviews()
      .then(({ avaliacoes }) => setReviews(avaliacoes))
      .catch(() => undefined);
    fetchProSystemMeta()
      .then((meta) => setSysMeta(meta))
      .catch(() => undefined);
  }, [pro?._id]);
  const [showEncaixeModal, setShowEncaixeModal] = useState(false);

  const [clientes, setClientes] = useState<ClienteItem[]>([]);
  const [searchCliente, setSearchCliente] = useState('');
  const [bloqueios, setBloqueios] = useState<BloqueioItem[]>([]);

  const [toast, setToast] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  }

  const loadDayData = useCallback(async (dateYMD: string) => {
    const [bRes, cRes] = await Promise.all([fetchProBookings(dateYMD), fetchCaixaHoje(dateYMD)]);
    setBookings(bRes.agendamentos);
    setCaixa(cRes.caixa);
  }, []);

  const loadClientes = useCallback(async (q?: string) => {
    const res = await fetchClientes(q);
    setClientes(res.clientes);
  }, []);

  const loadBloqueios = useCallback(async () => {
    const res = await fetchBloqueios();
    setBloqueios(res.bloqueios);
  }, []);

  // Boot inicial em paralelo (payload lite) — libera o painel sem esperar dados secundários
  useEffect(() => {
    if (!getToken()) {
      navigate('/entrar');
      return;
    }

    let active = true;
    Promise.all([fetchMyProfile(true), loadDayData(hojeYMD)])
      .then(([{ profissional }]) => {
        if (!active) return;
        setPro(profissional);
        saveCachedProProfile(profissional);
        // Carrega clientes e bloqueios em background sem travar o Skeleton
        void Promise.all([loadClientes(), loadBloqueios()]).catch(() => undefined);
      })
      .catch(() => {
        if (!active) return;
        clearToken();
        navigate('/entrar');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [navigate, hojeYMD, loadDayData, loadClientes, loadBloqueios]);

  const prevDateRef = useRef(hojeYMD);

  // Recarrega apenas fila + caixa ao trocar a data (Ontem / Hoje / Amanhã)
  useEffect(() => {
    if (!pro || selectedDate === prevDateRef.current) return;
    prevDateRef.current = selectedDate;
    void loadDayData(selectedDate).catch(() => undefined);
  }, [pro, selectedDate, loadDayData]);

  async function handleStatusChange(
    id: string,
    status: 'confirmado' | 'concluido' | 'cancelado' | 'falta',
    metodo?: 'pix' | 'dinheiro' | 'cartao'
  ) {
    setErrorMsg('');
    try {
      await updateProBookingStatus(id, {
        status,
        ...(status === 'concluido' ? { pagamento: { metodo: metodo || 'pix' } } : {})
      });
      setConcludingId(null);
      await Promise.all([loadDayData(selectedDate), loadClientes(searchCliente)]);
      const labels = {
        confirmado: 'Horário confirmado!',
        concluido: 'Atendimento concluído e lançado no Caixa do Dia!',
        falta: 'Falta registrada na ficha da cliente.',
        cancelado: 'Agendamento cancelado e horário liberado.'
      };
      showToast(labels[status]);
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Erro ao atualizar atendimento.');
    }
  }

  async function handleExportLGPD() {
    try {
      const data = await exportClientesLGPD();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `carteira-${pro?.slug || 'dondocca'}-lgpd.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Carteira LGPD exportada com sucesso!');
    } catch {
      setErrorMsg('Não foi possível exportar sua carteira agora.');
    }
  }

  const proximaCliente = useMemo(() => {
    const agora = Date.now();
    return bookings.find(
      (b) =>
        ['pendente', 'confirmado'].includes(b.status) &&
        new Date(b.dataHora).getTime() >= agora - 30 * 60 * 1000
    );
  }, [bookings]);

  const diasRestantesTrial = useMemo(() => {
    if (!pro?.trialTerminaEm || pro.statusAssinatura !== 'trial') return null;
    const diff = new Date(pro.trialTerminaEm).getTime() - Date.now();
    return Math.max(0, Math.ceil(diff / (24 * 60 * 60 * 1000)));
  }, [pro]);

  if (loading || !pro) {
    return <PainelSkeleton />;
  }

  const primeiroNome = pro.nome.split(' ')[0] || pro.nomeFantasia;
  const publicUrl = `${window.location.origin}/m/${pro.slug}`;
  const shareWhatsappUrl = `https://wa.me/?text=${encodeURIComponent(
    `Oi! Já abri minha agenda da semana no Dondocca. Escolha seu horário direto pelo meu link (sem baixar app): ${publicUrl}`
  )}`;

  return (
    <div className="dondoca-landing min-h-screen pb-24 lg:pb-12">
      {/* Topo responsivo */}
      <header className="sticky top-0 z-30 border-b border-[#EAE2DA] bg-white/95 backdrop-blur">
        <div className="mx-auto max-w-5xl px-3 py-2.5 sm:px-6 sm:py-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#B81D4E] text-xs font-bold text-white">
                D
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h1 className="dondoca-titulo truncate text-base font-bold text-[#1F1918] sm:text-lg">
                    {getSaudacaoBelem()}, {primeiroNome}
                  </h1>
                  {diasRestantesTrial !== null && (
                    <span className="hidden shrink-0 rounded-full bg-[#FDF1F5] px-2.5 py-0.5 text-[11px] font-semibold text-[#B81D4E] sm:inline-block">
                      Trial: {diasRestantesTrial}d grátis
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Navegação desktop integrada no topo */}
            <nav aria-label="Seções do painel" className="hidden items-center gap-1 lg:flex">
              {(
                [
                  { id: 'hoje', label: 'Hoje', icon: CalendarDays },
                  { id: 'detalhes', label: 'Detalhes', icon: LayoutGrid },
                  { id: 'clientes', label: 'Clientes', icon: Users },
                  { id: 'bloqueios', label: 'Bloqueios', icon: Ban }
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setAba(id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                    aba === id
                      ? 'bg-[#1F1918] text-white'
                      : 'text-[#635652] hover:bg-[#FAF7F4] hover:text-[#1F1918]'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" /> {label}
                </button>
              ))}
            </nav>

            <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
              {(() => {
                const notifCount = getPainelNotificationCount(pro, sysMeta);
                return (
                  <button
                    type="button"
                    onClick={() => setNotifOpen(true)}
                    aria-label="Abrir notificações e avisos"
                    title="Notificações e avisos"
                    className="relative inline-flex items-center gap-1 rounded-lg border border-[#EAE2DA] bg-white p-1.5 text-xs font-semibold text-[#1F1918] hover:bg-[#FAF7F4] sm:px-2.5 sm:py-2"
                  >
                    <Bell className="h-4 w-4 text-[#B81D4E]" aria-hidden="true" />
                    <span className="hidden md:inline">Avisos</span>
                    {notifCount > 0 && (
                      <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#B81D4E] px-1 text-[10px] font-bold text-white shadow-sm">
                        {notifCount}
                      </span>
                    )}
                  </button>
                );
              })()}
              <Link
                to="/painel/whatsapp"
                data-tour="painel-zap"
                aria-label="Conectar meu WhatsApp"
                title="Meu WhatsApp (lembretes automáticos)"
                className="inline-flex items-center gap-1 rounded-lg border border-[#EAE2DA] bg-white p-1.5 text-xs font-semibold text-[#1F1918] hover:bg-[#FAF7F4] sm:px-2.5 sm:py-2"
              >
                <MessageCircle className="h-4 w-4 text-[#177245]" aria-hidden="true" />
                <span className="hidden sm:inline">Meu Zap</span>
              </Link>
              <ThemeToggleButton />
              <button
                type="button"
                onClick={() => setTourOpen(true)}
                aria-label="Abrir tour guiado"
                title="Tour guiado"
                className="inline-flex items-center gap-1 rounded-lg border border-[#EAE2DA] bg-white p-1.5 text-xs font-semibold text-[#635652] hover:bg-[#FAF7F4] hover:text-[#1F1918] sm:px-2.5 sm:py-2"
              >
                <HelpCircle className="h-4 w-4" aria-hidden="true" />
                <span className="hidden md:inline">Tour</span>
              </button>
              <a
                href={getSupportWhatsappUrl('duvida_pro', pro.whatsapp)}
                target="_blank"
                rel="noreferrer"
                aria-label="Falar com o Suporte no WhatsApp"
                title="Suporte Dondocca"
                className="inline-flex items-center gap-1 rounded-lg border border-[#CBEAD7] bg-[#EBF7F0] p-1.5 text-xs font-semibold text-[#177245] hover:bg-[#D7F0E1] sm:px-2.5 sm:py-2"
              >
                <Headphones className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Suporte</span>
              </a>
              <Link
                to="/onboarding"
                aria-label="Configurar serviços e horários"
                title="Serviços e horários"
                className="rounded-lg border border-[#EAE2DA] p-1.5 text-[#635652] hover:bg-[#FAF7F4] hover:text-[#1F1918] sm:p-2"
              >
                <Settings className="h-4 w-4" />
              </Link>
              <button
                type="button"
                onClick={() => {
                  clearToken();
                  navigate('/entrar');
                }}
                aria-label="Sair da conta"
                title="Sair"
                className="rounded-lg border border-[#EAE2DA] p-1.5 text-[#635652] hover:bg-[#FAF7F4] hover:text-[#1F1918] sm:p-2"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Linha dedicada para o link público da profissional: sempre visível e sem sobreposição */}
          <div
            data-tour="painel-link"
            className="mt-2 flex items-center justify-between gap-2 border-t border-[#EAE2DA]/60 pt-2 text-xs text-[#635652] sm:mt-1.5 sm:justify-start sm:gap-4 sm:border-t-0 sm:pt-0 sm:pl-9"
          >
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(publicUrl);
                localStorage.setItem('dondocca_divulgou_link', '1');
                showToast('Link da sua página copiado!');
              }}
              className="inline-flex min-w-0 items-center gap-1 font-semibold text-[#B81D4E] hover:underline"
            >
              <Copy className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate">/m/{pro.slug}</span>
            </button>
            <Link
              to={`/m/${pro.slug}`}
              target="_blank"
              className="inline-flex shrink-0 items-center gap-1 font-medium hover:text-[#1F1918]"
            >
              <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" /> Ver página
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-5 px-4 pt-5 sm:px-6">
        {(() => {
          const agora = Date.now();
          const diasTrial = pro.trialTerminaEm
            ? Math.max(0, Math.ceil((new Date(pro.trialTerminaEm).getTime() - agora) / 86400000))
            : null;
          const diasPro = pro.assinaturaValidaAte
            ? Math.max(0, Math.ceil((new Date(pro.assinaturaValidaAte).getTime() - agora) / 86400000))
            : null;
          const returningFromCheckout =
            typeof window !== 'undefined' && window.location.search.includes('pagamento=');
          const isBillingUrgent =
            returningFromCheckout ||
            pro.statusAssinatura === 'suspenso' ||
            (pro.statusAssinatura === 'trial' && diasTrial !== null && diasTrial <= 2) ||
            ((pro.statusAssinatura === 'pro' || pro.statusAssinatura === 'pro_plus') &&
              diasPro !== null &&
              diasPro <= 2);

          if (!isBillingUrgent) return null;

          return (
            <AssinaturaBanner
              onStatusUpdated={() => {
                fetchMyProfile()
                  .then(({ profissional }) => setPro(profissional))
                  .catch(() => undefined);
              }}
            />
          );
        })()}

        {/* Toast de feedback */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-2 rounded-xl border border-[#CBEAD7] bg-[#EBF7F0] px-4 py-2.5 text-xs font-semibold text-[#177245]"
          >
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            {toast}
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700"
          >
            {errorMsg}
          </div>
        )}

        {/* ABA HOJE (2 colunas no desktop, empilhado no celular) */}
        {aba === 'hoje' && (
          <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
            {/* Coluna Esquerda: Caixa + Próxima Cliente + Ferramentas de Venda */}
            <div className="space-y-4 lg:col-span-5">
              <div data-tour="painel-caixa">
                <CaixaDoDiaCard caixa={caixa} />
              </div>

              {/* Card Próxima Cliente */}
              {proximaCliente && (
                <section className="dondoca-card-editorial border-[#E8C5D1] p-4">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-[#B81D4E]">
                    <span className="inline-flex items-center gap-1 uppercase tracking-wide">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" /> Próxima cliente
                    </span>
                    <span className="rounded-full bg-[#FDF1F5] px-2 py-0.5">
                      {formatTimeBelem(proximaCliente.dataHora)}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-[#1F1918]">
                        {proximaCliente.clienteId?.nome || 'Cliente'}
                      </p>
                      <p className="text-xs text-[#635652]">
                        {proximaCliente.servicoSnapshot.nome} •{' '}
                        {formatarReais(proximaCliente.servicoSnapshot.preco)}
                      </p>
                    </div>
                    {proximaCliente.clienteId?.whatsapp && (
                      <a
                        href={`https://wa.me/${proximaCliente.clienteId.whatsapp}?text=${encodeURIComponent(
                          `Oi ${proximaCliente.clienteId.nome}! Aqui é a ${pro.nomeFantasia}, te espero às ${formatTimeBelem(
                            proximaCliente.dataHora
                          )}!`
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-[#EBF7F0] px-3 py-2 text-xs font-semibold text-[#177245] hover:bg-[#D7F0E1]"
                      >
                        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" /> Chamar
                      </a>
                    )}
                  </div>
                </section>
              )}

              {/* Atalhos de crescimento */}
              <div data-tour="painel-crescimento" className="grid grid-cols-2 gap-3">
                <Link
                  to="/painel/pagina"
                  className="dondoca-card-editorial flex flex-col justify-between gap-2 p-4 transition hover:border-[#B81D4E]"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FDF1F5] text-[#B81D4E]">
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-[#1F1918]">Melhorar página</p>
                    <p className="text-[11px] text-[#635652]">Fotos, capa e blocos</p>
                  </div>
                </Link>

                <Link
                  to="/painel/divulgar"
                  className="dondoca-card-editorial flex flex-col justify-between gap-2 p-4 transition hover:border-[#1F1918]"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F4EEE8] text-[#1F1918]">
                    <QrCode className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-[#1F1918]">QR & Cartão</p>
                    <p className="text-[11px] text-[#635652]">Espelho e Status</p>
                  </div>
                </Link>
              </div>

              {sysMeta?.indicacaoAtiva && (
                <IndiqueGanheCard
                  slug={pro.slug}
                  nomeFantasia={pro.nomeFantasia}
                  diasBonus={sysMeta.diasBonusIndicacao}
                  totalConvertidas={sysMeta.totalIndicacoesConvertidas}
                />
              )}

              {reviews.length > 0 && (
                <section className="dondoca-card-editorial space-y-2.5 p-4">
                  <div className="flex items-center justify-between">
                    <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1F1918]">
                      <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                      Avaliações recentes ({reviews.length})
                    </p>
                  </div>
                  <div className="space-y-2">
                    {reviews.slice(0, 3).map((rev) => (
                      <div
                        key={rev._id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#F1EAE3] bg-[#FAF7F4] p-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-bold text-[#1F1918]">
                            {rev.clienteNome} • {'★'.repeat(rev.nota)}
                          </p>
                          <p className="truncate text-[11px] text-[#635652]">
                            {rev.comentario || rev.servicoNome}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedReviewCard(rev)}
                          className="shrink-0 rounded-lg bg-[#1F1918] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#3A2F2D]"
                        >
                          Card Status
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>

            {/* Coluna Direita: Seletor de Data + Encaixe Manual + Fila do Dia */}
            <div className="space-y-4 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {[
                    { label: 'Ontem', ymd: ontemYMD },
                    { label: 'Hoje', ymd: hojeYMD },
                    { label: 'Amanhã', ymd: amanhaYMD }
                  ].map((d) => (
                    <button
                      key={d.label}
                      type="button"
                      onClick={() => setSelectedDate(d.ymd)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        selectedDate === d.ymd
                          ? 'bg-[#1F1918] text-white'
                          : 'border border-[#EAE2DA] bg-white text-[#635652] hover:bg-[#F4EEE8]'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                  <input
                    type="date"
                    aria-label="Escolher outra data"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="rounded-lg border border-[#EAE2DA] bg-white px-2 py-1.5 text-xs font-medium text-[#1F1918]"
                  />
                </div>

                <button
                  type="button"
                  data-tour="painel-encaixe"
                  onClick={() => setShowEncaixeModal(true)}
                  className="dondoca-cta-primario inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" /> Novo encaixe
                </button>
              </div>

              {bookings.length === 0 ? (
                <div className="dondoca-card-editorial space-y-3 p-8 text-center">
                  <CalendarDays className="mx-auto h-7 w-7 text-[#C98A5B]" aria-hidden="true" />
                  <div>
                    <h2 className="dondoca-titulo text-lg font-bold text-[#1F1918]">
                      Agenda livre nesta data
                    </h2>
                    <p className="mt-1 text-xs text-[#635652]">
                      Poste seu link no Status do WhatsApp agora ou lance um encaixe manual acima.
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2 pt-1">
                    <a
                      href={shareWhatsappUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#177245] px-4 py-2 text-xs font-semibold text-white hover:bg-[#125a36]"
                    >
                      <Share2 className="h-3.5 w-3.5" aria-hidden="true" /> Postar link no WhatsApp
                    </a>
                    <button
                      type="button"
                      onClick={() => setShowEncaixeModal(true)}
                      className="dondoca-cta-secundario inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Encaixar cliente
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {pro.equipe && pro.equipe.length > 1 && (
                    <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#EAE2DA] bg-white p-2">
                      <button
                        type="button"
                        onClick={() => setFiltroMembroId('todas')}
                        className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                          filtroMembroId === 'todas'
                            ? 'bg-[#1F1918] text-white'
                            : 'bg-[#FAF7F4] text-[#635652] hover:text-[#1F1918]'
                        }`}
                      >
                        Todas ({bookings.length})
                      </button>
                      {pro.equipe.map((m) => {
                        const memberId = m._id || 'owner';
                        const count = bookings.filter((b) =>
                          m.isProprietaria
                            ? !b.membroEquipeId ||
                              b.membroEquipeId === memberId ||
                              b.membroEquipeId === 'owner'
                            : b.membroEquipeId === memberId
                        ).length;
                        return (
                          <button
                            key={memberId}
                            type="button"
                            onClick={() => setFiltroMembroId(memberId)}
                            className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                              filtroMembroId === memberId
                                ? 'bg-[#B81D4E] text-white'
                                : 'bg-[#FAF7F4] text-[#635652] hover:text-[#1F1918]'
                            }`}
                          >
                            {m.nome} ({count})
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {bookings
                    .filter((item) => {
                      if (filtroMembroId === 'todas' || !pro.equipe || pro.equipe.length <= 1) {
                        return true;
                      }
                      const target = pro.equipe.find((m) => (m._id || 'owner') === filtroMembroId);
                      if (!target) return true;
                      if (target.isProprietaria) {
                        return (
                          !item.membroEquipeId ||
                          item.membroEquipeId === filtroMembroId ||
                          item.membroEquipeId === 'owner'
                        );
                      }
                      return item.membroEquipeId === filtroMembroId;
                    })
                    .map((item) => {
                    const statusBadge = {
                      pendente: 'bg-[#FEF6E7] text-[#B45309]',
                      confirmado: 'bg-[#EBF7F0] text-[#177245]',
                      concluido: 'bg-[#EEF2FF] text-[#3730A3]',
                      cancelado: 'bg-red-50 text-red-700',
                      falta: 'bg-[#F4EEE8] text-[#635652]'
                    }[item.status];

                    return (
                      <article
                        key={item._id}
                        className="dondoca-card-editorial space-y-3 p-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3">
                            <div className="rounded-xl bg-[#FAF7F4] px-2.5 py-2 text-center border border-[#EAE2DA]">
                              <p className="text-sm font-bold text-[#1F1918]">
                                {formatTimeBelem(item.dataHora)}
                              </p>
                              <p className="text-[10px] text-[#635652]">
                                {item.servicoSnapshot.duracaoMin}m
                              </p>
                            </div>
                            <div>
                              <p className="text-sm font-bold text-[#1F1918]">
                                {item.clienteId?.nome || 'Cliente'}
                              </p>
                              <p className="text-xs text-[#635652]">
                                {item.servicoSnapshot.nome} •{' '}
                                <strong className="text-[#1F1918]">
                                  {formatarReais(item.servicoSnapshot.preco)}
                                </strong>
                              </p>
                              {pro.equipe && pro.equipe.length > 1 && item.membroEquipeNome && (
                                <span className="mt-1 inline-block rounded-full bg-[#FDF1F5] px-2 py-0.5 text-[10px] font-bold text-[#B81D4E]">
                                  Profissional: {item.membroEquipeNome}
                                </span>
                              )}
                              {item.clienteId && item.clienteId.faltas > 0 && (
                                <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#B45309]">
                                  <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                                  {item.clienteId.faltas} falta(s) anterior(es)
                                </p>
                              )}
                              {item.modalidade === 'domicilio' && (
                                <p className="mt-1 text-[11px] font-medium text-[#B81D4E]">
                                  Domicílio: {item.enderecoDomicilio || 'Endereço não informado'}
                                </p>
                              )}
                              {item.sinalPix && item.sinalPix.valor > 0 && (
                                <span
                                  className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                    item.sinalPix.status === 'confirmado'
                                      ? 'bg-[#EBF7F0] text-[#177245]'
                                      : 'bg-[#FEF6E7] text-[#B45309]'
                                  }`}
                                >
                                  Sinal Pix ({formatarReais(item.sinalPix.valor)}):{' '}
                                  {item.sinalPix.status === 'confirmado' ? 'Recebido ✓' : 'Aguardando'}
                                </span>
                              )}
                              {item.respostasPreTriagem && item.respostasPreTriagem.length > 0 && (
                                <div className="mt-1.5 space-y-0.5 rounded-lg bg-[#FAF7F4] p-2 text-[11px] text-[#635652]">
                                  {item.respostasPreTriagem.map((r, i) => (
                                    <p key={i}>
                                      <strong className="text-[#1F1918]">{r.pergunta}</strong>{' '}
                                      {r.resposta}
                                    </p>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-col items-end gap-1.5">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${statusBadge}`}
                            >
                              {item.status}
                            </span>
                            {item.clienteId?.whatsapp && (
                              <a
                                href={`https://wa.me/${item.clienteId.whatsapp}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#177245] hover:underline"
                              >
                                <MessageCircle className="h-3 w-3" aria-hidden="true" /> WhatsApp
                              </a>
                            )}
                          </div>
                        </div>

                        {concludingId === item._id ? (
                          <div className="space-y-2 rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] p-3">
                            <p className="text-xs font-semibold text-[#1F1918]">
                              Como a cliente pagou?
                            </p>
                            <div className="grid grid-cols-3 gap-2">
                              {(['pix', 'dinheiro', 'cartao'] as const).map((m) => (
                                <button
                                  key={m}
                                  type="button"
                                  onClick={() => handleStatusChange(item._id, 'concluido', m)}
                                  className="rounded-md bg-[#177245] py-2 text-xs font-semibold capitalize text-white hover:bg-[#125a36]"
                                >
                                  {m === 'cartao' ? 'Cartão' : m}
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : reschedulingId === item._id ? (
                          <div className="space-y-2 rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] p-3">
                            <p className="text-xs font-semibold text-[#1F1918]">
                              Mover horário (cliente recebe aviso no celular)
                            </p>
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                type="date"
                                value={rescheduleDate}
                                onChange={(e) => setRescheduleDate(e.target.value)}
                                className="rounded-lg border border-[#EAE2DA] bg-white px-2.5 py-1.5 text-xs"
                              />
                              <input
                                type="time"
                                value={rescheduleHora}
                                onChange={(e) => setRescheduleHora(e.target.value)}
                                className="rounded-lg border border-[#EAE2DA] bg-white px-2.5 py-1.5 text-xs"
                              />
                            </div>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={async () => {
                                  setErrorMsg('');
                                  try {
                                    await rescheduleProBooking(item._id, {
                                      data: rescheduleDate,
                                      hora: rescheduleHora
                                    });
                                    setReschedulingId(null);
                                    await loadDayData(selectedDate);
                                    showToast('Horário reagendado e cliente avisada!');
                                  } catch (err) {
                                    setErrorMsg(
                                      err instanceof ApiError
                                        ? err.message
                                        : 'Erro ao reagendar horário.'
                                    );
                                  }
                                }}
                                className="flex-1 rounded-md bg-[#B81D4E] py-1.5 text-xs font-semibold text-white"
                              >
                                Salvar novo horário
                              </button>
                              <button
                                type="button"
                                onClick={() => setReschedulingId(null)}
                                className="rounded-md border border-[#EAE2DA] bg-white px-3 py-1.5 text-xs font-semibold text-[#635652]"
                              >
                                Cancelar
                              </button>
                            </div>
                          </div>
                        ) : (
                          ['pendente', 'confirmado'].includes(item.status) && (
                            <div className="flex flex-wrap gap-2 border-t border-[#F4EEE8] pt-3">
                              {item.sinalPix && item.sinalPix.status === 'aguardando' && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await confirmSinalPixBooking(item._id);
                                    await loadDayData(selectedDate);
                                    showToast('Sinal Pix confirmado e horário garantido!');
                                  }}
                                  className="inline-flex items-center gap-1 rounded-md border border-[#CBEAD7] bg-[#EBF7F0] px-3 py-1.5 text-xs font-semibold text-[#177245] hover:bg-[#D7F0E1]"
                                >
                                  <Check className="h-3.5 w-3.5" aria-hidden="true" /> Confirmar Sinal Pix
                                </button>
                              )}
                              {item.status === 'pendente' && (
                                <button
                                  type="button"
                                  onClick={() => handleStatusChange(item._id, 'confirmado')}
                                  className="inline-flex items-center gap-1 rounded-md bg-[#177245] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#125a36]"
                                >
                                  <Check className="h-3.5 w-3.5" aria-hidden="true" /> Confirmar
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setConcludingId(item._id)}
                                className="dondoca-cta-primario inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold"
                              >
                                <Wallet className="h-3.5 w-3.5" aria-hidden="true" /> Concluir & Pago
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setReschedulingId(item._id);
                                  setRescheduleDate(selectedDate);
                                  setRescheduleHora(formatTimeBelem(item.dataHora));
                                }}
                                className="rounded-md border border-[#EAE2DA] bg-[#FAF7F4] px-2.5 py-1.5 text-xs font-semibold text-[#1F1918] hover:bg-[#F4EEE8]"
                              >
                                Reagendar
                              </button>
                              <button
                                type="button"
                                onClick={() => handleStatusChange(item._id, 'falta')}
                                className="rounded-md border border-[#F5D0A9] bg-[#FEF6E7] px-2.5 py-1.5 text-xs font-semibold text-[#B45309]"
                              >
                                Faltou
                              </button>
                              <button
                                type="button"
                                onClick={() => handleStatusChange(item._id, 'cancelado')}
                                className="rounded-md border border-[#EAE2DA] px-2.5 py-1.5 text-xs text-[#635652] hover:bg-[#FAF7F4]"
                              >
                                Cancelar
                              </button>
                            </div>
                          )
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ABA CLIENTES */}
        {aba === 'clientes' && (
          <CarteiraClientesView
            clientes={clientes}
            nomeFantasia={pro.nomeFantasia}
            searchQuery={searchCliente}
            onSearchChange={(q) => {
              setSearchCliente(q);
              loadClientes(q);
            }}
            onAddNota={async (id, texto) => {
              await addClienteNota(id, texto);
              await loadClientes(searchCliente);
              showToast('Preferência salva na ficha da cliente!');
            }}
            onExportLGPD={handleExportLGPD}
          />
        )}

        {/* ABA DETALHES (Equipe + Grade Semanal + Checklist 0-100% + Raio-X + Modo Férias) */}
        {aba === 'detalhes' && (
          <div className="space-y-4">
            <EquipeManagerCard
              pro={pro}
              onUpdated={(updated) => {
                setPro(updated);
                showToast('Equipe atualizada!');
              }}
            />
            <DetalhesView
              onSelectDateInHoje={(dateYMD) => {
                setSelectedDate(dateYMD);
                setAba('hoje');
              }}
              onToast={showToast}
            />
          </div>
        )}

        {/* ABA BLOQUEIOS */}
        {aba === 'bloqueios' && (
          <BloqueiosView
            defaultDate={selectedDate}
            bloqueios={bloqueios}
            equipe={pro.equipe}
            onCreate={async (payload) => {
              try {
                await createBloqueio(payload);
                await loadBloqueios();
                showToast('Horário bloqueado com sucesso!');
              } catch (err) {
                setErrorMsg(err instanceof ApiError ? err.message : 'Erro ao criar bloqueio.');
              }
            }}
            onDelete={async (id) => {
              await deleteBloqueio(id);
              await loadBloqueios();
              showToast('Bloqueio removido.');
            }}
          />
        )}
      </main>

      {/* Central de Notificações e Avisos (aberta pelo botão Sininho) */}
      {notifOpen && (
        <CentralNotificacoesModal
          pro={pro}
          sysMeta={sysMeta}
          onClose={() => setNotifOpen(false)}
          onStatusUpdated={() => {
            fetchMyProfile()
              .then(({ profissional }) => setPro(profissional))
              .catch(() => undefined);
          }}
        />
      )}

      {/* Modal de encaixe manual */}
      {showEncaixeModal && (
        <ModalEncaixeManual
          defaultDate={selectedDate}
          servicos={pro.servicos}
          equipe={pro.equipe}
          onClose={() => setShowEncaixeModal(false)}
          onSuccess={async (msg) => {
            setShowEncaixeModal(false);
            await Promise.all([loadDayData(selectedDate), loadClientes(searchCliente)]);
            showToast(msg);
          }}
        />
      )}

      {/* Navegação inferior no celular */}
      <nav
        aria-label="Navegação inferior"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-[#EAE2DA] bg-white/95 backdrop-blur lg:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-4">
          {(
            [
              { id: 'hoje', label: 'Hoje', icon: CalendarDays },
              { id: 'detalhes', label: 'Detalhes', icon: LayoutGrid },
              { id: 'clientes', label: 'Clientes', icon: Users },
              { id: 'bloqueios', label: 'Bloqueios', icon: Ban }
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setAba(id)}
              className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold ${
                aba === id ? 'text-[#B81D4E]' : 'text-[#635652]'
              }`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
      </nav>

      <GuidedTour
        tourKey="dondocca_tour_painel_v1"
        steps={PAINEL_TOUR_STEPS}
        forceOpen={tourOpen}
        onFinish={() => setTourOpen(false)}
      />

      {selectedReviewCard && (
        <CardAvaliacaoStatusModal
          review={selectedReviewCard}
          nomeFantasia={pro.nomeFantasia}
          slug={pro.slug}
          onClose={() => setSelectedReviewCard(null)}
        />
      )}
    </div>
  );
}
