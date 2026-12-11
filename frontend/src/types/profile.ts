import { CategoriaProfissional } from '../data/categorias';

export type { CategoriaProfissional };
export type ModalidadeAtendimento = 'espaco_proprio' | 'domicilio' | 'ambos';

export interface MembroEquipe {
  _id?: string;
  nome: string;
  cargo?: string;
  fotoUrl?: string;
  ativo: boolean;
  isProprietaria: boolean;
}

export interface Servico {
  _id?: string;
  nome: string;
  categoria?: string;
  duracaoMin: number;
  preco: number;
  sinalPixValor?: number;
  ativo: boolean;
  ordem: number;
}

export interface HorarioDia {
  ativo: boolean;
  inicio: string;
  fim: string;
  almocoInicio?: string;
  almocoFim?: string;
}

export type HorariosFuncionamento = Record<string, HorarioDia>;

export type TemaCor = 'rose' | 'lavender' | 'emerald' | 'amber' | 'slate' | 'coral';

export type BlocoPagina =
  | 'especialidades'
  | 'servicos'
  | 'portfolio'
  | 'pagamento'
  | 'aviso'
  | 'horarios';

export interface PortfolioItem {
  _id?: string;
  imagemUrl: string;
  legenda?: string;
}

export interface PaginaConfig {
  estiloCabecalho: 'classico' | 'capa' | 'minimal';
  formatoFoto: 'redondo' | 'quadrado';
  chamadaTopo: string;
  textoBotaoAgendar: string;
  instagram: string;
  mostrarBotaoWhatsapp: boolean;
  formasPagamento: ('pix' | 'dinheiro' | 'cartao')[];
  avisoImportante: string;
  ordemBlocos: BlocoPagina[];
  blocosOcultos: BlocoPagina[];
}

export const DEFAULT_PAGINA_CONFIG: PaginaConfig = {
  estiloCabecalho: 'classico',
  formatoFoto: 'redondo',
  chamadaTopo: '',
  textoBotaoAgendar: 'Agendar',
  instagram: '',
  mostrarBotaoWhatsapp: true,
  formasPagamento: ['pix', 'dinheiro'],
  avisoImportante: '',
  ordemBlocos: ['especialidades', 'servicos', 'portfolio', 'pagamento', 'aviso', 'horarios'],
  blocosOcultos: []
};

export const BLOCOS_LABELS: Record<BlocoPagina, { titulo: string; descricao: string }> = {
  especialidades: { titulo: 'Especialidades', descricao: 'Tags dos seus diferenciais (Gel, Fibra, etc.)' },
  servicos: { titulo: 'Lista de Serviços', descricao: 'Preços, duração e botão de agendar' },
  portfolio: { titulo: 'Galeria de Portfólio', descricao: 'Fotos reais dos seus trabalhos' },
  pagamento: { titulo: 'Formas de Pagamento', descricao: 'Selos de Pix, Dinheiro e Cartão' },
  aviso: { titulo: 'Avisos e Regras', descricao: 'Tolerância de atraso ou orientações' },
  horarios: { titulo: 'Horários de Atendimento', descricao: 'Dias e horários de funcionamento' }
};

export interface ConfigAgenda {
  limiteCancelamentoHoras: 2 | 6 | 12 | 24;
  lembrete24hAtivo: boolean;
  faltasParaConfirmacao1h: number;
  intervaloEntreAtendimentosMin: 0 | 10 | 15 | 30;
  modalidadeAtendimento: ModalidadeAtendimento;
  taxaDeslocamento?: number;
  chavePix?: string;
  perguntasPreTriagem: string[];
  modoAusenteAte?: string;
}

export interface Profissional {
  _id: string;
  nome: string;
  nomeFantasia: string;
  categoria?: CategoriaProfissional;
  slug: string;
  slugTravado: boolean;
  whatsapp: string;
  fotoUrl?: string;
  capaUrl?: string;
  bio?: string;
  especialidades: string[];
  bairro: string;
  rua?: string;
  temaCor: TemaCor;
  portfolio?: PortfolioItem[];
  paginaConfig?: PaginaConfig;
  configAgenda?: ConfigAgenda;
  categoriasServicos?: string[];
  equipe?: MembroEquipe[];
  servicos: Servico[];
  horariosFuncionamento: HorariosFuncionamento;
  statusAssinatura: 'trial' | 'free' | 'pro' | 'pro_plus' | 'suspenso';
  trialTerminaEm?: string;
  assinaturaValidaAte?: string;
  onboardingConcluido: boolean;
  seloVerificado: boolean;
  notaMedia: number;
  totalAvaliacoes: number;
}

export interface PublicProfissional {
  nomeFantasia: string;
  categoria?: CategoriaProfissional;
  categoriasServicos?: string[];
  equipe?: MembroEquipe[];
  slug: string;
  fotoUrl?: string;
  capaUrl?: string;
  bio?: string;
  especialidades: string[];
  bairro: string;
  rua?: string;
  temaCor: TemaCor;
  seloVerificado: boolean;
  notaMedia: number;
  totalAvaliacoes: number;
  avaliacoesRecentes?: Array<{
    _id: string;
    clienteNome: string;
    servicoNome: string;
    nota: number;
    comentario?: string;
    createdAt: string;
  }>;
  servicos: Servico[];
  portfolio: PortfolioItem[];
  paginaConfig: PaginaConfig;
  whatsappPublico?: string | null;
  modalidadeAtendimento?: ModalidadeAtendimento;
  taxaDeslocamento?: number;
  perguntasPreTriagem?: string[];
  temChavePix?: boolean;
  horariosFuncionamento: HorariosFuncionamento;
  modoAusenteAte?: string | null;
}

export const DIAS_SEMANA: { key: string; label: string; short: string }[] = [
  { key: '1', label: 'Segunda-feira', short: 'Seg' },
  { key: '2', label: 'Terça-feira', short: 'Ter' },
  { key: '3', label: 'Quarta-feira', short: 'Qua' },
  { key: '4', label: 'Quinta-feira', short: 'Qui' },
  { key: '5', label: 'Sexta-feira', short: 'Sex' },
  { key: '6', label: 'Sábado', short: 'Sáb' },
  { key: '0', label: 'Domingo', short: 'Dom' }
];

export const ESPECIALIDADES_SUGERIDAS = [
  'Pé e Mão',
  'Unha em Gel',
  'Fibra de Vidro',
  'Alongamento',
  'Blindagem',
  'Nail Art',
  'Spa dos Pés',
  'Esmaltação em Gel'
];

export const TEMAS: Record<
  TemaCor,
  { label: string; headerBg: string; badge: string; button: string; swatch: string }
> = {
  rose: {
    label: 'Rosa Clássico',
    headerBg: 'from-pink-600 to-rose-500',
    badge: 'bg-pink-100 text-pink-700',
    button: 'bg-pink-600 hover:bg-pink-700 text-white',
    swatch: 'bg-pink-600'
  },
  lavender: {
    label: 'Lavanda',
    headerBg: 'from-purple-600 to-fuchsia-500',
    badge: 'bg-purple-100 text-purple-700',
    button: 'bg-purple-600 hover:bg-purple-700 text-white',
    swatch: 'bg-purple-600'
  },
  coral: {
    label: 'Coral',
    headerBg: 'from-orange-500 to-rose-500',
    badge: 'bg-orange-100 text-orange-700',
    button: 'bg-orange-500 hover:bg-orange-600 text-white',
    swatch: 'bg-orange-500'
  },
  emerald: {
    label: 'Esmeralda',
    headerBg: 'from-emerald-600 to-teal-500',
    badge: 'bg-emerald-100 text-emerald-700',
    button: 'bg-emerald-600 hover:bg-emerald-700 text-white',
    swatch: 'bg-emerald-600'
  },
  amber: {
    label: 'Dourado',
    headerBg: 'from-amber-600 to-yellow-500',
    badge: 'bg-amber-100 text-amber-800',
    button: 'bg-amber-600 hover:bg-amber-700 text-white',
    swatch: 'bg-amber-600'
  },
  slate: {
    label: 'Elegante',
    headerBg: 'from-slate-800 to-slate-600',
    badge: 'bg-slate-200 text-slate-800',
    button: 'bg-slate-900 hover:bg-slate-800 text-white',
    swatch: 'bg-slate-800'
  }
};
