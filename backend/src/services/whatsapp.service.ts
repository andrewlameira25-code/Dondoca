import { Types } from 'mongoose';
import { env } from '../config/env';
import { MensagemLogModel, TipoMensagem } from '../models/MensagemLog';
import { ProfissionalModel } from '../models/Profissional';
import {
  createWhatsAppProvider,
  IWhatsAppProvider,
  SendMessageResult
} from '../providers/whatsapp/IWhatsAppProvider';
import { buildTenantInstanceName } from './evolution.service';

let providerInstance: IWhatsAppProvider | null = null;

function getProvider(): IWhatsAppProvider {
  if (!providerInstance) {
    providerInstance = createWhatsAppProvider();
  }
  return providerInstance;
}

export async function resolveEvolutionInstanceName(profissionalId: string): Promise<string | undefined> {
  const pro = await ProfissionalModel.findById(profissionalId).select('whatsappConexao').lean();
  if (pro?.whatsappConexao?.status === 'conectado') {
    return pro.whatsappConexao.instanceName || buildTenantInstanceName(profissionalId);
  }
  if (env.EVOLUTION_FALLBACK_INSTANCE.trim()) {
    return env.EVOLUTION_FALLBACK_INSTANCE.trim();
  }
  return undefined;
}

export async function sendAndLogWhatsApp(params: {
  profissionalId: string | Types.ObjectId;
  agendamentoId?: string | Types.ObjectId;
  to: string;
  tipo: TipoMensagem;
  text: string;
  instanceNameOverride?: string;
  templateName?: string;
  templateParams?: string[];
  providerOverride?: IWhatsAppProvider;
}): Promise<SendMessageResult> {
  const provider = params.providerOverride ?? getProvider();

  let instanceName = params.instanceNameOverride;
  if (!instanceName && provider.name === 'evolution') {
    instanceName = await resolveEvolutionInstanceName(String(params.profissionalId));
  }

  const result = await provider.sendMessage({
    profissionalId: String(params.profissionalId),
    to: params.to,
    text: params.text,
    instanceName,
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
