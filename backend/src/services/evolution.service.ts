import { env } from '../config/env';
import { ProfissionalModel } from '../models/Profissional';
import { normalizeWhatsappBR } from '../utils/slug';

export type WhatsappConnectionStatus = 'desconectado' | 'aguardando_qr' | 'conectado';

export interface EvolutionStatusResult {
  provider: string;
  configured: boolean;
  instanceName: string;
  status: WhatsappConnectionStatus;
  numeroConectado?: string;
  conectadoEm?: Date;
  fallbackAtivo: boolean;
}

export interface EvolutionConnectResult {
  instanceName: string;
  status: WhatsappConnectionStatus;
  qrCodeBase64?: string;
  pairingCode?: string;
  message: string;
}

export function buildTenantInstanceName(profissionalId: string): string {
  const sanitized = String(profissionalId).replace(/[^a-zA-Z0-9_-]/g, '');
  return `dondocca_${sanitized}`;
}

export function isEvolutionConfigured(): boolean {
  return Boolean(env.EVOLUTION_API_URL.trim() && env.EVOLUTION_API_KEY.trim());
}

function getBaseUrl(): string {
  return env.EVOLUTION_API_URL.replace(/\/+$/, '');
}

async function evolutionFetch<T>(path: string, init: RequestInit = {}): Promise<{ ok: boolean; status: number; data: T }> {
  const url = `${getBaseUrl()}${path}`;
  const response = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      apikey: env.EVOLUTION_API_KEY,
      'ngrok-skip-browser-warning': '1',
      ...(init.headers || {})
    }
  });

  const data = (await response.json().catch(() => ({}))) as T;
  return { ok: response.ok, status: response.status, data };
}

function mapEvolutionState(rawState?: string): WhatsappConnectionStatus {
  const state = (rawState || '').toLowerCase();
  if (state === 'open' || state === 'connected') return 'conectado';
  if (state === 'connecting' || state === 'qrcode') return 'aguardando_qr';
  return 'desconectado';
}

export async function getProWhatsappStatus(profissionalId: string): Promise<EvolutionStatusResult> {
  const instanceName = buildTenantInstanceName(profissionalId);
  const configured = isEvolutionConfigured();
  const fallbackAtivo = Boolean(env.EVOLUTION_FALLBACK_INSTANCE.trim());

  const profissional = await ProfissionalModel.findById(profissionalId).select('whatsappConexao');
  const current = profissional?.whatsappConexao;

  if (!configured) {
    return {
      provider: env.WHATSAPP_PROVIDER,
      configured: false,
      instanceName,
      status: current?.status || 'desconectado',
      numeroConectado: current?.numeroConectado,
      conectadoEm: current?.conectadoEm,
      fallbackAtivo
    };
  }

  try {
    const res = await evolutionFetch<{
      instance?: { state?: string; owner?: string };
      state?: string;
    }>(`/instance/connectionState/${encodeURIComponent(instanceName)}`);

    if (!res.ok) {
      return {
        provider: env.WHATSAPP_PROVIDER,
        configured: true,
        instanceName,
        status: 'desconectado',
        fallbackAtivo
      };
    }

    const mapped = mapEvolutionState(res.data?.instance?.state || res.data?.state);
    const ownerDigits = res.data?.instance?.owner?.replace(/\D/g, '') || current?.numeroConectado;

    if (profissional) {
      const wasConnected = profissional.whatsappConexao?.status === 'conectado';
      profissional.whatsappConexao = {
        instanceName,
        status: mapped,
        numeroConectado: mapped === 'conectado' ? ownerDigits : undefined,
        conectadoEm:
          mapped === 'conectado'
            ? wasConnected && current?.conectadoEm
              ? current.conectadoEm
              : new Date()
            : undefined
      };
      await profissional.save();
    }

    return {
      provider: env.WHATSAPP_PROVIDER,
      configured: true,
      instanceName,
      status: mapped,
      numeroConectado: mapped === 'conectado' ? ownerDigits : undefined,
      conectadoEm: profissional?.whatsappConexao?.conectadoEm,
      fallbackAtivo
    };
  } catch {
    return {
      provider: env.WHATSAPP_PROVIDER,
      configured: true,
      instanceName,
      status: current?.status || 'desconectado',
      numeroConectado: current?.numeroConectado,
      conectadoEm: current?.conectadoEm,
      fallbackAtivo
    };
  }
}

export async function connectProWhatsapp(
  profissionalId: string,
  pairingPhone?: string
): Promise<EvolutionConnectResult> {
  if (!isEvolutionConfigured()) {
    throw new Error('EVOLUTION_NOT_CONFIGURED');
  }

  const instanceName = buildTenantInstanceName(profissionalId);
  const normalizedPhone = pairingPhone ? normalizeWhatsappBR(pairingPhone) : undefined;

  // Tenta criar a instância (se já existir, Evolution retorna 403/409 e seguimos para /connect)
  const createBody: Record<string, unknown> = {
    instanceName,
    integration: 'WHATSAPP-BAILEYS',
    qrcode: true
  };
  if (normalizedPhone) {
    createBody.number = normalizedPhone;
  }

  const createRes = await evolutionFetch<{
    qrcode?: { base64?: string; pairingCode?: string; code?: string };
    base64?: string;
    pairingCode?: string;
  }>('/instance/create', {
    method: 'POST',
    body: JSON.stringify(createBody)
  });

  let qrCodeBase64 = createRes.data?.qrcode?.base64 || createRes.data?.base64;
  let pairingCode = createRes.data?.qrcode?.pairingCode || createRes.data?.pairingCode;

  // Se a instância já existia ou não retornou QR na criação, pede /instance/connect
  if (!qrCodeBase64 && !pairingCode) {
    const query = normalizedPhone ? `?number=${encodeURIComponent(normalizedPhone)}` : '';
    const connectRes = await evolutionFetch<{
      base64?: string;
      pairingCode?: string;
      code?: string;
      instance?: { state?: string };
      message?: string;
    }>(`/instance/connect/${encodeURIComponent(instanceName)}${query}`, {
      method: 'GET'
    });

    if (connectRes.data?.instance?.state === 'open') {
      await ProfissionalModel.findByIdAndUpdate(profissionalId, {
        $set: {
          whatsappConexao: {
            instanceName,
            status: 'conectado',
            conectadoEm: new Date()
          }
        }
      });

      return {
        instanceName,
        status: 'conectado',
        message: 'Seu WhatsApp já está conectado!'
      };
    }

    qrCodeBase64 = connectRes.data?.base64;
    pairingCode = connectRes.data?.pairingCode;
  }

  await ProfissionalModel.findByIdAndUpdate(profissionalId, {
    $set: {
      whatsappConexao: {
        instanceName,
        status: 'aguardando_qr'
      }
    }
  });

  return {
    instanceName,
    status: 'aguardando_qr',
    qrCodeBase64,
    pairingCode,
    message: pairingCode
      ? 'Código de 8 dígitos gerado! Cole no WhatsApp em Aparelhos conectados.'
      : 'QR Code pronto! Escaneie com seu WhatsApp em Aparelhos conectados.'
  };
}

export async function disconnectProWhatsapp(profissionalId: string): Promise<void> {
  const instanceName = buildTenantInstanceName(profissionalId);

  if (isEvolutionConfigured()) {
    await evolutionFetch(`/instance/logout/${encodeURIComponent(instanceName)}`, {
      method: 'DELETE'
    }).catch(() => undefined);
  }

  await ProfissionalModel.findByIdAndUpdate(profissionalId, {
    $set: {
      whatsappConexao: {
        instanceName,
        status: 'desconectado'
      }
    }
  });
}
