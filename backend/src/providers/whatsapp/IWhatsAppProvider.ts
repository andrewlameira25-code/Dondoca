import { env } from '../../config/env';

export interface SendMessageInput {
  profissionalId: string;
  to: string;
  text: string;
  templateName?: string;
}

export interface SendMessageResult {
  success: boolean;
  provider: 'mock' | 'hybrid' | 'meta_cloud';
  externalId?: string;
  error?: string;
}

export interface IWhatsAppProvider {
  readonly name: 'mock' | 'hybrid' | 'meta_cloud';
  sendMessage(input: SendMessageInput): Promise<SendMessageResult>;
}

class MockWhatsAppProvider implements IWhatsAppProvider {
  readonly name = 'mock' as const;

  async sendMessage(input: SendMessageInput): Promise<SendMessageResult> {
    console.log(`[WhatsApp:MOCK] tenant=${input.profissionalId} to=${input.to} msg="${input.text}"`);
    return {
      success: true,
      provider: this.name,
      externalId: `mock_${Date.now()}`
    };
  }
}

export function createWhatsAppProvider(): IWhatsAppProvider {
  // Entrega 3 conectará os provedores 'hybrid' (base G4) e 'meta_cloud'
  if (env.WHATSAPP_PROVIDER !== 'mock') {
    console.warn(`[WhatsApp] Provedor '${env.WHATSAPP_PROVIDER}' ainda em configuração; usando fallback 'mock'.`);
  }
  return new MockWhatsAppProvider();
}
