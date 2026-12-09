import { ArrowRight, TrendingUp } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

function formatarReais(valor: number): string {
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
}

interface SimuladorPerdaFaltasProps {
  precoCentavos?: number;
  precoFormatado?: string;
  diasTrial?: number;
}

export function SimuladorPerdaFaltas({
  precoCentavos = 1000,
  precoFormatado = 'R$ 10',
  diasTrial = 14
}: SimuladorPerdaFaltasProps) {
  const [faltasPorSemana, setFaltasPorSemana] = useState(2);
  const [valorMedioAtendimento, setValorMedioAtendimento] = useState(50);

  // 4 semanas por mês; calcula o ROI dinâmico usando o preço real configurado no /admin
  const precoMensal = Math.max(1, precoCentavos / 100);
  const prejuizoMensal = faltasPorSemana * valorMedioAtendimento * 4;
  const retornoSobreAssinatura = Math.max(1, Math.round(prejuizoMensal / precoMensal));

  return (
    <section
      aria-labelledby="titulo-simulador-faltas"
      className="dondoca-card-editorial overflow-hidden p-6 sm:p-8"
    >
      <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
        <div className="space-y-4 lg:col-span-7">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF6E7] px-3 py-1 text-xs font-semibold text-[#B45309]">
            <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
            Faça a conta em 5 segundos
          </span>

          <h2 id="titulo-simulador-faltas" className="dondoca-titulo text-2xl font-bold sm:text-3xl">
            Quanto dinheiro você perde por mês quando a cliente esquece o horário?
          </h2>

          <p className="text-sm text-[#635652]">
            Arraste os controles abaixo com a sua realidade. Um único lembrete automático já paga o
            sistema inteiro do mês.
          </p>

          <div className="space-y-4 pt-2">
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
                <label htmlFor="slider-faltas-semana" className="text-[#1F1918]">
                  Clientes que faltam ou desmarcam em cima da hora (por semana)
                </label>
                <span className="rounded bg-[#FDF1F5] px-2 py-0.5 text-[#B81D4E]">
                  {faltasPorSemana} {faltasPorSemana === 1 ? 'cliente' : 'clientes'}
                </span>
              </div>
              <input
                id="slider-faltas-semana"
                type="range"
                min={1}
                max={6}
                step={1}
                value={faltasPorSemana}
                onChange={(e) => setFaltasPorSemana(Number(e.target.value))}
                className="dondoca-slider h-2 w-full cursor-pointer"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
                <label htmlFor="slider-ticket-medio" className="text-[#1F1918]">
                  Valor médio do seu atendimento
                </label>
                <span className="rounded bg-[#FDF1F5] px-2 py-0.5 text-[#B81D4E]">
                  {formatarReais(valorMedioAtendimento)}
                </span>
              </div>
              <input
                id="slider-ticket-medio"
                type="range"
                min={30}
                max={150}
                step={5}
                value={valorMedioAtendimento}
                onChange={(e) => setValorMedioAtendimento(Number(e.target.value))}
                className="dondoca-slider h-2 w-full cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* Painel de resultado com alto contraste */}
        <div
          aria-live="polite"
          className="flex flex-col justify-between gap-4 rounded-2xl bg-[#1F1918] p-6 text-white lg:col-span-5"
        >
          <div>
            <p className="text-xs font-medium text-[#D6CBC4]">Você deixa na mesa todo mês:</p>
            <p className="dondoca-titulo mt-1 text-4xl font-bold text-[#F9A8C3]">
              {formatarReais(prejuizoMensal)}
            </p>
            <p className="mt-2 text-xs text-[#D6CBC4]">
              O Dondocca custa{' '}
              <strong className="text-white">{precoFormatado}/mês fixo</strong> — menos que 1 único
              atendimento, para proteger até{' '}
              <strong className="text-white">{retornoSobreAssinatura}x</strong> esse valor na sua
              agenda.
            </p>
          </div>

          <Link
            to="/cadastro"
            className="dondoca-cta-primario inline-flex w-full items-center justify-center gap-2 px-4 py-3 text-sm font-semibold"
          >
            Proteger minha agenda ({diasTrial} dias grátis)
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
