import { Profissional, PublicProfissional } from '../types/profile';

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
const TOKEN_KEY = 'dondoca_token';
const PRO_CACHE_KEY = 'dondoca_pro_profile_cache';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function saveCachedProProfile(profile: Profissional): void {
  try {
    sessionStorage.setItem(PRO_CACHE_KEY, JSON.stringify(profile));
  } catch {
    // ignore quota errors
  }
}

export function getCachedProProfile(): Profissional | null {
  try {
    const raw = sessionStorage.getItem(PRO_CACHE_KEY);
    return raw ? (JSON.parse(raw) as Profissional) : null;
  } catch {
    return null;
  }
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(PRO_CACHE_KEY);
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
  categoria?: string;
  whatsapp: string;
  senha: string;
  bairro: string;
  ref?: string;
}): Promise<{ token: string; profissional: Profissional }> {
  return request('/auth/register', { method: 'POST', body: JSON.stringify(payload) });
}

export async function loginPro(payload: {
  whatsapp: string;
  senha: string;
}): Promise<{ token: string; profissional: Profissional }> {
  return request('/auth/login', { method: 'POST', body: JSON.stringify(payload) });
}

export function warmupApi(): void {
  fetch(`${API_URL}/health`, { method: 'GET' }).catch(() => undefined);
}

export async function fetchMyProfile(lite = false): Promise<{ profissional: Profissional }> {
  return request(lite ? '/pro/me?lite=1' : '/pro/me', { method: 'GET' }, true);
}

export async function updateMyProfile(
  payload: Partial<Profissional> & { travarSlug?: boolean }
): Promise<{ profissional: Profissional }> {
  return request('/pro/me', { method: 'PUT', body: JSON.stringify(payload) }, true);
}

export async function fetchPublicProfile(slug: string): Promise<{ profissional: PublicProfissional }> {
  return request(`/public/m/${encodeURIComponent(slug)}`, { method: 'GET' });
}

export interface AvailableSlot {
  hora: string;
  dataHoraISO: string;
}

export interface BookingSummary {
  id: string;
  status: 'pendente' | 'confirmado' | 'concluido' | 'cancelado' | 'falta';
  dataHora: string;
  dataFim: string;
  expiraConfirmacaoEm?: string;
  horasParaConfirmar?: number;
  clienteNome?: string;
  membroEquipeId?: string | null;
  membroEquipeNome?: string | null;
  tokenConfirmacao?: string;
  modalidade?: 'espaco_proprio' | 'domicilio';
  enderecoDomicilio?: string;
  respostasPreTriagem?: { pergunta: string; resposta: string }[];
  sinalPix?: {
    valor: number;
    status: 'aguardando' | 'confirmado';
    confirmadoEm?: string;
  } | null;
  avaliacaoEnviada?: boolean;
  servico: {
    servicoId?: string;
    nome: string;
    duracaoMin: number;
    preco: number;
    sinalPixValor?: number;
  };
  profissional: {
    nomeFantasia: string;
    slug: string;
    bairro: string;
    rua?: string;
    temaCor?: string;
    whatsapp?: string;
    chavePix?: string;
    limiteCancelamentoHoras?: number;
  };
}

export async function fetchAvailableSlots(
  slug: string,
  data: string,
  servicoIdOrIds: string | string[],
  membroId?: string
): Promise<{ slots: AvailableSlot[]; pausadaAte?: string }> {
  const qsParams = new URLSearchParams({ data });
  if (Array.isArray(servicoIdOrIds)) {
    qsParams.set('servicoIds', servicoIdOrIds.join(','));
  } else {
    qsParams.set('servicoId', servicoIdOrIds);
  }
  if (membroId) {
    qsParams.set('membroId', membroId);
  }
  return request(`/public/m/${encodeURIComponent(slug)}/slots?${qsParams.toString()}`, {
    method: 'GET'
  });
}

export async function createPublicBooking(
  slug: string,
  payload: {
    servicoId?: string;
    servicoIds?: string[];
    membroEquipeId?: string;
    data: string;
    hora: string;
    nome: string;
    whatsapp: string;
    pin?: string;
    modalidade?: 'espaco_proprio' | 'domicilio';
    enderecoDomicilio?: string;
    respostasPreTriagem?: { pergunta: string; resposta: string }[];
    consentimentoLGPD: true;
  }
): Promise<{
  agendamento: BookingSummary;
  clientToken?: string;
  clientAccountCreated?: boolean;
  clientePerfil?: { id: string; nome: string; whatsapp: string };
}> {
  return request(`/public/m/${encodeURIComponent(slug)}/agendamentos`, {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function fetchBookingByToken(token: string): Promise<{ agendamento: BookingSummary }> {
  return request(`/public/agendamentos/${encodeURIComponent(token)}`, { method: 'GET' });
}

export async function confirmBookingByToken(
  token: string
): Promise<{ status: string; message: string }> {
  return request(`/public/agendamentos/${encodeURIComponent(token)}/confirmar`, {
    method: 'POST'
  });
}

export async function cancelBookingByToken(
  token: string
): Promise<{ status: string; message: string }> {
  return request(`/public/agendamentos/${encodeURIComponent(token)}/cancelar`, {
    method: 'POST'
  });
}

// --- Painel da Manicure (Autenticado) ---

export interface ProBookingItem {
  _id: string;
  status: 'pendente' | 'confirmado' | 'concluido' | 'cancelado' | 'falta';
  dataHora: string;
  dataFim: string;
  membroEquipeId?: string;
  membroEquipeNome?: string;
  modalidade?: 'espaco_proprio' | 'domicilio';
  enderecoDomicilio?: string;
  respostasPreTriagem?: { pergunta: string; resposta: string }[];
  sinalPix?: {
    valor: number;
    status: 'aguardando' | 'confirmado';
    confirmadoEm?: string;
  };
  servicoSnapshot: {
    nome: string;
    duracaoMin: number;
    preco: number;
    sinalPixValor?: number;
  };
  pagamento?: {
    metodo: 'pix' | 'dinheiro' | 'cartao';
    valorPago: number;
  };
  clienteId?: {
    _id: string;
    nome: string;
    whatsapp: string;
    faltas: number;
    notas?: { texto: string; criadoEm: string }[];
  };
}

export interface CaixaResumo {
  data: string;
  totalConcluidos: number;
  totalGeral: number;
  totalPrevisto?: number;
  porMetodo: {
    pix: number;
    dinheiro: number;
    cartao: number;
  };
}

export interface BloqueioItem {
  _id: string;
  membroEquipeId?: string | null;
  membroEquipeNome?: string;
  inicio: string;
  fim: string;
  motivo?: string;
}

export interface ClienteItem {
  _id: string;
  nome: string;
  whatsapp: string;
  faltas: number;
  totalGasto: number;
  ultimaVisita?: string;
  notas: { texto: string; criadoEm: string }[];
}

export async function fetchProBookings(
  data?: string,
  membroEquipeId?: string
): Promise<{ data: string; agendamentos: ProBookingItem[] }> {
  const params = new URLSearchParams();
  if (data) params.set('data', data);
  if (membroEquipeId && membroEquipeId !== 'todas') params.set('membroEquipeId', membroEquipeId);
  const qs = params.toString() ? `?${params.toString()}` : '';
  return request(`/pro/agendamentos${qs}`, { method: 'GET' }, true);
}

export async function createManualBooking(payload: {
  servicoId: string;
  membroEquipeId?: string;
  data: string;
  hora: string;
  nomeCliente: string;
  whatsappCliente: string;
  status?: 'confirmado' | 'pendente';
}): Promise<{ agendamento: ProBookingItem }> {
  return request(
    '/pro/agendamentos/manual',
    { method: 'POST', body: JSON.stringify(payload) },
    true
  );
}

export async function updateProBookingStatus(
  id: string,
  payload: {
    status: 'confirmado' | 'concluido' | 'cancelado' | 'falta';
    pagamento?: { metodo: 'pix' | 'dinheiro' | 'cartao'; valorPago?: number };
  }
): Promise<{ agendamento: ProBookingItem }> {
  return request(
    `/pro/agendamentos/${encodeURIComponent(id)}/status`,
    { method: 'PATCH', body: JSON.stringify(payload) },
    true
  );
}

export async function confirmSinalPixBooking(id: string): Promise<{ agendamento: ProBookingItem }> {
  return request(`/pro/agendamentos/${encodeURIComponent(id)}/sinal`, { method: 'PATCH' }, true);
}

export async function fetchCaixaHoje(data?: string): Promise<{ caixa: CaixaResumo }> {
  const qs = data ? `?data=${encodeURIComponent(data)}` : '';
  return request(`/pro/financeiro/hoje${qs}`, { method: 'GET' }, true);
}

export async function fetchBloqueios(): Promise<{ bloqueios: BloqueioItem[] }> {
  return request('/pro/bloqueios', { method: 'GET' }, true);
}

export async function createBloqueio(payload: {
  data: string;
  horaInicio: string;
  horaFim: string;
  motivo?: string;
  membroEquipeId?: string | null;
}): Promise<{ bloqueio: BloqueioItem }> {
  return request('/pro/bloqueios', { method: 'POST', body: JSON.stringify(payload) }, true);
}

export async function deleteBloqueio(id: string): Promise<{ deleted: boolean }> {
  return request(`/pro/bloqueios/${encodeURIComponent(id)}`, { method: 'DELETE' }, true);
}

export async function fetchClientes(q?: string): Promise<{ clientes: ClienteItem[] }> {
  const qs = q ? `?q=${encodeURIComponent(q)}` : '';
  return request(`/pro/clientes${qs}`, { method: 'GET' }, true);
}

export async function addClienteNota(id: string, texto: string): Promise<{ cliente: ClienteItem }> {
  return request(
    `/pro/clientes/${encodeURIComponent(id)}/notas`,
    { method: 'POST', body: JSON.stringify({ texto }) },
    true
  );
}

export async function exportClientesLGPD(): Promise<unknown> {
  return request('/pro/clientes/export/lgpd', { method: 'GET' }, true);
}

export interface ProWhatsappStatusResponse {
  conexao: {
    provider: string;
    configured: boolean;
    instanceName: string;
    status: 'desconectado' | 'aguardando_qr' | 'conectado';
    numeroConectado?: string;
    conectadoEm?: string;
    fallbackAtivo: boolean;
  };
  ultimasMensagens: Array<{
    _id: string;
    destinoWhatsapp: string;
    tipo: string;
    provider: string;
    conteudo: string;
    status: 'pendente' | 'enviado' | 'falhou';
    erro?: string;
    createdAt: string;
  }>;
}

export interface ProWhatsappConnectResponse {
  instanceName: string;
  status: 'desconectado' | 'aguardando_qr' | 'conectado';
  qrCodeBase64?: string;
  pairingCode?: string;
  message: string;
}

export async function fetchProWhatsappStatus(): Promise<ProWhatsappStatusResponse> {
  return request('/pro/whatsapp/status', { method: 'GET' }, true);
}

export async function connectProWhatsapp(pairingPhone?: string): Promise<ProWhatsappConnectResponse> {
  return request(
    '/pro/whatsapp/connect',
    {
      method: 'POST',
      body: JSON.stringify(pairingPhone ? { pairingPhone } : {})
    },
    true
  );
}

export async function disconnectProWhatsapp(): Promise<{ status: string; message: string }> {
  return request('/pro/whatsapp/disconnect', { method: 'POST' }, true);
}

export async function sendProWhatsappTest(): Promise<{ success: boolean; provider: string; message: string }> {
  return request('/pro/whatsapp/test', { method: 'POST' }, true);
}


export interface ProSubscriptionStatusResponse {
  infinitePayEnabled: boolean;
  precoCentavos: number;
  statusAssinatura: 'trial' | 'free' | 'pro' | 'pro_plus' | 'suspenso';
  trialTerminaEm?: string;
  assinaturaValidaAte?: string;
  pagamentos: Array<{
    orderNsu: string;
    valorCentavos: number;
    diasAcesso: number;
    status: 'pendente' | 'pago' | 'expirado';
    pagoEm?: string;
    createdAt: string;
  }>;
}

export async function fetchProSubscriptionStatus(): Promise<ProSubscriptionStatusResponse> {
  return request('/pro/assinatura/status', { method: 'GET' }, true);
}

export async function createProSubscriptionCheckout(): Promise<{
  checkoutUrl: string;
  orderNsu: string;
  valorCentavos: number;
}> {
  return request('/pro/assinatura/checkout', { method: 'POST' }, true);
}

export async function verifyProSubscriptionPayment(payload?: {
  orderNsu?: string;
  transactionNsu?: string;
  slug?: string;
}): Promise<{
  confirmed: boolean;
  alreadyPaid?: boolean;
  assinaturaValidaAte?: string;
  message?: string;
}> {
  return request(
    '/pro/assinatura/verificar',
    { method: 'POST', body: JSON.stringify(payload || {}) },
    true
  );
}


export async function requestProPasswordReset(
  whatsapp: string
): Promise<{ sent: boolean; message: string }> {
  return request('/auth/forgot-password/request', {
    method: 'POST',
    body: JSON.stringify({ whatsapp })
  });
}

export async function confirmProPasswordReset(payload: {
  whatsapp: string;
  codigo: string;
  novaSenha: string;
}): Promise<{ reset: boolean; message: string }> {
  return request('/auth/forgot-password/confirm', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export interface FinanceiroPeriodoResumo {
  totalRecebido: number;
  atendimentos: number;
  ticketMedio: number;
  servicoCampeao: { nome: string; qtd: number; valor: number } | null;
}

export async function fetchProFinanceiroResumo(): Promise<{
  semana: FinanceiroPeriodoResumo;
  mes: FinanceiroPeriodoResumo;
}> {
  return request('/pro/financeiro/resumo', { method: 'GET' }, true);
}

export async function rescheduleProBooking(
  id: string,
  payload: { data: string; hora: string }
): Promise<{ agendamento: ProBookingItem }> {
  return request(
    `/pro/agendamentos/${encodeURIComponent(id)}/reagendar`,
    { method: 'PATCH', body: JSON.stringify(payload) },
    true
  );
}

export async function submitBookingReview(
  token: string,
  payload: { nota: number; comentario?: string }
): Promise<{ message: string }> {
  return request(`/public/agendamentos/${encodeURIComponent(token)}/avaliar`, {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function reschedulePublicBooking(
  token: string,
  payload: { data: string; hora: string }
): Promise<{ dataHora: string; dataFim: string; message: string }> {
  return request(`/public/agendamentos/${encodeURIComponent(token)}/reagendar`, {
    method: 'PATCH',
    body: JSON.stringify(payload)
  });
}


export async function identifyAccountByWhatsapp(
  whatsapp: string
): Promise<{ isPro: boolean; isClient: boolean }> {
  return request('/auth/identify', {
    method: 'POST',
    body: JSON.stringify({ whatsapp })
  });
}


export interface ProReviewItem {
  _id: string;
  clienteNome: string;
  servicoNome: string;
  nota: number;
  comentario?: string;
  createdAt: string;
}

export async function fetchProReviews(): Promise<{ avaliacoes: ProReviewItem[] }> {
  return request('/pro/avaliacoes', { method: 'GET' }, true);
}

export interface ProSystemMeta {
  avisoGlobalAtivo: boolean;
  avisoGlobalTexto: string;
  indicacaoAtiva: boolean;
  diasBonusIndicacao: number;
  suporteWhatsapp: string;
  totalIndicacoesConvertidas: number;
}

export async function fetchProSystemMeta(): Promise<ProSystemMeta> {
  return request('/pro/sistema/meta', { method: 'GET' }, true);
}


export interface ProDetalhesResponse {
  semanaInicio: string;
  agendamentosSemana: Array<{
    _id: string;
    dataHora: string;
    dataFim: string;
    status: 'pendente' | 'confirmado' | 'concluido' | 'cancelado' | 'falta';
    servicoNome: string;
    preco: number;
    duracaoMin: number;
    clienteNome: string;
  }>;
  bloqueiosSemana: Array<{
    _id: string;
    inicio: string;
    fim: string;
    motivo?: string;
  }>;
  performance30d: {
    concluidos: number;
    faltas: number;
    cancelados: number;
    faturamento30d: number;
    taxaComparecimentoPct: number;
    topServicos: Array<{ nome: string; qtd: number; valor: number }>;
    diaPico: string | null;
    turnoPico: string | null;
  };
  checklist: {
    temServicos: boolean;
    temHorarios: boolean;
    temFoto: boolean;
    temBio: boolean;
    qtdPortfolio: number;
    temChavePix: boolean;
    whatsappConectado: boolean;
    notaMedia: number;
    totalAvaliacoes: number;
  };
  conta: {
    statusAssinatura: 'trial' | 'free' | 'pro' | 'pro_plus' | 'suspenso';
    trialTerminaEm?: string;
    assinaturaValidaAte?: string;
    totalIndicacoesConvertidas: number;
    modoAusenteAte?: string | null;
    pagamentos: Array<{
      orderNsu: string;
      valorCentavos: number;
      diasAcesso: number;
      status: 'pendente' | 'pago' | 'expirado';
      captureMethod?: string;
      pagoEm?: string;
      createdAt: string;
    }>;
  };
}

export async function fetchProDetalhes(semanaInicio?: string): Promise<ProDetalhesResponse> {
  const qs = semanaInicio ? `?semanaInicio=${encodeURIComponent(semanaInicio)}` : '';
  return request(`/pro/detalhes${qs}`, { method: 'GET' }, true);
}

export async function updateProPausaAgenda(
  modoAusenteAte: string | null
): Promise<{ modoAusenteAte: string | null }> {
  return request(
    '/pro/pausa-agenda',
    { method: 'PATCH', body: JSON.stringify({ modoAusenteAte }) },
    true
  );
}


export interface PublicSystemConfig {
  precoAssinaturaCentavos: number;
  diasTrial: number;
  suporteWhatsapp: string;
}

export const DEFAULT_PUBLIC_SYSTEM_CONFIG: PublicSystemConfig = {
  precoAssinaturaCentavos: 1000,
  diasTrial: 14,
  suporteWhatsapp: '5591987642600'
};

export function formatSubscriptionPriceBRL(centavos: number): string {
  const reais = centavos / 100;
  if (centavos % 100 === 0) {
    return `R$ ${reais.toFixed(0)}`;
  }
  return reais.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export async function fetchPublicSystemConfig(): Promise<PublicSystemConfig> {
  return request('/public/config', { method: 'GET' });
}
