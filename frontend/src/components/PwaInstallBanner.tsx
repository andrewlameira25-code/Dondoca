import { Download, Smartphone, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { isIosSafariNotStandalone, isStandalonePwa } from '../lib/pushNotifications';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

// Captura global para não perder o evento beforeinstallprompt antes do componente montar
let deferredPromptGlobal: BeforeInstallPromptEvent | null = null;
const promptListeners = new Set<(ev: BeforeInstallPromptEvent | null) => void>();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPromptGlobal = e as BeforeInstallPromptEvent;
    promptListeners.forEach((cb) => cb(deferredPromptGlobal));
  });

  window.addEventListener('appinstalled', () => {
    deferredPromptGlobal = null;
    promptListeners.forEach((cb) => cb(null));
  });
}

interface PwaInstallBannerProps {
  audience?: 'pro' | 'client';
  compact?: boolean;
}

export function PwaInstallBanner({ audience = 'client', compact = false }: PwaInstallBannerProps) {
  const [searchParams] = useSearchParams();
  const highlighted = searchParams.get('instalar') === '1';

  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    () => deferredPromptGlobal
  );
  const [installed, setInstalled] = useState(() => isStandalonePwa());
  const [dismissed, setDismissed] = useState(false);
  const [installing, setInstalling] = useState(false);
  const iosSafari = isIosSafariNotStandalone();

  useEffect(() => {
    const listener = (ev: BeforeInstallPromptEvent | null) => {
      setDeferredPrompt(ev);
      if (!ev && isStandalonePwa()) {
        setInstalled(true);
      }
    };
    promptListeners.add(listener);
    return () => {
      promptListeners.delete(listener);
    };
  }, []);

  if (installed || dismissed) return null;

  // Exibe se temos o prompt nativo do Android, se é iOS Safari ou se veio clicando no Push (?instalar=1)
  if (!deferredPrompt && !iosSafari && !highlighted) return null;

  async function handleInstallClick() {
    if (!deferredPrompt) return;
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setInstalled(true);
      }
    } finally {
      deferredPromptGlobal = null;
      setDeferredPrompt(null);
      setInstalling(false);
    }
  }

  const title =
    audience === 'pro'
      ? 'Instale o App Dondocca na tela inicial'
      : 'Tenha seus horários em 1 toque no celular';

  const subtitle = deferredPrompt
    ? 'Instale como aplicativo leve (sem loja de apps) para abrir mais rápido e receber todas as notificações.'
    : iosSafari
      ? 'No iPhone: toque no botão Compartilhar (⬆️) abaixo e escolha "Adicionar à Tela de Início".'
      : 'Toque no menu do navegador (⋮) e escolha "Instalar aplicativo" ou "Adicionar à tela inicial".';

  return (
    <div
      role="region"
      aria-label="Instalar aplicativo Dondocca"
      className={`rounded-2xl border shadow-sm transition-all ${
        compact ? 'p-3.5' : 'p-4'
      } ${
        highlighted
          ? 'border-[#B81D4E] bg-[#FDF1F5] ring-2 ring-[#B81D4E]/30'
          : 'border-[#EAE2DA] bg-white'
      }`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1F1918] text-white">
            <Smartphone className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#1F1918]">{title}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-[#635652]">{subtitle}</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {deferredPrompt && (
            <button
              type="button"
              onClick={handleInstallClick}
              disabled={installing}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1F1918] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#3A2F2D] disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              {installing ? 'Instalando...' : 'Instalar App'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Fechar aviso de instalação"
            className="rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] p-2 text-[#635652] hover:text-[#1F1918]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
