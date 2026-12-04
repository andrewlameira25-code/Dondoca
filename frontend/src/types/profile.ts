export interface Servico {
  _id?: string;
  nome: string;
  duracaoMin: number;
  preco: number;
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

export interface Profissional {
  _id: string;
  nome: string;
  nomeFantasia: string;
  slug: string;
  slugTravado: boolean;
  whatsapp: string;
  fotoUrl?: string;
  bio?: string;
  especialidades: string[];
  bairro: string;
  rua?: string;
  temaCor: TemaCor;
  servicos: Servico[];
  horariosFuncionamento: HorariosFuncionamento;
  statusAssinatura: 'trial' | 'free' | 'pro' | 'pro_plus' | 'suspenso';
  trialTerminaEm?: string;
  onboardingConcluido: boolean;
  seloVerificado: boolean;
  notaMedia: number;
  totalAvaliacoes: number;
}

export interface PublicProfissional {
  nomeFantasia: string;
  slug: string;
  fotoUrl?: string;
  bio?: string;
  especialidades: string[];
  bairro: string;
  rua?: string;
  temaCor: TemaCor;
  seloVerificado: boolean;
  notaMedia: number;
  totalAvaliacoes: number;
  servicos: Servico[];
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
