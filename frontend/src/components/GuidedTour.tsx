import { ChevronLeft, ChevronRight, Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';

export interface TourStep {
  target?: string;
  title: string;
  description: string;
}

interface GuidedTourProps {
  tourKey: string;
  steps: TourStep[];
  forceOpen?: boolean;
  onFinish?: () => void;
}

const HIGHLIGHT_CLASSES = [
  'ring-2',
  'ring-[#B81D4E]',
  'ring-offset-2',
  'ring-offset-[#FAF7F4]',
  'transition-shadow'
];

export function GuidedTour({ tourKey, steps, forceOpen = false, onFinish }: GuidedTourProps) {
  const [visible, setVisible] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);

  // Abre automaticamente na primeira visita
  useEffect(() => {
    if (typeof window === 'undefined' || steps.length === 0) return;
    if (localStorage.getItem(tourKey) === 'done') return;

    const timer = window.setTimeout(() => {
      setStepIndex(0);
      setVisible(true);
    }, 500);

    return () => window.clearTimeout(timer);
  }, [tourKey, steps.length]);

  // Permite reabrir manualmente pelo botão "? Tour"
  useEffect(() => {
    if (forceOpen && steps.length > 0) {
      setStepIndex(0);
      setVisible(true);
    }
  }, [forceOpen, steps.length]);

  // Destaca e rola até o elemento alvo do passo atual
  useEffect(() => {
    if (!visible) return;
    const current = steps[stepIndex];
    if (!current?.target) return;

    const el = document.querySelector<HTMLElement>(current.target);
    if (!el) return;

    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.add(...HIGHLIGHT_CLASSES);

    return () => {
      el.classList.remove(...HIGHLIGHT_CLASSES);
    };
  }, [visible, stepIndex, steps]);

  function closeTour() {
    if (typeof window !== 'undefined') {
      localStorage.setItem(tourKey, 'done');
    }
    setVisible(false);
    onFinish?.();
  }

  if (!visible || steps.length === 0) return null;

  const step = steps[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === steps.length - 1;

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label="Tour guiado"
      className="fixed bottom-20 left-1/2 z-50 w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 rounded-2xl border border-[#B81D4E]/30 bg-white p-4 shadow-2xl sm:bottom-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FDF1F5] text-[#B81D4E]">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#B81D4E]">
            Passo {stepIndex + 1} de {steps.length}
          </span>
        </div>

        <button
          type="button"
          onClick={closeTour}
          aria-label="Fechar tour"
          className="rounded-lg p-1 text-[#635652] hover:bg-[#FAF7F4] hover:text-[#1F1918]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <h3 className="mt-2 text-base font-bold text-[#1F1918]">{step.title}</h3>
      <p className="mt-1 text-xs leading-relaxed text-[#635652]">{step.description}</p>

      {/* Barra de progresso */}
      <div className="mt-3 flex gap-1">
        {steps.map((_, idx) => (
          <div
            key={idx}
            className={`h-1 flex-1 rounded-full transition-colors ${
              idx <= stepIndex ? 'bg-[#B81D4E]' : 'bg-[#EAE2DA]'
            }`}
          />
        ))}
      </div>

      <div className="mt-3.5 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={closeTour}
          className="text-xs font-semibold text-[#8E817C] hover:text-[#1F1918]"
        >
          Pular tour
        </button>

        <div className="flex items-center gap-2">
          {!isFirst && (
            <button
              type="button"
              onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-[#EAE2DA] px-3 py-1.5 text-xs font-semibold text-[#1F1918] hover:bg-[#FAF7F4]"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Voltar
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (isLast) {
                closeTour();
              } else {
                setStepIndex((i) => Math.min(steps.length - 1, i + 1));
              }
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-[#B81D4E] px-3.5 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-[#99173F]"
          >
            {isLast ? 'Concluir' : 'Próximo'}
            {!isLast && <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />}
          </button>
        </div>
      </div>
    </div>
  );
}
