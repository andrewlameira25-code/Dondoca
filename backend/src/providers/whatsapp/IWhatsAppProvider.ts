import { env } from '../../config/env';

export type WhatsAppProviderName = 'mock' | 'hybrid' | 'evolution' | 'meta_cloud';

export interface SendMessageInput {
  profissionalId: string;
  to: string;
  text: string;
  instanceName?: string;
  templateName?: string;
  templateParams?: string[];
}

export interface SendMessageResult {
  success: boolean;
  provider: WhatsAppProviderName;
  externalId?: string;
  custoEstimado: number;
  error?: string;
}

export interface IWhatsAppProvider {
  readonly name: WhatsAppProviderName;
  sendMessage(input: SendMessageInput): Promise<SendMessageResult>;
}

export class MockWhatsAppProvider implements IWhatsAppProvider {
  readonly name = 'mock' as const;

  async sendMessage(input: SendMessageInput): Promise<SendMessageResult> {
    console.log(
      `[WhatsApp:MOCK] tenant=${input.profissionalId} to=${input.to} tpl=${input.templateName || 'text'} msg="${input.text}"`
    );
    return {
      success: true,
      provider: this.name,
      externalId: `mock_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      custoEstimado: 0
    };
  }
}

export class HybridWorkerProvider implements IWhatsAppProvider {
  readonly name = 'hybrid' as const;

  async sendMessage(input: SendMessageInput): Promise<SendMessageResult> {
    if (!env.WHATSAPP_HYBRID_URL) {
      return {
        success: false,
        provider: this.name,
        custoEstimado: 0,
        error: 'WHATSAPP_HYBRID_URL não configurada.'
      };
    }

    try {
      const response = await fetch(env.WHATSAPP_HYBRID_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(env.WHATSAPP_HYBRID_TOKEN ? { Authorization: `Bearer ${env.WHATSAPP_HYBRID_TOKEN}` } : {})
        },
        body: JSON.stringify({
          clientId: 'dondoca',
          to: input.to,
          message: input.text,
          profissionalId: input.profissionalId
        })
      });

      const data = (await response.json().catch(() => ({}))) as { id?: string; error?: string };
      if (!response.ok) {
        return {
          success: false,
          provider: this.name,
          custoEstimado: 0,
          error: data.error || `HTTP ${response.status}`
        };
      }

      return {
        success: true,
        provider: this.name,
        externalId: data.id || `hybrid_${Date.now()}`,
        custoEstimado: 0
      };
    } catch (err) {
      return {
        success: false,
        provider: this.name,
        custoEstimado: 0,
        error: err instanceof Error ? err.message : 'Erro de conexão com worker híbrido.'
      };
    }
  }
}

export class MetaCloudApiProvider implements IWhatsAppProvider {
  readonly name = 'meta_cloud' as const;
  private readonly estimatedUtilityCostBRL = 0.08;

  async sendMessage(input: SendMessageInput): Promise<SendMessageResult> {
    if (!env.META_WA_TOKEN || !env.META_WA_PHONE_ID) {
      return {
        success: false,
        provider: this.name,
        custoEstimado: 0,
        error: 'META_WA_TOKEN ou META_WA_PHONE_ID não configurados.'
      };
    }

    try {
      const url = `https://graph.facebook.com/v21.0/${env.META_WA_PHONE_ID}/messages`;
      const payload = input.templateName
        ? {
            messaging_product: 'whatsapp',
            to: input.to,
            type: 'template',
            template: {
              name: input.templateName,
              language: { code: 'pt_BR' },
              components: input.templateParams?.length
                ? [
                    {
                      type: 'body',
                      parameters: input.templateParams.map((p) => ({ type: 'text', text: p }))
                    }
                  ]
                : []
            }
          }
        : {
            messaging_product: 'whatsapp',
            to: input.to,
            type: 'text',
            text: { body: input.text }
          };

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.META_WA_TOKEN}`
        },
        body: JSON.stringify(payload)
      });

      const data = (await response.json().catch(() => ({}))) as {
        messages?: { id: string }[];
        error?: { message?: string };
      };

      if (!response.ok) {
        return {
          success: false,
          provider: this.name,
          custoEstimado: 0,
          error: data.error?.message || `HTTP ${response.status}`
        };
      }

      return {
        success: true,
        provider: this.name,
        externalId: data.messages?.[0]?.id,
        custoEstimado: this.estimatedUtilityCostBRL
      };
    } catch (err) {
      return {
        success: false,
        provider: this.name,
        custoEstimado: 0,
        error: err instanceof Error ? err.message : 'Erro ao chamar Meta Cloud API.'
      };
    }
  }
}

export class EvolutionApiProvider implements IWhatsAppProvider {
  readonly name = 'evolution' as const;

  constructor(
    private readonly baseUrl = env.EVOLUTION_API_URL,
    private readonly apiKey = env.EVOLUTION_API_KEY
  ) {}

  async sendMessage(input: SendMessageInput): Promise<SendMessageResult> {
    if (!this.baseUrl || !this.apiKey) {
      return {
        success: false,
        provider: this.name,
        custoEstimado: 0,
        error: 'EVOLUTION_API_URL ou EVOLUTION_API_KEY não configurados.'
      };
    }

    const instanceName = input.instanceName?.trim();
    if (!instanceName) {
      return {
        success: false,
        provider: this.name,
        custoEstimado: 0,
        error: 'WhatsApp da profissional ainda não conectado (instanceName ausente).'
      };
    }

    try {
      const cleanBase = this.baseUrl.replace(/\/+$/, '');
      const url = `${cleanBase}/message/sendText/${encodeURIComponent(instanceName)}`;
      const numberDigits = input.to.replace(/\D/g, '');

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: this.apiKey,
          'ngrok-skip-browser-warning': '1'
        },
        body: JSON.stringify({
          number: numberDigits,
          text: input.text
        })
      });

      const data = (await response.json().catch(() => ({}))) as {
        key?: { id?: string };
        message?: string;
        error?: string;
      };

      if (!response.ok) {
        return {
          success: false,
          provider: this.name,
          custoEstimado: 0,
          error: data.message || data.error || `HTTP ${response.status}`
        };
      }

      return {
        success: true,
        provider: this.name,
        externalId: data.key?.id || `evo_${Date.now()}`,
        custoEstimado: 0
      };
    } catch (err) {
      return {
        success: false,
        provider: this.name,
        custoEstimado: 0,
        error: err instanceof Error ? err.message : 'Erro de conexão com Evolution API.'
      };
    }
  }
}

export function createWhatsAppProvider(): IWhatsAppProvider {
  if (env.WHATSAPP_PROVIDER === 'hybrid') {
    return new HybridWorkerProvider();
  }
  if (env.WHATSAPP_PROVIDER === 'evolution') {
    return new EvolutionApiProvider();
  }
  if (env.WHATSAPP_PROVIDER === 'meta_cloud') {
    return new MetaCloudApiProvider();
  }
  return new MockWhatsAppProvider();
}
