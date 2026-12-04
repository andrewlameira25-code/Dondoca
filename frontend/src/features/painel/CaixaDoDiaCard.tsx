import { TrendingUp, Wallet } from 'lucide-react';
import { CaixaResumo } from '../../lib/api';

interface CaixaDoDiaCardProps {
  caixa: CaixaResumo | null;
}

function formatarReais(val: number): string {
  return val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function CaixaDoDiaCard({ caixa }: CaixaDoDiaCardProps) {
  if (!caixa) return null;

  const total = caixa.totalGeral || 0;
  const previsto = caixa.totalPrevisto ?? 0;
  const pctPix = total > 0 ? Math.round((caixa.porMetodo.pix / total) * 100) : 0;
  const pctDinheiro = total > 0 ? Math.round((caixa.porMetodo.dinheiro / total) * 100) : 0;
  const pctCartao = total > 0 ? Math.max(0, 100 - pctPix - pctDinheiro) : 0;

  return (
    <section
      aria-label="Resumo financeiro do dia"
      className="rounded-2xl bg-[#1F1918] p-5 text-white shadow-md"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D6CBC4]">
            <Wallet className="h-4 w-4 text-[#F9A8C3]" aria-hidden="true" />
            Recebido no dia ({caixa.totalConcluidos}{' '}
            {caixa.totalConcluidos === 1 ? 'atendimento' : 'atendimentos'})
          </span>
          <p className="dondoca-titulo mt-1 text-3xl font-bold text-white">
            {formatarReais(total)}
          </p>
        </div>

        <div className="rounded-xl bg-white/10 px-3 py-2 text-right">
          <p className="inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide text-[#D6CBC4]">
            <TrendingUp className="h-3 w-3 text-[#6EE7B7]" aria-hidden="true" />A receber
          </p>
          <p className="text-sm font-bold text-[#6EE7B7]">{formatarReais(previsto)}</p>
        </div>
      </div>

      {/* Barra visual proporcional por forma de pagamento */}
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
    </section>
  );
}
