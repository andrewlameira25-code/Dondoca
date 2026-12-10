import { Award, TrendingUp, Wallet } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CaixaResumo, fetchProFinanceiroResumo, FinanceiroPeriodoResumo } from '../../lib/api';

interface CaixaDoDiaCardProps {
  caixa: CaixaResumo | null;
}

type AbaCaixa = 'hoje' | 'semana' | 'mes';

function formatarReais(val: number): string {
  return val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function CaixaDoDiaCard({ caixa }: CaixaDoDiaCardProps) {
  const [aba, setAba] = useState<AbaCaixa>('hoje');
  const [resumo, setResumo] = useState<{
    semana: FinanceiroPeriodoResumo;
    mes: FinanceiroPeriodoResumo;
  } | null>(null);

  useEffect(() => {
    fetchProFinanceiroResumo()
      .then((data) => setResumo(data))
      .catch(() => undefined);
  }, [caixa?.totalConcluidos]);

  if (!caixa) return null;

  const total = caixa.totalGeral || 0;
  const previsto = caixa.totalPrevisto ?? 0;
  const pctPix = total > 0 ? Math.round((caixa.porMetodo.pix / total) * 100) : 0;
  const pctDinheiro = total > 0 ? Math.round((caixa.porMetodo.dinheiro / total) * 100) : 0;
  const pctCartao = total > 0 ? Math.max(0, 100 - pctPix - pctDinheiro) : 0;

  const periodoData = aba === 'semana' ? resumo?.semana : aba === 'mes' ? resumo?.mes : null;

  return (
    <section
      aria-label="Resumo financeiro"
      className="rounded-2xl bg-[#1F1918] p-5 text-white shadow-md"
    >
      {/* Abas Hoje | 7 dias | Mês */}
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D6CBC4]">
          <Wallet className="h-4 w-4 text-[#F9A8C3]" aria-hidden="true" />
          Financeiro
        </span>
        <div className="flex rounded-lg bg-white/10 p-0.5 text-[11px] font-semibold">
          {(
            [
              { id: 'hoje', label: 'Hoje' },
              { id: 'semana', label: '7 dias' },
              { id: 'mes', label: 'Mês' }
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setAba(item.id)}
              className={`rounded-md px-2.5 py-1 transition ${
                aba === item.id ? 'bg-[#B81D4E] text-white' : 'text-[#D6CBC4] hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {aba === 'hoje' ? (
        <>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <span className="text-xs text-[#D6CBC4]">
                Recebido no dia ({caixa.totalConcluidos}{' '}
                {caixa.totalConcluidos === 1 ? 'atendimento' : 'atendimentos'})
              </span>
              <p className="dondoca-titulo mt-1 text-2xl font-bold text-white sm:text-3xl">
                {formatarReais(total)}
              </p>
            </div>

            <div className="shrink-0 rounded-xl bg-white/10 px-3 py-2 text-right">
              <p className="inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide text-[#D6CBC4]">
                <TrendingUp className="h-3 w-3 text-[#6EE7B7]" aria-hidden="true" />A receber
              </p>
              <p className="text-sm font-bold text-[#6EE7B7]">{formatarReais(previsto)}</p>
            </div>
          </div>

          {total > 0 && (
            <div className="mt-4 flex h-2 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
              {pctPix > 0 && <div style={{ width: `${pctPix}%` }} className="bg-[#34D399]" />}
              {pctDinheiro > 0 && <div style={{ width: `${pctDinheiro}%` }} className="bg-[#FBBF24]" />}
              {pctCartao > 0 && <div style={{ width: `${pctCartao}%` }} className="bg-[#F472B6]" />}
            </div>
          )}

          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-white/10 pt-3 text-xs">
            <div>
              <span className="inline-flex items-center gap-1 text-[11px] text-[#D6CBC4]">
                <span className="h-2 w-2 rounded-full bg-[#34D399]" /> Pix
              </span>
              <p className="font-semibold text-white">{formatarReais(caixa.porMetodo.pix)}</p>
            </div>
            <div>
              <span className="inline-flex items-center gap-1 text-[11px] text-[#D6CBC4]">
                <span className="h-2 w-2 rounded-full bg-[#FBBF24]" /> Dinheiro
              </span>
              <p className="font-semibold text-white">{formatarReais(caixa.porMetodo.dinheiro)}</p>
            </div>
            <div>
              <span className="inline-flex items-center gap-1 text-[11px] text-[#D6CBC4]">
                <span className="h-2 w-2 rounded-full bg-[#F472B6]" /> Cartão
              </span>
              <p className="font-semibold text-white">{formatarReais(caixa.porMetodo.cartao)}</p>
            </div>
          </div>
        </>
      ) : (
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs text-[#D6CBC4]">
                {aba === 'semana' ? 'Últimos 7 dias' : 'Total no mês'} ({periodoData?.atendimentos ?? 0}{' '}
                atendimentos)
              </span>
              <p className="dondoca-titulo mt-1 text-3xl font-bold text-white">
                {formatarReais(periodoData?.totalRecebido ?? 0)}
              </p>
            </div>
            <div className="rounded-xl bg-white/10 px-3 py-2 text-right">
              <p className="text-[10px] font-medium uppercase tracking-wide text-[#D6CBC4]">
                Ticket médio
              </p>
              <p className="text-sm font-bold text-[#F9A8C3]">
                {formatarReais(periodoData?.ticketMedio ?? 0)}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-xs">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#FBBF24]">
              <Award className="h-3.5 w-3.5" aria-hidden="true" />
              Serviço mais vendido
            </p>
            {periodoData?.servicoCampeao ? (
              <p className="mt-1 font-semibold text-white">
                {periodoData.servicoCampeao.nome} •{' '}
                <span className="text-[#6EE7B7]">
                  {periodoData.servicoCampeao.qtd}x ({formatarReais(periodoData.servicoCampeao.valor)})
                </span>
              </p>
            ) : (
              <p className="mt-1 text-[#D6CBC4]">Conclua atendimentos para ver seu campeão.</p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
