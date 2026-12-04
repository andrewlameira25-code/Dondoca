import { CalendarCheck2, Clock, ShieldCheck, Smartphone } from 'lucide-react';
import { Route, Routes, useParams } from 'react-router-dom';

function HomePage() {
  return (
    <main className="min-h-screen bg-gradient-to-b from-brand-50 to-white px-4 py-10">
      <div className="mx-auto max-w-md space-y-6">
        <header className="space-y-2 text-center">
          <span className="inline-block rounded-full bg-brand-100 px-3 py-1 text-xs font-semibold text-brand-700">
            Dondoca • Agenda da Manicure
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Sua página própria e WhatsApp lembrando a cliente sozinha.
          </h1>
          <p className="text-sm text-slate-600">
            14 dias grátis sem cartão. Depois R$ 10/mês fixo, sem comissão.
          </p>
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

        <footer className="rounded-xl bg-slate-900 p-4 text-center text-xs text-slate-200">
          Fundação do MVP pronta (Entrega 0). Próxima entrega: Cadastro, Onboarding e página pública{' '}
          <code className="font-mono text-brand-100">/m/:slug</code>.
        </footer>
      </div>
    </main>
  );
}

function PublicProfilePlaceholder() {
  const { slug } = useParams();
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">Página Pública</p>
        <h1 className="mt-1 text-xl font-bold text-slate-900">/m/{slug}</h1>
        <p className="mt-2 text-sm text-slate-600">
          Rota pública pronta para receber o perfil da manicure e agendamento sem login na Entrega 1.
        </p>
      </div>
    </main>
  );
}

export function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/m/:slug" element={<PublicProfilePlaceholder />} />
    </Routes>
  );
}
