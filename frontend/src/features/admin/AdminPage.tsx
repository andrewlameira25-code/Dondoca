import {
  AlertTriangle,
  BadgeCheck,
  Check,
  ExternalLink,
  KeyRound,
  Lock,
  LogOut,
  MessageCircle,
  RefreshCw,
  Search,
  Shield,
  Users
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AdminOverviewResponse,
  AdminProItem,
  clearAdminToken,
  fetchAdminOverview,
  getAdminToken,
  loginAdmin,
  resetAdminClientPin,
  resetAdminProPassword,
  setAdminToken,
  toggleAdminProSelo,
  updateAdminProPlan
} from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import '../landing/landing.css';

type AdminTab = 'empreendedoras' | 'clientes';

function formatCurrency(val: number): string {
  return val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function AdminPage() {
  const [authenticated, setAuthenticated] = useState(Boolean(getAdminToken()));
  const [password, setPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<AdminTab>('empreendedoras');
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Controle de reset de senha/PIN inline
  const [resetTargetId, setResetTargetId] = useState<string | null>(null);
  const [resetValue, setResetValue] = useState('');
  const [lastResetWhatsappUrl, setLastResetWhatsappUrl] = useState<string | null>(null);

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
      loadOverview();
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
      setLoginError(err instanceof ApiError ? err.message : 'Erro ao autenticar.');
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
        p.nome.toLowerCase().includes(q) ||
        p.nomeFantasia.toLowerCase().includes(q) ||
        p.bairro.toLowerCase().includes(q) ||
        p.whatsapp.includes(q)
    );
  }, [data, search]);

  const filteredClientes = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    if (!q) return data.contasCliente;
    return data.contasCliente.filter(
      (c) => c.nome.toLowerCase().includes(q) || c.whatsapp.includes(q)
    );
  }, [data, search]);

  if (!authenticated) {
    return (
      <main className="dondoca-landing flex min-h-screen items-center justify-center px-4 py-10">
        <div className="dondoca-card-editorial w-full max-w-sm space-y-5 p-6">
          <div className="text-center">
            <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#1F1918] text-white">
              <Shield className="h-5 w-5" aria-hidden="true" />
            </span>
            <h1 className="dondoca-titulo mt-3 text-xl font-bold text-[#1F1918]">
              Admin • Dondocca
            </h1>
            <p className="mt-1 text-xs text-[#635652]">Acesso restrito da administração.</p>
          </div>

          {loginError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
            >
              {loginError}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-3.5">
            <div>
              <label htmlFor="admin-pass" className="mb-1 block text-xs font-semibold text-[#1F1918]">
                Senha Mestra (ADMIN_PASSWORD)
              </label>
              <input
                id="admin-pass"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Digite a senha administrativa"
                className="w-full rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2.5 text-sm text-[#1F1918] focus:border-[#B81D4E] focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loginLoading}
              className="dondoca-cta-primario inline-flex w-full items-center justify-center gap-1.5 py-3 text-sm font-semibold disabled:opacity-60"
            >
              <Lock className="h-4 w-4" aria-hidden="true" />
              {loginLoading ? 'Verificando...' : 'Entrar no Admin'}
            </button>
          </form>
        </div>
      </main>
    );
  }

  return (
    <div className="dondoca-landing min-h-screen pb-14">
      <header className="sticky top-0 z-20 border-b border-[#EAE2DA] bg-[#1F1918] text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3.5">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-[#F9A8C3]" aria-hidden="true" />
            <div>
              <h1 className="dondoca-titulo text-base font-bold">Painel Admin • Dondocca</h1>
              <p className="text-[11px] text-[#D6CBC4]">Gestão global, planos e reset de senhas</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadOverview}
              aria-label="Atualizar dados"
              className="rounded-lg border border-white/15 p-2 text-white/80 hover:bg-white/10"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => {
                clearAdminToken();
                setAuthenticated(false);
              }}
              aria-label="Sair do admin"
              className="rounded-lg border border-white/15 p-2 text-white/80 hover:bg-white/10"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-5 px-4 pt-5">
        {toast && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#CBEAD7] bg-[#EBF7F0] px-4 py-3 text-xs font-semibold text-[#177245]">
            <span className="inline-flex items-center gap-1.5">
              <Check className="h-4 w-4" aria-hidden="true" /> {toast}
            </span>
            {lastResetWhatsappUrl && (
              <a
                href={lastResetWhatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-md bg-[#177245] px-3 py-1.5 text-white hover:bg-[#125a36]"
              >
                <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" /> Enviar nova senha no
                WhatsApp
              </a>
            )}
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
            {errorMsg}
          </div>
        )}

        {/* KPIs */}
        {data && (
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <div className="dondoca-card-editorial p-4">
              <p className="text-[11px] font-semibold text-[#635652]">Empreendedoras</p>
              <p className="dondoca-titulo mt-1 text-2xl font-bold text-[#1F1918]">
                {data.kpis.totalProfissionais}
              </p>
              <p className="text-[10px] text-[#635652]">
                {data.kpis.porPlano.trial} trial • {data.kpis.porPlano.pro} pro
              </p>
            </div>

            <div className="dondoca-card-editorial p-4">
              <p className="text-[11px] font-semibold text-[#635652]">MRR Estimado</p>
              <p className="dondoca-titulo mt-1 text-2xl font-bold text-[#177245]">
                {formatCurrency(data.kpis.mrrEstimado)}
              </p>
              <p className="text-[10px] text-[#635652]">Recorrente ativo</p>
            </div>

            <div className="dondoca-card-editorial p-4">
              <p className="text-[11px] font-semibold text-[#635652]">Trial sem ativação</p>
              <p className="dondoca-titulo mt-1 text-2xl font-bold text-[#B45309]">
                {data.kpis.trialSemAtivacao}
              </p>
              <p className="text-[10px] text-[#635652]">0 agendamentos</p>
            </div>

            <div className="dondoca-card-editorial p-4">
              <p className="text-[11px] font-semibold text-[#635652]">Contas Clientes</p>
              <p className="dondoca-titulo mt-1 text-2xl font-bold text-[#1F1918]">
                {data.kpis.totalContasCliente}
              </p>
              <p className="text-[10px] text-[#635652]">
                {data.kpis.totalFichasClientes} fichas totais
              </p>
            </div>

            <div className="dondoca-card-editorial col-span-2 p-4 lg:col-span-1">
              <p className="text-[11px] font-semibold text-[#635652]">Agendamentos</p>
              <p className="dondoca-titulo mt-1 text-2xl font-bold text-[#B81D4E]">
                {data.kpis.totalAgendamentos}
              </p>
              <p className="text-[10px] text-[#635652]">Total na plataforma</p>
            </div>
          </section>
        )}

        {/* Abas + Busca */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setTab('empreendedoras');
                setResetTargetId(null);
              }}
              className={`rounded-xl px-4 py-2 text-xs font-semibold ${
                tab === 'empreendedoras'
                  ? 'bg-[#1F1918] text-white'
                  : 'border border-[#EAE2DA] bg-white text-[#635652]'
              }`}
            >
              Empreendedoras ({data?.profissionais.length ?? 0})
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('clientes');
                setResetTargetId(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
                tab === 'clientes'
                  ? 'bg-[#1F1918] text-white'
                  : 'border border-[#EAE2DA] bg-white text-[#635652]'
              }`}
            >
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              Clientes PIN ({data?.contasCliente.length ?? 0})
            </button>
          </div>

          <div className="relative sm:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#635652]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar nome, bairro ou WhatsApp..."
              className="w-full rounded-xl border border-[#EAE2DA] bg-white py-2 pl-9 pr-3 text-xs text-[#1F1918]"
            />
          </div>
        </div>

        {/* ABA EMPREENDEDORAS */}
        {tab === 'empreendedoras' && (
          <section className="space-y-3">
            {filteredPros.map((pro) => (
              <article key={pro._id} className="dondoca-card-editorial space-y-3 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h2 className="text-sm font-bold text-[#1F1918]">{pro.nomeFantasia}</h2>
                      {pro.seloVerificado && (
                        <BadgeCheck className="h-4 w-4 text-[#177245]" aria-label="Verificada" />
                      )}
                      {pro.statusAssinatura === 'trial' && pro.totalAgendamentos === 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF6E7] px-2 py-0.5 text-[10px] font-semibold text-[#B45309]">
                          <AlertTriangle className="h-3 w-3" /> 0 agendamentos
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#635652]">
                      {pro.nome} • {pro.bairro} • {pro.whatsapp} •{' '}
                      <strong>{pro.totalAgendamentos} agendamento(s)</strong>
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      aria-label={`Plano de ${pro.nomeFantasia}`}
                      value={pro.statusAssinatura}
                      onChange={async (e) => {
                        const novoPlano = e.target.value as AdminProItem['statusAssinatura'];
                        await updateAdminProPlan(pro._id, novoPlano);
                        await loadOverview();
                        showToast(`Plano de ${pro.nomeFantasia} alterado para ${novoPlano.toUpperCase()}.`);
                      }}
                      className="rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-2.5 py-1.5 text-xs font-semibold text-[#1F1918]"
                    >
                      <option value="trial">Trial</option>
                      <option value="free">Free</option>
                      <option value="pro">Pro (R$ 10)</option>
                      <option value="pro_plus">Pro+ (R$ 19,90)</option>
                      <option value="suspenso">Suspenso</option>
                    </select>

                    <Link
                      to={`/m/${pro.slug}`}
                      target="_blank"
                      className="rounded-lg border border-[#EAE2DA] p-1.5 text-[#635652] hover:bg-[#FAF7F4]"
                      title="Abrir página pública"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </Link>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-[#F4EEE8] pt-2.5">
                  <button
                    type="button"
                    onClick={async () => {
                      await toggleAdminProSelo(pro._id);
                      await loadOverview();
                      showToast(`Selo verificado atualizado para ${pro.nomeFantasia}.`);
                    }}
                    className="rounded-md border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-1.5 text-xs font-semibold text-[#1F1918] hover:bg-[#F4EEE8]"
                  >
                    {pro.seloVerificado ? 'Remover Selo' : 'Dar Selo Verificado'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setResetTargetId(resetTargetId === pro._id ? null : pro._id);
                      setResetValue('');
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-[#E8C5D1] bg-[#FDF1F5] px-3 py-1.5 text-xs font-semibold text-[#B81D4E]"
                  >
                    <KeyRound className="h-3.5 w-3.5" aria-hidden="true" /> Resetar Senha
                  </button>

                  <a
                    href={`https://wa.me/${pro.whatsapp}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-md bg-[#EBF7F0] px-3 py-1.5 text-xs font-semibold text-[#177245]"
                  >
                    <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" /> WhatsApp
                  </a>
                </div>

                {resetTargetId === pro._id && (
                  <div className="flex gap-2 rounded-xl bg-[#FAF7F4] p-3 border border-[#EAE2DA]">
                    <input
                      type="text"
                      value={resetValue}
                      onChange={(e) => setResetValue(e.target.value)}
                      placeholder="Nova senha temporária (mín. 6 chars)"
                      className="flex-1 rounded-lg border border-[#EAE2DA] bg-white px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await resetAdminProPassword(pro._id, resetValue);
                          const waUrl = `https://wa.me/${pro.whatsapp}?text=${encodeURIComponent(
                            `Oi ${pro.nome}! Aqui é o Suporte da Dondocca. Sua senha foi redefinida para: ${resetValue}\nAcesse em: https://dondocca.vercel.app/entrar`
                          )}`;
                          setResetTargetId(null);
                          setResetValue('');
                          showToast(`Senha de ${pro.nomeFantasia} redefinida!`, waUrl);
                        } catch (err) {
                          setErrorMsg(err instanceof ApiError ? err.message : 'Erro ao resetar senha.');
                        }
                      }}
                      className="dondoca-cta-primario px-3.5 py-1.5 text-xs font-semibold"
                    >
                      Salvar nova senha
                    </button>
                  </div>
                )}
              </article>
            ))}
          </section>
        )}

        {/* ABA CONTAS DE CLIENTES (PIN 4 DÍGITOS) */}
        {tab === 'clientes' && (
          <section className="space-y-3">
            {filteredClientes.length === 0 ? (
              <div className="dondoca-card-editorial p-6 text-center text-xs text-[#635652]">
                Nenhuma conta de cliente cadastrada em /cliente ainda.
              </div>
            ) : (
              filteredClientes.map((cli) => {
                const bloqueada = cli.bloqueadoAte && new Date(cli.bloqueadoAte) > new Date();
                return (
                  <article key={cli._id} className="dondoca-card-editorial space-y-3 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-[#1F1918]">{cli.nome}</p>
                        <p className="text-xs text-[#635652]">{cli.whatsapp}</p>
                        {bloqueada && (
                          <span className="mt-1 inline-block rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-semibold text-red-700">
                            Bloqueada por tentativas
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setResetTargetId(resetTargetId === cli._id ? null : cli._id);
                          setResetValue('');
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-[#E8C5D1] bg-[#FDF1F5] px-3 py-1.5 text-xs font-semibold text-[#B81D4E]"
                      >
                        <KeyRound className="h-3.5 w-3.5" aria-hidden="true" /> Resetar PIN (4
                        números)
                      </button>
                    </div>

                    {resetTargetId === cli._id && (
                      <div className="flex gap-2 rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] p-3">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={4}
                          value={resetValue}
                          onChange={(e) => setResetValue(e.target.value.replace(/\D/g, '').slice(0, 4))}
                          placeholder="Novo PIN (4 números)"
                          className="w-40 rounded-lg border border-[#EAE2DA] bg-white px-3 py-1.5 font-mono text-xs"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await resetAdminClientPin(cli._id, resetValue);
                              const waUrl = `https://wa.me/${cli.whatsapp}?text=${encodeURIComponent(
                                `Oi ${cli.nome}! Aqui é o Suporte da Dondocca. Sua nova senha de 4 números é: ${resetValue}\nAcesse seus horários em: https://dondocca.vercel.app/cliente`
                              )}`;
                              setResetTargetId(null);
                              setResetValue('');
                              showToast(`PIN de ${cli.nome} redefinido e desbloqueado!`, waUrl);
                              await loadOverview();
                            } catch (err) {
                              setErrorMsg(err instanceof ApiError ? err.message : 'Erro ao resetar PIN.');
                            }
                          }}
                          className="dondoca-cta-primario px-3.5 py-1.5 text-xs font-semibold"
                        >
                          Salvar novo PIN
                        </button>
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </section>
        )}
      </main>
    </div>
  );
}
