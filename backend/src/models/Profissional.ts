import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IServico {
  _id?: Types.ObjectId;
  nome: string;
  duracaoMin: number;
  preco: number;
  ativo: boolean;
  ordem: number;
}

export interface IHorarioDia {
  ativo: boolean;
  inicio: string;
  fim: string;
  almocoInicio?: string;
  almocoFim?: string;
}

export type HorariosFuncionamento = Record<string, IHorarioDia>;

export interface IProfissional extends Document {
  nome: string;
  nomeFantasia: string;
  slug: string;
  slugTravado: boolean;
  slugsAnteriores: string[];
  whatsapp: string;
  senhaHash: string;
  fotoUrl?: string;
  bio?: string;
  especialidades: string[];
  bairro: string;
  rua?: string;
  temaCor: 'rose' | 'lavender' | 'emerald' | 'amber' | 'slate' | 'coral';
  servicos: IServico[];
  horariosFuncionamento: HorariosFuncionamento;
  configAgenda: {
    limiteCancelamentoHoras: 2 | 6 | 12 | 24;
    lembrete24hAtivo: boolean;
    faltasParaConfirmacao1h: number;
    modoAusenteAte?: Date;
  };
  statusAssinatura: 'trial' | 'free' | 'pro' | 'pro_plus' | 'suspenso';
  trialTerminaEm?: Date;
  onboardingConcluido: boolean;
  optInHub: boolean;
  seloVerificado: boolean;
  notaMedia: number;
  totalAvaliacoes: number;
  createdAt: Date;
  updatedAt: Date;
}

export function getDefaultHorarios(): HorariosFuncionamento {
  const padraoAtivo: IHorarioDia = {
    ativo: true,
    inicio: '09:00',
    fim: '18:00',
    almocoInicio: '12:00',
    almocoFim: '13:00'
  };

  return {
    '0': { ativo: false, inicio: '09:00', fim: '14:00' }, // Domingo
    '1': { ...padraoAtivo }, // Segunda
    '2': { ...padraoAtivo }, // Terça
    '3': { ...padraoAtivo }, // Quarta
    '4': { ...padraoAtivo }, // Quinta
    '5': { ...padraoAtivo }, // Sexta
    '6': { ativo: true, inicio: '09:00', fim: '16:00' } // Sábado
  };
}

const ServicoSchema = new Schema<IServico>(
  {
    nome: { type: String, required: true, trim: true, maxlength: 80 },
    duracaoMin: { type: Number, required: true, min: 15, max: 360 },
    preco: { type: Number, required: true, min: 0 },
    ativo: { type: Boolean, default: true },
    ordem: { type: Number, default: 0 }
  },
  { _id: true }
);

const ProfissionalSchema = new Schema<IProfissional>(
  {
    nome: { type: String, required: true, trim: true, maxlength: 100 },
    nomeFantasia: { type: String, required: true, trim: true, maxlength: 100 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    slugTravado: { type: Boolean, default: false },
    slugsAnteriores: { type: [String], default: [], index: true },
    whatsapp: { type: String, required: true, unique: true, trim: true, index: true },
    senhaHash: { type: String, required: true, select: false },
    fotoUrl: { type: String, trim: true },
    bio: { type: String, trim: true, maxlength: 240, default: '' },
    especialidades: { type: [String], default: [] },
    bairro: { type: String, required: true, trim: true, maxlength: 80 },
    rua: { type: String, trim: true, maxlength: 120 },
    temaCor: {
      type: String,
      enum: ['rose', 'lavender', 'emerald', 'amber', 'slate', 'coral'],
      default: 'rose'
    },
    servicos: { type: [ServicoSchema], default: [] },
    horariosFuncionamento: {
      type: Schema.Types.Mixed,
      default: getDefaultHorarios
    },
    configAgenda: {
      limiteCancelamentoHoras: { type: Number, enum: [2, 6, 12, 24], default: 6 },
      lembrete24hAtivo: { type: Boolean, default: false },
      faltasParaConfirmacao1h: { type: Number, default: 2, min: 1, max: 5 },
      modoAusenteAte: { type: Date }
    },
    statusAssinatura: {
      type: String,
      enum: ['trial', 'free', 'pro', 'pro_plus', 'suspenso'],
      default: 'trial'
    },
    trialTerminaEm: { type: Date },
    onboardingConcluido: { type: Boolean, default: false },
    optInHub: { type: Boolean, default: false },
    seloVerificado: { type: Boolean, default: false },
    notaMedia: { type: Number, default: 0 },
    totalAvaliacoes: { type: Number, default: 0 }
  },
  {
    timestamps: true,
    collection: 'profissionais'
  }
);

export const ProfissionalModel = mongoose.model<IProfissional>('Profissional', ProfissionalSchema);
