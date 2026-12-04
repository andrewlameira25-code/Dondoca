import { Types } from 'mongoose';
import { MensagemLogModel, TipoMensagem } from '../models/MensagemLog';
import {
  createWhatsAppProvider,
  IWhatsAppProvider,
  SendMessageResult
} from '../providers/whatsapp/IWhatsAppProvider';

let providerInstance: IWhatsAppProvider | null = null;

function getProvider(): IWhatsAppProvider {
  if (!providerInstance) {
    providerInstance = createWhatsAppProvider();
  }
  return providerInstance;
}

export async function sendAndLogWhatsApp(params: {
  profissionalId: string | Types.ObjectId;
  agendamentoId?: string | Types.ObjectId;
  to: string;
  tipo: TipoMensagem;
  text: string;
  templateName?: string;
  templateParams?: string[];
  providerOverride?: IWhatsAppProvider;
}): Promise<SendMessageResult> {
  const provider = params.providerOverride ?? getProvider();

  const result = await provider.sendMessage({
    profissionalId: String(params.profissionalId),
    to: params.to,
    text: params.text,
    templateName: params.templateName,
    templateParams: params.templateParams
  });

  try {
    await MensagemLogModel.create({
      profissionalId: params.profissionalId,
      agendamentoId: params.agendamentoId,
      destinoWhatsapp: params.to,
      tipo: params.tipo,
      provider: result.provider,
      conteudo: params.text,
      status: result.success ? 'enviado' : 'falhou',
      externalId: result.externalId,
      erro: result.error,
      custoEstimado: result.custoEstimado
    });
  } catch (logErr) {
    console.error('[MensagemLog] Falha ao gravar auditoria:', logErr);
  }

  return result;
}
