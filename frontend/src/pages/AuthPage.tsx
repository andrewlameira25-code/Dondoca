import { Headphones } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CATEGORIAS_LISTA, CategoriaProfissional } from '../data/categorias';
import '../features/landing/landing.css';
import {
  ApiError,
  confirmProPasswordReset,
  loginPro,
  registerPro,
  requestProPasswordReset,
  setToken
} from '../lib/api';
import { getSupportWhatsappUrl, SUPPORT_WHATSAPP_DISPLAY } from '../lib/support';

interface AuthPageProps {
  mode: 'login' | 'register';
}

export function AuthPage({ mode }: AuthPageProps) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isRegister = mode === 'register';

  const initialCat = (searchParams.get('categoria') as CategoriaProfissional) || 'manicure';

  const [nome, setNome] = useState('');
  const [nomeFantasia, setNomeFantasia] = useState(() => searchParams.get('espaco') || '');
  const [categoria, setCategoria] = useState<CategoriaProfissional>(initialCat);
  const [bairro, setBairro] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [senha, setSenha] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [resetStep, setResetStep] = useState<'none' | 'request' | 'confirm'>('none');
  const [resetCodigo, setResetCodigo] = useState('');
  const [resetFeedback, setResetFeedback] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const result = isRegister
        ? await registerPro({ nome, nomeFantasia, categoria, bairro, whatsapp, senha })
        : await loginPro({ whatsapp, senha });

      setToken(result.token);
      navigate(result.profissional.onboardingConcluido ? '/painel' : '/onboarding');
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
          <Link to="/" className="text-xs font-semibold text-[#B81D4E] hover:underline">
            ← Voltar para início
          </Link>
          <h1 className="dondoca-titulo text-2xl font-bold text-[#1F1918] sm:text-3xl">
            {isRegister ? 'Crie sua página em 5 minutos' : 'Entrar no seu painel'}
          </h1>
          <p className="text-sm text-[#635652]">
            {isRegister
              ? '14 dias grátis sem cartão. Depois R$ 10/mês fixo, zero comissão.'
              : 'Use o WhatsApp e a senha cadastrados na Dondocca.'}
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
                <label className="mb-1 block text-xs font-semibold text-[#1F1918]">Seu nome</label>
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
                  Nome da sua página / espaço
                </label>
                <input
                  type="text"
                  required
                  value={nomeFantasia}
                  onChange={(e) => setNomeFantasia(e.target.value)}
                  placeholder="Ex: Carla Tranças, Studio Ana, Espaço Zen"
                  className="w-full rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2.5 text-sm text-[#1F1918] focus:border-[#B81D4E] focus:bg-white focus:outline-none"
                />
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

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#1F1918]">
              WhatsApp (com DDD)
            </label>
            <input
              type="tel"
              required
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="(91) 99999-9999"
              className="w-full rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2.5 text-sm text-[#1F1918] focus:border-[#B81D4E] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#1F1918]">Senha</label>
            <input
              type="password"
              required
              minLength={6}
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              placeholder="Mínimo 6 caracteres"
              className="w-full rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2.5 text-sm text-[#1F1918] focus:border-[#B81D4E] focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="dondoca-cta-primario w-full py-3 text-sm font-semibold disabled:opacity-60"
          >
            {loading ? 'Aguarde...' : isRegister ? 'Começar 14 dias grátis' : 'Entrar'}
          </button>

          {!isRegister && resetStep === 'none' && (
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
                Esqueci minha senha — redefinir em 2 etapas pelo WhatsApp
              </button>
            </div>
          )}

          {!isRegister && resetStep !== 'none' && (
            <div className="space-y-3 rounded-xl border border-[#B81D4E]/25 bg-[#FFF7F9] p-3.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-[#1F1918]">
                  {resetStep === 'request'
                    ? 'Etapa 1 de 2 — Receber código no WhatsApp'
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
                      const res = await requestProPasswordReset(whatsapp);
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
                  {loading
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
                    minLength={6}
                    value={senha}
                    onChange={(e) => setSenha(e.target.value)}
                    placeholder="Nova senha (mínimo 6 caracteres)"
                    className="w-full rounded-lg border border-[#EAE2DA] bg-white px-3 py-2 text-sm"
                  />
                  <button
                    type="button"
                    disabled={loading || resetCodigo.length !== 6 || senha.length < 6}
                    onClick={async () => {
                      setLoading(true);
                      setError('');
                      try {
                        const res = await confirmProPasswordReset({
                          whatsapp,
                          codigo: resetCodigo,
                          novaSenha: senha
                        });
                        setResetFeedback(res.message);
                        setResetStep('none');
                        setResetCodigo('');
                      } catch (err) {
                        setError(
                          err instanceof ApiError ? err.message : 'Erro ao redefinir sua senha.'
                        );
                      } finally {
                        setLoading(false);
                      }
                    }}
                    className="w-full rounded-lg bg-[#177245] py-2.5 text-xs font-bold text-white disabled:opacity-50"
                  >
                    {loading ? 'Salvando...' : 'Confirmar nova senha'}
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="border-t border-[#F4EEE8] pt-3 text-center">
            <a
              href={getSupportWhatsappUrl(isRegister ? 'duvida_pro' : 'reset_pro', whatsapp)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#177245] hover:underline"
            >
              <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
              {isRegister
                ? `Dúvidas? Fale com o Suporte ${SUPPORT_WHATSAPP_DISPLAY}`
                : `Esqueceu a senha? Fale com o Suporte ${SUPPORT_WHATSAPP_DISPLAY}`}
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
                Criar grátis por 14 dias
              </Link>
            </>
          )}
        </p>
      </div>
    </main>
  );
}
