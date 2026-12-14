import { ArrowRight, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Profissional } from '../types/profile';

interface MelhorarPaginaNudgeProps {
  pro: Profissional;
  variant?: 'card' | 'strip';
  context?: 'onboarding' | 'painel' | 'divulgar' | 'whatsapp';
  dismissible?: boolean;
}

const DISMISS_KEY = 'dondocca_nudge_melhorar_dismissed';

export function MelhorarPaginaNudge({
  pro,
  variant = 'strip',
  context = 'painel',
  dismissible = false
}: MelhorarPaginaNudgeProps) {
  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (!dismissible) return false;
    try {
      return sessionStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });

  const temFoto = Boolean(pro.fotoUrl?.trim());
  const temBio = Boolean(pro.bio?.trim() && pro.bio.trim().length >= 10);
  const temPortfolio = Boolean(pro.portfolio && pro.portfolio.length > 0);

  const faltando: string[] = [];
  if (!temFoto) faltando.push('Foto ou logomarca');
  if (!temPortfolio) faltando.push('Fotos dos trabalhos');
  if (!temBio) faltando.push('Bio curta');

  // Desaparece automaticamente quando a página já está completa
  if (faltando.length === 0 || dismissed) {
    return null;
  }

  function handleDismiss() {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignora
    }
  }

  if (variant === 'card') {
    return (
      <div className="space-y-3 rounded-2xl border border-[#E8C5D1] bg-gradient-to-br from-[#FDF1F5] via-white to-[#FAF7F4] p-4 text-left shadow-sm">
        <div className="flex items-start justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#B81D4E]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#B81D4E]">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            Dica para agendar até 3× mais
          </span>
        </div>

        <div>
          <p className="text-sm font-bold text-[#1F1918]">
            Deixe sua página com a cara da sua marca
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[#635652]">
            Páginas com <strong>foto de perfil / logomarca</strong> e fotos reais dos seus
            trabalhos passam muito mais confiança — e sua logo aparece automaticamente quando você
            posta o link no Status do WhatsApp!
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {faltando.map((item) => (
            <span
              key={item}
              className="rounded-full border border-[#E8C5D1] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#B81D4E]"
            >
              + {item}
            </span>
          ))}
        </div>

        <Link
          to="/painel/pagina"
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#B81D4E] py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#99173F]"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          Deixar minha página irresistível
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    );
  }

  const copyByContext: Record<NonNullable<MelhorarPaginaNudgeProps['context']>, string> = {
    onboarding: 'Adicione sua foto/logo e trabalhos para aumentar seus agendamentos.',
    painel: !temFoto
      ? 'Coloque sua foto ou logomarca: ela aparece na prévia do WhatsApp e passa mais confiança para suas clientes.'
      : !temPortfolio
        ? 'Adicione fotos reais dos seus trabalhos — páginas com portfólio recebem até 3× mais agendamentos.'
        : 'Escreva uma bio curta contando seu diferencial para encantar novas clientes.',
    divulgar: !temFoto
      ? 'Antes de divulgar, adicione sua foto ou logomarca em Melhorar Página para ela aparecer no cartão e na prévia do WhatsApp.'
      : 'Dê um toque final com fotos dos seus melhores trabalhos antes de postar o link nos Status.',
    whatsapp:
      'Enquanto seus lembretes funcionam no automático, capriche na sua foto e portfólio para converter ainda mais clientes.'
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#E8C5D1]/80 bg-[#FDF1F5]/75 px-3.5 py-2.5 text-xs">
      <div className="flex min-w-0 flex-1 items-start gap-2">
        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#B81D4E]" aria-hidden="true" />
        <p className="text-[#1F1918]">
          <strong className="text-[#B81D4E]">Turbine sua vitrine:</strong> {copyByContext[context]}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <Link
          to="/painel/pagina"
          className="inline-flex items-center gap-1 rounded-lg bg-[#B81D4E] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#99173F]"
        >
          Melhorar página <ArrowRight className="h-3 w-3" aria-hidden="true" />
        </Link>
        {dismissible && (
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dispensar dica"
            className="rounded-lg p-1 text-[#635652] hover:bg-white/70 hover:text-[#1F1918]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
