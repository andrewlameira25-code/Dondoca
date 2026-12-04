import { createApp } from './app';
import { connectDatabase } from './config/database';
import { env } from './config/env';

async function bootstrap() {
  await connectDatabase();
  const app = createApp();

  app.listen(env.PORT, () => {
    console.log(`[Dondoca API] Rodando na porta ${env.PORT} (${env.NODE_ENV}) | Fuso: ${env.APP_TIMEZONE}`);
  });
}

bootstrap();
