import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { getDatabaseStatus } from './config/database';
import { env } from './config/env';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(',').map((origin) => origin.trim()),
      credentials: true
    })
  );
  app.use(express.json({ limit: '1mb' }));

  const publicLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: 'TOO_MANY_REQUESTS',
      message: 'Muitas tentativas em pouco tempo. Tente novamente em alguns minutos.'
    }
  });

  app.use('/api/public', publicLimiter);

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'dondoca-backend',
      timezone: env.APP_TIMEZONE,
      database: getDatabaseStatus(),
      whatsappProvider: env.WHATSAPP_PROVIDER,
      timestamp: new Date().toISOString()
    });
  });

  return app;
}
