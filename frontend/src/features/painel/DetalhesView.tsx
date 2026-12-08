import {
  ArrowRight,
  Award,
  BellRing,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  CreditCard,
  PauseCircle,
  PlayCircle,
  Sparkles,
  Star,
  TrendingUp
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ApiError,
  fetchProDetalhes,
  ProDetalhesResponse,
  updateProPausaAgenda
} from '../../lib/api';
import { enableWebPush, getNotificationPermission } from '../../lib/pushNotifications';

interface DetalhesViewProps {
  onSelectDateInHoje: (dateYMD: string) => void;
  onToast: (msg: string) => void;
}

const WEEK_LABELS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

function shiftDateYMD(ymd: string, deltaDays: number): string {
  const base = new Date(`${ymd}T12:00:00-03:00`);
  const next = new Date(base.getTime() + deltaDays * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Belem',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(next);
}

function formatDayMonth(ymd: string): string {
  return `${ymd.slice(8, 10)}/${ymd.slice(5, 7)}`;
}

function formatCurrency(val: number): string {
  return val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatDateBR(iso?: string | null): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Belem',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).format(new Date(iso));
}

function formatTimeBelem(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Belem',
    hour: '2-digit',
    minute: '2-digit'
  }).format(new Date(iso));
}

export function DetalhesView({ onSelectDateInHoje, onToast }: DetalhesViewProps) {
  const [data, setData] = useState<ProDetalhesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [semanaInicio, setSemanaInicio] = useState<string | undefined>(undefined);
  const [pushPerm, setPushPerm] = useState(() => getNotificationPermission());
  const [enablingPush, setEnablingPush] = useState(false);

  // Modo férias / pausar agenda
  const [pausaDate, setPausaDate] = useState('');
  const [savingPausa, setSavingPausa] = useState(false);

  const loadDetalhes = useCallback(async (weekStart?: string) => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchProDetalhes(weekStart);
      setData(res);
      setSemanaInicio(res.semanaInicio);
      if (res.conta.modoAusenteAte) {
        const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Belem' }).format(
          new Date(res.conta.modoAusenteAte)
        );
        setPausaDate(ymd);
      } else {
        setPausaDate('');
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao carregar detalhes.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDetalhes();
  }, [loadDetalhes]);

  const checklistItems = useMemo(() => {
    if (!data) return [];
    const c = data.checklist;
    const divulgou =
      typeof window !== 'undefined' && localStorage.getItem('dondocca_divulgou_link') === '1';

    const items = [
      {
        id: 'servicos',
        done: c.temServicos,
        title: 'Serviços e preços cadastrados',
        desc: 'Defina os serviços, durações e valores que suas clientes podem agendar.',
        to: '/onboarding',
        cta: 'Configurar'
      },
      {
        id: 'horarios',
        done: c.temHorarios,
        title: 'Horários de atendimento definidos',
        desc: 'Configure os dias da semana, expediente e intervalo de almoço.',
        to: '/onboarding',
        cta: 'Ajustar'
      },
      {
        id: 'foto-bio',
        done: c.temFoto && c.temBio,
        title: 'Foto de perfil e Bio da página',
        desc: 'Páginas com foto real e bio passam muito mais confiança para novas clientes.',
        to: '/painel/pagina',
        cta: 'Personalizar'
      },
      {
        id: 'portfolio',
        done: c.qtdPortfolio >= 3,
        title: `Portfólio de trabalhos (${c.qtdPortfolio}/3 mínimo)`,
        desc: 'Suba fotos reais dos seus trabalhos (até 12 fotos) para vender sozinha.',
        to: '/painel/pagina',
        cta: 'Subir fotos'
      },
      {
        id: 'pix',
        done: c.temChavePix,
        title: 'Chave Pix para Sinal de Garantia',
        desc: 'Receba sinal direto na sua conta com QR Code automático e zero taxas.',
        to: '/onboarding',
        cta: 'Cadastrar Pix'
      },
      {
        id: 'whatsapp',
        done: c.whatsappConectado,
        title: 'Meu WhatsApp conectado',
        desc: 'Escaneie o QR Code para enviar confirmações e lembretes 2h antes sozinho.',
        to: '/painel/whatsapp',
        cta: 'Conectar Zap'
      },
      {
        id: 'push',
        done: pushPerm === 'granted',
        title: 'Notificações ligadas neste celular',
        desc: 'Receba alertas na tela a cada agendamento, avaliação ou cancelamento.',
        to: null,
        cta: 'Ativar agora'
      },
      {
        id: 'divulgar',
        done: divulgou,
        title: 'Baixar QR Code ou Cartão pro Status',
        desc: 'Divulgue seu link nos Status do WhatsApp e cole a placa no espelho.',
        to: '/painel/divulgar',
        cta: 'Divulgar'
      }
    ];

    // Pendentes primeiro, concluídos embaixo
    return [...items.filter((i) => !i.done), ...items.filter((i) => i.done)];
  }, [data, pushPerm]);

  const completedCount = checklistItems.filter((i) => i.done).length;
  const progressPct =
    checklistItems.length > 0 ? Math.round((completedCount / checklistItems.length) * 100) : 0;

  // Grade Semanal (7 dias a partir de semanaInicio)
  const weekDays = useMemo(() => {
    if (!data?.semanaInicio) return [];
    return Array.from({ length: 7 }, (_, idx) => {
      const ymd = shiftDateYMD(data.semanaInicio, idx);
      const dayBookings = data.agendamentosSemana.filter((a) => {
        const aYmd = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Belem' }).format(
          new Date(a.dataHora)
        );
        return aYmd === ymd;
      });
      return {
        ymd,
        label: WEEK_LABELS[idx],
        dayMonth: formatDayMonth(ymd),
        bookings: dayBookings
      };
    });
  }, [data]);

  async function handleEnablePushInline() {
    setEnablingPush(true);
    const res = await enableWebPush('pro');
    setEnablingPush(false);
    setPushPerm(res.permission || getNotificationPermission());
    onToast(res.message);
  }

  async function handleSavePausa(novaData: string | null) {
    setSavingPausa(true);
    try {
      const res = await updateProPausaAgenda(novaData);
      setData((prev) =>
        prev ? { ...prev, conta: { ...prev.conta, modoAusenteAte: res.modoAusenteAte } } : prev
      );
      onToast(
        res.modoAusenteAte
          ? `Agenda pausada até ${formatDateBR(res.modoAusenteAte)}.`
          : 'Agenda reaberta para novos agendamentos!'
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao atualizar pausa da agenda.');
    } finally {
      setSavingPausa(false);
    }
  }

  if (loading && !data) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-44 rounded-2xl bg-[#EAE2DA]" />
        <div className="h-56 rounded-2xl bg-[#EAE2DA]" />
        <div className="h-40 rounded-2xl bg-[#EAE2DA]" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-medium text-red-700">
        {error}
      </div>
    );
  }

  if (!data) return null;

  const isPausada = Boolean(
    data.conta.modoAusenteAte && new Date(data.conta.modoAusenteAte).getTime() > Date.now()
  );

  return (
    <div className="space-y-5">
      {/* 1. CHECKLIST DE CONFIGURAÇÃO DO PERFIL E PÁGINA (0% -> 100%) */}
      <section className="dondoca-card-editorial space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#B81D4E]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Checklist da sua página
            </p>
            <h2 className="dondoca-titulo text-lg font-bold text-[#1F1918]">
              {progressPct === 100
                ? '🎉 Sua página está 100% turbinada para vender!'
                : `Sua página está ${progressPct}% pronta (${completedCount} de ${checklistItems.length})`}
            </h2>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              progressPct === 100
                ? 'bg-[#EBF7F0] text-[#177245]'
                : 'bg-[#FDF1F5] text-[#B81D4E]'
            }`}
          >
            {progressPct}%
          </span>
        </div>

        {/* Barra de progresso */}
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F1EAE3]">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              progressPct === 100 ? 'bg-[#177245]' : 'bg-[#B81D4E]'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          {checklistItems.map((item) => (
            <div
              key={item.id}
              className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition ${
                item.done
                  ? 'border-[#CBEAD7] bg-[#F6FBF8]'
                  : 'border-[#EAE2DA] bg-[#FAF7F4] hover:border-[#B81D4E]/40'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                {item.done ? (
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#177245]"
                    aria-hidden="true"
                  />
                ) : (
                  <Circle className="mt-0.5 h-4 w-4 shrink-0 text-[#C98A5B]" aria-hidden="true" />
                )}
                <div className="min-w-0">
                  <p
                    className={`text-xs font-bold ${
                      item.done ? 'text-[#145C38] line-through opacity-80' : 'text-[#1F1918]'
                    }`}
                  >
                    {item.title}
                  </p>
                  {!item.done && (
                    <p className="mt-0.5 text-[11px] leading-snug text-[#635652]">{item.desc}</p>
                  )}
                </div>
              </div>

              {!item.done &&
                (item.to ? (
                  <Link
                    to={item.to}
                    onClick={() => {
                      if (item.id === 'divulgar') {
                        localStorage.setItem('dondocca_divulgou_link', '1');
                      }
                    }}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#1F1918] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#3A2F2D]"
                  >
                    {item.cta}
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </Link>
                ) : (
                  <button
                    type="button"
                    disabled={enablingPush}
                    onClick={handleEnablePushInline}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#B81D4E] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#99173F] disabled:opacity-60"
                  >
                    <BellRing className="h-3 w-3" aria-hidden="true" />
                    {enablingPush ? 'Ativando...' : item.cta}
                  </button>
                ))}
            </div>
          ))}
        </div>
      </section>

      {/* 2. GRADE SEMANAL VISUAL (Seg a Dom) */}
      <section className="dondoca-card-editorial space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#C98A5B]">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              Visão semanal da agenda
            </p>
            <h2 className="dondoca-titulo text-lg font-bold text-[#1F1918]">
              Semana de {weekDays[0]?.dayMonth} a {weekDays[6]?.dayMonth}
            </h2>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => semanaInicio && void loadDetalhes(shiftDateYMD(semanaInicio, -7))}
              aria-label="Semana anterior"
              className="rounded-lg border border-[#EAE2DA] bg-white p-1.5 text-[#1F1918] hover:bg-[#FAF7F4]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => void loadDetalhes(undefined)}
              className="rounded-lg border border-[#EAE2DA] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1F1918] hover:bg-[#FAF7F4]"
            >
              Esta semana
            </button>
            <button
              type="button"
              onClick={() => semanaInicio && void loadDetalhes(shiftDateYMD(semanaInicio, 7))}
              aria-label="Próxima semana"
              className="rounded-lg border border-[#EAE2DA] bg-white p-1.5 text-[#1F1918] hover:bg-[#FAF7F4]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Grade de 7 colunas com rolagem horizontal suave no mobile */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
          {weekDays.map((day) => (
            <div
              key={day.ymd}
              className="flex flex-col rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] p-2.5"
            >
              <button
                type="button"
                onClick={() => onSelectDateInHoje(day.ymd)}
                className="mb-2 flex items-center justify-between border-b border-[#EAE2DA] pb-1.5 text-left hover:text-[#B81D4E]"
              >
                <span className="text-xs font-bold text-[#1F1918]">{day.label}</span>
                <span className="text-[11px] font-semibold text-[#635652]">{day.dayMonth}</span>
              </button>

              {day.bookings.length === 0 ? (
                <p className="py-3 text-center text-[10px] text-[#8E817C]">Livre</p>
              ) : (
                <div className="space-y-1.5">
                  {day.bookings.map((b) => {
                    const colorClass =
                      b.status === 'confirmado'
                        ? 'bg-[#B81D4E] text-white'
                        : b.status === 'concluido'
                          ? 'bg-[#177245] text-white'
                          : b.status === 'pendente'
                            ? 'bg-[#FEF6E7] text-[#92400E] border border-[#F5D0A9]'
                            : 'bg-[#E5DDD5] text-[#635652]';
                    return (
                      <button
                        key={b._id}
                        type="button"
                        onClick={() => onSelectDateInHoje(day.ymd)}
                        className={`w-full rounded-lg px-2 py-1.5 text-left text-[10px] leading-tight transition hover:opacity-90 ${colorClass}`}
                      >
                        <p className="font-bold">{formatTimeBelem(b.dataHora)}</p>
                        <p className="truncate opacity-95">{b.clienteNome}</p>
                        <p className="truncate text-[9px] opacity-80">{b.servicoNome}</p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#635652]">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-[#B81D4E]" /> Confirmado
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B]" /> Pendente
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-[#177245]" /> Concluído
          </span>
          <span className="text-[10px] text-[#8E817C]">
            (Toque em qualquer dia ou horário para gerenciar na aba Hoje)
          </span>
        </div>
      </section>

      {/* 3. RAIO-X DE PERFORMANCE (ÚLTIMOS 30 DIAS) */}
      <section className="grid gap-4 lg:grid-cols-12">
        <div className="dondoca-card-editorial space-y-3 p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1F1918]">
              <TrendingUp className="h-4 w-4 text-[#B81D4E]" aria-hidden="true" />
              Raio-X dos últimos 30 dias
            </h2>
            {data.checklist.totalAvaliacoes > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF6E7] px-2.5 py-0.5 text-xs font-bold text-[#B45309]">
                <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                {data.checklist.notaMedia.toFixed(1)} ({data.checklist.totalAvaliacoes})
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] p-3">
              <p className="text-[10px] font-semibold uppercase text-[#635652]">Faturamento</p>
              <p className="mt-1 text-base font-bold text-[#177245]">
                {formatCurrency(data.performance30d.faturamento30d)}
              </p>
            </div>
            <div className="rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] p-3">
              <p className="text-[10px] font-semibold uppercase text-[#635652]">Comparecimento</p>
              <p className="mt-1 text-base font-bold text-[#1F1918]">
                {data.performance30d.taxaComparecimentoPct}%
              </p>
              <p className="text-[10px] text-[#8E817C]">
                {data.performance30d.concluidos} ok • {data.performance30d.faltas} falta(s)
              </p>
            </div>
            <div className="rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] p-3">
              <p className="text-[10px] font-semibold uppercase text-[#635652]">Dia mais forte</p>
              <p className="mt-1 text-sm font-bold text-[#1F1918]">
                {data.performance30d.diaPico || '—'}
              </p>
            </div>
            <div className="rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] p-3">
              <p className="text-[10px] font-semibold uppercase text-[#635652]">Turno de pico</p>
              <p className="mt-1 text-xs font-bold text-[#1F1918]">
                {data.performance30d.turnoPico || '—'}
              </p>
            </div>
          </div>

          {/* Top 5 Serviços */}
          <div className="space-y-2 pt-1">
            <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1F1918]">
              <Award className="h-3.5 w-3.5 text-[#C98A5B]" aria-hidden="true" />
              Top serviços mais rentáveis (30 dias)
            </p>
            {data.performance30d.topServicos.length === 0 ? (
              <p className="text-xs text-[#635652]">
                Conclua atendimentos para visualizar seu ranking de serviços.
              </p>
            ) : (
              <div className="space-y-1.5">
                {data.performance30d.topServicos.map((s, idx) => (
                  <div
                    key={s.nome}
                    className="flex items-center justify-between rounded-lg border border-[#F1EAE3] bg-[#FAF7F4] px-3 py-2 text-xs"
                  >
                    <span className="font-semibold text-[#1F1918]">
                      {idx + 1}. {s.nome}{' '}
                      <span className="font-normal text-[#635652]">({s.qtd}x)</span>
                    </span>
                    <strong className="text-[#177245]">{formatCurrency(s.valor)}</strong>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 4. MODO FÉRIAS + RESUMO DA ASSINATURA */}
        <div className="space-y-4 lg:col-span-5">
          {/* Modo Férias / Pausar Agenda */}
          <section className="dondoca-card-editorial space-y-3 p-5">
            <div className="flex items-center justify-between">
              <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1F1918]">
                <Clock className="h-4 w-4 text-[#B81D4E]" aria-hidden="true" />
                Modo Férias / Pausar Agenda
              </h3>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                  isPausada ? 'bg-[#FEF6E7] text-[#B45309]' : 'bg-[#EBF7F0] text-[#177245]'
                }`}
              >
                {isPausada ? `Pausada até ${formatDateBR(data.conta.modoAusenteAte)}` : 'Aberta'}
              </span>
            </div>
            <p className="text-xs text-[#635652]">
              Vai viajar, fazer curso ou tirar folga? Pause novos agendamentos online até a data
              escolhida.
            </p>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={pausaDate}
                onChange={(e) => setPausaDate(e.target.value)}
                className="flex-1 rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2 text-xs text-[#1F1918]"
              />
              <button
                type="button"
                disabled={savingPausa || !pausaDate}
                onClick={() => void handleSavePausa(pausaDate)}
                className="inline-flex items-center gap-1 rounded-lg bg-[#1F1918] px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
              >
                <PauseCircle className="h-3.5 w-3.5" /> Pausar
              </button>
            </div>
            {isPausada && (
              <button
                type="button"
                disabled={savingPausa}
                onClick={() => void handleSavePausa(null)}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#CBEAD7] bg-[#EBF7F0] py-2 text-xs font-bold text-[#177245]"
              >
                <PlayCircle className="h-4 w-4" /> Reabrir agenda agora
              </button>
            )}
          </section>

          {/* Resumo da Assinatura & Pagamentos */}
          <section className="dondoca-card-editorial space-y-2.5 p-5">
            <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1F1918]">
              <CreditCard className="h-4 w-4 text-[#177245]" aria-hidden="true" />
              Sua Assinatura & Indicações
            </h3>
            <div className="space-y-1 text-xs text-[#635652]">
              <p>
                Plano atual:{' '}
                <strong className="uppercase text-[#1F1918]">{data.conta.statusAssinatura}</strong>
              </p>
              {data.conta.statusAssinatura === 'trial' && (
                <p>
                  Teste grátis até: <strong>{formatDateBR(data.conta.trialTerminaEm)}</strong>
                </p>
              )}
              {data.conta.assinaturaValidaAte && (
                <p>
                  Validade Pro: <strong>{formatDateBR(data.conta.assinaturaValidaAte)}</strong>
                </p>
              )}
              <p>
                Amigas indicadas convertidas:{' '}
                <strong className="text-[#177245]">
                  {data.conta.totalIndicacoesConvertidas}
                </strong>
              </p>
            </div>

            {data.conta.pagamentos.length > 0 && (
              <div className="space-y-1 border-t border-[#F1EAE3] pt-2">
                <p className="text-[11px] font-semibold text-[#1F1918]">Últimos pagamentos:</p>
                {data.conta.pagamentos.slice(0, 3).map((pg) => (
                  <div
                    key={pg.orderNsu}
                    className="flex items-center justify-between text-[11px] text-[#635652]"
                  >
                    <span>
                      {formatDateBR(pg.pagoEm || pg.createdAt)} •{' '}
                      {formatCurrency(pg.valorCentavos / 100)}
                    </span>
                    <span
                      className={`font-bold uppercase ${
                        pg.status === 'pago' ? 'text-[#177245]' : 'text-[#B45309]'
                      }`}
                    >
                      {pg.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </section>
    </div>
  );
}
