import crypto from 'crypto';
import { env } from '../config/env';
import { AssinaturaPagamentoModel } from '../models/AssinaturaPagamento';
import { ProfissionalModel } from '../models/Profissional';
import { getSystemConfig } from '../models/SystemConfig';
import { sendPushToPro } from './push.service';

const INFINITEPAY_CHECKOUT_URL = 'https://api.infinitepay.io/invoices/public/checkout/links';
const INFINITEPAY_PAYMENT_CHECK_URL = 'https://api.infinitepay.io/invoices/public/checkout/payment_check';

export function isInfinitePayConfigured(): boolean {
  return Boolean(env.INFINITEPAY_API_KEY.trim() || env.INFINITEPAY_HANDLE.trim());
}

export function getInfinitePayHandle(): string {
  return env.INFINITEPAY_HANDLE.trim().replace(/^[@$]+/, '').toLowerCase();
}

export function buildOrderNsu(profissionalId: string): string {
  const shortId = profissionalId.slice(-8);
  const rand = crypto.randomBytes(4).toString('hex');
  return `dondocca-${shortId}-${Date.now()}-${rand}`;
}

export interface CreateCheckoutInput {
  profissionalId: string;
  nome: string;
  whatsapp: string;
  valorCentavos?: number;
  diasAcesso?: number;
}

export async function createInfinitePaySubscriptionCheckout(
  input: CreateCheckoutInput
): Promise<{
  checkoutUrl: string;
  orderNsu: string;
  valorCentavos: number;
}> {
  const apiKey = env.INFINITEPAY_API_KEY.trim();
  const handle = getInfinitePayHandle();
  if (!apiKey && !handle) {
    throw new Error('INFINITEPAY_NOT_CONFIGURED');
  }

  const sysCfg = await getSystemConfig();
  const valorCentavos = input.valorCentavos ?? sysCfg.precoAssinaturaCentavos;
  const diasAcesso = input.diasAcesso ?? 30;
  const orderNsu = buildOrderNsu(input.profissionalId);

  const appUrl = env.APP_PUBLIC_URL.replace(/\/+$/, '');
  const apiUrl = env.API_PUBLIC_URL.replace(/\/+$/, '');

  // Quando X-Api-Key (inchk_...) está presente, a própria chave identifica a conta
  // (enviar handle divergente ou com maiúsculas causa 403 Forbidden na InfinitePay).
  const payload: Record<string, unknown> = {
    ...(!apiKey && handle ? { handle } : {}),
    items: [
      {
        description: `Assinatura Dondocca Pro (${diasAcesso} dias)`,
        price: valorCentavos,
        quantity: 1
      }
    ],
    order_nsu: orderNsu,
    redirect_url: `${appUrl}/painel?pagamento=retorno&order_nsu=${encodeURIComponent(orderNsu)}`,
    webhook_url: `${apiUrl}/api/public/webhooks/infinitepay`
  };

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json'
  };
  if (apiKey) {
    headers['X-Api-Key'] = apiKey;
  }

  const res = await fetch(INFINITEPAY_CHECKOUT_URL, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload)
  });

  const rawText = await res.text().catch(() => '');
  let data: {
    url?: string;
    checkout_url?: string;
    link?: string;
    slug?: string;
    message?: string;
    error?: string;
  } = {};
  try {
    data = rawText ? (JSON.parse(rawText) as typeof data) : {};
  } catch {
    data = { message: rawText.slice(0, 200) };
  }

  const checkoutUrl = data.url || data.checkout_url || data.link;
  if (!res.ok || !checkoutUrl) {
    const reason = data.message || data.error || `HTTP ${res.status}`;
    console.error('[InfinitePay] Falha ao criar checkout:', res.status, rawText.slice(0, 400));
    throw new Error(`InfinitePay recusou a criação do checkout: ${reason}`);
  }

  await AssinaturaPagamentoModel.create({
    profissionalId: input.profissionalId,
    orderNsu,
    valorCentavos,
    diasAcesso,
    status: 'pendente',
    checkoutUrl,
    slug: data.slug
  });

  return { checkoutUrl, orderNsu, valorCentavos };
}

export interface PaymentCheckParams {
  orderNsu: string;
  transactionNsu?: string;
  slug?: string;
}

export async function verifyInfinitePayPayment(params: PaymentCheckParams): Promise<{
  paid: boolean;
  amount?: number;
  captureMethod?: string;
}> {
  const apiKey = env.INFINITEPAY_API_KEY.trim();
  const handle = getInfinitePayHandle();
  if (!apiKey && !handle) {
    return { paid: false };
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json'
  };
  if (apiKey) {
    headers['X-Api-Key'] = apiKey;
  }

  const res = await fetch(INFINITEPAY_PAYMENT_CHECK_URL, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      ...(!apiKey && handle ? { handle } : {}),
      order_nsu: params.orderNsu,
      ...(params.transactionNsu ? { transaction_nsu: params.transactionNsu } : {}),
      ...(params.slug ? { slug: params.slug } : {})
    })
  });

  if (!res.ok) {
    return { paid: false };
  }

  const data = (await res.json().catch(() => ({}))) as {
    paid?: boolean;
    success?: boolean;
    amount?: number;
    capture_method?: string;
  };

  return {
    paid: Boolean(data.paid),
    amount: data.amount,
    captureMethod: data.capture_method
  };
}

/**
 * Confirma pagamento via server-to-server (/payment_check) de forma idempotente
 * e estende a assinatura da profissional em +diasAcesso (padrão 30 dias).
 */
export async function confirmSubscriptionPayment(params: {
  orderNsu: string;
  transactionNsu?: string;
  slug?: string;
  receiptUrl?: string;
  captureMethod?: string;
}): Promise<{
  confirmed: boolean;
  alreadyPaid?: boolean;
  assinaturaValidaAte?: Date;
}> {
  const pagamento = await AssinaturaPagamentoModel.findOne({ orderNsu: params.orderNsu });
  if (!pagamento) {
    return { confirmed: false };
  }

  if (pagamento.status === 'pago') {
    const pro = await ProfissionalModel.findById(pagamento.profissionalId)
      .select('assinaturaValidaAte')
      .lean();
    return {
      confirmed: true,
      alreadyPaid: true,
      assinaturaValidaAte: pro?.assinaturaValidaAte
    };
  }

  const check = await verifyInfinitePayPayment({
    orderNsu: pagamento.orderNsu,
    transactionNsu: params.transactionNsu || pagamento.transactionNsu,
    slug: params.slug || pagamento.slug
  });

  if (!check.paid) {
    return { confirmed: false };
  }

  pagamento.status = 'pago';
  pagamento.pagoEm = new Date();
  if (params.transactionNsu) pagamento.transactionNsu = params.transactionNsu;
  if (params.slug) pagamento.slug = params.slug;
  if (params.receiptUrl) pagamento.receiptUrl = params.receiptUrl;
  if (params.captureMethod || check.captureMethod) {
    pagamento.captureMethod = params.captureMethod || check.captureMethod;
  }
  await pagamento.save();

  const pro = await ProfissionalModel.findById(pagamento.profissionalId);
  if (!pro) {
    return { confirmed: true };
  }

  const agora = Date.now();
  const baseMs =
    pro.assinaturaValidaAte && pro.assinaturaValidaAte.getTime() > agora
      ? pro.assinaturaValidaAte.getTime()
      : agora;

  const novaValidade = new Date(baseMs + pagamento.diasAcesso * 24 * 60 * 60 * 1000);
  pro.statusAssinatura = 'pro';
  pro.assinaturaValidaAte = novaValidade;

  // Programa Indique e Ganhe: se foi indicada e ainda não gerou bônus, premia quem indicou automaticamente
  let shouldRewardReferrer = false;
  if (pro.indicadoPor && !pro.indicacaoRecompensada) {
    pro.indicacaoRecompensada = true;
    shouldRewardReferrer = true;
  }
  await pro.save();

  if (shouldRewardReferrer && pro.indicadoPor) {
    const sysCfg = await getSystemConfig();
    if (sysCfg.indicacaoAtiva && sysCfg.diasBonusIndicacao > 0) {
      const madrinha = await ProfissionalModel.findById(pro.indicadoPor);
      if (madrinha) {
        const baseMadrinha =
          madrinha.assinaturaValidaAte && madrinha.assinaturaValidaAte.getTime() > agora
            ? madrinha.assinaturaValidaAte.getTime()
            : madrinha.trialTerminaEm && madrinha.trialTerminaEm.getTime() > agora
              ? madrinha.trialTerminaEm.getTime()
              : agora;
        madrinha.statusAssinatura = 'pro';
        madrinha.assinaturaValidaAte = new Date(
          baseMadrinha + sysCfg.diasBonusIndicacao * 24 * 60 * 60 * 1000
        );
        madrinha.totalIndicacoesConvertidas = (madrinha.totalIndicacoesConvertidas || 0) + 1;
        await madrinha.save();

        await sendPushToPro(madrinha._id, {
          title: `🎁 Você ganhou +${sysCfg.diasBonusIndicacao} dias grátis!`,
          body: `${pro.nomeFantasia} assinou pelo seu convite e sua assinatura foi estendida automaticamente.`,
          url: '/painel',
          tag: `ref-bonus-${pro._id}`
        });
      }
    }
  }

  await sendPushToPro(pro._id, {
    title: 'Assinatura Dondocca ativada!',
    body: `Pagamento confirmado! Seu plano Pro está ativo por mais ${pagamento.diasAcesso} dias.`,
    url: '/painel'
  });

  return { confirmed: true, assinaturaValidaAte: novaValidade };
}
