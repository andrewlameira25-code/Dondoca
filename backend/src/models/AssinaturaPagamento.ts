import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IAssinaturaPagamento extends Document {
  profissionalId: Types.ObjectId;
  orderNsu: string;
  valorCentavos: number;
  diasAcesso: number;
  status: 'pendente' | 'pago' | 'expirado';
  checkoutUrl?: string;
  slug?: string;
  transactionNsu?: string;
  receiptUrl?: string;
  captureMethod?: string;
  pagoEm?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const AssinaturaPagamentoSchema = new Schema<IAssinaturaPagamento>(
  {
    profissionalId: {
      type: Schema.Types.ObjectId,
      ref: 'Profissional',
      required: true,
      index: true
    },
    orderNsu: { type: String, required: true, unique: true, trim: true },
    valorCentavos: { type: Number, required: true, min: 100 },
    diasAcesso: { type: Number, required: true, default: 30 },
    status: {
      type: String,
      enum: ['pendente', 'pago', 'expirado'],
      default: 'pendente',
      index: true
    },
    checkoutUrl: { type: String, trim: true },
    slug: { type: String, trim: true },
    transactionNsu: { type: String, trim: true },
    receiptUrl: { type: String, trim: true },
    captureMethod: { type: String, trim: true },
    pagoEm: { type: Date }
  },
  {
    timestamps: true,
    collection: 'assinatura_pagamentos'
  }
);

export const AssinaturaPagamentoModel = mongoose.model<IAssinaturaPagamento>(
  'AssinaturaPagamento',
  AssinaturaPagamentoSchema
);
