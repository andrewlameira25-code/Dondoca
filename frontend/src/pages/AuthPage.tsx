import { FormEvent, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError, loginPro, registerPro, setToken } from '../lib/api';

interface AuthPageProps {
  mode: 'login' | 'register';
}

export function AuthPage({ mode }: AuthPageProps) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isRegister = mode === 'register';

  const [nome, setNome] = useState('');
  const [nomeFantasia, setNomeFantasia] = useState(() => searchParams.get('espaco') || '');
  const [bairro, setBairro] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [senha, setSenha] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const result = isRegister
        ? await registerPro({ nome, nomeFantasia, bairro, whatsapp, senha })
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
    <main className="min-h-screen bg-gradient-to-b from-brand-50 to-white px-4 py-8">
      <div className="mx-auto max-w-md space-y-6">
        <header className="space-y-1 text-center">
          <Link to="/" className="text-xs font-semibold text-brand-700 hover:underline">
            ← Voltar para início
          </Link>
          <h1 className="text-2xl font-bold text-slate-900">
            {isRegister ? 'Crie sua página em 10 minutos' : 'Entrar no seu painel'}
          </h1>
          <p className="text-sm text-slate-600">
            {isRegister
              ? '14 dias grátis sem cartão. Depois R$ 10/mês fixo.'
              : 'Use o WhatsApp e a senha cadastrados.'}
          </p>
        </header>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          {isRegister && (
            <>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Seu nome</label>
                <input
                  type="text"
                  required
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex: Ana Paula Silva"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Nome da sua página / espaço
                </label>
                <input
                  type="text"
                  required
                  value={nomeFantasia}
                  onChange={(e) => setNomeFantasia(e.target.value)}
                  placeholder="Ex: Ana Unhas"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Seu bairro</label>
                <input
                  type="text"
                  required
                  value={bairro}
                  onChange={(e) => setBairro(e.target.value)}
                  placeholder="Ex: Coqueiro"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
                />
              </div>
            </>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">WhatsApp (com DDD)</label>
            <input
              type="tel"
              required
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="91 99999-9999"
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Senha</label>
            <input
              type="password"
              required
              minLength={6}
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              placeholder="Mínimo 6 caracteres"
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60"
          >
            {loading ? 'Aguarde...' : isRegister ? 'Começar 14 dias grátis' : 'Entrar'}
          </button>
        </form>

        <p className="text-center text-xs text-slate-600">
          {isRegister ? (
            <>
              Já tem conta?{' '}
              <Link to="/entrar" className="font-semibold text-brand-600 hover:underline">
                Entrar agora
              </Link>
            </>
          ) : (
            <>
              Ainda não tem página?{' '}
              <Link to="/cadastro" className="font-semibold text-brand-600 hover:underline">
                Criar grátis por 14 dias
              </Link>
            </>
          )}
        </p>
      </div>
    </main>
  );
}
