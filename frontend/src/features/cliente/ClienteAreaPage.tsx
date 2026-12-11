import {
  Calendar,
  Clock,
  ExternalLink,
  Headphones,
  HelpCircle,
  History,
  LogOut,
  MapPin,
  MessageCircle,
  Store
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CATEGORIAS_CATALOGO, CategoriaProfissional } from '../../data/categorias';
import { ApiError } from '../../lib/api';
import {
  clearClientSession,
  ClientBookingItem,
  ClientProfile,
  ClientStoreItem,
  confirmClientPinReset,
  fetchClientBookings,
  fetchClientMe,
  fetchClientStores,
  getCachedClientProfile,
  getClientToken,
  loginClientAccount,
  registerClientAccount,
  requestClientPinReset,
  saveClientSession
} from '../../lib/clientApi';
import { GuidedTour, TourStep } from '../../components/GuidedTour';
import { NotificationPromptBanner } from '../../components/NotificationPromptBanner';
import { PwaInstallBanner } from '../../components/PwaInstallBanner';
import { ThemeToggleButton } from '../../components/ThemeToggleButton';
import { getSupportWhatsappUrl, SUPPORT_WHATSAPP_DISPLAY } from '../../lib/support';
import '../landing/landing.css';

type ClientTab = 'proximos' | 'lojas' | 'historico';

function formatPhoneBR(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

function formatBelemDateTime(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Belem',
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  }).format(new Date(iso));
}

function formatCurrency(val: number): string {
  return val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

const CLIENTE_TOUR_STEPS: TourStep[] = [
  {
    title: 'Bem-vinda à sua Área de Horários!',
    description:
      'Aqui ficam todos os seus agendamentos com qualquer profissional Dondocca, usando apenas seu WhatsApp e sua senha de 4 números.'
  },
  {
    target: '[data-tour="cliente-notif"]',
    title: 'Ative os avisos no seu celular',
    description:
      'Ligue as notificações para receber alerta na tela quando seu horário for confirmado, seu sinal Pix aprovado e 2h antes do atendimento.'
  },
  {
    target: '[data-tour="cliente-abas"]',
    title: 'Próximos, Meus Espaços e Histórico',
    description:
      'Em "Próximos" você acompanha ou cancela horários. Em "Meus Espaços" você reagenda em 1 toque com suas profissionais favoritas.'
  },
  {
    target: '[data-tour="cliente-suporte"]',
    title: 'Precisou de ajuda?',
    description:
      'Toque em "Suporte" a qualquer momento para falar com nosso atendimento oficial no WhatsApp.'
  }
];

export function ClienteAreaPage() {
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [resetStep, setResetStep] = useState<'none' | 'request' | 'confirm'>('none');
  const [resetCodigo, setResetCodigo] = useState('');
  const [resetFeedback, setResetFeedback] = useState('');
  const [tourOpen, setTourOpen] = useState(false);
  const [nome, setNome] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [pin, setPin] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const [cliente, setCliente] = useState<ClientProfile | null>(() => getCachedClientProfile());
  const [checkingSession, setCheckingSession] = useState(
    () => Boolean(getClientToken()) && !getCachedClientProfile()
  );
  const [tab, setTab] = useState<ClientTab>('proximos');
  const [proximos, setProximos] = useState<ClientBookingItem[]>([]);
  const [historico, setHistorico] = useState<ClientBookingItem[]>([]);
  const [lojas, setLojas] = useState<ClientStoreItem[]>([]);

  const loadClientDashboard = useCallback(async () => {
    const [bRes, sRes] = await Promise.all([fetchClientBookings(), fetchClientStores()]);
    setProximos(bRes.proximos);
    setHistorico(bRes.historico);
    setLojas(sRes.lojas);
  }, []);

  useEffect(() => {
    if (!getClientToken()) {
      setCheckingSession(false);
      return;
    }

    Promise.all([fetchClientMe(), loadClientDashboard()])
      .then(([{ cliente: me }]) => {
        setCliente(me);
      })
      .catch(() => {
        clearClientSession();
      })
      .finally(() => setCheckingSession(false));
  }, [loadClientDashboard]);

  async function handleAuthSubmit(e: FormEvent) {
    e.preventDefault();
    setAuthError('');

    if (!/^\d{4}$/.test(pin)) {
      setAuthError('A senha precisa ter exatamente 4 números.');
      return;
    }

    setAuthLoading(true);
    try {
      const result =
        authMode === 'register'
          ? await registerClientAccount({ nome, whatsapp, pin })
          : await loginClientAccount({ whatsapp, pin });

      saveClientSession(result.token, result.cliente);
      setCliente(result.cliente);
      await loadClientDashboard();
    } catch (err) {
      setAuthError(err instanceof ApiError ? err.message : 'Não foi possível entrar agora.');
    } finally {
      setAuthLoading(false);
    }
  }

  if (checkingSession) {
    return (
      <main className="dondoca-landing flex min-h-screen items-center justify-center p-6 text-sm text-[#635652]">
        Carregando seus horários...
      </main>
    );
  }

  // Tela de Login / Cadastro rápido (Nome + Telefone + PIN 4 dígitos)
  if (!cliente) {
    return (
      <main className="dondoca-landing min-h-screen px-4 py-8">
        <div className="mx-auto max-w-md space-y-6">
          <header className="space-y-2 text-center">
            <Link to="/" className="text-xs font-semibold text-[#B81D4E] hover:underline">
              ← Voltar para início
            </Link>
            <h1 className="dondoca-titulo text-2xl font-bold text-[#1F1918] sm:text-3xl">
              Meus Horários na Dondocca
            </h1>
            <p className="text-sm text-[#635652]">
              Acompanhe seus agendamentos e acesse rápido os espaços onde você já agendou.
            </p>
          </header>

          <div className="dondoca-card-editorial space-y-4 p-6">
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#FAF7F4] p-1 border border-[#EAE2DA]">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setAuthError('');
                }}
                className={`rounded-lg py-2 text-xs font-semibold transition ${
                  authMode === 'login' ? 'bg-[#1F1918] text-white' : 'text-[#635652]'
                }`}
              >
                Já tenho acesso
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register');
                  setAuthError('');
                }}
                className={`rounded-lg py-2 text-xs font-semibold transition ${
                  authMode === 'register' ? 'bg-[#1F1918] text-white' : 'text-[#635652]'
                }`}
              >
                Criar acesso rápido
              </button>
            </div>

            {authError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
              >
                {authError}
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="space-y-3.5">
              {authMode === 'register' && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#1F1918]">Seu nome</label>
                  <input
                    type="text"
                    required
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    placeholder="Ex: Maria Clara"
                    className="w-full rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2.5 text-sm text-[#1F1918] focus:border-[#B81D4E] focus:bg-white focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#1F1918]">
                  Seu telefone / WhatsApp (com DDD)
                </label>
                <input
                  type="tel"
                  required
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(formatPhoneBR(e.target.value))}
                  placeholder="(91) 99999-9999"
                  className="w-full rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2.5 text-sm text-[#1F1918] focus:border-[#B81D4E] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#1F1918]">
                  Senha de 4 números
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  pattern="\d{4}"
                  maxLength={4}
                  required
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="••••"
                  className="w-full rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2.5 text-center font-mono text-lg tracking-[0.5em] text-[#1F1918] focus:border-[#B81D4E] focus:bg-white focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-[#635652]">
                  Apenas 4 números fáceis de lembrar (ex: 2026).
                </p>
              </div>

              <button
                type="submit"
                disabled={authLoading}
                className="dondoca-cta-primario w-full py-3 text-sm font-semibold disabled:opacity-60"
              >
                {authLoading
                  ? 'Aguarde...'
                  : authMode === 'register'
                    ? 'Criar meu acesso rápido'
                    : 'Ver meus horários'}
              </button>
            </form>

            {/* Redefinir PIN em 2 etapas pelo WhatsApp */}
            {authMode === 'login' && resetStep === 'none' && (
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => {
                    setResetStep('request');
                    setAuthError('');
                    setResetFeedback('');
                  }}
                  className="text-xs font-semibold text-[#B81D4E] hover:underline"
                >
                  Esqueci meu PIN — redefinir em 2 etapas pelo WhatsApp
                </button>
              </div>
            )}

            {resetStep !== 'none' && (
              <div className="space-y-3 rounded-xl border border-[#B81D4E]/25 bg-[#FFF7F9] p-3.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-[#1F1918]">
                    {resetStep === 'request'
                      ? 'Etapa 1 de 2 — Receber código no WhatsApp'
                      : 'Etapa 2 de 2 — Código + Novo PIN'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setResetStep('none');
                      setResetCodigo('');
                      setResetFeedback('');
                    }}
                    className="text-[11px] font-semibold text-[#635652] hover:text-[#1F1918]"
                  >
                    Cancelar
                  </button>
                </div>

                {resetFeedback && (
                  <p className="text-xs font-semibold text-[#177245]">{resetFeedback}</p>
                )}

                {resetStep === 'request' ? (
                  <button
                    type="button"
                    disabled={authLoading || whatsapp.replace(/\D/g, '').length < 10}
                    onClick={async () => {
                      setAuthLoading(true);
                      setAuthError('');
                      setResetFeedback('');
                      try {
                        const res = await requestClientPinReset(whatsapp);
                        setResetFeedback(res.message);
                        setResetStep('confirm');
                      } catch (err) {
                        setAuthError(
                          err instanceof ApiError
                            ? err.message
                            : 'Não foi possível enviar o código agora.'
                        );
                      } finally {
                        setAuthLoading(false);
                      }
                    }}
                    className="w-full rounded-lg bg-[#1F1918] py-2.5 text-xs font-bold text-white disabled:opacity-50"
                  >
                    {authLoading
                      ? 'Enviando código...'
                      : 'Enviar código de 6 dígitos no meu WhatsApp'}
                  </button>
                ) : (
                  <div className="space-y-2.5">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={resetCodigo}
                      onChange={(e) => setResetCodigo(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="Código de 6 dígitos do WhatsApp"
                      className="w-full rounded-lg border border-[#EAE2DA] bg-white px-3 py-2 text-center font-mono text-sm tracking-[0.35em]"
                    />
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      value={pin}
                      onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="Novo PIN de 4 números"
                      className="w-full rounded-lg border border-[#EAE2DA] bg-white px-3 py-2 text-center font-mono text-sm tracking-[0.4em]"
                    />
                    <button
                      type="button"
                      disabled={authLoading || resetCodigo.length !== 6 || pin.length !== 4}
                      onClick={async () => {
                        setAuthLoading(true);
                        setAuthError('');
                        try {
                          const res = await confirmClientPinReset({
                            whatsapp,
                            codigo: resetCodigo,
                            novoPin: pin
                          });
                          setResetFeedback(res.message);
                          setResetStep('none');
                          setResetCodigo('');
                        } catch (err) {
                          setAuthError(
                            err instanceof ApiError ? err.message : 'Erro ao redefinir seu PIN.'
                          );
                        } finally {
                          setAuthLoading(false);
                        }
                      }}
                      className="w-full rounded-lg bg-[#177245] py-2.5 text-xs font-bold text-white disabled:opacity-50"
                    >
                      {authLoading ? 'Salvando...' : 'Confirmar novo PIN'}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Link oficial do Atendente Suporte para reset de senha / dúvidas */}
            <div className="border-t border-[#F4EEE8] pt-3 text-center">
              <a
                href={getSupportWhatsappUrl('reset_cliente', whatsapp)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#177245] hover:underline"
              >
                <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
                Esqueceu a senha ou precisa de ajuda? Suporte {SUPPORT_WHATSAPP_DISPLAY}
              </a>
            </div>
          </div>
        </div>
      </main>
    );
  }

  // Área logada da Cliente
  const primeiroNome = cliente.nome.split(' ')[0];

  return (
    <div className="dondoca-landing min-h-screen pb-24">
      <header className="sticky top-0 z-20 border-b border-[#EAE2DA] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 px-4 py-3 sm:py-3.5">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] font-semibold uppercase tracking-wide text-[#C98A5B]">
              Área da Cliente • Dondocca
            </p>
            <h1 className="dondoca-titulo truncate text-base font-bold text-[#1F1918] sm:text-lg">
              Olá, {primeiroNome}
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <ThemeToggleButton />
            <button
              type="button"
              onClick={() => setTourOpen(true)}
              aria-label="Abrir tour guiado"
              title="Tour guiado"
              className="inline-flex items-center gap-1 rounded-lg border border-[#EAE2DA] bg-white p-2 text-xs font-semibold text-[#635652] hover:bg-[#FAF7F4] sm:px-2.5 sm:py-1.5"
            >
              <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Tour</span>
            </button>
            <a
              href={getSupportWhatsappUrl('duvida_cliente', cliente.whatsapp)}
              data-tour="cliente-suporte"
              target="_blank"
              rel="noreferrer"
              aria-label="Suporte no WhatsApp"
              title="Suporte"
              className="inline-flex items-center gap-1 rounded-lg border border-[#CBEAD7] bg-[#EBF7F0] p-2 text-xs font-semibold text-[#177245] sm:px-2.5 sm:py-1.5"
            >
              <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Suporte</span>
            </a>
            <button
              type="button"
              onClick={() => {
                clearClientSession();
                setCliente(null);
                setPin('');
              }}
              aria-label="Sair"
              title="Sair"
              className="rounded-lg border border-[#EAE2DA] p-2 text-[#635652] hover:bg-[#FAF7F4]"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-5 px-4 pt-5">
        <div data-tour="cliente-notif">
          <NotificationPromptBanner role="client" />
        </div>
        <PwaInstallBanner audience="client" />

        {/* Abas */}
        <div data-tour="cliente-abas" className="grid grid-cols-3 gap-2">
          {(
            [
              { id: 'proximos', label: `Próximos (${proximos.length})`, icon: Calendar },
              { id: 'lojas', label: `Meus Espaços (${lojas.length})`, icon: Store },
              { id: 'historico', label: `Histórico (${historico.length})`, icon: History }
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-semibold transition ${
                tab === id
                  ? 'border-[#1F1918] bg-[#1F1918] text-white'
                  : 'border-[#EAE2DA] bg-white text-[#635652]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </div>

        {/* ABA 1: PRÓXIMOS HORÁRIOS */}
        {tab === 'proximos' && (
          <section className="space-y-3">
            {proximos.length === 0 ? (
              <div className="dondoca-card-editorial p-7 text-center">
                <Calendar className="mx-auto h-6 w-6 text-[#C98A5B]" aria-hidden="true" />
                <p className="mt-2 text-sm font-bold text-[#1F1918]">
                  Você não tem horários futuros agendados
                </p>
                <p className="mt-1 text-xs text-[#635652]">
                  Acesse a aba <strong>Meus Espaços</strong> para marcar de novo em 1 toque ou abra
                  o link da sua profissional.
                </p>
              </div>
            ) : (
              proximos.map((item) => (
                <article key={item.id} className="dondoca-card-editorial space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[#B81D4E]">
                        {item.profissional?.nomeFantasia || 'Espaço Dondocca'}
                      </p>
                      <h2 className="text-sm font-bold text-[#1F1918]">
                        {item.servico?.nome || 'Atendimento'}
                      </h2>
                      {item.membroEquipeNome && (
                        <p className="text-[11px] font-semibold text-[#B81D4E]">
                          Profissional: {item.membroEquipeNome}
                        </p>
                      )}
                      <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-[#635652]">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="capitalize">{formatBelemDateTime(item.dataHora)}</span> •{' '}
                        <strong className="text-[#1F1918]">
                          {formatCurrency(item.servico?.preco ?? 0)}
                        </strong>
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                        item.status === 'confirmado'
                          ? 'bg-[#EBF7F0] text-[#177245]'
                          : 'bg-[#FEF6E7] text-[#B45309]'
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>

                  {item.sinalPix && item.sinalPix.status === 'aguardando' && (
                    <p className="rounded-lg bg-[#FEF6E7] px-3 py-1.5 text-xs font-medium text-[#B45309]">
                      Sinal Pix pendente ({formatCurrency(item.sinalPix.valor)}) — toque em “Ver /
                      Confirmar” para copiar a chave.
                    </p>
                  )}

                  <div className="flex flex-wrap gap-2 pt-1">
                    <Link
                      to={`/agendamento/${item.tokenConfirmacao}`}
                      className="dondoca-cta-primario inline-flex items-center gap-1 px-3.5 py-2 text-xs font-semibold"
                    >
                      Ver / Confirmar <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                    {item.profissional.whatsapp && (
                      <a
                        href={`https://wa.me/${item.profissional.whatsapp}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-md border border-[#CBEAD7] bg-[#EBF7F0] px-3 py-2 text-xs font-semibold text-[#177245]"
                      >
                        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" /> WhatsApp
                      </a>
                    )}
                  </div>
                </article>
              ))
            )}
          </section>
        )}

        {/* ABA 2: MEUS ESPAÇOS (ONDE JÁ AGENDOU) */}
        {tab === 'lojas' && (
          <section className="grid gap-3 sm:grid-cols-2">
            {lojas.length === 0 ? (
              <div className="dondoca-card-editorial col-span-full p-7 text-center">
                <Store className="mx-auto h-6 w-6 text-[#C98A5B]" aria-hidden="true" />
                <p className="mt-2 text-sm font-bold text-[#1F1918]">
                  Nenhum espaço salvo ainda
                </p>
                <p className="mt-1 text-xs text-[#635652]">
                  Toda vez que você agendar usando este WhatsApp, o espaço aparece aqui para você
                  remarcar em 1 clique!
                </p>
              </div>
            ) : (
              lojas.map((loja) => {
                const catInfo = CATEGORIAS_CATALOGO[loja.categoria as CategoriaProfissional];
                return (
                  <article key={loja.id} className="dondoca-card-editorial flex flex-col justify-between gap-3 p-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#FDF1F5] text-sm font-bold text-[#B81D4E]">
                        {loja.fotoUrl ? (
                          <img
                            src={loja.fotoUrl}
                            alt={loja.nomeFantasia}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          loja.nomeFantasia.slice(0, 2).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0">
                        <h2 className="truncate text-sm font-bold text-[#1F1918]">
                          {loja.nomeFantasia}
                        </h2>
                        <p className="truncate text-[11px] text-[#B81D4E] font-medium">
                          {catInfo?.label || 'Serviços Autônomos'}
                        </p>
                        <p className="inline-flex items-center gap-1 text-[11px] text-[#635652]">
                          <MapPin className="h-3 w-3" aria-hidden="true" /> {loja.bairro}
                        </p>
                      </div>
                    </div>

                    <Link
                      to={`/m/${loja.slug}`}
                      className="dondoca-cta-primario inline-flex w-full items-center justify-center gap-1.5 py-2.5 text-xs font-semibold"
                    >
                      Agendar novamente <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </article>
                );
              })
            )}
          </section>
        )}

        {/* ABA 3: HISTÓRICO */}
        {tab === 'historico' && (
          <section className="space-y-2.5">
            {historico.length === 0 ? (
              <div className="dondoca-card-editorial p-7 text-center text-xs text-[#635652]">
                Seu histórico de atendimentos concluídos aparecerá aqui.
              </div>
            ) : (
              historico.map((item) => (
                <article
                  key={item.id}
                  className="dondoca-card-editorial flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div>
                    <p className="text-xs font-semibold text-[#B81D4E]">
                      {item.profissional?.nomeFantasia || 'Espaço Dondocca'}
                    </p>
                    <p className="text-sm font-bold text-[#1F1918]">
                      {item.servico?.nome || 'Atendimento'}
                    </p>
                    {item.membroEquipeNome && (
                      <p className="text-[11px] font-semibold text-[#B81D4E]">
                        Profissional: {item.membroEquipeNome}
                      </p>
                    )}
                    <p className="text-[11px] capitalize text-[#635652]">
                      {formatBelemDateTime(item.dataHora)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-bold text-[#1F1918]">
                      {formatCurrency(item.servico?.preco ?? 0)}
                    </p>
                    <span className="text-[11px] capitalize text-[#635652]">{item.status}</span>
                  </div>
                </article>
              ))
            )}
          </section>
        )}
      </main>

      <GuidedTour
        tourKey="dondocca_tour_cliente_v1"
        steps={CLIENTE_TOUR_STEPS}
        forceOpen={tourOpen}
        onFinish={() => setTourOpen(false)}
      />
    </div>
  );
}
