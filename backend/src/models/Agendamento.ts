import mongoose, { Document, Schema, Types } from 'mongoose';

export type AgendamentoStatus = 'pendente' | 'confirmado' | 'concluido' | 'cancelado' | 'falta';
export type AgendamentoOrigem = 'link_proprio' | 'hub' | 'qr' | 'manual';

export interface IAgendamento extends Document {
  profissionalId: Types.ObjectId;
  membroEquipeId?: string;
  membroEquipeNome?: string;
  clienteId: Types.ObjectId;
  servicoSnapshot: {
    servicoId?: string;
    nome: string;
    duracaoMin: number;
    preco: number;
    sinalPixValor?: number;
  };
  dataHora: Date;
  dataFim: Date;
  status: AgendamentoStatus;
  origem: AgendamentoOrigem;
  modalidade: 'espaco_proprio' | 'domicilio';
  enderecoDomicilio?: string;
  respostasPreTriagem: { pergunta: string; resposta: string }[];
  sinalPix?: {
    valor: number;
    status: 'aguardando' | 'confirmado';
    confirmadoEm?: Date;
  };
  tokenConfirmacao: string;
  expiraConfirmacaoEm?: Date;
  motivoCancelamento?: string;
  pagamento?: {
    metodo: 'pix' | 'dinheiro' | 'cartao';
    valorPago: number;
    registradoEm: Date;
  };
  lembretesEnviados: {
    confirmacao?: Date;
    lembrete24h?: Date;
    lembrete2h?: Date;
    ultimoChamado30m?: Date;
    avisoPro15m?: Date;
  };
  avaliacaoSolicitadaEm?: Date;
  avaliacaoEnviada?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const AgendamentoSchema = new Schema<IAgendamento>(
  {
    profissionalId: {
      type: Schema.Types.ObjectId,
      ref: 'Profissional',
      required: true,
      index: true
    },
    membroEquipeId: { type: String, trim: true, index: true },
    membroEquipeNome: { type: String, trim: true, maxlength: 80 },
    clienteId: {
      type: Schema.Types.ObjectId,
      ref: 'Cliente',
      required: true,
      index: true
    },
    servicoSnapshot: {
      servicoId: { type: String },
      nome: { type: String, required: true, trim: true },
      duracaoMin: { type: Number, required: true, min: 15 },
      preco: { type: Number, required: true, min: 0 },
      sinalPixValor: { type: Number, min: 0, default: 0 }
    },
    dataHora: { type: Date, required: true },
    dataFim: { type: Date, required: true },
    status: {
      type: String,
      enum: ['pendente', 'confirmado', 'concluido', 'cancelado', 'falta'],
      default: 'pendente'
    },
    origem: {
      type: String,
      enum: ['link_proprio', 'hub', 'qr', 'manual'],
      default: 'link_proprio'
    },
    modalidade: {
      type: String,
      enum: ['espaco_proprio', 'domicilio'],
      default: 'espaco_proprio'
    },
    enderecoDomicilio: { type: String, trim: true, maxlength: 220 },
    respostasPreTriagem: {
      type: [
        {
          pergunta: { type: String, required: true, trim: true },
          resposta: { type: String, required: true, trim: true, maxlength: 300 }
        }
      ],
      default: []
    },
    sinalPix: {
      valor: { type: Number, min: 0 },
      status: { type: String, enum: ['aguardando', 'confirmado'] },
      confirmadoEm: { type: Date }
    },
    tokenConfirmacao: { type: String, required: true, unique: true, index: true },
    expiraConfirmacaoEm: { type: Date },
    motivoCancelamento: { type: String, trim: true, maxlength: 200 },
    pagamento: {
      metodo: { type: String, enum: ['pix', 'dinheiro', 'cartao'] },
      valorPago: { type: Number, min: 0 },
      registradoEm: { type: Date }
    },
    lembretesEnviados: {
      confirmacao: { type: Date },
      lembrete24h: { type: Date },
      lembrete2h: { type: Date },
      ultimoChamado30m: { type: Date },
      avisoPro15m: { type: Date }
    },
    avaliacaoSolicitadaEm: { type: Date },
    avaliacaoEnviada: { type: Boolean, default: false }
  },
  {
    timestamps: true,
    collection: 'agendamentos'
  }
);

AgendamentoSchema.index({ profissionalId: 1, dataHora: 1, status: 1 });
AgendamentoSchema.index({ status: 1, expiraConfirmacaoEm: 1 });
AgendamentoSchema.index({ status: 1, dataHora: 1 });

export const AgendamentoModel = mongoose.model<IAgendamento>('Agendamento', AgendamentoSchema);
