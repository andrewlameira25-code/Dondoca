import mongoose, { Document, Schema, Types } from 'mongoose';

export type CategoriaProfissional =
  | 'manicure'
  | 'cabelo'
  | 'trancista'
  | 'estetica'
  | 'massoterapia'
  | 'sobrancelha_cilios'
  | 'maquiagem'
  | 'depilacao'
  | 'outros';

export type ModalidadeAtendimento = 'espaco_proprio' | 'domicilio' | 'ambos';

export interface IMembroEquipe {
  _id?: Types.ObjectId;
  nome: string;
  cargo?: string;
  fotoUrl?: string;
  ativo: boolean;
  isProprietaria: boolean;
}

export interface IServico {
  _id?: Types.ObjectId;
  nome: string;
  categoria?: string;
  duracaoMin: number;
  preco: number;
  sinalPixValor?: number;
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

export type BlocoPagina =
  | 'especialidades'
  | 'servicos'
  | 'portfolio'
  | 'pagamento'
  | 'aviso'
  | 'horarios';

export interface IPortfolioItem {
  _id?: Types.ObjectId;
  imagemUrl: string;
  legenda?: string;
}

export interface IPaginaConfig {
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

export const DEFAULT_ORDEM_BLOCOS: BlocoPagina[] = [
  'especialidades',
  'servicos',
  'portfolio',
  'pagamento',
  'aviso',
  'horarios'
];

export function getDefaultPaginaConfig(): IPaginaConfig {
  return {
    estiloCabecalho: 'classico',
    formatoFoto: 'redondo',
    chamadaTopo: '',
    textoBotaoAgendar: 'Agendar',
    instagram: '',
    mostrarBotaoWhatsapp: true,
    formasPagamento: ['pix', 'dinheiro'],
    avisoImportante: '',
    ordemBlocos: [...DEFAULT_ORDEM_BLOCOS],
    blocosOcultos: []
  };
}

export interface IProfissional extends Document {
  nome: string;
  nomeFantasia: string;
  categoria: CategoriaProfissional;
  slug: string;
  slugTravado: boolean;
  slugsAnteriores: string[];
  whatsapp: string;
  senhaHash: string;
  fotoUrl?: string;
  capaUrl?: string;
  bio?: string;
  especialidades: string[];
  bairro: string;
  rua?: string;
  temaCor: 'rose' | 'lavender' | 'emerald' | 'amber' | 'slate' | 'coral';
  portfolio: IPortfolioItem[];
  paginaConfig: IPaginaConfig;
  categoriasServicos?: string[];
  equipe?: IMembroEquipe[];
  servicos: IServico[];
  horariosFuncionamento: HorariosFuncionamento;
  configAgenda: {
    limiteCancelamentoHoras: 2 | 6 | 12 | 24;
    lembrete24hAtivo: boolean;
    faltasParaConfirmacao1h: number;
    intervaloEntreAtendimentosMin: 0 | 10 | 15 | 30;
    modalidadeAtendimento: ModalidadeAtendimento;
    taxaDeslocamento?: number;
    chavePix?: string;
    perguntasPreTriagem: string[];
    modoAusenteAte?: Date;
  };
  whatsappConexao?: {
    instanceName?: string;
    status: 'desconectado' | 'aguardando_qr' | 'conectado';
    numeroConectado?: string;
    conectadoEm?: Date;
  };
  statusAssinatura: 'trial' | 'free' | 'pro' | 'pro_plus' | 'suspenso';
  trialTerminaEm?: Date;
  assinaturaValidaAte?: Date;
  avisoRenovacaoEnviadoEm?: Date;
  indicadoPor?: mongoose.Types.ObjectId;
  indicacaoRecompensada?: boolean;
  totalIndicacoesConvertidas: number;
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

const MembroEquipeSchema = new Schema<IMembroEquipe>(
  {
    nome: { type: String, required: true, trim: true, maxlength: 80 },
    cargo: { type: String, trim: true, maxlength: 60, default: '' },
    fotoUrl: { type: String, trim: true, default: '' },
    ativo: { type: Boolean, default: true },
    isProprietaria: { type: Boolean, default: false }
  },
  { _id: true }
);

const ServicoSchema = new Schema<IServico>(
  {
    nome: { type: String, required: true, trim: true, maxlength: 80 },
    categoria: { type: String, trim: true, maxlength: 40, default: '' },
    duracaoMin: { type: Number, required: true, min: 15, max: 480 },
    preco: { type: Number, required: true, min: 0 },
    sinalPixValor: { type: Number, min: 0, default: 0 },
    ativo: { type: Boolean, default: true },
    ordem: { type: Number, default: 0 }
  },
  { _id: true }
);

const ProfissionalSchema = new Schema<IProfissional>(
  {
    nome: { type: String, required: true, trim: true, maxlength: 100 },
    nomeFantasia: { type: String, required: true, trim: true, maxlength: 100 },
    categoria: {
      type: String,
      enum: [
        'manicure',
        'cabelo',
        'trancista',
        'estetica',
        'massoterapia',
        'sobrancelha_cilios',
        'maquiagem',
        'depilacao',
        'outros'
      ],
      default: 'manicure',
      index: true
    },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    slugTravado: { type: Boolean, default: false },
    slugsAnteriores: { type: [String], default: [], index: true },
    whatsapp: { type: String, required: true, unique: true, trim: true, index: true },
    senhaHash: { type: String, required: true, select: false },
    fotoUrl: { type: String, trim: true },
    capaUrl: { type: String, trim: true },
    bio: { type: String, trim: true, maxlength: 240, default: '' },
    especialidades: { type: [String], default: [] },
    bairro: { type: String, required: true, trim: true, maxlength: 80 },
    rua: { type: String, trim: true, maxlength: 120 },
    temaCor: {
      type: String,
      enum: ['rose', 'lavender', 'emerald', 'amber', 'slate', 'coral'],
      default: 'rose'
    },
    portfolio: {
      type: [
        {
          imagemUrl: { type: String, required: true },
          legenda: { type: String, trim: true, maxlength: 80, default: '' }
        }
      ],
      default: []
    },
    paginaConfig: {
      type: Schema.Types.Mixed,
      default: getDefaultPaginaConfig
    },
    categoriasServicos: { type: [String], default: [] },
    equipe: { type: [MembroEquipeSchema], default: [] },
    servicos: { type: [ServicoSchema], default: [] },
    horariosFuncionamento: {
      type: Schema.Types.Mixed,
      default: getDefaultHorarios
    },
    configAgenda: {
      limiteCancelamentoHoras: { type: Number, enum: [2, 6, 12, 24], default: 6 },
      lembrete24hAtivo: { type: Boolean, default: false },
      faltasParaConfirmacao1h: { type: Number, default: 2, min: 1, max: 5 },
      intervaloEntreAtendimentosMin: { type: Number, enum: [0, 10, 15, 30], default: 0 },
      modalidadeAtendimento: {
        type: String,
        enum: ['espaco_proprio', 'domicilio', 'ambos'],
        default: 'espaco_proprio'
      },
      taxaDeslocamento: { type: Number, min: 0, default: 0 },
      chavePix: { type: String, trim: true, maxlength: 140, default: '' },
      perguntasPreTriagem: { type: [String], default: [] },
      modoAusenteAte: { type: Date }
    },
    whatsappConexao: {
      instanceName: { type: String, trim: true },
      status: {
        type: String,
        enum: ['desconectado', 'aguardando_qr', 'conectado'],
        default: 'desconectado'
      },
      numeroConectado: { type: String, trim: true },
      conectadoEm: { type: Date }
    },
    statusAssinatura: {
      type: String,
      enum: ['trial', 'free', 'pro', 'pro_plus', 'suspenso'],
      default: 'trial'
    },
    trialTerminaEm: { type: Date },
    assinaturaValidaAte: { type: Date },
    avisoRenovacaoEnviadoEm: { type: Date },
    indicadoPor: { type: Schema.Types.ObjectId, ref: 'Profissional', index: true },
    indicacaoRecompensada: { type: Boolean, default: false },
    totalIndicacoesConvertidas: { type: Number, default: 0, min: 0 },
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
