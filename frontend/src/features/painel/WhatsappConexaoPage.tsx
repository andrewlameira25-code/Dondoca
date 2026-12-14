import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Loader2,
  MessageCircle,
  QrCode,
  RefreshCw,
  Send,
  Smartphone,
  Unplug,
  WifiOff
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MelhorarPaginaNudge } from '../../components/MelhorarPaginaNudge';
import {
  ApiError,
  connectProWhatsapp,
  disconnectProWhatsapp,
  fetchProWhatsappStatus,
  getCachedProProfile,
  getToken,
  ProWhatsappConnectResponse,
  ProWhatsappStatusResponse,
  sendProWhatsappTest
} from '../../lib/api';
import '../landing/landing.css';

function formatDateTimeBelem(iso?: string): string {
  if (!iso) return '';
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Belem',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  }).format(new Date(iso));
}

function normalizeQrSrc(base64?: string): string | null {
  if (!base64) return null;
  return base64.startsWith('data:image') ? base64 : `data:image/png;base64,${base64}`;
}

export function WhatsappConexaoPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<ProWhatsappStatusResponse | null>(null);
  const [connectData, setConnectData] = useState<ProWhatsappConnectResponse | null>(null);
  const [modo, setModo] = useState<'qr' | 'codigo'>('qr');
  const [pairingPhone, setPairingPhone] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const loadStatus = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res = await fetchProWhatsappStatus();
        setData(res);
        if (res.conexao.status === 'conectado') {
          setConnectData(null);
        }
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          navigate('/entrar', { replace: true });
          return;
        }
        if (!silent) {
          setErrorMsg(err instanceof Error ? err.message : 'Não foi possível consultar seu WhatsApp.');
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [navigate]
  );

  useEffect(() => {
    if (!getToken()) {
      navigate('/entrar', { replace: true });
      return;
    }
    loadStatus();
  }, [loadStatus, navigate]);

  // Polling automático a cada 5s enquanto estiver aguardando leitura do QR/código
  useEffect(() => {
    const waiting =
      data?.conexao.status === 'aguardando_qr' ||
      (connectData && connectData.status === 'aguardando_qr');

    if (!waiting) return;

    const timer = window.setInterval(() => {
      loadStatus(true);
    }, 5000);

    return () => window.clearInterval(timer);
  }, [data?.conexao.status, connectData, loadStatus]);

  async function handleConnect(e?: FormEvent) {
    e?.preventDefault();
    setErrorMsg(null);
    setFeedback(null);
    setBusyAction('connect');

    try {
      const phoneArg = modo === 'codigo' ? pairingPhone.trim() : undefined;
      if (modo === 'codigo' && (!phoneArg || phoneArg.replace(/\D/g, '').length < 10)) {
        setErrorMsg('Informe seu número de WhatsApp com DDD (ex.: 91 99999-9999).');
        setBusyAction(null);
        return;
      }

      const res = await connectProWhatsapp(phoneArg);
      setConnectData(res);
      setFeedback(res.message);
      await loadStatus(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível gerar a conexão.');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDisconnect() {
    setErrorMsg(null);
    setFeedback(null);
    setBusyAction('disconnect');
    try {
      const res = await disconnectProWhatsapp();
      setConnectData(null);
      setFeedback(res.message);
      await loadStatus(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao desconectar WhatsApp.');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSendTest() {
    setErrorMsg(null);
    setFeedback(null);
    setBusyAction('test');
    try {
      const res = await sendProWhatsappTest();
      setFeedback(res.message);
      await loadStatus(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao enviar mensagem de teste.');
    } finally {
      setBusyAction(null);
    }
  }

  async function copyPairingCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2500);
    } catch {
      // ignora em navegadores sem permissão
    }
  }

  const conexao = data?.conexao;
  const qrSrc = normalizeQrSrc(connectData?.qrCodeBase64);

  return (
    <div className="dondoca-landing min-h-screen pb-14">
      <header className="sticky top-0 z-20 border-b border-[#EAE2DA] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
            <Link
              to="/painel"
              aria-label="Voltar ao painel"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#EAE2DA] p-2 text-xs font-semibold text-[#635652] hover:bg-[#FAF7F4] hover:text-[#1F1918] sm:px-2.5 sm:py-1.5"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Voltar</span>
            </Link>
            <div className="min-w-0">
              <h1 className="dondoca-display truncate text-base font-bold text-[#1F1918]">
                Meu WhatsApp
              </h1>
              <p className="truncate text-[11px] text-[#635652]">
                Lembretes enviados direto do seu número
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => loadStatus()}
            disabled={loading}
            aria-label="Atualizar status do WhatsApp"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#EAE2DA] p-2 text-xs font-semibold text-[#635652] hover:bg-[#FAF7F4] sm:px-3 sm:py-1.5"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span className="hidden sm:inline">Atualizar</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-5 px-4 pt-6 sm:px-6">
        {feedback && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl border border-[#CBEAD7] bg-[#EBF7F0] px-4 py-3 text-xs font-semibold text-[#177245]"
          >
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            {feedback}
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
          >
            {errorMsg}
          </div>
        )}

        {loading && !data ? (
          <div className="dondoca-card-editorial flex items-center justify-center gap-2 p-10 text-sm text-[#635652]">
            <Loader2 className="h-4 w-4 animate-spin" /> Consultando conexão do WhatsApp...
          </div>
        ) : (
          <>
            {/* Card de Status */}
            <section className="dondoca-card-editorial p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-2xl ${
                      conexao?.status === 'conectado'
                        ? 'bg-[#EBF7F0] text-[#177245]'
                        : conexao?.status === 'aguardando_qr'
                        ? 'bg-amber-50 text-amber-700'
                        : 'bg-[#FAF7F4] text-[#635652]'
                    }`}
                  >
                    {conexao?.status === 'conectado' ? (
                      <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                    ) : conexao?.status === 'aguardando_qr' ? (
                      <QrCode className="h-6 w-6" aria-hidden="true" />
                    ) : (
                      <WifiOff className="h-6 w-6" aria-hidden="true" />
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-bold text-[#1F1918]">
                        {conexao?.status === 'conectado'
                          ? 'WhatsApp conectado'
                          : conexao?.status === 'aguardando_qr'
                          ? 'Aguardando leitura no celular'
                          : 'WhatsApp desconectado'}
                      </h2>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          conexao?.status === 'conectado'
                            ? 'bg-[#EBF7F0] text-[#177245]'
                            : conexao?.status === 'aguardando_qr'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-[#F3ECE6] text-[#635652]'
                        }`}
                      >
                        {conexao?.provider || 'mock'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#635652]">
                      {conexao?.status === 'conectado'
                        ? `As confirmações e lembretes 2h antes saem do seu próprio número${
                            conexao.conectadoEm ? ` • conectado em ${formatDateTimeBelem(conexao.conectadoEm)}` : ''
                          }.`
                        : 'Conecte o WhatsApp do seu atendimento para enviar confirmações e lembretes automáticos com o seu número.'}
                    </p>
                  </div>
                </div>

                {conexao?.status === 'conectado' && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleSendTest}
                      disabled={busyAction !== null}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#177245] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#125a36] disabled:opacity-60"
                    >
                      {busyAction === 'test' ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      Enviar teste
                    </button>
                    <button
                      type="button"
                      onClick={handleDisconnect}
                      disabled={busyAction !== null}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60"
                    >
                      <Unplug className="h-3.5 w-3.5" aria-hidden="true" /> Desconectar
                    </button>
                  </div>
                )}
              </div>

              {!conexao?.configured && (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                  <strong>Servidor Evolution API ainda não configurado no ambiente.</strong> Peça ao administrador para
                  ativar <code className="rounded bg-amber-100 px-1">WHATSAPP_PROVIDER=evolution</code>,{' '}
                  <code className="rounded bg-amber-100 px-1">EVOLUTION_API_URL</code> e{' '}
                  <code className="rounded bg-amber-100 px-1">EVOLUTION_API_KEY</code>.
                </div>
              )}
            </section>

            {/* Fluxo de Conexão (quando não conectado) */}
            {conexao?.status !== 'conectado' && (
              <section className="dondoca-card-editorial space-y-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#1F1918]">Como conectar seu WhatsApp</h3>
                  <div className="inline-flex rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] p-1">
                    <button
                      type="button"
                      onClick={() => setModo('qr')}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        modo === 'qr' ? 'bg-[#1F1918] text-white' : 'text-[#635652]'
                      }`}
                    >
                      <QrCode className="h-3.5 w-3.5" aria-hidden="true" /> QR Code
                    </button>
                    <button
                      type="button"
                      onClick={() => setModo('codigo')}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        modo === 'codigo' ? 'bg-[#1F1918] text-white' : 'text-[#635652]'
                      }`}
                    >
                      <KeyRound className="h-3.5 w-3.5" aria-hidden="true" /> Código (1 celular)
                    </button>
                  </div>
                </div>

                {modo === 'qr' ? (
                  <div className="space-y-3">
                    <p className="text-xs text-[#635652]">
                      Ideal se você está no computador ou com outro celular: abra o WhatsApp →{' '}
                      <strong>Aparelhos conectados → Conectar aparelho</strong> e aponte a câmera.
                    </p>
                    <button
                      type="button"
                      onClick={() => handleConnect()}
                      disabled={busyAction !== null || !conexao?.configured}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#B81D4E] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#991740] disabled:opacity-50"
                    >
                      {busyAction === 'connect' ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <QrCode className="h-4 w-4" aria-hidden="true" />
                      )}
                      Gerar QR Code agora
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleConnect} className="space-y-3">
                    <p className="text-xs text-[#635652]">
                      Usando apenas 1 celular? Digite seu WhatsApp abaixo para receber um{' '}
                      <strong>código de 8 dígitos</strong> e colar em{' '}
                      <strong>Aparelhos conectados → Conectar com número de telefone</strong>.
                    </p>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <div className="relative flex-1">
                        <Smartphone
                          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C7E79]"
                          aria-hidden="true"
                        />
                        <input
                          type="tel"
                          value={pairingPhone}
                          onChange={(e) => setPairingPhone(e.target.value)}
                          placeholder="(91) 99999-9999"
                          className="w-full rounded-xl border border-[#DFD5CC] bg-white py-2.5 pl-9 pr-3 text-sm text-[#1F1918] focus:border-[#B81D4E] focus:outline-none"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={busyAction !== null || !conexao?.configured}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#B81D4E] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#991740] disabled:opacity-50"
                      >
                        {busyAction === 'connect' ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <KeyRound className="h-4 w-4" aria-hidden="true" />
                        )}
                        Gerar código de 8 dígitos
                      </button>
                    </div>
                  </form>
                )}

                {/* Exibição do QR Code ou Código */}
                {(qrSrc || connectData?.pairingCode) && (
                  <div className="mt-4 flex flex-col items-center gap-4 rounded-2xl border border-[#EAE2DA] bg-[#FAF7F4] p-5 text-center">
                    {connectData?.pairingCode && (
                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-[#635652]">Seu código de pareamento:</p>
                        <div className="flex items-center justify-center gap-2">
                          <span className="rounded-xl border border-[#DFD5CC] bg-white px-4 py-2.5 font-mono text-2xl font-bold tracking-widest text-[#1F1918]">
                            {connectData.pairingCode}
                          </span>
                          <button
                            type="button"
                            onClick={() => copyPairingCode(connectData.pairingCode!)}
                            className="inline-flex items-center gap-1 rounded-xl border border-[#DFD5CC] bg-white px-3 py-2.5 text-xs font-semibold text-[#1F1918] hover:bg-[#F3ECE6]"
                          >
                            {copiedCode ? <Check className="h-4 w-4 text-[#177245]" /> : <Copy className="h-4 w-4" />}
                            {copiedCode ? 'Copiado' : 'Copiar'}
                          </button>
                        </div>
                      </div>
                    )}

                    {qrSrc && (
                      <div className="rounded-2xl border border-[#EAE2DA] bg-white p-3 shadow-sm">
                        <img
                          src={qrSrc}
                          alt="QR Code para conectar seu WhatsApp na Dondocca"
                          className="h-56 w-56 object-contain"
                        />
                      </div>
                    )}

                    <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#635652]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#B81D4E]" aria-hidden="true" />
                      Verificando automaticamente a cada 5 segundos...
                    </p>
                  </div>
                )}
              </section>
            )}

            {/* Histórico de disparos */}
            <section className="dondoca-card-editorial p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1F1918]">
                  <MessageCircle className="h-4 w-4 text-[#B81D4E]" aria-hidden="true" />
                  Últimos envios automáticos
                </h3>
                <span className="text-[11px] text-[#635652]">
                  {data?.ultimasMensagens.length || 0} recentes
                </span>
              </div>

              {!data?.ultimasMensagens.length ? (
                <p className="rounded-xl bg-[#FAF7F4] p-4 text-center text-xs text-[#635652]">
                  Nenhuma mensagem disparada ainda. Assim que uma cliente agendar ou você enviar um teste, o histórico
                  aparece aqui.
                </p>
              ) : (
                <ul className="divide-y divide-[#F0E8E1]">
                  {data.ultimasMensagens.map((msg) => (
                    <li key={msg._id} className="py-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#1F1918]">
                          {msg.tipo.replace('_', ' ')} • {msg.destinoWhatsapp}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            msg.status === 'enviado'
                              ? 'bg-[#EBF7F0] text-[#177245]'
                              : msg.status === 'falhou'
                              ? 'bg-red-50 text-red-700'
                              : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          {msg.status}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-[#635652]">{msg.conteudo}</p>
                      <div className="mt-1 flex items-center justify-between text-[10px] text-[#8C7E79]">
                        <span>{formatDateTimeBelem(msg.createdAt)}</span>
                        {msg.erro && <span className="text-red-600">{msg.erro}</span>}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}

        {(() => {
          const cachedPro = getCachedProProfile();
          return cachedPro ? (
            <MelhorarPaginaNudge pro={cachedPro} variant="strip" context="whatsapp" />
          ) : null;
        })()}
      </main>
    </div>
  );
}
