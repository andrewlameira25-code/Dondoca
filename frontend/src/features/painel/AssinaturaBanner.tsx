import { CheckCircle2, CreditCard, RefreshCw, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ApiError,
  createProSubscriptionCheckout,
  fetchProSubscriptionStatus,
  ProSubscriptionStatusResponse,
  verifyProSubscriptionPayment
} from '../../lib/api';

function formatCentavosBRL(centavos: number): string {
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatDateBR(iso?: string): string {
  if (!iso) return '';
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Belem',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).format(new Date(iso));
}

interface AssinaturaBannerProps {
  onStatusUpdated?: () => void;
}

export function AssinaturaBanner({ onStatusUpdated }: AssinaturaBannerProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [statusData, setStatusData] = useState<ProSubscriptionStatusResponse | null>(null);
  const [loadingCheckout, setLoadingCheckout] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadStatus = useCallback(async () => {
    try {
      const data = await fetchProSubscriptionStatus();
      setStatusData(data);
    } catch {
      // silencioso
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  // Se voltou do checkout InfinitePay (?pagamento=retorno&order_nsu=...), confirma automaticamente
  useEffect(() => {
    const isReturn = searchParams.get('pagamento') === 'retorno';
    if (!isReturn) return;

    const orderNsu = searchParams.get('order_nsu') || undefined;
    const transactionNsu = searchParams.get('transaction_nsu') || undefined;
    const slug = searchParams.get('slug') || searchParams.get('invoice_slug') || undefined;

    setVerifying(true);
    verifyProSubscriptionPayment({ orderNsu, transactionNsu, slug })
      .then((res) => {
        if (res.confirmed) {
          setFeedback({
            type: 'ok',
            text: 'Pagamento confirmado! Sua assinatura Dondocca Pro foi ativada por 30 dias.'
          });
          void loadStatus();
          onStatusUpdated?.();
        } else {
          setFeedback({
            type: 'err',
            text: 'Recebemos seu retorno! Se você acabou de pagar via Pix, aguarde alguns segundos e clique em "Já paguei, verificar".'
          });
        }
      })
      .catch((err) => {
        setFeedback({
          type: 'err',
          text: err instanceof ApiError ? err.message : 'Não foi possível validar seu pagamento agora.'
        });
      })
      .finally(() => {
        setVerifying(false);
        const next = new URLSearchParams(searchParams);
        next.delete('pagamento');
        next.delete('order_nsu');
        next.delete('transaction_nsu');
        next.delete('slug');
        next.delete('invoice_slug');
        setSearchParams(next, { replace: true });
      });
  }, [searchParams, setSearchParams, loadStatus, onStatusUpdated]);

  async function handleCheckout() {
    setLoadingCheckout(true);
    setFeedback(null);
    try {
      const res = await createProSubscriptionCheckout();
      window.location.href = res.checkoutUrl;
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Erro ao abrir pagamento InfinitePay.'
      });
      setLoadingCheckout(false);
    }
  }

  async function handleManualVerify() {
    setVerifying(true);
    setFeedback(null);
    try {
      const res = await verifyProSubscriptionPayment();
      if (res.confirmed) {
        setFeedback({
          type: 'ok',
          text: 'Pagamento confirmado! Seu plano Pro está ativo por 30 dias.'
        });
        await loadStatus();
        onStatusUpdated?.();
      } else {
        setFeedback({
          type: 'err',
          text: res.message || 'Pagamento ainda não compensado. Tente novamente em instantes.'
        });
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Erro ao verificar pagamento.'
      });
    } finally {
      setVerifying(false);
    }
  }

  if (!statusData) return null;

  const agora = Date.now();
  const diasTrial = statusData.trialTerminaEm
    ? Math.max(0, Math.ceil((new Date(statusData.trialTerminaEm).getTime() - agora) / 86400000))
    : null;
  const diasPro = statusData.assinaturaValidaAte
    ? Math.max(0, Math.ceil((new Date(statusData.assinaturaValidaAte).getTime() - agora) / 86400000))
    : null;

  const isProAtivo =
    (statusData.statusAssinatura === 'pro' || statusData.statusAssinatura === 'pro_plus') &&
    (diasPro === null || diasPro > 5);

  // Se Pro está ativo com folga (> 5 dias) e não há feedback recente, não polui o topo
  if (isProAtivo && !feedback) return null;

  const precoFormatado = formatCentavosBRL(statusData.precoCentavos || 1450);
  const temPagamentoPendente = statusData.pagamentos.some((p) => p.status === 'pendente');

  return (
    <section
      className="rounded-2xl border border-[#EAE2DA] bg-white p-4 shadow-sm"
      aria-label="Assinatura Dondocca"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1F1918] text-white">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#1F1918]">
              {statusData.statusAssinatura === 'trial'
                ? `Teste grátis ativo (${diasTrial ?? 0} dias restantes)`
                : statusData.statusAssinatura === 'pro' && statusData.assinaturaValidaAte
                  ? `Plano Pro vence em ${formatDateBR(statusData.assinaturaValidaAte)}`
                  : statusData.statusAssinatura === 'suspenso'
                    ? 'Seu teste grátis terminou — agenda pública pausada'
                    : 'Ative o Dondocca Pro para manter sua agenda no ar'}
            </p>
            <p className="mt-0.5 text-xs text-[#635652]">
              {statusData.statusAssinatura === 'suspenso' ? (
                <>
                  Seus dados e clientes estão salvos! Assine por <strong>{precoFormatado}/mês</strong>{' '}
                  no Pix ou Cartão via InfinitePay para liberar sua página imediatamente.
                </>
              ) : (
                <>
                  Apenas <strong>{precoFormatado}/mês</strong> no Pix ou Cartão via InfinitePay —
                  liberação automática por 30 dias, zero comissão nos seus atendimentos.
                </>
              )}
            </p>
            {feedback && (
              <p
                className={`mt-1.5 inline-flex items-center gap-1 text-xs font-semibold ${
                  feedback.type === 'ok' ? 'text-[#177245]' : 'text-[#B81D4E]'
                }`}
              >
                {feedback.type === 'ok' && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                {feedback.text}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCheckout}
            disabled={loadingCheckout || !statusData.infinitePayEnabled}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#177245] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#125a36] disabled:opacity-60"
          >
            <CreditCard className="h-4 w-4" aria-hidden="true" />
            {loadingCheckout
              ? 'Abrindo checkout...'
              : statusData.infinitePayEnabled
                ? `Assinar ${precoFormatado}/mês`
                : 'Pagamento em ativação'}
          </button>

          {temPagamentoPendente && (
            <button
              type="button"
              onClick={handleManualVerify}
              disabled={verifying}
              className="inline-flex items-center gap-1 rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2.5 text-xs font-semibold text-[#1F1918] hover:bg-[#F4EEE8] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${verifying ? 'animate-spin' : ''}`} aria-hidden="true" />
              {verifying ? 'Verificando...' : 'Já paguei'}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
