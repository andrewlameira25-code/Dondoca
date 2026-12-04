import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().default(4000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  MONGODB_URI: z.string().optional().default(''),
  JWT_SECRET: z.string().min(16).default('dev-secret-change-in-production-dondoca'),
  ADMIN_PASSWORD: z.string().optional().default(''),
  APP_TIMEZONE: z.string().default('America/Belem'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  WHATSAPP_PROVIDER: z.enum(['mock', 'hybrid', 'evolution', 'meta_cloud']).default('mock'),
  WHATSAPP_HYBRID_URL: z.string().optional().default(''),
  WHATSAPP_HYBRID_TOKEN: z.string().optional().default(''),
  EVOLUTION_API_URL: z.string().optional().default(''),
  EVOLUTION_API_KEY: z.string().optional().default(''),
  EVOLUTION_FALLBACK_INSTANCE: z.string().optional().default(''),
  META_WA_TOKEN: z.string().optional().default(''),
  META_WA_PHONE_ID: z.string().optional().default(''),
  VAPID_PUBLIC_KEY: z.string().optional().default(''),
  VAPID_PRIVATE_KEY: z.string().optional().default(''),
  VAPID_SUBJECT: z.string().optional().default('mailto:suporte@dondocca.com.br'),
  INFINITEPAY_HANDLE: z.string().optional().default(''),
  INFINITEPAY_API_KEY: z.string().optional().default(''),
  ASSINATURA_PRECO_CENTAVOS: z.coerce.number().int().min(100).default(1000),
  APP_PUBLIC_URL: z.string().default('https://dondocca.vercel.app'),
  API_PUBLIC_URL: z.string().default('https://dondoca.onrender.com')
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Erro nas variáveis de ambiente:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
