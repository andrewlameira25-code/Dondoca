import { Check, Copy, Gift, Share2 } from 'lucide-react';
import { useState } from 'react';

interface IndiqueGanheCardProps {
  slug: string;
  nomeFantasia: string;
  diasBonus: number;
  totalConvertidas: number;
}

export function IndiqueGanheCard({
  slug,
  nomeFantasia,
  diasBonus,
  totalConvertidas
}: IndiqueGanheCardProps) {
  const [copied, setCopied] = useState(false);
  const refUrl = `${window.location.origin}/cadastro?ref=${encodeURIComponent(slug)}`;
  const shareText = `Oi! Eu uso o Dondocca na minha agenda (${nomeFantasia}) — minhas clientes agendam sozinhas, recebo notificação no celular e sinal Pix sem taxa. Testa 14 dias grátis pelo meu convite: ${refUrl}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

  return (
    <section className="rounded-2xl border border-[#CBEAD7] bg-gradient-to-br from-[#EDF8F2] to-white p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#177245] text-white">
          <Gift className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-[#145C38]">
              Indique e Ganhe +{diasBonus} dias grátis
            </h3>
            {totalConvertidas > 0 && (
              <span className="rounded-full bg-[#177245] px-2 py-0.5 text-[10px] font-bold text-white">
                {totalConvertidas} {totalConvertidas === 1 ? 'indicada' : 'indicadas'}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[11px] leading-relaxed text-[#3F5E4E]">
            Envie seu link para uma colega autônoma. Quando ela assinar o 1º mês (mesmo após os 14
            dias grátis), você ganha <strong>+{diasBonus} dias de Dondocca Pro</strong>{' '}
            automaticamente!
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg bg-[#177245] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#125a36]"
            >
              <Share2 className="h-3 w-3" aria-hidden="true" /> Enviar no WhatsApp
            </a>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(refUrl);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-[#CBEAD7] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#177245] hover:bg-[#EDF8F2]"
            >
              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copied ? 'Link copiado!' : 'Copiar link'}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
