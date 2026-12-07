import { getToken } from './api';
import { getClientToken } from './clientApi';

const PROD_API_URL = 'https://dondoca.onrender.com/api';

function resolveApiUrl(): string {
  const fromEnv = import.meta.env.VITE_API_URL?.trim();
  if (fromEnv) return fromEnv.replace(/\/+$/, '');
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') {
      return 'http://localhost:4000/api';
    }
  }
  return PROD_API_URL;
}

const API_URL = resolveApiUrl();

export type PushRole = 'pro' | 'client';

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isPushSupported()) return 'unsupported';
  return Notification.permission;
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone)
  );
}

export function isIosSafariNotStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  const isIos = /iPad|iPhone|iPod/.test(ua);
  return isIos && !isStandalonePwa();
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function syncExistingPushSubscription(role: PushRole): Promise<boolean> {
  if (!isPushSupported() || Notification.permission !== 'granted') return false;
  const token = role === 'pro' ? getToken() : getClientToken();
  if (!token) return false;

  try {
    const registration = await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
    let subscription = await registration.pushManager.getSubscription();

    if (!subscription) {
      const vapidRes = await fetch(`${API_URL}/public/push/vapid-key`);
      const vapidData = (await vapidRes.json().catch(() => ({}))) as {
        enabled?: boolean;
        publicKey?: string | null;
      };
      if (!vapidData.enabled || !vapidData.publicKey) return false;

      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidData.publicKey) as unknown as BufferSource
      });
    }

    const endpointPath = role === 'pro' ? '/pro/push/subscribe' : '/client/push/subscribe';
    const res = await fetch(`${API_URL}${endpointPath}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        subscription: subscription.toJSON(),
        standalone: isStandalonePwa()
      })
    });

    return res.ok;
  } catch {
    return false;
  }
}

export async function enableWebPush(role: PushRole): Promise<{
  ok: boolean;
  message: string;
  permission?: NotificationPermission;
}> {
  if (!isPushSupported()) {
    return {
      ok: false,
      message: 'Seu navegador não suporta notificações push nativas.'
    };
  }

  const token = role === 'pro' ? getToken() : getClientToken();
  if (!token) {
    return {
      ok: false,
      message: 'Faça login primeiro para vincular as notificações ao seu celular.'
    };
  }

  try {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      return {
        ok: false,
        permission,
        message:
          permission === 'denied'
            ? 'Notificações bloqueadas no navegador. Libere no cadeado da barra de endereço para receber alertas.'
            : 'Permissão de notificações não concedida.'
      };
    }

    const vapidRes = await fetch(`${API_URL}/public/push/vapid-key`);
    const vapidData = (await vapidRes.json().catch(() => ({}))) as {
      enabled?: boolean;
      publicKey?: string | null;
    };

    if (!vapidData.enabled || !vapidData.publicKey) {
      return {
        ok: false,
        permission,
        message:
          'Permissão aceita no navegador! As notificações push entrarão no ar assim que o servidor concluir a ativação das chaves VAPID.'
      };
    }

    const registration = await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;

    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidData.publicKey) as unknown as BufferSource
      });
    }

    const endpointPath = role === 'pro' ? '/pro/push/subscribe' : '/client/push/subscribe';
    const saveRes = await fetch(`${API_URL}${endpointPath}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        subscription: subscription.toJSON(),
        standalone: isStandalonePwa()
      })
    });

    if (!saveRes.ok) {
      const errData = (await saveRes.json().catch(() => ({}))) as { message?: string };
      return {
        ok: false,
        permission,
        message: errData.message || 'Não foi possível registrar seu celular agora.'
      };
    }

    return {
      ok: true,
      permission,
      message: 'Notificações ativadas com sucesso neste aparelho!'
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Erro ao ativar notificações.'
    };
  }
}
