import { CalendarCheck2, Clock, ShieldCheck, Smartphone } from 'lucide-react';
import { Link, Route, Routes } from 'react-router-dom';
import { AuthPage } from './pages/AuthPage';
import { BookingTokenPage } from './pages/BookingTokenPage';
import { DashboardPage } from './pages/DashboardPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { PublicProfilePage } from './pages/PublicProfilePage';
import { SalesPageBuilder } from './pages/SalesPageBuilder';
import { ShareKitPage } from './pages/ShareKitPage';

function HomePage() {
  return (
    <main className="min-h-screen bg-gradient-to-b from-brand-50 to-white px-4 py-10">
      <div className="mx-auto max-w-md space-y-6">
        <header className="space-y-3 text-center">
          <span className="inline-block rounded-full bg-brand-100 px-3 py-1 text-xs font-semibold text-brand-700">
            Dondoca • Agenda da Manicure
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Sua página própria e WhatsApp lembrando a cliente sozinha.
          </h1>
          <p className="text-sm text-slate-600">
            14 dias grátis sem cartão. Depois R$ 10/mês fixo, sem comissão.
          </p>

          <div className="flex flex-col gap-2 pt-2">
            <Link
              to="/cadastro"
              className="w-full rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700"
            >
              Criar minha página grátis (14 dias)
            </Link>
            <Link
              to="/entrar"
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Já tenho conta — Entrar
            </Link>
          </div>
        </header>

        <section className="grid gap-3">
          <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
            <div>
              <h2 className="text-sm font-semibold">Link próprio para o Status</h2>
              <p className="text-xs text-slate-600">
                Sua cliente agenda em segundos sem baixar app e sem criar senha.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <Clock className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
            <div>
              <h2 className="text-sm font-semibold">Lembrete automático 2h antes</h2>
              <p className="text-xs text-slate-600">
                Menos faltas de última hora e horário liberado se a cliente não confirmar.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <CalendarCheck2 className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
            <div>
              <h2 className="text-sm font-semibold">Painel "Hoje" no celular</h2>
              <p className="text-xs text-slate-600">
                Veja sua fila do dia, marque pagamento (Pix/dinheiro/cartão) e anote preferências.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
            <div>
              <h2 className="text-sm font-semibold">Carteira 100% sua (LGPD)</h2>
              <p className="text-xs text-slate-600">
                Seus dados e suas clientes ficam isolados e exportáveis em 1 clique.
              </p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

export function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/cadastro" element={<AuthPage mode="register" />} />
      <Route path="/entrar" element={<AuthPage mode="login" />} />
      <Route path="/onboarding" element={<OnboardingPage />} />
      <Route path="/painel" element={<DashboardPage />} />
      <Route path="/painel/pagina" element={<SalesPageBuilder />} />
      <Route path="/painel/divulgar" element={<ShareKitPage />} />
      <Route path="/m/:slug" element={<PublicProfilePage />} />
      <Route path="/agendamento/:token" element={<BookingTokenPage />} />
    </Routes>
  );
}
