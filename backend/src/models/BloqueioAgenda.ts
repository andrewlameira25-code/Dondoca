import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IBloqueioAgenda extends Document {
  profissionalId: Types.ObjectId;
  membroEquipeId?: string | null;
  membroEquipeNome?: string;
  inicio: Date;
  fim: Date;
  motivo?: string;
  createdAt: Date;
  updatedAt: Date;
}

const BloqueioAgendaSchema = new Schema<IBloqueioAgenda>(
  {
    profissionalId: {
      type: Schema.Types.ObjectId,
      ref: 'Profissional',
      required: true,
      index: true
    },
    membroEquipeId: { type: String, trim: true, default: null },
    membroEquipeNome: { type: String, trim: true, maxlength: 80, default: '' },
    inicio: { type: Date, required: true },
    fim: { type: Date, required: true },
    motivo: { type: String, trim: true, maxlength: 140 }
  },
  {
    timestamps: true,
    collection: 'bloqueios_agenda'
  }
);

BloqueioAgendaSchema.index({ profissionalId: 1, inicio: 1, fim: 1 });

export const BloqueioAgendaModel = mongoose.model<IBloqueioAgenda>(
  'BloqueioAgenda',
  BloqueioAgendaSchema
);
