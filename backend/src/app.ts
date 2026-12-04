import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { getDatabaseStatus } from './config/database';
import { env } from './config/env';
import { adminRouter } from './routes/admin.routes';
import { authRouter } from './routes/auth.routes';
import { clientRouter } from './routes/client.routes';
import { proRouter } from './routes/pro.routes';
import { publicRouter } from './routes/public.routes';

export function createApp() {
  const app = express();

  // Confia no 1º salto do proxy reverso (Render) para express-rate-limit identificar o IP real
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(',').map((origin) => origin.trim()),
      credentials: true
    })
  );
  app.use(express.json({ limit: '5mb' }));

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

  const clientAuthLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 15,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: 'TOO_MANY_ATTEMPTS',
      message: 'Muitas tentativas seguidas. Aguarde 15 minutos ou fale com o Suporte.'
    }
  });

  app.use('/api/public', publicLimiter);
  app.use('/api/client/auth', clientAuthLimiter);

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

  app.use('/api/auth', authRouter);
  app.use('/api/pro', proRouter);
  app.use('/api/client', clientRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/public', publicRouter);

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[API Error]', err);
    res.status(500).json({
      error: 'INTERNAL_SERVER_ERROR',
      message: 'Ocorreu um erro inesperado. Tente novamente.'
    });
  });

  return app;
}
