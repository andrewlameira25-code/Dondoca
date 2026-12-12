import { Briefcase, CalendarCheck2, Eye, EyeOff, Headphones, X } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ThemeToggleButton } from '../components/ThemeToggleButton';
import { CATEGORIAS_LISTA, CategoriaProfissional } from '../data/categorias';
import '../features/landing/landing.css';
import {
  ApiError,
  confirmProPasswordReset,
  DEFAULT_PUBLIC_SYSTEM_CONFIG,
  fetchPublicSystemConfig,
  formatSubscriptionPriceBRL,
  identifyAccountByWhatsapp,
  loginPro,
  PublicSystemConfig,
  registerPro,
  requestProPasswordReset,
  saveCachedProProfile,
  setToken,
  warmupApi
} from '../lib/api';
import {
  confirmClientPinReset,
  loginClientAccount,
  requestClientPinReset,
  saveClientSession
} from '../lib/clientApi';
import { getSupportWhatsappUrl, SUPPORT_WHATSAPP_DISPLAY } from '../lib/support';

interface AuthPageProps {
  mode: 'login' | 'register';
}

type DetectedRole = 'pro' | 'client';

function formatPhoneBR(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export function AuthPage({ mode }: AuthPageProps) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isRegister = mode === 'register';

  const initialCat = (searchParams.get('categoria') as CategoriaProfissional) || 'manicure';
  const refSlug = searchParams.get('ref')?.trim() || '';

  const [nome, setNome] = useState('');
  const [nomeFantasia, setNomeFantasia] = useState(() => searchParams.get('espaco') || '');
  const [categoria, setCategoria] = useState<CategoriaProfissional>(initialCat);
  const [bairro, setBairro] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [senha, setSenha] = useState('');
  const [showSenha, setShowSenha] = useState(false);
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [slowNotice, setSlowNotice] = useState(false);
  const [error, setError] = useState('');
  const [sysCfg, setSysCfg] = useState<PublicSystemConfig>(DEFAULT_PUBLIC_SYSTEM_CONFIG);

  // Acorda o servidor Render silenciosamente e busca preço/trial atuais configurados no /admin
  useEffect(() => {
    warmupApi();
    fetchPublicSystemConfig()
      .then((data) => setSysCfg(data))
      .catch(() => undefined);
  }, []);

  const precoFormatado = formatSubscriptionPriceBRL(sysCfg.precoAssinaturaCentavos);
  const diasTrial = sysCfg.diasTrial;

  useEffect(() => {
    if (!loading) {
      setSlowNotice(false);
      return;
    }
    const timer = window.setTimeout(() => setSlowNotice(true), 3500);
    return () => window.clearTimeout(timer);
  }, [loading]);

  // Login unificado (reconhecimento automático pelo telefone)
  const [identified, setIdentified] = useState<{ isPro: boolean; isClient: boolean } | null>(null);
  const [selectedRole, setSelectedRole] = useState<DetectedRole | null>(null);
  const [showRolePickerModal, setShowRolePickerModal] = useState(false);
  const [notFoundNotice, setNotFoundNotice] = useState(false);

  // Recuperação em 2 etapas pelo WhatsApp
  const [resetStep, setResetStep] = useState<'none' | 'request' | 'confirm'>('none');
  const [resetCodigo, setResetCodigo] = useState('');
  const [resetFeedback, setResetFeedback] = useState('');

  function resetLoginFlow() {
    setIdentified(null);
    setSelectedRole(null);
    setShowRolePickerModal(false);
    setNotFoundNotice(false);
    setSenha('');
    setPin('');
    setError('');
    setResetStep('none');
    setResetCodigo('');
    setResetFeedback('');
  }

  async function handleIdentify(e: FormEvent) {
    e.preventDefault();
    setError('');
    setNotFoundNotice(false);
    setLoading(true);
    try {
      const res = await identifyAccountByWhatsapp(whatsapp);
      setIdentified(res);

      if (res.isPro && res.isClient) {
        void import('../features/painel/PainelPage');
        void import('../features/cliente/ClienteAreaPage');
        setShowRolePickerModal(true);
      } else if (res.isPro) {
        void import('../features/painel/PainelPage');
        setSelectedRole('pro');
      } else if (res.isClient) {
        void import('../features/cliente/ClienteAreaPage');
        setSelectedRole('client');
      } else {
        setNotFoundNotice(true);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível verificar este número.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!isRegister && !selectedRole) {
      await handleIdentify(e);
      return;
    }

    setError('');
    setLoading(true);

    try {
      if (isRegister) {
        const result = await registerPro({
          nome,
          nomeFantasia,
          categoria,
          bairro,
          whatsapp,
          senha,
          ...(refSlug ? { ref: refSlug } : {})
        });
        setToken(result.token);
        navigate(result.profissional.onboardingConcluido ? '/painel' : '/onboarding');
      } else if (selectedRole === 'client') {
        const result = await loginClientAccount({ whatsapp, pin });
        saveClientSession(result.token, result.cliente);
        navigate('/cliente');
      } else {
        const result = await loginPro({ whatsapp, senha });
        setToken(result.token);
        saveCachedProProfile(result.profissional);
        navigate(result.profissional.onboardingConcluido ? '/painel' : '/onboarding');
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Não foi possível conectar ao servidor.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="dondoca-landing min-h-screen px-4 py-8">
      <div className="mx-auto max-w-md space-y-6">
        <header className="space-y-2 text-center">
          <div className="flex items-center justify-between">
            <Link to="/" className="text-xs font-semibold text-[#B81D4E] hover:underline">
              ← Voltar para início
            </Link>
            <ThemeToggleButton />
          </div>
          <h1 className="dondoca-titulo text-2xl font-bold text-[#1F1918] sm:text-3xl">
            {isRegister ? 'Crie sua página em 5 minutos' : 'Entrar na Dondocca'}
          </h1>
          <p className="text-sm text-[#635652]">
            {isRegister
              ? `${diasTrial} dias grátis sem cartão. Depois ${precoFormatado}/mês fixo, zero comissão.`
              : 'Digite seu WhatsApp — reconhecemos automaticamente se você é Cliente ou Empreendedora.'}
          </p>
        </header>

        <form onSubmit={handleSubmit} className="dondoca-card-editorial space-y-4 p-6">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
            >
              {error}
            </div>
          )}

          {isRegister && refSlug && (
            <div className="rounded-xl border border-[#CBEAD7] bg-[#EBF7F0] px-3 py-2 text-xs font-semibold text-[#177245]">
              🎁 Convite especial ativo! Você começa com {diasTrial} dias grátis e ajuda quem te indicou.
            </div>
          )}

          {isRegister && (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#1F1918]">
                  Qual é a sua área de atuação?
                </label>
                <select
                  value={categoria}
                  onChange={(e) => setCategoria(e.target.value as CategoriaProfissional)}
                  className="w-full rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2.5 text-sm font-medium text-[#1F1918] focus:border-[#B81D4E] focus:bg-white focus:outline-none"
                >
                  {CATEGORIAS_LISTA.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#1F1918]">
                  Seu nome (como podemos te chamar)
                </label>
                <input
                  type="text"
                  required
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex: Carla Souza"
                  className="w-full rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2.5 text-sm text-[#1F1918] focus:border-[#B81D4E] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#1F1918]">
                  Nome do seu espaço ou trabalho
                </label>
                <input
                  type="text"
                  required
                  value={nomeFantasia}
                  onChange={(e) => setNomeFantasia(e.target.value)}
                  placeholder="Ex: Carla Tranças, Ana Unhas, Studio Bela"
                  className="w-full rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2.5 text-sm text-[#1F1918] focus:border-[#B81D4E] focus:bg-white focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-[#635652]">
                  É o nome que suas clientes vão ver na sua página de agendamento.
                </p>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#1F1918]">Seu bairro</label>
                <input
                  type="text"
                  required
                  value={bairro}
                  onChange={(e) => setBairro(e.target.value)}
                  placeholder="Ex: Coqueiro"
                  className="w-full rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2.5 text-sm text-[#1F1918] focus:border-[#B81D4E] focus:bg-white focus:outline-none"
                />
              </div>
            </>
          )}

          {/* Campo WhatsApp */}
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="block text-xs font-semibold text-[#1F1918]">
                WhatsApp (com DDD)
              </label>
              {!isRegister && selectedRole && (
                <button
                  type="button"
                  onClick={resetLoginFlow}
                  className="text-[11px] font-semibold text-[#B81D4E] hover:underline"
                >
                  Trocar número
                </button>
              )}
            </div>
            <input
              type="tel"
              required
              disabled={!isRegister && Boolean(selectedRole)}
              value={whatsapp}
              onChange={(e) => {
                setWhatsapp(formatPhoneBR(e.target.value));
                if (notFoundNotice) setNotFoundNotice(false);
              }}
              placeholder="(91) 99999-9999"
              className="w-full rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2.5 text-sm text-[#1F1918] focus:border-[#B81D4E] focus:bg-white focus:outline-none disabled:opacity-75"
            />
          </div>

          {/* Aviso quando número não foi encontrado em nenhum painel */}
          {!isRegister && notFoundNotice && (
            <div className="space-y-2.5 rounded-xl border border-[#F5D0A9] bg-[#FEF6E7] p-3.5 text-xs text-[#92400E]">
              <p className="font-semibold">
                Não encontramos cadastro com este número ainda. Como você quer entrar?
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Link
                  to="/cadastro"
                  className="rounded-lg bg-[#B81D4E] py-2 text-center font-bold text-white"
                >
                  Criar página (Pro)
                </Link>
                <Link
                  to="/cliente"
                  className="rounded-lg bg-[#1F1918] py-2 text-center font-bold text-white"
                >
                  Sou Cliente
                </Link>
              </div>
            </div>
          )}

          {/* Badge do perfil reconhecido no Login Unificado */}
          {!isRegister && selectedRole && (
            <div className="flex items-center justify-between rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#1F1918]">
                {selectedRole === 'pro' ? (
                  <>
                    <Briefcase className="h-3.5 w-3.5 text-[#B81D4E]" aria-hidden="true" />
                    Painel da Empreendedora
                  </>
                ) : (
                  <>
                    <CalendarCheck2 className="h-3.5 w-3.5 text-[#177245]" aria-hidden="true" />
                    Área da Cliente (Meus Horários)
                  </>
                )}
              </span>
              {identified?.isPro && identified?.isClient && (
                <button
                  type="button"
                  onClick={() => setShowRolePickerModal(true)}
                  className="text-[11px] font-semibold text-[#B81D4E] hover:underline"
                >
                  Trocar painel
                </button>
              )}
            </div>
          )}

          {/* Campo Senha (Cadastro ou Empreendedora) */}
          {(isRegister || selectedRole === 'pro') && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1F1918]">
                {isRegister ? 'Crie uma senha para entrar depois' : 'Sua senha'}
              </label>
              <div className="relative">
                <input
                  type={showSenha ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  placeholder="Mínimo 6 letras ou números"
                  className="w-full rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2.5 pr-10 text-sm text-[#1F1918] focus:border-[#B81D4E] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowSenha((prev) => !prev)}
                  aria-label={showSenha ? 'Ocultar senha' : 'Mostrar senha'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#635652] hover:bg-[#EAE2DA]/50"
                >
                  {showSenha ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {isRegister && senha.length > 0 && senha.length < 6 && (
                <p className="mt-1 text-[11px] font-medium text-[#B45309]">
                  Faltam {6 - senha.length} caractere(s) para sua senha ficar válida.
                </p>
              )}
            </div>
          )}

          {/* Campo PIN de 4 números (Cliente reconhecida automaticamente) */}
          {!isRegister && selectedRole === 'client' && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1F1918]">
                Sua senha de 4 números (PIN)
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
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="dondoca-cta-primario w-full py-3 text-sm font-semibold disabled:opacity-60"
          >
            {loading
              ? 'Aguarde...'
              : isRegister
                ? `Começar ${diasTrial} dias grátis`
                : !selectedRole
                  ? 'Continuar'
                  : selectedRole === 'client'
                    ? 'Entrar em Meus Horários'
                    : 'Entrar no meu Painel'}
          </button>

          {slowNotice && (
            <p className="text-center text-[11px] font-medium text-[#635652]">
              Conectando ao servidor, aguarde alguns segundos...
            </p>
          )}

          {/* Recuperação em 2 etapas pelo WhatsApp (para Empreendedora ou Cliente) */}
          {!isRegister && selectedRole && resetStep === 'none' && (
            <div className="text-center">
              <button
                type="button"
                onClick={() => {
                  setResetStep('request');
                  setError('');
                  setResetFeedback('');
                }}
                className="text-xs font-semibold text-[#B81D4E] hover:underline"
              >
                {selectedRole === 'client'
                  ? 'Esqueci meu PIN — redefinir em 2 etapas pelo WhatsApp'
                  : 'Esqueci minha senha — redefinir em 2 etapas pelo WhatsApp'}
              </button>
            </div>
          )}

          {!isRegister && selectedRole && resetStep !== 'none' && (
            <div className="space-y-3 rounded-xl border border-[#B81D4E]/25 bg-[#FFF7F9] p-3.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-[#1F1918]">
                  {resetStep === 'request'
                    ? 'Etapa 1 de 2 — Receber código no WhatsApp'
                    : selectedRole === 'client'
                      ? 'Etapa 2 de 2 — Código + Novo PIN'
                      : 'Etapa 2 de 2 — Código + Nova Senha'}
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
                  disabled={loading || whatsapp.replace(/\D/g, '').length < 10}
                  onClick={async () => {
                    setLoading(true);
                    setError('');
                    setResetFeedback('');
                    try {
                      const res =
                        selectedRole === 'client'
                          ? await requestClientPinReset(whatsapp)
                          : await requestProPasswordReset(whatsapp);
                      setResetFeedback(res.message);
                      setResetStep('confirm');
                    } catch (err) {
                      setError(
                        err instanceof ApiError
                          ? err.message
                          : 'Não foi possível enviar o código agora.'
                      );
                    } finally {
                      setLoading(false);
                    }
                  }}
                  className="w-full rounded-lg bg-[#1F1918] py-2.5 text-xs font-bold text-white disabled:opacity-50"
                >
                  {loading ? 'Enviando código...' : 'Enviar código de 6 dígitos no meu WhatsApp'}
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
                  {selectedRole === 'client' ? (
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      value={pin}
                      onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="Novo PIN de 4 números"
                      className="w-full rounded-lg border border-[#EAE2DA] bg-white px-3 py-2 text-center font-mono text-sm tracking-[0.4em]"
                    />
                  ) : (
                    <input
                      type="password"
                      minLength={6}
                      value={senha}
                      onChange={(e) => setSenha(e.target.value)}
                      placeholder="Nova senha (mínimo 6 caracteres)"
                      className="w-full rounded-lg border border-[#EAE2DA] bg-white px-3 py-2 text-sm"
                    />
                  )}
                  <button
                    type="button"
                    disabled={
                      loading ||
                      resetCodigo.length !== 6 ||
                      (selectedRole === 'client' ? pin.length !== 4 : senha.length < 6)
                    }
                    onClick={async () => {
                      setLoading(true);
                      setError('');
                      try {
                        const res =
                          selectedRole === 'client'
                            ? await confirmClientPinReset({
                                whatsapp,
                                codigo: resetCodigo,
                                novoPin: pin
                              })
                            : await confirmProPasswordReset({
                                whatsapp,
                                codigo: resetCodigo,
                                novaSenha: senha
                              });
                        setResetFeedback(res.message);
                        setResetStep('none');
                        setResetCodigo('');
                      } catch (err) {
                        setError(
                          err instanceof ApiError ? err.message : 'Erro ao redefinir seu acesso.'
                        );
                      } finally {
                        setLoading(false);
                      }
                    }}
                    className="w-full rounded-lg bg-[#177245] py-2.5 text-xs font-bold text-white disabled:opacity-50"
                  >
                    {loading
                      ? 'Salvando...'
                      : selectedRole === 'client'
                        ? 'Confirmar novo PIN'
                        : 'Confirmar nova senha'}
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="border-t border-[#F4EEE8] pt-3 text-center">
            <a
              href={getSupportWhatsappUrl(
                isRegister ? 'duvida_pro' : selectedRole === 'client' ? 'reset_cliente' : 'reset_pro',
                whatsapp
              )}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#177245] hover:underline"
            >
              <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
              {isRegister
                ? `Dúvidas? Fale com o Suporte ${SUPPORT_WHATSAPP_DISPLAY}`
                : `Precisa de ajuda? Fale com o Suporte ${SUPPORT_WHATSAPP_DISPLAY}`}
            </a>
          </div>
        </form>

        <p className="text-center text-xs text-[#635652]">
          {isRegister ? (
            <>
              Já tem conta?{' '}
              <Link to="/entrar" className="font-semibold text-[#B81D4E] hover:underline">
                Entrar agora
              </Link>
            </>
          ) : (
            <>
              Ainda não tem página?{' '}
              <Link to="/cadastro" className="font-semibold text-[#B81D4E] hover:underline">
                Criar grátis por {diasTrial} dias
              </Link>
            </>
          )}
        </p>
      </div>

      {/* Modal de escolha quando o mesmo WhatsApp é Empreendedora E Cliente */}
      {showRolePickerModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-escolha-painel"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1918]/60 p-4"
        >
          <div className="w-full max-w-sm space-y-4 rounded-2xl border border-[#EAE2DA] bg-white p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#B81D4E]">
                  Dois acessos encontrados
                </p>
                <h2
                  id="titulo-escolha-painel"
                  className="dondoca-titulo mt-0.5 text-xl font-bold text-[#1F1918]"
                >
                  Qual painel você quer acessar?
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowRolePickerModal(false)}
                aria-label="Fechar"
                className="rounded-lg p-1 text-[#635652] hover:bg-[#FAF7F4]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs text-[#635652]">
              O número <strong>{whatsapp}</strong> tem cadastro como Empreendedora e como Cliente.
              Escolha onde deseja entrar agora:
            </p>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  setSelectedRole('pro');
                  setShowRolePickerModal(false);
                  setResetStep('none');
                  setError('');
                }}
                className="flex w-full items-center gap-3 rounded-xl border border-[#B81D4E]/30 bg-[#FFF7F9] p-3.5 text-left transition hover:border-[#B81D4E]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#B81D4E] text-white">
                  <Briefcase className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-bold text-[#1F1918]">Painel da Empreendedora</p>
                  <p className="text-[11px] text-[#635652]">
                    Gerenciar minha agenda, clientes, caixa e WhatsApp
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedRole('client');
                  setShowRolePickerModal(false);
                  setResetStep('none');
                  setError('');
                }}
                className="flex w-full items-center gap-3 rounded-xl border border-[#CBEAD7] bg-[#EBF7F0] p-3.5 text-left transition hover:border-[#177245]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#177245] text-white">
                  <CalendarCheck2 className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-bold text-[#1F1918]">Área da Cliente</p>
                  <p className="text-[11px] text-[#635652]">
                    Ver meus horários agendados, histórico e espaços favoritos
                  </p>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
