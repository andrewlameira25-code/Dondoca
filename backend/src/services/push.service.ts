import { Types } from 'mongoose';
import webpush from 'web-push';
import { env } from '../config/env';
import { PushSubscriptionModel } from '../models/PushSubscription';

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

let vapidInitialized = false;

export function isPushConfigured(): boolean {
  return Boolean(env.VAPID_PUBLIC_KEY.trim() && env.VAPID_PRIVATE_KEY.trim());
}

function ensureVapid(): boolean {
  if (!isPushConfigured()) return false;
  if (!vapidInitialized) {
    webpush.setVapidDetails(
      env.VAPID_SUBJECT || 'mailto:suporte@dondocca.com.br',
      env.VAPID_PUBLIC_KEY.trim(),
      env.VAPID_PRIVATE_KEY.trim()
    );
    vapidInitialized = true;
  }
  return true;
}

export async function savePushSubscription(params: {
  ownerType: 'pro' | 'client';
  profissionalId?: string;
  clientWhatsapp?: string;
  endpoint: string;
  keys: { p256dh: string; auth: string };
  userAgent?: string;
}): Promise<{ isNew: boolean }> {
  const existed = Boolean(await PushSubscriptionModel.exists({ endpoint: params.endpoint }));
  await PushSubscriptionModel.findOneAndUpdate(
    { endpoint: params.endpoint },
    {
      $set: {
        ownerType: params.ownerType,
        profissionalId: params.profissionalId ? new Types.ObjectId(params.profissionalId) : undefined,
        clientWhatsapp: params.clientWhatsapp,
        keys: params.keys,
        userAgent: params.userAgent?.slice(0, 240)
      }
    },
    { upsert: true, new: true }
  );
  return { isNew: !existed };
}

export async function sendPushToEndpoint(
  endpoint: string,
  keys: { p256dh: string; auth: string },
  payload: PushPayload
): Promise<void> {
  if (!ensureVapid()) return;
  try {
    await webpush.sendNotification(
      { endpoint, keys },
      JSON.stringify({
        title: payload.title,
        body: payload.body,
        url: payload.url || '/',
        tag: payload.tag || 'dondocca-install'
      })
    );
  } catch {
    // silencioso
  }
}

async function dispatchToSubscriptions(
  filter: Record<string, unknown>,
  payload: PushPayload
): Promise<void> {
  if (!ensureVapid()) return;

  try {
    const subs = await PushSubscriptionModel.find(filter).lean();
    if (subs.length === 0) return;

    const jsonPayload = JSON.stringify({
      title: payload.title,
      body: payload.body,
      url: payload.url || '/',
      tag: payload.tag || 'dondocca'
    });

    await Promise.all(
      subs.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth }
            },
            jsonPayload
          );
        } catch (err) {
          const statusCode = (err as { statusCode?: number })?.statusCode;
          if (statusCode === 404 || statusCode === 410) {
            await PushSubscriptionModel.deleteOne({ _id: sub._id }).catch(() => {});
          }
        }
      })
    );
  } catch (err) {
    console.error('[Push] Erro ao disparar notificação:', err);
  }
}

export async function sendPushToPro(
  profissionalId: string | Types.ObjectId,
  payload: PushPayload
): Promise<void> {
  await dispatchToSubscriptions(
    { ownerType: 'pro', profissionalId: new Types.ObjectId(String(profissionalId)) },
    payload
  );
}

export async function sendPushToClient(
  clientWhatsapp: string,
  payload: PushPayload
): Promise<void> {
  if (!clientWhatsapp) return;
  await dispatchToSubscriptions({ ownerType: 'client', clientWhatsapp }, payload);
}
