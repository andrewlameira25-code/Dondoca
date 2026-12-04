import mongoose from 'mongoose';
import { env } from './env';

export async function connectDatabase(): Promise<boolean> {
  if (!env.MONGODB_URI) {
    console.warn('[DB] MONGODB_URI não configurada. Rodando sem conexão ativa com MongoDB.');
    return false;
  }

  try {
    await mongoose.connect(env.MONGODB_URI);
    console.log('[DB] Conectado ao MongoDB com sucesso.');
    return true;
  } catch (error) {
    console.error('[DB] Falha ao conectar ao MongoDB:', error);
    return false;
  }
}

export function getDatabaseStatus(): string {
  const states: Record<number, string> = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting'
  };
  return states[mongoose.connection.readyState] ?? 'unknown';
}
