import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { LandingPage } from './features/landing/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { BookingTokenPage } from './pages/BookingTokenPage';
import { PublicProfilePage } from './pages/PublicProfilePage';

// Lazy loading nas telas do painel para manter a página de vendas e /m/:slug ultraleves em 3G
const OnboardingPage = lazy(() =>
  import('./pages/OnboardingPage').then((m) => ({ default: m.OnboardingPage }))
);
const DashboardPage = lazy(() =>
  import('./features/painel/PainelPage').then((m) => ({ default: m.PainelPage }))
);
const SalesPageBuilder = lazy(() =>
  import('./pages/SalesPageBuilder').then((m) => ({ default: m.SalesPageBuilder }))
);
const ShareKitPage = lazy(() =>
  import('./pages/ShareKitPage').then((m) => ({ default: m.ShareKitPage }))
);
const WhatsappConexaoPage = lazy(() =>
  import('./features/painel/WhatsappConexaoPage').then((m) => ({ default: m.WhatsappConexaoPage }))
);
const ClienteAreaPage = lazy(() =>
  import('./features/cliente/ClienteAreaPage').then((m) => ({ default: m.ClienteAreaPage }))
);
const AdminPage = lazy(() =>
  import('./features/admin/AdminPage').then((m) => ({ default: m.AdminPage }))
);

function RouteFallback() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FAF7F4] p-6 text-sm text-[#635652]">
      Carregando...
    </main>
  );
}

export function App() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/cadastro" element={<AuthPage mode="register" />} />
        <Route path="/entrar" element={<AuthPage mode="login" />} />
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route path="/painel" element={<DashboardPage />} />
        <Route path="/painel/pagina" element={<SalesPageBuilder />} />
        <Route path="/painel/divulgar" element={<ShareKitPage />} />
        <Route path="/painel/whatsapp" element={<WhatsappConexaoPage />} />
        <Route path="/cliente" element={<ClienteAreaPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/m/:slug" element={<PublicProfilePage />} />
        <Route path="/agendamento/:token" element={<BookingTokenPage />} />
      </Routes>
    </Suspense>
  );
}
