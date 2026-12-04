import mongoose, { Document, Schema } from 'mongoose';

export interface IContaCliente extends Document {
  nome: string;
  whatsapp: string;
  pinHash: string;
  tentativasFalhas: number;
  bloqueadoAte?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ContaClienteSchema = new Schema<IContaCliente>(
  {
    nome: { type: String, required: true, trim: true, maxlength: 100 },
    whatsapp: { type: String, required: true, unique: true, trim: true, index: true },
    pinHash: { type: String, required: true, select: false },
    tentativasFalhas: { type: Number, default: 0, min: 0 },
    bloqueadoAte: { type: Date }
  },
  {
    timestamps: true,
    collection: 'contas_cliente'
  }
);

export const ContaClienteModel = mongoose.model<IContaCliente>('ContaCliente', ContaClienteSchema);
