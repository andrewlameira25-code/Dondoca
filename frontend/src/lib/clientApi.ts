import { ApiError } from './api';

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
const CLIENT_TOKEN_KEY = 'dondoca_client_token';
const CLIENT_CACHE_KEY = 'dondoca_client_profile';

export interface ClientProfile {
  id: string;
  nome: string;
  whatsapp: string;
}

export interface ClientBookingItem {
  id: string;
  status: 'pendente' | 'confirmado' | 'concluido' | 'cancelado' | 'falta';
  dataHora: string;
  dataFim: string;
  tokenConfirmacao: string;
  modalidade: 'espaco_proprio' | 'domicilio';
  enderecoDomicilio?: string;
  sinalPix?: { valor: number; status: 'aguardando' | 'confirmado' } | null;
  membroEquipeNome?: string | null;
  servico: {
    nome: string;
    duracaoMin: number;
    preco: number;
  };
  profissional: {
    nomeFantasia: string;
    slug: string;
    bairro: string;
    categoria: string;
    fotoUrl?: string;
    whatsapp?: string;
  };
}

export interface ClientStoreItem {
  id: string;
  nomeFantasia: string;
  slug: string;
  bairro: string;
  rua?: string;
  categoria: string;
  fotoUrl?: string;
  temaCor: string;
  ultimaVisita?: string;
  totalGasto: number;
}

export function getClientToken(): string | null {
  return localStorage.getItem(CLIENT_TOKEN_KEY);
}

export function saveClientSession(token: string, profile: ClientProfile): void {
  localStorage.setItem(CLIENT_TOKEN_KEY, token);
  localStorage.setItem(CLIENT_CACHE_KEY, JSON.stringify(profile));
}

export function getCachedClientProfile(): ClientProfile | null {
  try {
    const raw = localStorage.getItem(CLIENT_CACHE_KEY);
    return raw ? (JSON.parse(raw) as ClientProfile) : null;
  } catch {
    return null;
  }
}

export function clearClientSession(): void {
  localStorage.removeItem(CLIENT_TOKEN_KEY);
  localStorage.removeItem(CLIENT_CACHE_KEY);
}

async function clientRequest<T>(path: string, options: RequestInit = {}, auth = false): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined)
  };

  if (auth) {
    const token = getClientToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_URL}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new ApiError(data.message || 'Erro ao comunicar com o servidor.', res.status, data.error);
  }
  return data as T;
}

export async function registerClientAccount(payload: {
  nome: string;
  whatsapp: string;
  pin: string;
}): Promise<{ token: string; cliente: ClientProfile }> {
  return clientRequest('/client/auth/register', { method: 'POST', body: JSON.stringify(payload) });
}

export async function loginClientAccount(payload: {
  whatsapp: string;
  pin: string;
}): Promise<{ token: string; cliente: ClientProfile }> {
  return clientRequest('/client/auth/login', { method: 'POST', body: JSON.stringify(payload) });
}

export async function fetchClientMe(): Promise<{ cliente: ClientProfile }> {
  return clientRequest('/client/me', { method: 'GET' }, true);
}

export async function fetchClientBookings(): Promise<{
  proximos: ClientBookingItem[];
  historico: ClientBookingItem[];
}> {
  return clientRequest('/client/agendamentos', { method: 'GET' }, true);
}

export async function fetchClientStores(): Promise<{ lojas: ClientStoreItem[] }> {
  return clientRequest('/client/lojas', { method: 'GET' }, true);
}


export async function requestClientPinReset(
  whatsapp: string
): Promise<{ sent: boolean; message: string }> {
  return clientRequest('/client/auth/forgot-pin/request', {
    method: 'POST',
    body: JSON.stringify({ whatsapp })
  });
}

export async function confirmClientPinReset(payload: {
  whatsapp: string;
  codigo: string;
  novoPin: string;
}): Promise<{ reset: boolean; message: string }> {
  return clientRequest('/client/auth/forgot-pin/confirm', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}
