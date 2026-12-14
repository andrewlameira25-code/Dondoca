import { ArrowLeft, Bell, CheckCircle2 } from 'lucide-react';
import { MelhorarPaginaNudge } from '../../components/MelhorarPaginaNudge';
import { NotificationPromptBanner } from '../../components/NotificationPromptBanner';
import { PwaInstallBanner } from '../../components/PwaInstallBanner';
import { ProSystemMeta } from '../../lib/api';
import { Profissional } from '../../types/profile';
import { AssinaturaBanner } from './AssinaturaBanner';

interface CentralNotificacoesModalProps {
  pro: Profissional;
  sysMeta: ProSystemMeta | null;
  onClose: () => void;
  onStatusUpdated: () => void;
}

export function getPainelNotificationCount(pro: Profissional, sysMeta: ProSystemMeta | null): number {
  let count = 0;

  if (sysMeta?.avisoGlobalAtivo && sysMeta.avisoGlobalTexto) {
    count += 1;
  }

  const agora = Date.now();
  const diasPro = pro.assinaturaValidaAte
    ? Math.max(0, Math.ceil((new Date(pro.assinaturaValidaAte).getTime() - agora) / 86400000))
    : null;
  const isProComFolga =
    (pro.statusAssinatura === 'pro' || pro.statusAssinatura === 'pro_plus') &&
    (diasPro === null || diasPro > 5);
  if (!isProComFolga) {
    count += 1;
  }

  const temFoto = Boolean(pro.fotoUrl?.trim());
  const temBio = Boolean(pro.bio?.trim() && pro.bio.trim().length >= 10);
  const temPortfolio = Boolean(pro.portfolio && pro.portfolio.length > 0);
  if (!temFoto || !temBio || !temPortfolio) {
    count += 1;
  }

  if (typeof window !== 'undefined') {
    const isStandalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (!isStandalone) {
      count += 1;
    }

    if ('Notification' in window && window.Notification.permission !== 'granted') {
      count += 1;
    }
  }

  return count;
}

export function CentralNotificacoesModal({
  pro,
  sysMeta,
  onClose,
  onStatusUpdated
}: CentralNotificacoesModalProps) {
  const totalPendentes = getPainelNotificationCount(pro, sysMeta);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-central-notificacoes"
      className="fixed inset-0 z-50 flex flex-col bg-[#FAF7F4] sm:items-center sm:justify-center sm:bg-[#1F1918]/55 sm:p-4"
    >
      <div className="flex h-full w-full flex-col overflow-hidden bg-[#FAF7F4] sm:h-auto sm:max-h-[88vh] sm:max-w-lg sm:rounded-2xl sm:border sm:border-[#EAE2DA] sm:shadow-2xl">
        {/* Cabeçalho */}
        <header className="flex items-center justify-between gap-2 border-b border-[#EAE2DA] bg-white px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              aria-label="Voltar ao painel"
              className="rounded-lg border border-[#EAE2DA] p-1.5 text-[#635652] hover:bg-[#FAF7F4] hover:text-[#1F1918]"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <h2
                id="titulo-central-notificacoes"
                className="dondoca-titulo inline-flex items-center gap-1.5 text-base font-bold text-[#1F1918]"
              >
                <Bell className="h-4 w-4 text-[#B81D4E]" aria-hidden="true" />
                Notificações e Avisos
              </h2>
              <p className="text-[11px] text-[#635652]">
                Assinatura, instalação do app, alertas e dicas para sua página
              </p>
            </div>
          </div>

          {totalPendentes > 0 && (
            <span className="rounded-full bg-[#FDF1F5] px-2.5 py-0.5 text-[11px] font-bold text-[#B81D4E]">
              {totalPendentes}
            </span>
          )}
        </header>

        {/* Lista de notificações e ações */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {sysMeta?.avisoGlobalAtivo && sysMeta.avisoGlobalTexto && (
            <div
              role="status"
              className="rounded-2xl border border-[#B81D4E]/30 bg-[#FDF1F5] px-4 py-3 text-xs font-semibold text-[#1F1918]"
            >
              📣 <span className="text-[#B81D4E]">Comunicado Dondocca:</span>{' '}
              {sysMeta.avisoGlobalTexto}
            </div>
          )}

          <AssinaturaBanner onStatusUpdated={onStatusUpdated} />

          <MelhorarPaginaNudge pro={pro} variant="card" context="painel" />

          <PwaInstallBanner audience="pro" />

          <NotificationPromptBanner role="pro" />

          {totalPendentes === 0 && (
            <div className="rounded-2xl border border-[#CBEAD7] bg-[#EBF7F0] p-6 text-center">
              <CheckCircle2 className="mx-auto h-7 w-7 text-[#177245]" aria-hidden="true" />
              <p className="mt-2 text-sm font-bold text-[#1F1918]">Tudo em dia por aqui!</p>
              <p className="mt-1 text-xs text-[#635652]">
                Sua assinatura, notificações e vitrine estão 100% configuradas.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
