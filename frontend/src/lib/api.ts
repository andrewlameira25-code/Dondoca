import { Profissional, PublicProfissional } from '../types/profile';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
const TOKEN_KEY = 'dondoca_token';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  status: number;
  code?: string;
  redirectSlug?: string;

  constructor(message: string, status: number, code?: string, redirectSlug?: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.redirectSlug = redirectSlug;
  }
}

async function request<T>(path: string, options: RequestInit = {}, auth = false): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined)
  };

  if (auth) {
    const token = getToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const res = await fetch(`${API_URL}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new ApiError(
      data.message || 'Erro ao comunicar com o servidor.',
      res.status,
      data.error,
      data.redirectSlug
    );
  }

  return data as T;
}

export async function registerPro(payload: {
  nome: string;
  nomeFantasia: string;
  whatsapp: string;
  senha: string;
  bairro: string;
}): Promise<{ token: string; profissional: Profissional }> {
  return request('/auth/register', { method: 'POST', body: JSON.stringify(payload) });
}

export async function loginPro(payload: {
  whatsapp: string;
  senha: string;
}): Promise<{ token: string; profissional: Profissional }> {
  return request('/auth/login', { method: 'POST', body: JSON.stringify(payload) });
}

export async function fetchMyProfile(): Promise<{ profissional: Profissional }> {
  return request('/pro/me', { method: 'GET' }, true);
}

export async function updateMyProfile(
  payload: Partial<Profissional> & { travarSlug?: boolean }
): Promise<{ profissional: Profissional }> {
  return request('/pro/me', { method: 'PUT', body: JSON.stringify(payload) }, true);
}

export async function fetchPublicProfile(slug: string): Promise<{ profissional: PublicProfissional }> {
  return request(`/public/m/${encodeURIComponent(slug)}`, { method: 'GET' });
}
