import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { env } from '../config/env';
import { ProfissionalModel } from '../models/Profissional';
import { ResetCodigoModel } from '../models/ResetCodigo';
import { createWhatsAppProvider } from '../providers/whatsapp/IWhatsAppProvider';
import { buildTenantInstanceName } from './evolution.service';

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutos
const OTP_COOLDOWN_MS = 60 * 1000; // 60 segundos entre envios
const MAX_ATTEMPTS = 5;

export function generateSixDigitOtp(): string {
  return String(crypto.randomInt(100000, 1000000));
}

async function resolveOtpWhatsappInstance(preferredProId?: string): Promise<string | undefined> {
  if (env.EVOLUTION_FALLBACK_INSTANCE.trim()) {
    return env.EVOLUTION_FALLBACK_INSTANCE.trim();
  }
  if (preferredProId) {
    const pro = await ProfissionalModel.findById(preferredProId).select('whatsappConexao').lean();
    if (pro?.whatsappConexao?.status === 'conectado') {
      return pro.whatsappConexao.instanceName || buildTenantInstanceName(preferredProId);
    }
  }
  const anyConnected = await ProfissionalModel.findOne({ 'whatsappConexao.status': 'conectado' })
    .select('_id whatsappConexao')
    .lean();
  if (anyConnected) {
    return anyConnected.whatsappConexao?.instanceName || buildTenantInstanceName(String(anyConnected._id));
  }
  return undefined;
}

export async function requestOtpReset(params: {
  targetType: 'pro' | 'client';
  whatsapp: string;
  nome: string;
  preferredProId?: string;
}): Promise<{ sent: boolean; cooldownSeconds?: number; error?: string }> {
  const existing = await ResetCodigoModel.findOne({
    targetType: params.targetType,
    whatsapp: params.whatsapp
  })
    .sort({ createdAt: -1 })
    .lean();

  if (existing) {
    const elapsed = Date.now() - new Date(existing.createdAt).getTime();
    if (elapsed < OTP_COOLDOWN_MS) {
      return {
        sent: false,
        cooldownSeconds: Math.ceil((OTP_COOLDOWN_MS - elapsed) / 1000)
      };
    }
  }

  const code = generateSixDigitOtp();
  const codigoHash = await bcrypt.hash(code, 10);
  const expiresAt = new Date(Date.now() + OTP_TTL_MS);

  await ResetCodigoModel.deleteMany({
    targetType: params.targetType,
    whatsapp: params.whatsapp
  });

  await ResetCodigoModel.create({
    targetType: params.targetType,
    whatsapp: params.whatsapp,
    codigoHash,
    tentativas: 0,
    expiresAt
  });

  const provider = createWhatsAppProvider();
  const instanceName =
    provider.name === 'evolution'
      ? await resolveOtpWhatsappInstance(params.preferredProId)
      : undefined;

  const label = params.targetType === 'pro' ? 'sua senha do Painel' : 'seu PIN de 4 números';
  const text = `Olá ${params.nome}! Seu código de verificação Dondocca para redefinir ${label} é: *${code}*. Ele vale por 10 minutos. Não compartilhe este código com ninguém.`;

  const result = await provider.sendMessage({
    profissionalId: params.preferredProId || 'system-otp',
    to: params.whatsapp,
    text,
    instanceName
  });

  if (!result.success && provider.name !== 'mock') {
    return {
      sent: false,
      error:
        'Não foi possível enviar o código no WhatsApp agora. Tente novamente em instantes ou acione o Suporte.'
    };
  }

  return { sent: true };
}

export async function verifyAndConsumeOtp(params: {
  targetType: 'pro' | 'client';
  whatsapp: string;
  codigo: string;
}): Promise<{ ok: boolean; error?: string }> {
  const record = await ResetCodigoModel.findOne({
    targetType: params.targetType,
    whatsapp: params.whatsapp
  }).sort({ createdAt: -1 });

  if (!record || record.expiresAt.getTime() < Date.now()) {
    return { ok: false, error: 'Código expirado ou inválido. Solicite um novo código.' };
  }

  if (record.tentativas >= MAX_ATTEMPTS) {
    await ResetCodigoModel.deleteOne({ _id: record._id });
    return {
      ok: false,
      error: 'Limite de tentativas excedido. Solicite um novo código pelo WhatsApp.'
    };
  }

  const valid = await bcrypt.compare(params.codigo.trim(), record.codigoHash);
  if (!valid) {
    record.tentativas += 1;
    await record.save();
    return { ok: false, error: 'Código incorreto. Confira os 6 dígitos enviados no seu WhatsApp.' };
  }

  await ResetCodigoModel.deleteOne({ _id: record._id });
  return { ok: true };
}
