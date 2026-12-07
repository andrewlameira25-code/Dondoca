import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IAvaliacao extends Document {
  agendamentoId: Types.ObjectId;
  profissionalId: Types.ObjectId;
  clienteNome: string;
  servicoNome: string;
  nota: number;
  comentario?: string;
  createdAt: Date;
  updatedAt: Date;
}

const AvaliacaoSchema = new Schema<IAvaliacao>(
  {
    agendamentoId: {
      type: Schema.Types.ObjectId,
      ref: 'Agendamento',
      required: true,
      unique: true
    },
    profissionalId: {
      type: Schema.Types.ObjectId,
      ref: 'Profissional',
      required: true,
      index: true
    },
    clienteNome: { type: String, required: true, trim: true, maxlength: 80 },
    servicoNome: { type: String, required: true, trim: true, maxlength: 80 },
    nota: { type: Number, required: true, min: 1, max: 5 },
    comentario: { type: String, trim: true, maxlength: 300, default: '' }
  },
  {
    timestamps: true,
    collection: 'avaliacoes'
  }
);

AvaliacaoSchema.index({ profissionalId: 1, createdAt: -1 });

export const AvaliacaoModel = mongoose.model<IAvaliacao>('Avaliacao', AvaliacaoSchema);
