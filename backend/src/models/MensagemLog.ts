import mongoose, { Document, Schema, Types } from 'mongoose';

export type TipoMensagem =
  | 'confirmacao'
  | 'lembrete_2h'
  | 'lembrete_24h'
  | 'expiracao_slot'
  | 'aviso_atraso'
  | 'trial'
  | 'avaliacao'
  | 'teste';

export interface IMensagemLog extends Document {
  profissionalId: Types.ObjectId;
  agendamentoId?: Types.ObjectId;
  destinoWhatsapp: string;
  tipo: TipoMensagem;
  provider: 'mock' | 'hybrid' | 'evolution' | 'meta_cloud';
  conteudo: string;
  status: 'pendente' | 'enviado' | 'falhou';
  externalId?: string;
  erro?: string;
  custoEstimado: number;
  createdAt: Date;
  updatedAt: Date;
}

const MensagemLogSchema = new Schema<IMensagemLog>(
  {
    profissionalId: {
      type: Schema.Types.ObjectId,
      ref: 'Profissional',
      required: true,
      index: true
    },
    agendamentoId: {
      type: Schema.Types.ObjectId,
      ref: 'Agendamento',
      index: true
    },
    destinoWhatsapp: { type: String, required: true, trim: true },
    tipo: {
      type: String,
      enum: [
        'confirmacao',
        'lembrete_2h',
        'lembrete_24h',
        'expiracao_slot',
        'aviso_atraso',
        'trial',
        'avaliacao',
        'teste'
      ],
      required: true
    },
    provider: {
      type: String,
      enum: ['mock', 'hybrid', 'evolution', 'meta_cloud'],
      required: true
    },
    conteudo: { type: String, required: true },
    status: {
      type: String,
      enum: ['pendente', 'enviado', 'falhou'],
      default: 'pendente'
    },
    externalId: { type: String },
    erro: { type: String },
    custoEstimado: { type: Number, default: 0, min: 0 }
  },
  {
    timestamps: true,
    collection: 'mensagens_log'
  }
);

MensagemLogSchema.index({ profissionalId: 1, createdAt: -1 });

export const MensagemLogModel = mongoose.model<IMensagemLog>('MensagemLog', MensagemLogSchema);
