import mongoose, { Document, Schema, Types } from 'mongoose';

export interface INotaCliente {
  texto: string;
  criadoEm: Date;
}

export interface ICliente extends Document {
  profissionalId: Types.ObjectId;
  nome: string;
  whatsapp: string;
  notas: INotaCliente[];
  faltas: number;
  ultimaVisita?: Date;
  ultimoResgateEnviadoEm?: Date;
  totalGasto: number;
  consentimentoLGPD: {
    aceito: boolean;
    em: Date;
    ip?: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

const ClienteSchema = new Schema<ICliente>(
  {
    profissionalId: {
      type: Schema.Types.ObjectId,
      ref: 'Profissional',
      required: true,
      index: true
    },
    nome: { type: String, required: true, trim: true, maxlength: 100 },
    whatsapp: { type: String, required: true, trim: true },
    notas: {
      type: [
        {
          texto: { type: String, required: true, trim: true, maxlength: 300 },
          criadoEm: { type: Date, default: Date.now }
        }
      ],
      default: []
    },
    faltas: { type: Number, default: 0, min: 0 },
    ultimaVisita: { type: Date },
    ultimoResgateEnviadoEm: { type: Date },
    totalGasto: { type: Number, default: 0, min: 0 },
    consentimentoLGPD: {
      aceito: { type: Boolean, required: true },
      em: { type: Date, required: true, default: Date.now },
      ip: { type: String }
    }
  },
  {
    timestamps: true,
    collection: 'clientes'
  }
);

ClienteSchema.index({ profissionalId: 1, whatsapp: 1 }, { unique: true });

export const ClienteModel = mongoose.model<ICliente>('Cliente', ClienteSchema);
