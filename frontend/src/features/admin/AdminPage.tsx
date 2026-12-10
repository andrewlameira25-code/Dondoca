import {
  Activity,
  AlertTriangle,
  BadgeCheck,
  BellRing,
  Check,
  CreditCard,
  ExternalLink,
  Gift,
  KeyRound,
  Lock,
  LogOut,
  MessageCircle,
  RefreshCw,
  Search,
  Settings,
  Shield,
  Trash2,
  Users
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ThemeToggleButton } from '../../components/ThemeToggleButton';
import {
  AdminOverviewResponse,
  AdminProItem,
  AdminSystemConfig,
  clearAdminToken,
  deleteAdminProAccount,
  fetchAdminOverview,
  getAdminToken,
  grantAdminProBonusDays,
  loginAdmin,
  resetAdminClientPin,
  resetAdminProPassword,
  revalidateAdminPayment,
  sendAdminBroadcastPush,
  setAdminToken,
  toggleAdminProSelo,
  updateAdminProPlan,
  updateAdminSystemConfig
} from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import '../landing/landing.css';

type AdminTab = 'geral' | 'empreendedoras' | 'financeiro' | 'config' | 'clientes';

function formatCurrency(val: number): string {
  return val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatDateBR(iso?: string): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Belem',
    day: '2-digit',
    month: '2-digit',
    year: '2-digit'
  }).format(new Date(iso));
}

export function AdminPage() {
  const [authenticated, setAuthenticated] = useState(Boolean(getAdminToken()));
  const [password, setPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<AdminTab>('geral');
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Reset inline
  const [resetTargetId, setResetTargetId] = useState<string | null>(null);
  const [resetValue, setResetValue] = useState('');
  const [lastResetWhatsappUrl, setLastResetWhatsappUrl] = useState<string | null>(null);

  // Configurações globais (sem mexer no código)
  const [cfgForm, setCfgForm] = useState<AdminSystemConfig | null>(null);
  const [savingCfg, setSavingCfg] = useState(false);

  // Push broadcast em massa
  const [pushTitle, setPushTitle] = useState('');
  const [pushBody, setPushBody] = useState('');
  const [sendingPush, setSendingPush] = useState(false);

  function showToast(msg: string, waUrl?: string) {
    setToast(msg);
    setLastResetWhatsappUrl(waUrl || null);
    setTimeout(() => {
      setToast('');
      if (!waUrl) setLastResetWhatsappUrl(null);
    }, 5000);
  }

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetchAdminOverview();
      setData(res);
      setCfgForm(res.systemConfig);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearAdminToken();
        setAuthenticated(false);
      } else {
        setErrorMsg(err instanceof ApiError ? err.message : 'Erro ao carregar dados do admin.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authenticated) {
      void loadOverview();
    }
  }, [authenticated, loadOverview]);

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError('');
    try {
      const { token } = await loginAdmin(password);
      setAdminToken(token);
      setAuthenticated(true);
      setPassword('');
    } catch (err) {
      setLoginError(err instanceof ApiError ? err.message : 'Senha administrativa incorreta.');
    } finally {
      setLoginLoading(false);
    }
  }

  const filteredPros = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    if (!q) return data.profissionais;
    return data.profissionais.filter(
      (p) =>
        p.nomeFantasia.toLowerCase().includes(q) ||
        p.nome.toLowerCase().includes(q) ||
        p.whatsapp.includes(q.replace(/\D/g, '')) ||
        p.bairro.toLowerCase().includes(q)
    );
  }, [data, search]);

  const filteredClients = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    if (!q) return data.contasCliente;
    return data.contasCliente.filter(
      (c) => c.nome.toLowerCase().includes(q) || c.whatsapp.includes(q.replace(/\D/g, ''))
    );
  }, [data, search]);

  if (!authenticated) {
    return (
      <main className="dondoca-landing flex min-h-screen items-center justify-center px-4 py-8">
        <div className="w-full max-w-sm space-y-5">
          <div className="text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1F1918] text-white">
              <Shield className="h-6 w-6" aria-hidden="true" />
            </span>
            <h1 className="dondoca-titulo mt-3 text-2xl font-bold text-[#1F1918]">
              Administração Dondocca
            </h1>
            <p className="mt-1 text-xs text-[#635652]">Acesso restrito ao gestor da plataforma.</p>
          </div>

          <form onSubmit={handleLogin} className="dondoca-card-editorial space-y-4 p-6">
            {loginError && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {loginError}
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1F1918]">
                Senha administrativa
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-3 h-4 w-4 text-[#8E817C]" aria-hidden="true" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Digite a ADMIN_PASSWORD"
                  className="w-full rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] py-2.5 pl-9 pr-3 text-sm text-[#1F1918]"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loginLoading}
              className="dondoca-cta-primario w-full py-3 text-sm font-semibold disabled:opacity-60"
            >
              {loginLoading ? 'Validando...' : 'Entrar no Painel Admin'}
            </button>
          </form>
        </div>
      </main>
    );
  }

  return (
    <div className="dondoca-landing min-h-screen pb-14">
      <header className="sticky top-0 z-20 border-b border-[#EAE2DA] bg-[#1F1918] text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:px-6 sm:py-3.5">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#B81D4E] text-xs font-bold">
              <Shield className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="dondoca-titulo truncate text-sm font-bold leading-tight sm:text-base">
                Super Admin Dondocca
              </h1>
              <p className="truncate text-[11px] text-[#D6CBC4]">
                Gestão executiva, financeiro InfinitePay e configurações sem código
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <ThemeToggleButton variant="darkHeader" />
            <button
              type="button"
              onClick={() => void loadOverview()}
              disabled={loading}
              aria-label="Atualizar dados"
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 p-2 text-xs font-semibold hover:bg-white/20 sm:px-3 sm:py-1.5"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Atualizar</span>
            </button>
            <button
              type="button"
              onClick={() => {
                clearAdminToken();
                setAuthenticated(false);
              }}
              aria-label="Sair do painel admin"
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 p-2 text-xs font-semibold hover:bg-white/20 sm:px-3 sm:py-1.5"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-4 pt-5 sm:px-6">
        {toast && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#CBEAD7] bg-[#EBF7F0] px-4 py-2.5 text-xs font-semibold text-[#177245]">
            <span className="inline-flex items-center gap-1.5">
              <Check className="h-4 w-4" /> {toast}
            </span>
            {lastResetWhatsappUrl && (
              <a
                href={lastResetWhatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-md bg-[#177245] px-3 py-1 text-[11px] text-white"
              >
                <MessageCircle className="h-3 w-3" /> Enviar nova senha no WhatsApp
              </a>
            )}
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
            {errorMsg}
          </div>
        )}

        {/* Navegação de 5 Abas */}
        <nav className="flex flex-wrap gap-2">
          {(
            [
              { id: 'geral', label: 'Visão Geral & Saúde', icon: Activity },
              {
                id: 'empreendedoras',
                label: `Empreendedoras (${data?.profissionais.length ?? 0})`,
                icon: Users
              },
              {
                id: 'financeiro',
                label: `InfinitePay (${data?.pagamentos.length ?? 0})`,
                icon: CreditCard
              },
              { id: 'config', label: 'Configurações (Sem Código)', icon: Settings },
              {
                id: 'clientes',
                label: `Clientes (${data?.contasCliente.length ?? 0})`,
                icon: KeyRound
              }
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                tab === id
                  ? 'border-[#1F1918] bg-[#1F1918] text-white'
                  : 'border-[#EAE2DA] bg-white text-[#635652] hover:bg-[#FAF7F4]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {label}
            </button>
          ))}
        </nav>

        {/* ABA 1: VISÃO GERAL & SAÚDE */}
        {tab === 'geral' && data && (
          <div className="space-y-5">
            <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="dondoca-card-editorial p-4">
                <p className="text-[11px] font-semibold uppercase text-[#635652]">Receita no Mês</p>
                <p className="dondoca-titulo mt-1 text-2xl font-bold text-[#177245]">
                  {formatCurrency(data.kpis.receitaMesConfirmada)}
                </p>
                <p className="text-[11px] text-[#635652]">
                  Total histórico: {formatCurrency(data.kpis.receitaTotalConfirmada)}
                </p>
              </div>
              <div className="dondoca-card-editorial p-4">
                <p className="text-[11px] font-semibold uppercase text-[#635652]">MRR Estimado</p>
                <p className="dondoca-titulo mt-1 text-2xl font-bold text-[#B81D4E]">
                  {formatCurrency(data.kpis.mrrEstimado)}
                </p>
                <p className="text-[11px] text-[#635652]">
                  Conversão: <strong>{data.kpis.taxaConversaoPct}%</strong> ({data.kpis.porPlano.pro} Pro)
                </p>
              </div>
              <div className="dondoca-card-editorial p-4">
                <p className="text-[11px] font-semibold uppercase text-[#635652]">Empreendedoras</p>
                <p className="dondoca-titulo mt-1 text-2xl font-bold text-[#1F1918]">
                  {data.kpis.totalProfissionais}
                </p>
                <p className="text-[11px] text-[#635652]">
                  {data.kpis.porPlano.trial} trial • {data.kpis.prosComZapConectado} com Zap ativo
                </p>
              </div>
              <div className="dondoca-card-editorial p-4">
                <p className="text-[11px] font-semibold uppercase text-[#635652]">Uso da Plataforma</p>
                <p className="dondoca-titulo mt-1 text-2xl font-bold text-[#1F1918]">
                  {data.kpis.totalAgendamentos}
                </p>
                <p className="text-[11px] text-[#635652]">
                  agendamentos • {data.kpis.totalContasCliente} clientes
                </p>
              </div>
            </section>

            {/* Saúde ao vivo */}
            <section className="dondoca-card-editorial space-y-3 p-5">
              <h2 className="text-sm font-bold text-[#1F1918]">Saúde da Infraestrutura (Ao Vivo)</h2>
              <div className="grid gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] p-3 text-xs">
                  <p className="text-[#635652]">WhatsApp Worker</p>
                  <p
                    className={`mt-1 font-bold ${
                      data.saude.whatsappWorkerOnline ? 'text-[#177245]' : 'text-red-600'
                    }`}
                  >
                    {data.saude.whatsappWorkerOnline ? '● ONLINE' : '● OFFLINE'}
                  </p>
                  <p className="mt-0.5 truncate text-[10px] text-[#8E817C]">
                    Provider: {data.saude.whatsappProvider}
                  </p>
                </div>
                <div className="rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] p-3 text-xs">
                  <p className="text-[#635652]">Notificações Push (VAPID)</p>
                  <p
                    className={`mt-1 font-bold ${
                      data.saude.pushConfigured ? 'text-[#177245]' : 'text-[#B45309]'
                    }`}
                  >
                    {data.saude.pushConfigured ? '● ATIVO' : '● PENDENTE'}
                  </p>
                </div>
                <div className="rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] p-3 text-xs">
                  <p className="text-[#635652]">InfinitePay Checkout</p>
                  <p
                    className={`mt-1 font-bold ${
                      data.saude.infinitePayConfigured ? 'text-[#177245]' : 'text-[#B45309]'
                    }`}
                  >
                    {data.saude.infinitePayConfigured ? '● CONFIGURADO' : '● PENDENTE'}
                  </p>
                </div>
                <div className="rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] p-3 text-xs">
                  <p className="text-[#635652]">WhatsApp (últimas 24h)</p>
                  <p className="mt-1 font-bold text-[#1F1918]">
                    {data.saude.msgsEnviadas24h} enviadas / {data.saude.msgsFalhas24h} falhas
                  </p>
                </div>
              </div>
            </section>

            {/* Alertas de vencimento nos próximos 3 dias */}
            {data.vencendoEm3Dias.length > 0 && (
              <section className="rounded-2xl border border-[#F5D0A9] bg-[#FEF6E7] p-4 space-y-2.5">
                <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#92400E]">
                  <AlertTriangle className="h-4 w-4" /> Vencendo nos próximos 3 dias (
                  {data.vencendoEm3Dias.length})
                </p>
                <div className="space-y-2">
                  {data.vencendoEm3Dias.map((item) => (
                    <div
                      key={item._id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs"
                    >
                      <div>
                        <strong className="text-[#1F1918]">{item.nomeFantasia}</strong>
                        <span className="ml-2 text-[#635652]">
                          ({item.tipo.toUpperCase()} vence em {formatDateBR(item.venceEm)})
                        </span>
                      </div>
                      <a
                        href={`https://wa.me/${item.whatsapp}?text=${encodeURIComponent(
                          `Oi ${item.nomeFantasia}! Tudo bem? Vi que seu acesso no Dondocca vence em breve. Qualquer dúvida para renovar direto no painel, estou por aqui!`
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-[#177245] px-3 py-1 text-[11px] font-bold text-white"
                      >
                        <MessageCircle className="h-3 w-3" /> Chamar
                      </a>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        {/* ABA 2: EMPREENDEDORAS */}
        {tab === 'empreendedoras' && data && (
          <section className="space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#8E817C]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por nome, espaço, WhatsApp ou bairro..."
                className="w-full rounded-xl border border-[#EAE2DA] bg-white py-2 pl-9 pr-3 text-xs text-[#1F1918]"
              />
            </div>

            {filteredPros.map((pro) => (
              <article key={pro._id} className="dondoca-card-editorial space-y-3 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-[#1F1918]">{pro.nomeFantasia}</h3>
                      {pro.seloVerificado && (
                        <BadgeCheck className="h-4 w-4 text-[#177245]" aria-label="Verificada" />
                      )}
                      {pro.whatsappConexao?.status === 'conectado' && (
                        <span className="rounded-full bg-[#EBF7F0] px-2 py-0.5 text-[10px] font-bold text-[#177245]">
                          Zap conectado
                        </span>
                      )}
                      {(pro.totalIndicacoesConvertidas || 0) > 0 && (
                        <span className="rounded-full bg-[#FDF1F5] px-2 py-0.5 text-[10px] font-bold text-[#B81D4E]">
                          🎁 {pro.totalIndicacoesConvertidas} indicações
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#635652]">
                      {pro.nome} • {pro.whatsapp} • {pro.bairro} •{' '}
                      <strong>{pro.totalAgendamentos} agendamentos</strong>
                    </p>
                    <p className="text-[11px] text-[#8E817C]">
                      Criada em {formatDateBR(pro.createdAt)} • Validade Pro:{' '}
                      <strong>{formatDateBR(pro.assinaturaValidaAte)}</strong> • Trial até:{' '}
                      {formatDateBR(pro.trialTerminaEm)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <select
                      value={pro.statusAssinatura}
                      onChange={async (e) => {
                        const nextPlan = e.target.value as AdminProItem['statusAssinatura'];
                        await updateAdminProPlan(pro._id, nextPlan);
                        await loadOverview();
                        showToast(`Plano de ${pro.nomeFantasia} atualizado para ${nextPlan}.`);
                      }}
                      className="rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-2.5 py-1.5 text-xs font-semibold text-[#1F1918]"
                    >
                      <option value="trial">Trial</option>
                      <option value="pro">Pro</option>
                      <option value="pro_plus">Pro+</option>
                      <option value="free">Free</option>
                      <option value="suspenso">Suspenso</option>
                    </select>

                    <button
                      type="button"
                      onClick={async () => {
                        await grantAdminProBonusDays(pro._id, 30);
                        await loadOverview();
                        showToast(`+30 dias de bônus creditados para ${pro.nomeFantasia}!`);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#177245] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#125a36]"
                    >
                      <Gift className="h-3.5 w-3.5" /> +30d
                    </button>

                    <button
                      type="button"
                      onClick={async () => {
                        await toggleAdminProSelo(pro._id);
                        await loadOverview();
                        showToast(`Selo verificado de ${pro.nomeFantasia} atualizado.`);
                      }}
                      className="rounded-lg border border-[#EAE2DA] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1F1918] hover:bg-[#FAF7F4]"
                    >
                      {pro.seloVerificado ? 'Tirar selo' : 'Dar selo'}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setResetTargetId(resetTargetId === pro._id ? null : pro._id);
                        setResetValue('');
                      }}
                      className="rounded-lg border border-[#EAE2DA] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#B81D4E]"
                    >
                      Reset senha
                    </button>

                    <Link
                      to={`/m/${pro.slug}`}
                      target="_blank"
                      className="rounded-lg border border-[#EAE2DA] p-1.5 text-[#635652] hover:text-[#1F1918]"
                      title="Abrir página pública"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>

                    <button
                      type="button"
                      onClick={async () => {
                        if (
                          !window.confirm(
                            `Tem certeza que deseja EXCLUIR permanentemente "${pro.nomeFantasia}" e todos os agendamentos dela?`
                          )
                        ) {
                          return;
                        }
                        await deleteAdminProAccount(pro._id);
                        await loadOverview();
                        showToast(`Conta "${pro.nomeFantasia}" excluída.`);
                      }}
                      className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                      title="Excluir conta de teste"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {resetTargetId === pro._id && (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] p-3">
                    <input
                      type="text"
                      value={resetValue}
                      onChange={(e) => setResetValue(e.target.value)}
                      placeholder="Nova senha (mín. 6 caracteres)"
                      className="flex-1 rounded-lg border border-[#EAE2DA] bg-white px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        if (resetValue.length < 6) return;
                        await resetAdminProPassword(pro._id, resetValue);
                        const waUrl = `https://wa.me/${pro.whatsapp}?text=${encodeURIComponent(
                          `Oi ${pro.nomeFantasia}! Redefinimos sua senha de acesso ao Dondocca. Sua nova senha provisória é: ${resetValue}`
                        )}`;
                        setResetTargetId(null);
                        setResetValue('');
                        showToast(`Senha de ${pro.nomeFantasia} alterada!`, waUrl);
                      }}
                      className="rounded-lg bg-[#B81D4E] px-3 py-1.5 text-xs font-bold text-white"
                    >
                      Salvar nova senha
                    </button>
                  </div>
                )}
              </article>
            ))}
          </section>
        )}

        {/* ABA 3: FINANCEIRO INFINITEPAY */}
        {tab === 'financeiro' && data && (
          <section className="dondoca-card-editorial space-y-3 p-5">
            <h2 className="text-sm font-bold text-[#1F1918]">
              Extrato de Cobranças InfinitePay ({data.pagamentos.length})
            </h2>
            {data.pagamentos.length === 0 ? (
              <p className="text-xs text-[#635652]">Nenhum checkout InfinitePay gerado ainda.</p>
            ) : (
              <div className="space-y-2">
                {data.pagamentos.map((pg) => (
                  <div
                    key={pg.orderNsu}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] p-3 text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#1F1918]">
                        {pg.profissional?.nomeFantasia || 'Conta removida'} •{' '}
                        {formatCurrency(pg.valorCentavos / 100)}
                      </p>
                      <p className="text-[11px] text-[#635652]">
                        Pedido: <span className="font-mono">{pg.orderNsu}</span> • Criado em{' '}
                        {formatDateBR(pg.createdAt)}
                        {pg.captureMethod ? ` • ${pg.captureMethod.toUpperCase()}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                          pg.status === 'pago'
                            ? 'bg-[#EBF7F0] text-[#177245]'
                            : 'bg-[#FEF6E7] text-[#B45309]'
                        }`}
                      >
                        {pg.status}
                      </span>
                      {pg.status !== 'pago' && (
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await revalidateAdminPayment(pg.orderNsu);
                            await loadOverview();
                            showToast(
                              res.confirmed
                                ? 'Pagamento confirmado na InfinitePay e 30 dias liberados!'
                                : 'Ainda não consta como pago na InfinitePay.'
                            );
                          }}
                          className="rounded-lg bg-[#1F1918] px-3 py-1 text-[11px] font-semibold text-white"
                        >
                          Revalidar
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* ABA 4: CONFIGURAÇÕES GLOBAIS SEM CÓDIGO + PUSH BROADCAST */}
        {tab === 'config' && cfgForm && (
          <div className="grid gap-5 lg:grid-cols-2">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSavingCfg(true);
                try {
                  await updateAdminSystemConfig(cfgForm);
                  await loadOverview();
                  showToast('Configurações globais salvas e ativas em produção!');
                } catch (err) {
                  setErrorMsg(err instanceof ApiError ? err.message : 'Erro ao salvar.');
                } finally {
                  setSavingCfg(false);
                }
              }}
              className="dondoca-card-editorial space-y-4 p-5"
            >
              <h2 className="text-sm font-bold text-[#1F1918]">
                Configurações Comerciais (Sem Mexer no Código)
              </h2>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#1F1918]">
                    Preço Assinatura (R$)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min={1}
                    value={cfgForm.precoAssinaturaCentavos / 100}
                    onChange={(e) =>
                      setCfgForm({
                        ...cfgForm,
                        precoAssinaturaCentavos: Math.round(Number(e.target.value) * 100)
                      })
                    }
                    className="w-full rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#1F1918]">
                    Dias de Trial Grátis
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={90}
                    value={cfgForm.diasTrial}
                    onChange={(e) => setCfgForm({ ...cfgForm, diasTrial: Number(e.target.value) })}
                    className="w-full rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2 text-sm font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#CBEAD7] bg-[#EDF8F2] p-3">
                <label className="flex items-center gap-2 text-xs font-bold text-[#145C38]">
                  <input
                    type="checkbox"
                    checked={cfgForm.indicacaoAtiva}
                    onChange={(e) => setCfgForm({ ...cfgForm, indicacaoAtiva: e.target.checked })}
                    className="h-4 w-4 accent-[#177245]"
                  />
                  Indique e Ganhe ativo
                </label>
                <div>
                  <label className="mb-0.5 block text-[11px] font-semibold text-[#145C38]">
                    Dias de bônus por indicação
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={cfgForm.diasBonusIndicacao}
                    onChange={(e) =>
                      setCfgForm({ ...cfgForm, diasBonusIndicacao: Number(e.target.value) })
                    }
                    className="w-full rounded-lg border border-[#CBEAD7] bg-white px-2.5 py-1.5 text-xs font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#1F1918]">
                  WhatsApp do Suporte Oficial (com 55 + DDD)
                </label>
                <input
                  type="text"
                  value={cfgForm.suporteWhatsapp}
                  onChange={(e) => setCfgForm({ ...cfgForm, suporteWhatsapp: e.target.value })}
                  className="w-full rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2 text-sm"
                />
              </div>

              <div className="space-y-2 rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] p-3">
                <label className="flex items-center gap-2 text-xs font-bold text-[#1F1918]">
                  <input
                    type="checkbox"
                    checked={cfgForm.avisoGlobalAtivo}
                    onChange={(e) => setCfgForm({ ...cfgForm, avisoGlobalAtivo: e.target.checked })}
                    className="h-4 w-4 accent-[#B81D4E]"
                  />
                  Exibir Aviso Global no topo do painel de todas as empreendedoras
                </label>
                <textarea
                  rows={2}
                  maxLength={260}
                  value={cfgForm.avisoGlobalTexto}
                  onChange={(e) => setCfgForm({ ...cfgForm, avisoGlobalTexto: e.target.value })}
                  placeholder="Ex: Novidade! Agora suas clientes podem agendar combos de serviços!"
                  className="w-full rounded-lg border border-[#EAE2DA] bg-white px-3 py-2 text-xs"
                />
              </div>

              <button
                type="submit"
                disabled={savingCfg}
                className="dondoca-cta-primario w-full py-3 text-sm font-semibold disabled:opacity-60"
              >
                {savingCfg ? 'Salvando...' : 'Salvar Configurações Globais'}
              </button>
            </form>

            {/* Envio de Push Oficial em Massa */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSendingPush(true);
                try {
                  const res = await sendAdminBroadcastPush({ title: pushTitle, body: pushBody });
                  setPushTitle('');
                  setPushBody('');
                  showToast(`Comunicado Push disparado para ${res.sentTo} empreendedoras!`);
                } catch (err) {
                  setErrorMsg(err instanceof ApiError ? err.message : 'Erro ao enviar Push.');
                } finally {
                  setSendingPush(false);
                }
              }}
              className="dondoca-card-editorial space-y-4 p-5"
            >
              <div className="flex items-center gap-2">
                <BellRing className="h-4 w-4 text-[#B81D4E]" />
                <h2 className="text-sm font-bold text-[#1F1918]">
                  Enviar Notificação Push em Massa (Todas Empreendedoras)
                </h2>
              </div>
              <p className="text-xs text-[#635652]">
                Dispara um alerta imediato na tela do celular de todas as empreendedoras ativas com
                notificações ligadas.
              </p>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#1F1918]">Título</label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={pushTitle}
                  onChange={(e) => setPushTitle(e.target.value)}
                  placeholder="Ex: Novidade no Dondocca!"
                  className="w-full rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#1F1918]">Mensagem</label>
                <textarea
                  rows={3}
                  required
                  maxLength={200}
                  value={pushBody}
                  onChange={(e) => setPushBody(e.target.value)}
                  placeholder="Ex: Agora você pode compartilhar suas avaliações 5 estrelas direto nos Status!"
                  className="w-full rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={sendingPush}
                className="w-full rounded-xl bg-[#1F1918] py-3 text-sm font-bold text-white hover:bg-[#3A2F2D] disabled:opacity-60"
              >
                {sendingPush ? 'Enviando...' : 'Disparar Push Oficial Agora'}
              </button>
            </form>
          </div>
        )}

        {/* ABA 5: CLIENTES */}
        {tab === 'clientes' && data && (
          <section className="space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#8E817C]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar cliente por nome ou WhatsApp..."
                className="w-full rounded-xl border border-[#EAE2DA] bg-white py-2 pl-9 pr-3 text-xs text-[#1F1918]"
              />
            </div>

            {filteredClients.map((cli) => (
              <article key={cli._id} className="dondoca-card-editorial space-y-2.5 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-[#1F1918]">{cli.nome}</p>
                    <p className="text-xs text-[#635652]">
                      {cli.whatsapp} • Cadastro: {formatDateBR(cli.createdAt)}
                      {cli.tentativasFalhas > 0 ? ` • ${cli.tentativasFalhas} tentativa(s) falha(s)` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setResetTargetId(resetTargetId === cli._id ? null : cli._id);
                      setResetValue('');
                    }}
                    className="rounded-lg border border-[#EAE2DA] bg-white px-3 py-1.5 text-xs font-semibold text-[#B81D4E]"
                  >
                    Resetar PIN
                  </button>
                </div>

                {resetTargetId === cli._id && (
                  <div className="flex items-center gap-2 rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] p-3">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={resetValue}
                      onChange={(e) => setResetValue(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="Novo PIN (4 números)"
                      className="flex-1 rounded-lg border border-[#EAE2DA] bg-white px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        if (resetValue.length !== 4) return;
                        await resetAdminClientPin(cli._id, resetValue);
                        const waUrl = `https://wa.me/${cli.whatsapp}?text=${encodeURIComponent(
                          `Oi ${cli.nome}! Redefinimos seu PIN de acesso em Meus Horários (Dondocca). Seu novo PIN de 4 números é: ${resetValue}`
                        )}`;
                        setResetTargetId(null);
                        setResetValue('');
                        showToast(`PIN de ${cli.nome} redefinido!`, waUrl);
                      }}
                      className="rounded-lg bg-[#B81D4E] px-3 py-1.5 text-xs font-bold text-white"
                    >
                      Salvar PIN
                    </button>
                  </div>
                )}
              </article>
            ))}
          </section>
        )}
      </main>
    </div>
  );
}
