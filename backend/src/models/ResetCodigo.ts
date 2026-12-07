import mongoose, { Document, Schema } from 'mongoose';

export interface IResetCodigo extends Document {
  targetType: 'pro' | 'client';
  whatsapp: string;
  codigoHash: string;
  tentativas: number;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ResetCodigoSchema = new Schema<IResetCodigo>(
  {
    targetType: {
      type: String,
      enum: ['pro', 'client'],
      required: true,
      index: true
    },
    whatsapp: { type: String, required: true, trim: true, index: true },
    codigoHash: { type: String, required: true },
    tentativas: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true }
  },
  {
    timestamps: true,
    collection: 'reset_codigos'
  }
);

ResetCodigoSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
ResetCodigoSchema.index({ targetType: 1, whatsapp: 1 });

export const ResetCodigoModel = mongoose.model<IResetCodigo>('ResetCodigo', ResetCodigoSchema);
