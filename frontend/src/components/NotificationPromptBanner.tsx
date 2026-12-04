import { useEffect, useState } from 'react';
import {
  enableWebPush,
  getNotificationPermission,
  isIosSafariNotStandalone,
  isPushSupported,
  PushRole,
  syncExistingPushSubscription
} from '../lib/pushNotifications';

interface NotificationPromptBannerProps {
  role: PushRole;
  compact?: boolean;
}

export function NotificationPromptBanner({ role, compact = false }: NotificationPromptBannerProps) {
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    getNotificationPermission()
  );
  const [dismissedThisVisit, setDismissedThisVisit] = useState(false);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const iosNeedsHomeScreen = isIosSafariNotStandalone();

  useEffect(() => {
    const current = getNotificationPermission();
    setPermission(current);
    if (current === 'granted') {
      void syncExistingPushSubscription(role);
    }
  }, [role]);

  if (dismissedThisVisit) return null;
  if (permission === 'granted' && !feedback) return null;

  // Se o navegador não suporta Push e não é iOS Safari fora da tela inicial, não exibe
  if (!isPushSupported() && !iosNeedsHomeScreen) return null;

  const isPro = role === 'pro';
  const title = isPro
    ? 'Ligue as notificações no seu celular'
    : 'Ative os avisos no seu celular';
  const subtitle = isPro
    ? 'Receba alerta imediato na tela sempre que uma cliente agendar, confirmar ou cancelar.'
    : 'Receba aviso na tela quando seu horário for confirmado, seu sinal Pix aprovado e 2h antes do atendimento.';

  async function handleEnable() {
    setLoading(true);
    setFeedback(null);
    const result = await enableWebPush(role);
    setLoading(false);
    setPermission(result.permission || getNotificationPermission());

    if (result.ok) {
      setFeedback({ type: 'ok', text: result.message });
      window.setTimeout(() => setDismissedThisVisit(true), 3000);
    } else {
      setFeedback({ type: 'err', text: result.message });
    }
  }

  return (
    <div
      className={`rounded-2xl border shadow-sm transition-all ${
        compact ? 'p-3.5' : 'p-4'
      } ${
        feedback?.type === 'ok'
          ? 'border-[#177245]/30 bg-[#EDF8F2] text-[#145C38]'
          : 'border-[#B81D4E]/25 bg-gradient-to-r from-[#FFF5F7] via-white to-[#FDF6F0] text-[#1F1918]'
      }`}
      role="region"
      aria-label="Ativar notificações"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#B81D4E] text-lg text-white shadow-sm">
            🔔
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#1F1918]">{title}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-[#5C4E4B]">
              {iosNeedsHomeScreen
                ? 'No iPhone, toque em Compartilhar (⬆️) e escolha "Adicionar à Tela de Início" para ativar os alertas na tela.'
                : permission === 'denied'
                  ? 'As notificações estão bloqueadas neste navegador. Toque no cadeado ao lado do endereço do site e mude Notificações para "Permitir".'
                  : subtitle}
            </p>
            {feedback && (
              <p
                className={`mt-1.5 text-xs font-semibold ${
                  feedback.type === 'ok' ? 'text-[#177245]' : 'text-[#B81D4E]'
                }`}
              >
                {feedback.text}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {!iosNeedsHomeScreen && permission !== 'denied' && permission !== 'granted' && (
            <button
              type="button"
              onClick={handleEnable}
              disabled={loading}
              className="rounded-xl bg-[#B81D4E] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#99173F] disabled:opacity-60"
            >
              {loading ? 'Ativando...' : 'Ativar notificações'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setDismissedThisVisit(true)}
            className="rounded-xl border border-[#1F1918]/15 bg-white px-3 py-2 text-xs font-semibold text-[#5C4E4B] transition hover:bg-[#FAF7F4]"
          >
            Agora não
          </button>
        </div>
      </div>
    </div>
  );
}
