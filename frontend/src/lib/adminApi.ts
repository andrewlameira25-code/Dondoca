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
const ADMIN_TOKEN_KEY = 'dondoca_admin_token';

export function getAdminToken(): string | null {
  return sessionStorage.getItem(ADMIN_TOKEN_KEY);
}

export function setAdminToken(token: string): void {
  sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
}

export function clearAdminToken(): void {
  sessionStorage.removeItem(ADMIN_TOKEN_KEY);
}

export interface AdminProItem {
  _id: string;
  nome: string;
  nomeFantasia: string;
  categoria?: string;
  slug: string;
  whatsapp: string;
  bairro: string;
  statusAssinatura: 'trial' | 'free' | 'pro' | 'pro_plus' | 'suspenso';
  seloVerificado: boolean;
  onboardingConcluido: boolean;
  totalAgendamentos: number;
  createdAt: string;
}

export interface AdminClientAccount {
  _id: string;
  nome: string;
  whatsapp: string;
  tentativasFalhas: number;
  bloqueadoAte?: string;
  createdAt: string;
}

export interface AdminOverviewResponse {
  kpis: {
    totalProfissionais: number;
    porPlano: {
      trial: number;
      free: number;
      pro: number;
      pro_plus: number;
      suspenso: number;
    };
    mrrEstimado: number;
    trialSemAtivacao: number;
    totalContasCliente: number;
    totalFichasClientes: number;
    totalAgendamentos: number;
  };
  profissionais: AdminProItem[];
  contasCliente: AdminClientAccount[];
}

async function adminRequest<T>(path: string, options: RequestInit = {}, auth = true): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined)
  };

  if (auth) {
    const token = getAdminToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_URL}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new ApiError(data.message || 'Erro no servidor admin.', res.status, data.error);
  }
  return data as T;
}

export async function loginAdmin(password: string): Promise<{ token: string }> {
  return adminRequest('/admin/login', { method: 'POST', body: JSON.stringify({ password }) }, false);
}

export async function fetchAdminOverview(): Promise<AdminOverviewResponse> {
  return adminRequest('/admin/overview', { method: 'GET' });
}

export async function updateAdminProPlan(
  id: string,
  statusAssinatura: AdminProItem['statusAssinatura']
): Promise<void> {
  await adminRequest(`/admin/profissionais/${encodeURIComponent(id)}/plano`, {
    method: 'PATCH',
    body: JSON.stringify({ statusAssinatura })
  });
}

export async function toggleAdminProSelo(id: string): Promise<{ seloVerificado: boolean }> {
  return adminRequest(`/admin/profissionais/${encodeURIComponent(id)}/selo`, {
    method: 'PATCH'
  });
}

export async function resetAdminProPassword(id: string, novaSenha: string): Promise<void> {
  await adminRequest(`/admin/profissionais/${encodeURIComponent(id)}/reset-senha`, {
    method: 'POST',
    body: JSON.stringify({ novaSenha })
  });
}

export async function resetAdminClientPin(id: string, novoPin: string): Promise<void> {
  await adminRequest(`/admin/clientes/${encodeURIComponent(id)}/reset-pin`, {
    method: 'POST',
    body: JSON.stringify({ novoPin })
  });
}
