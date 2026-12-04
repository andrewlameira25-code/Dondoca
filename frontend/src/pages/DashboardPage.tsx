import {
  AlertTriangle,
  Ban,
  CalendarDays,
  Check,
  Copy,
  Download,
  ExternalLink,
  LogOut,
  Plus,
  QrCode,
  Settings,
  Sparkles,
  Trash2,
  Users,
  Wallet
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  addClienteNota,
  ApiError,
  BloqueioItem,
  CaixaResumo,
  clearToken,
  ClienteItem,
  createBloqueio,
  deleteBloqueio,
  exportClientesLGPD,
  fetchBloqueios,
  fetchCaixaHoje,
  fetchClientes,
  fetchMyProfile,
  fetchProBookings,
  getToken,
  ProBookingItem,
  updateProBookingStatus
} from '../lib/api';
import { Profissional } from '../types/profile';

type Tab = 'hoje' | 'clientes' | 'bloqueios';

function getTodayBelemYMD(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Belem',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());
}

function formatTimeBelem(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Belem',
    hour: '2-digit',
    minute: '2-digit'
  }).format(new Date(iso));
}

function formatDateTimeBelem(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Belem',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  }).format(new Date(iso));
}

function formatCurrency(val: number): string {
  return val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function DashboardPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('hoje');
  const [pro, setPro] = useState<Profissional | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  // Aba Hoje
  const [selectedDate, setSelectedDate] = useState(getTodayBelemYMD());
  const [bookings, setBookings] = useState<ProBookingItem[]>([]);
  const [caixa, setCaixa] = useState<CaixaResumo | null>(null);
  const [concludingId, setConcludingId] = useState<string | null>(null);

  // Aba Clientes
  const [clientes, setClientes] = useState<ClienteItem[]>([]);
  const [searchCliente, setSearchCliente] = useState('');
  const [notaDraft, setNotaDraft] = useState<Record<string, string>>({});

  // Aba Bloqueios
  const [bloqueios, setBloqueios] = useState<BloqueioItem[]>([]);
  const [bloqData, setBloqData] = useState(getTodayBelemYMD());
  const [bloqInicio, setBloqInicio] = useState('14:00');
  const [bloqFim, setBloqFim] = useState('18:00');
  const [bloqMotivo, setBloqMotivo] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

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

  useEffect(() => {
    if (!getToken()) {
      navigate('/entrar');
      return;
    }

    fetchMyProfile()
      .then(async ({ profissional }) => {
        setPro(profissional);
        await Promise.all([loadDayData(selectedDate), loadClientes(), loadBloqueios()]);
      })
      .catch(() => {
        clearToken();
        navigate('/entrar');
      })
      .finally(() => setLoading(false));
  }, [navigate, selectedDate, loadDayData, loadClientes, loadBloqueios]);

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
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Erro ao atualizar atendimento.');
    }
  }

  async function handleAddNota(clienteId: string) {
    const texto = (notaDraft[clienteId] || '').trim();
    if (texto.length < 2) return;
    setErrorMsg('');
    try {
      await addClienteNota(clienteId, texto);
      setNotaDraft((prev) => ({ ...prev, [clienteId]: '' }));
      await loadClientes(searchCliente);
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Erro ao salvar nota.');
    }
  }

  async function handleExportLGPD() {
    try {
      const data = await exportClientesLGPD();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `carteira-${pro?.slug || 'dondoca'}-lgpd.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setErrorMsg('Erro ao exportar carteira LGPD.');
    }
  }

  async function handleCreateBloqueio(e: FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    try {
      await createBloqueio({
        data: bloqData,
        horaInicio: bloqInicio,
        horaFim: bloqFim,
        motivo: bloqMotivo
      });
      setBloqMotivo('');
      await loadBloqueios();
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Erro ao criar bloqueio.');
    }
  }

  async function handleDeleteBloqueio(id: string) {
    await deleteBloqueio(id);
    await loadBloqueios();
  }

  if (loading || !pro) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-sm text-slate-500">
        Carregando painel...
      </main>
    );
  }

  const publicUrl = `${window.location.origin}/m/${pro.slug}`;

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      {/* Topo */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white px-4 py-3">
        <div className="mx-auto flex max-w-md items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5">
              <h1 className="text-base font-bold text-slate-900">{pro.nomeFantasia}</h1>
              <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-brand-700">
                {pro.statusAssinatura}
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-500">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(publicUrl);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
                className="inline-flex items-center gap-1 font-medium text-brand-600 hover:underline"
              >
                <Copy className="h-3 w-3" /> {copied ? 'Link copiado!' : `/m/${pro.slug}`}
              </button>
              <Link to={`/m/${pro.slug}`} className="inline-flex items-center gap-0.5 hover:text-slate-800">
                <ExternalLink className="h-3 w-3" /> Abrir
              </Link>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <Link
              to="/onboarding"
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
              title="Editar página e serviços"
            >
              <Settings className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={() => {
                clearToken();
                navigate('/entrar');
              }}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
              title="Sair"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-md space-y-4 px-4 pt-4">
        <div className="grid grid-cols-2 gap-2">
          <Link
            to="/painel/pagina"
            className="flex flex-col justify-between gap-2 rounded-2xl border border-brand-200 bg-gradient-to-br from-brand-50 to-white p-3 shadow-sm transition hover:border-brand-300"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-600 text-white">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <p className="text-xs font-bold text-slate-900">Melhorar página</p>
              <p className="text-[11px] text-slate-600">Fotos, capa e blocos</p>
            </div>
          </Link>

          <Link
            to="/painel/divulgar"
            className="flex flex-col justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm transition hover:border-slate-300"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900 text-white">
              <QrCode className="h-4 w-4" />
            </span>
            <div>
              <p className="text-xs font-bold text-slate-900">QR & Cartão</p>
              <p className="text-[11px] text-slate-600">Espelho e Status</p>
            </div>
          </Link>
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {errorMsg}
          </div>
        )}

        {/* ABA HOJE + CAIXA */}
        {tab === 'hoje' && (
          <>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">Agenda do Dia</h2>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium"
              />
            </div>

            {caixa && (
              <section className="rounded-2xl bg-slate-900 p-4 text-white shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs text-slate-300">
                    <Wallet className="h-4 w-4 text-brand-500" /> Caixa do dia ({caixa.totalConcluidos}{' '}
                    concluído{caixa.totalConcluidos === 1 ? '' : 's'})
                  </span>
                  <strong className="text-lg font-bold">{formatCurrency(caixa.totalGeral)}</strong>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2 border-t border-slate-800 pt-2 text-[11px] text-slate-300">
                  <div>
                    Pix: <strong className="text-white">{formatCurrency(caixa.porMetodo.pix)}</strong>
                  </div>
                  <div>
                    Dinheiro:{' '}
                    <strong className="text-white">{formatCurrency(caixa.porMetodo.dinheiro)}</strong>
                  </div>
                  <div>
                    Cartão:{' '}
                    <strong className="text-white">{formatCurrency(caixa.porMetodo.cartao)}</strong>
                  </div>
                </div>
              </section>
            )}

            <section className="space-y-2.5">
              {bookings.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs text-slate-500">
                  Nenhum agendamento para esta data. Compartilhe seu link <strong>/m/{pro.slug}</strong>{' '}
                  no status do WhatsApp!
                </div>
              ) : (
                bookings.map((item) => {
                  const statusColor = {
                    pendente: 'bg-amber-100 text-amber-800',
                    confirmado: 'bg-emerald-100 text-emerald-800',
                    concluido: 'bg-blue-100 text-blue-800',
                    cancelado: 'bg-red-100 text-red-700',
                    falta: 'bg-slate-200 text-slate-700'
                  }[item.status];

                  return (
                    <article
                      key={item._id}
                      className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            {formatTimeBelem(item.dataHora)} — {item.clienteId?.nome || 'Cliente'}
                          </p>
                          <p className="text-xs text-slate-600">
                            {item.servicoSnapshot.nome} • {formatCurrency(item.servicoSnapshot.preco)}
                          </p>
                          {item.clienteId && item.clienteId.faltas > 0 && (
                            <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-amber-700">
                              <AlertTriangle className="h-3 w-3" /> {item.clienteId.faltas} falta(s)
                              anterior(es)
                            </p>
                          )}
                        </div>
                        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusColor}`}>
                          {item.status}
                        </span>
                      </div>

                      {concludingId === item._id ? (
                        <div className="space-y-2 rounded-xl bg-slate-50 p-2.5">
                          <p className="text-[11px] font-semibold text-slate-700">
                            Como a cliente pagou?
                          </p>
                          <div className="grid grid-cols-3 gap-1.5">
                            {(['pix', 'dinheiro', 'cartao'] as const).map((m) => (
                              <button
                                key={m}
                                type="button"
                                onClick={() => handleStatusChange(item._id, 'concluido', m)}
                                className="rounded-lg bg-emerald-600 py-2 text-xs font-semibold capitalize text-white hover:bg-emerald-700"
                              >
                                {m === 'cartao' ? 'Cartão' : m}
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : (
                        ['pendente', 'confirmado'].includes(item.status) && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {item.status === 'pendente' && (
                              <button
                                type="button"
                                onClick={() => handleStatusChange(item._id, 'confirmado')}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                              >
                                <Check className="h-3.5 w-3.5" /> Confirmar
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setConcludingId(item._id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white"
                            >
                              <Wallet className="h-3.5 w-3.5" /> Concluir & Pago
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStatusChange(item._id, 'falta')}
                              className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800"
                            >
                              Faltou
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStatusChange(item._id, 'cancelado')}
                              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-600"
                            >
                              Cancelar
                            </button>
                          </div>
                        )
                      )}
                    </article>
                  );
                })
              )}
            </section>
          </>
        )}

        {/* ABA CLIENTES + NOTAS + EXPORTAÇÃO LGPD */}
        {tab === 'clientes' && (
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">
                Carteira ({clientes.length})
              </h2>
              <button
                type="button"
                onClick={handleExportLGPD}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" /> Exportar LGPD
              </button>
            </div>

            <input
              type="search"
              value={searchCliente}
              onChange={(e) => {
                setSearchCliente(e.target.value);
                loadClientes(e.target.value);
              }}
              placeholder="Buscar por nome ou WhatsApp..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            />

            {clientes.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs text-slate-500">
                Suas clientes aparecerão aqui automaticamente após o 1º agendamento.
              </p>
            ) : (
              <div className="space-y-3">
                {clientes.map((cli) => (
                  <article
                    key={cli._id}
                    className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-sm font-bold text-slate-900">{cli.nome}</p>
                        <p className="text-xs text-slate-500">{cli.whatsapp}</p>
                      </div>
                      <div className="text-right text-xs">
                        <p className="font-bold text-slate-900">{formatCurrency(cli.totalGasto)}</p>
                        <p className="text-[11px] text-slate-500">{cli.faltas} falta(s)</p>
                      </div>
                    </div>

                    {cli.notas.length > 0 && (
                      <ul className="space-y-1 rounded-xl bg-slate-50 p-2.5 text-xs text-slate-700">
                        {cli.notas.map((n, idx) => (
                          <li key={idx}>• {n.texto}</li>
                        ))}
                      </ul>
                    )}

                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={notaDraft[cli._id] || ''}
                        onChange={(e) =>
                          setNotaDraft((prev) => ({ ...prev, [cli._id]: e.target.value }))
                        }
                        placeholder="Anotar preferência (ex: gel nude, oval)"
                        className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddNota(cli._id)}
                        className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Salvar
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* ABA BLOQUEIOS MANUAIS */}
        {tab === 'bloqueios' && (
          <section className="space-y-4">
            <h2 className="text-base font-bold text-slate-900">Bloqueios manuais</h2>

            <form
              onSubmit={handleCreateBloqueio}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <p className="text-xs text-slate-500">
                Bloqueie horários em que não poderá atender (compromisso, curso, folga).
              </p>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-[11px] text-slate-500">Data</label>
                  <input
                    type="date"
                    required
                    value={bloqData}
                    onChange={(e) => setBloqData(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-500">Das</label>
                  <input
                    type="time"
                    required
                    value={bloqInicio}
                    onChange={(e) => setBloqInicio(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-500">Até</label>
                  <input
                    type="time"
                    required
                    value={bloqFim}
                    onChange={(e) => setBloqFim(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                  />
                </div>
              </div>
              <input
                type="text"
                value={bloqMotivo}
                onChange={(e) => setBloqMotivo(e.target.value)}
                placeholder="Motivo (opcional — ex: Curso de fibra)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-2.5 text-xs font-semibold text-white"
              >
                <Plus className="h-4 w-4" /> Bloquear horário
              </button>
            </form>

            <div className="space-y-2">
              {bloqueios.length === 0 ? (
                <p className="text-center text-xs text-slate-500">Nenhum bloqueio futuro ativo.</p>
              ) : (
                bloqueios.map((b) => (
                  <div
                    key={b._id}
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2.5"
                  >
                    <div>
                      <p className="text-xs font-semibold text-slate-900">
                        {formatDateTimeBelem(b.inicio)} até {formatTimeBelem(b.fim)}
                      </p>
                      {b.motivo && <p className="text-[11px] text-slate-500">{b.motivo}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteBloqueio(b._id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      aria-label="Remover bloqueio"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>
        )}
      </main>

      {/* Navegação inferior mobile-first */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white">
        <div className="mx-auto grid max-w-md grid-cols-3">
          <button
            type="button"
            onClick={() => setTab('hoje')}
            className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold ${
              tab === 'hoje' ? 'text-brand-600' : 'text-slate-500'
            }`}
          >
            <CalendarDays className="h-5 w-5" /> Hoje
          </button>
          <button
            type="button"
            onClick={() => setTab('clientes')}
            className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold ${
              tab === 'clientes' ? 'text-brand-600' : 'text-slate-500'
            }`}
          >
            <Users className="h-5 w-5" /> Clientes
          </button>
          <button
            type="button"
            onClick={() => setTab('bloqueios')}
            className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold ${
              tab === 'bloqueios' ? 'text-brand-600' : 'text-slate-500'
            }`}
          >
            <Ban className="h-5 w-5" /> Bloqueios
          </button>
        </div>
      </nav>
    </div>
  );
}
