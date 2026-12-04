import {
  ArrowRight,
  CalendarCheck2,
  Check,
  ImagePlus,
  QrCode,
  ShieldCheck,
  Wallet
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CategoriaProfissional } from '../../data/categorias';
import { ComparativoCadernoVsDondoca } from './ComparativoCadernoVsDondoca';
import { FaqManicure } from './FaqManicure';
import { SimuladorPerdaFaltas } from './SimuladorPerdaFaltas';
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
              className="hidden text-xs font-semibold text-[#635652] hover:text-[#B81D4E] sm:inline-block"
            >
              Meus horários
            </Link>
            <Link
              to="/entrar"
              className="dondoca-cta-secundario px-3.5 py-2 text-xs font-semibold sm:text-sm"
            >
              Entrar
            </Link>
            <Link
              to={cadastroComEspaco}
              className="dondoca-cta-primario px-3.5 py-2 text-xs font-semibold sm:px-4 sm:text-sm"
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
              <span>Para pequenas empreendedoras autônomas</span>
              <span aria-hidden="true">•</span>
              <span>Zero comissão</span>
            </div>

            <h1
              id="hero-headline"
              className="dondoca-titulo text-[2.15rem] font-bold text-[#1F1918] sm:text-5xl"
            >
              Chega de cliente sumir sem avisar. Sua agenda trabalha sozinha no WhatsApp.
            </h1>

            <p className="max-w-xl text-base text-[#635652] sm:text-lg">
              Manicure, cabelo, trancista, estética, massoterapia e atendimento autônomo: tenha sua
              página própria, sinal via Pix direto e lembrete automático 2h antes.{' '}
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
                Pronta em 5 minutos no celular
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
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FDF1F5] text-[#B81D4E]">
                <ImagePlus className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="space-y-1.5">
                <h3 className="text-lg font-bold text-[#1F1918]">
                  Construtor da sua Página de Vendas
                </h3>
                <p className="text-sm text-[#635652]">
                  Coloque sua foto, capa, até 12 fotos do seu portfólio, escolha sua paleta de cores,
                  configure atendimento em domicílio e sinal via Pix sem taxas.
                </p>
              </div>
            </article>

            <article className="dondoca-card-editorial flex flex-col justify-between gap-4 p-6 md:col-span-5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FEF6E7] text-[#B45309]">
                <QrCode className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="space-y-1.5">
                <h3 className="text-lg font-bold text-[#1F1918]">
                  Placa de QR Code + Cartão pro Status
                </h3>
                <p className="text-sm text-[#635652]">
                  Baixe em 1 toque a placa para colar no espelho e o cartão vertical pronto para
                  postar nos Status do WhatsApp.
                </p>
              </div>
            </article>

            <article className="dondoca-card-editorial flex flex-col justify-between gap-4 p-6 md:col-span-4">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EBF7F0] text-[#177245]">
                <CalendarCheck2 className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-[#1F1918]">Painel "Hoje" + Bloqueios</h3>
                <p className="text-sm text-[#635652]">
                  Veja a fila do dia em ordem, bloqueie um curso ou folga em segundos e evite
                  conflito de horário.
                </p>
              </div>
            </article>

            <article className="dondoca-card-editorial flex flex-col justify-between gap-4 p-6 md:col-span-4">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F4EEE8] text-[#1F1918]">
                <Wallet className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-[#1F1918]">Caixa do Dia no Pix</h3>
                <p className="text-sm text-[#635652]">
                  Concluiu a cliente? Marque Pix, dinheiro ou cartão em 1 toque e saiba exatamente
                  quanto entrou hoje.
                </p>
              </div>
            </article>

            <article className="dondoca-card-editorial flex flex-col justify-between gap-4 p-6 md:col-span-4">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FDF1F5] text-[#B81D4E]">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-[#1F1918]">Ficha da Cliente & LGPD</h3>
                <p className="text-sm text-[#635652]">
                  Anote preferências (“gel nude, alérgica a acetona”), acompanhe faltas e exporte
                  sua carteira quando quiser.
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
          className="rounded-3xl bg-[#1F1918] px-6 py-10 text-white sm:px-10 sm:py-12"
        >
          <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="space-y-3 lg:col-span-7">
              <span className="inline-block rounded-full bg-[#B81D4E] px-3 py-1 text-xs font-semibold text-white">
                Preço justo de verdade
              </span>
              <h2 id="titulo-preco" className="dondoca-titulo text-3xl font-bold sm:text-4xl">
                14 dias grátis. Depois, R$ 10 por mês e nada mais.
              </h2>
              <p className="text-sm text-[#D6CBC4] sm:text-base">
                Outros apps cobram R$ 80 a R$ 150 por mês ou mordem comissão em cada unha que você
                faz. O Dondocca foi desenhado para caber no bolso de quem trabalha por conta própria.
              </p>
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
                  'Agendamentos ilimitados sem conflito',
                  'Página própria + até 12 fotos no portfólio',
                  'Lembretes e confirmação no WhatsApp',
                  'QR Code do espelho + Cartão pro Status',
                  'Carteira de clientes com notas + Caixa do Dia'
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

      <footer className="mx-auto mt-16 max-w-5xl border-t border-[#EAE2DA] px-4 pt-6 text-center text-xs text-[#635652] sm:px-6">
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
