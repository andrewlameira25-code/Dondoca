import mongoose, { Document, Schema } from 'mongoose';
import { env } from '../config/env';

export interface ISystemConfig extends Document {
  chave: string;
  precoAssinaturaCentavos: number;
  diasTrial: number;
  indicacaoAtiva: boolean;
  diasBonusIndicacao: number;
  suporteWhatsapp: string;
  avisoGlobalAtivo: boolean;
  avisoGlobalTexto: string;
  createdAt: Date;
  updatedAt: Date;
}

const SystemConfigSchema = new Schema<ISystemConfig>(
  {
    chave: { type: String, required: true, unique: true, default: 'global' },
    precoAssinaturaCentavos: { type: Number, default: 1000, min: 100 },
    diasTrial: { type: Number, default: 14, min: 1, max: 90 },
    indicacaoAtiva: { type: Boolean, default: true },
    diasBonusIndicacao: { type: Number, default: 30, min: 1, max: 180 },
    suporteWhatsapp: { type: String, trim: true, default: '5591987642600' },
    avisoGlobalAtivo: { type: Boolean, default: false },
    avisoGlobalTexto: { type: String, trim: true, maxlength: 260, default: '' }
  },
  {
    timestamps: true,
    collection: 'system_config'
  }
);

export const SystemConfigModel = mongoose.model<ISystemConfig>('SystemConfig', SystemConfigSchema);

export interface SystemConfigValues {
  precoAssinaturaCentavos: number;
  diasTrial: number;
  indicacaoAtiva: boolean;
  diasBonusIndicacao: number;
  suporteWhatsapp: string;
  avisoGlobalAtivo: boolean;
  avisoGlobalTexto: string;
}

export function getDefaultSystemConfig(): SystemConfigValues {
  return {
    precoAssinaturaCentavos: env.ASSINATURA_PRECO_CENTAVOS || 1000,
    diasTrial: 14,
    indicacaoAtiva: true,
    diasBonusIndicacao: 30,
    suporteWhatsapp: '5591987642600',
    avisoGlobalAtivo: false,
    avisoGlobalTexto: ''
  };
}

export async function getSystemConfig(): Promise<SystemConfigValues> {
  const defaults = getDefaultSystemConfig();
  try {
    const doc = await SystemConfigModel.findOne({ chave: 'global' }).lean();
    if (!doc) return defaults;
    return {
      precoAssinaturaCentavos: doc.precoAssinaturaCentavos ?? defaults.precoAssinaturaCentavos,
      diasTrial: doc.diasTrial ?? defaults.diasTrial,
      indicacaoAtiva: doc.indicacaoAtiva ?? defaults.indicacaoAtiva,
      diasBonusIndicacao: doc.diasBonusIndicacao ?? defaults.diasBonusIndicacao,
      suporteWhatsapp: doc.suporteWhatsapp || defaults.suporteWhatsapp,
      avisoGlobalAtivo: Boolean(doc.avisoGlobalAtivo),
      avisoGlobalTexto: doc.avisoGlobalTexto || ''
    };
  } catch {
    return defaults;
  }
}
