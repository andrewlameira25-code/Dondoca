import {
  ArrowRight,
  BellRing,
  CalendarCheck2,
  Check,
  Headphones,
  ImagePlus,
  ShieldCheck,
  UserCheck
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CategoriaProfissional } from '../../data/categorias';
import { getSupportWhatsappUrl, SUPPORT_WHATSAPP_DISPLAY } from '../../lib/support';
import { ComparativoCadernoVsDondoca } from './ComparativoCadernoVsDondoca';
import { FaqManicure } from './FaqManicure';
import { SimuladorPerdaFaltas } from './SimuladorPerdaFaltas';
import { VitrineCategoriasVisual } from './VitrineCategoriasVisual';
import { VitrineCelularPreview } from './VitrineCelularPreview';
import './landing.css';

export function LandingPage() {
  const [categoriaPreview, setCategoriaPreview] = useState<CategoriaProfissional>('manicure');
  const [nomeEspacoPreview, setNomeEspacoPreview] = useState('');
  const [mostrarBarraMobile, setMostrarBarraMobile] = useState(false);

  useEffect(() => {
    function onScroll() {
      setMostrarBarraMobile(window.scrollY > 420);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const cadastroComEspaco = `/cadastro?categoria=${categoriaPreview}${
    nomeEspacoPreview.trim() ? `&espaco=${encodeURIComponent(nomeEspacoPreview.trim())}` : ''
  }`;

  return (
    <div className="dondoca-landing min-h-screen pb-24 sm:pb-16">
      {/* Navegação enxuta (1 nível) */}
      <header className="sticky top-0 z-30 border-b border-[#EAE2DA]/80 bg-[#FAF7F4]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link to="/" className="dondoca-foco flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#B81D4E] text-sm font-bold text-white">
              D
            </span>
            <span className="dondoca-titulo text-xl font-bold text-[#1F1918]">Dondocca</span>
          </Link>

          <nav aria-label="Acesso rápido" className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/cliente"
              className="text-xs font-semibold text-[#635652] hover:text-[#B81D4E]"
            >
              Meus horários
            </Link>
            <Link
              to="/entrar"
              className="dondoca-cta-secundario px-3 py-2 text-xs font-semibold sm:px-3.5 sm:text-sm"
            >
              Entrar
            </Link>
            <Link
              to={cadastroComEspaco}
              className="dondoca-cta-primario px-3 py-2 text-xs font-semibold sm:px-4 sm:text-sm"
            >
              Testar grátis
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-20 px-4 pt-10 sm:space-y-24 sm:px-6 sm:pt-14">
        {/* HERO ASSIMÉTRICO */}
        <section aria-labelledby="hero-headline" className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="space-y-6 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E8C5D1] bg-[#FDF1F5] px-3.5 py-1 text-xs font-semibold text-[#B81D4E]">
              <span>9 áreas da beleza e bem-estar</span>
              <span aria-hidden="true">•</span>
              <span>Zero comissão</span>
            </div>

            <h1
              id="hero-headline"
              className="dondoca-titulo text-[2.15rem] font-bold text-[#1F1918] sm:text-5xl"
            >
              Chega de cliente sumir sem avisar. Sua agenda trabalha sozinha no celular e no WhatsApp.
            </h1>

            <p className="max-w-xl text-base text-[#635652] sm:text-lg">
              Manicure, cabelo, trancista, estética, sobrancelha, maquiagem, depilação e
              massoterapia: tenha sua página própria, notificações no celular, lembretes pelo seu
              WhatsApp e sinal Pix direto sem taxas.{' '}
              <strong className="font-semibold text-[#1F1918]">
                14 dias grátis, depois R$ 10/mês fixo.
              </strong>
            </p>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                to={cadastroComEspaco}
                className="dondoca-cta-primario inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-semibold sm:text-base"
              >
                Criar minha página grátis agora
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/entrar"
                className="dondoca-cta-secundario inline-flex items-center justify-center px-5 py-3.5 text-sm font-semibold"
              >
                Já tenho conta
              </Link>
            </div>

            <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-[#635652]">
              <li className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-[#177245]" aria-hidden="true" />
                Sem cartão para testar
              </li>
              <li className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-[#177245]" aria-hidden="true" />
                Notificações no celular (pro e cliente)
              </li>
              <li className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-[#177245]" aria-hidden="true" />
                Cliente agenda sem baixar app
              </li>
            </ul>
          </div>

          <div className="lg:col-span-5">
            <VitrineCelularPreview
              categoria={categoriaPreview}
              onChangeCategoria={setCategoriaPreview}
              nomeEspaco={nomeEspacoPreview}
              onChangeNomeEspaco={setNomeEspacoPreview}
            />
          </div>
        </section>

        {/* VITRINE VISUAL DAS 8 ÁREAS DA BELEZA E BEM-ESTAR */}
        <VitrineCategoriasVisual />

        {/* SIMULADOR DE PREJUÍZO COM FALTAS (ROI IMEDIATO) */}
        <SimuladorPerdaFaltas />

        {/* COMO FUNCIONA — BENTO ASSIMÉTRICO */}
        <section aria-labelledby="titulo-recursos" className="space-y-6">
          <div className="max-w-xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#C98A5B]">
              Tudo o que você usa no dia a dia
            </p>
            <h2 id="titulo-recursos" className="dondoca-titulo text-2xl font-bold sm:text-3xl">
              Monta no celular, posta no Status e atende tranquila.
            </h2>
          </div>

          <div className="grid gap-4 md:grid-cols-12">
            <article className="dondoca-card-editorial flex flex-col justify-between gap-4 p-6 md:col-span-7">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EBF7F0] text-[#177245]">
                <BellRing className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="space-y-1.5">
                <h3 className="text-lg font-bold text-[#1F1918]">
                  Seu WhatsApp Conectado + Notificações no Celular
                </h3>
                <p className="text-sm text-[#635652]">
                  Conecte seu próprio WhatsApp por QR Code para enviar confirmações e lembretes 2h
                  antes automaticamente. Você e sua cliente também recebem alertas Push direto na
                  tela do celular em cada novidade.
                </p>
              </div>
            </article>

            <article className="dondoca-card-editorial flex flex-col justify-between gap-4 p-6 md:col-span-5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FDF1F5] text-[#B81D4E]">
                <UserCheck className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="space-y-1.5">
                <h3 className="text-lg font-bold text-[#1F1918]">
                  Área da Cliente com PIN de 4 números
                </h3>
                <p className="text-sm text-[#635652]">
                  Ao agendar, a própria cliente escolhe uma senha rápida de 4 números e acessa{' '}
                  <strong>Meus Horários</strong> para ver próximos atendimentos, histórico e
                  profissionais favoritas — sem baixar app.
                </p>
              </div>
            </article>

            <article className="dondoca-card-editorial flex flex-col justify-between gap-4 p-6 md:col-span-4">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FEF6E7] text-[#B45309]">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-[#1F1918]">
                  Sinal Pix Direto + Prazo de Cancelamento
                </h3>
                <p className="text-sm text-[#635652]">
                  Peça sinal via Pix direto na sua conta sem taxas e defina o prazo limite de
                  cancelamento (2h, 6h, 12h ou 24h) com aviso direto no seu WhatsApp.
                </p>
              </div>
            </article>

            <article className="dondoca-card-editorial flex flex-col justify-between gap-4 p-6 md:col-span-4">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F4EEE8] text-[#1F1918]">
                <CalendarCheck2 className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-[#1F1918]">
                  Painel "Hoje" + Encaixe + Caixa do Dia
                </h3>
                <p className="text-sm text-[#635652]">
                  Veja a fila do dia, faça encaixe manual em segundos, bloqueie folgas e feche o
                  caixa no Pix, dinheiro ou cartão com ficha da cliente (LGPD).
                </p>
              </div>
            </article>

            <article className="dondoca-card-editorial flex flex-col justify-between gap-4 p-6 md:col-span-4">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FDF1F5] text-[#B81D4E]">
                <ImagePlus className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-[#1F1918]">
                  Página de Vendas + Kit QR Code & Status
                </h3>
                <p className="text-sm text-[#635652]">
                  Até 12 fotos no portfólio, atendimento em domicílio, pré-triagem, serviços de até
                  8h, placa de QR Code pro espelho e cartão pronto pros Status.
                </p>
              </div>
            </article>
          </div>
        </section>

        {/* COMPARATIVO ASSIMÉTRICO */}
        <ComparativoCadernoVsDondoca />

        {/* PREÇO ÚNICO E TRANSPARENTE */}
        <section
          aria-labelledby="titulo-preco"
          className="overflow-hidden rounded-3xl bg-[#1F1918] px-6 py-10 text-white sm:px-10 sm:py-12"
        >
          <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="space-y-4 lg:col-span-7">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                <div className="space-y-3">
                  <span className="inline-block rounded-full bg-[#B81D4E] px-3 py-1 text-xs font-semibold text-white">
                    Preço justo de verdade
                  </span>
                  <h2 id="titulo-preco" className="dondoca-titulo text-3xl font-bold sm:text-4xl">
                    14 dias grátis. Depois, R$ 10 por mês e nada mais.
                  </h2>
                  <p className="text-sm text-[#D6CBC4] sm:text-base">
                    Outros apps cobram R$ 80 a R$ 150 por mês ou mordem comissão em cada atendimento
                    que você faz. O Dondocca foi desenhado para caber no bolso de quem trabalha por
                    conta própria.
                  </p>
                </div>
                <div className="mx-auto w-36 shrink-0 overflow-hidden rounded-2xl border border-white/15 bg-[#FAF7F4] shadow-lg sm:mx-0 sm:w-40">
                  <img
                    src="/images/landing/celular-dondocca.jpg"
                    alt="Link próprio Dondocca no celular"
                    loading="lazy"
                    decoding="async"
                    className="aspect-[4/5] w-full object-cover"
                  />
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-white p-6 text-[#1F1918] lg:col-span-5">
              <div className="flex items-baseline gap-1.5">
                <span className="dondoca-titulo text-4xl font-bold text-[#B81D4E]">R$ 10</span>
                <span className="text-sm font-medium text-[#635652]">/mês no Pix</span>
              </div>
              <p className="mt-1 text-xs text-[#635652]">
                Comece hoje com 14 dias grátis sem cartão.
              </p>

              <ul className="mt-4 space-y-2 text-xs font-medium text-[#1F1918]">
                {[
                  'Agendamentos ilimitados + Encaixe Manual',
                  'Seu WhatsApp conectado + Notificações Push no celular',
                  'Área da Cliente (/cliente) com senha de 4 números',
                  'Sinal Pix direto sem taxas + prazo de cancelamento',
                  'Página própria + 12 fotos + QR Code + Caixa do Dia'
                ].map((beneficio) => (
                  <li key={beneficio} className="flex items-center gap-2">
                    <Check className="h-4 w-4 shrink-0 text-[#177245]" aria-hidden="true" />
                    <span>{beneficio}</span>
                  </li>
                ))}
              </ul>

              <Link
                to={cadastroComEspaco}
                className="dondoca-cta-primario mt-5 inline-flex w-full items-center justify-center gap-2 px-4 py-3 text-sm font-semibold"
              >
                Começar meus 14 dias grátis
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        {/* FAQ ACESSÍVEL */}
        <FaqManicure />
      </main>

      <footer className="mx-auto mt-16 max-w-5xl space-y-3 border-t border-[#EAE2DA] px-4 pt-6 text-center text-xs text-[#635652] sm:px-6">
        <div className="flex flex-wrap items-center justify-center gap-4">
          <Link to="/cliente" className="font-semibold text-[#B81D4E] hover:underline">
            Sou cliente — Ver meus horários
          </Link>
          <span aria-hidden="true" className="text-[#D6CBC4]">
            •
          </span>
          <a
            href={getSupportWhatsappUrl('duvida_pro')}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 font-semibold text-[#177245] hover:underline"
          >
            <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
            Suporte Oficial WhatsApp: {SUPPORT_WHATSAPP_DISPLAY}
          </a>
        </div>
        <p>
          <strong className="text-[#1F1918]">Dondocca</strong> — Agenda para Pequenas Empreendedoras
          Autônomas. Seus dados e sua carteira são 100% seus (LGPD).
        </p>
      </footer>

      {/* Barra fixa no celular ao rolar (polegar sempre perto do CTA) */}
      {mostrarBarraMobile && (
        <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#EAE2DA] bg-white/95 px-4 py-3 backdrop-blur sm:hidden">
          <Link
            to={cadastroComEspaco}
            className="dondoca-cta-primario flex w-full items-center justify-center gap-2 py-3 text-sm font-semibold"
          >
            Criar minha página grátis (14 dias)
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      )}
    </div>
  );
}
