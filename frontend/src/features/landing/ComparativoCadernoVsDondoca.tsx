import { Check, X } from 'lucide-react';

const DORES_CADERNO = [
  'Responde "tem horário hoje?" no meio do atendimento.',
  'Anota duas clientes no mesmo horário sem querer.',
  'Fica sem graça de ficar mandando mensagem cobrando confirmação ou sinal.',
  'Cliente falta em cima da hora e você fica com a cadeira vazia.'
];

const GANHOS_DONDOCA = [
  'Você só manda seu link — a cliente agenda ou reagenda em 1 clique sem te interromper.',
  'Trava anti-conflito + intervalo automático entre clientes e serviços de até 8h.',
  'Seu WhatsApp + notificações no celular confirmam, lembram 2h antes e pedem avaliação 1–5★.',
  'QR Code Pix com valor preenchido direto na sua conta + relatório Hoje, 7 dias e Mês.'
];

export function ComparativoCadernoVsDondoca() {
  return (
    <section aria-labelledby="titulo-comparativo" className="space-y-6">
      <div className="max-w-xl space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#C98A5B]">
          Por que sair do improviso
        </p>
        <h2 id="titulo-comparativo" className="dondoca-titulo text-2xl font-bold sm:text-3xl">
          Você não precisa de sistema caro de salão. Precisa de paz no WhatsApp.
        </h2>
      </div>

      {/* Assimetria intencional: coluna Dondoca maior (7 cols vs 5 cols no desktop) */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#EAE2DA] bg-[#F4EEE8] p-5 lg:col-span-5">
          <p className="text-xs font-bold uppercase tracking-wide text-[#635652]">
            Caderno + WhatsApp manual
          </p>
          <ul className="mt-4 space-y-3">
            {DORES_CADERNO.map((dor) => (
              <li key={dor} className="flex items-start gap-2.5 text-sm text-[#635652]">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E6DCD3] text-[#635652]">
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span>{dor}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="dondoca-card-editorial border-[#E8C5D1] p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-wide text-[#B81D4E]">
              Sua página própria no Dondocca
            </p>
            <span className="rounded-full bg-[#EBF7F0] px-2.5 py-0.5 text-[11px] font-semibold text-[#177245]">
              Zero comissão por serviço
            </span>
          </div>
          <ul className="mt-4 space-y-3.5">
            {GANHOS_DONDOCA.map((ganho) => (
              <li key={ganho} className="flex items-start gap-2.5 text-sm font-medium text-[#1F1918]">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#EBF7F0] text-[#177245]">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span>{ganho}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
