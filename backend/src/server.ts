import { createApp } from './app';
import { connectDatabase } from './config/database';
import { env } from './config/env';
import { startSchedulerWorkers } from './workers/scheduler.worker';

async function bootstrap() {
  const connected = await connectDatabase();
  const app = createApp();

  if (connected && env.NODE_ENV !== 'test') {
    startSchedulerWorkers();
  }

  app.listen(env.PORT, () => {
    console.log(
      `[Dondocca API] http://localhost:${env.PORT}/api/health (${env.NODE_ENV}) | Fuso: ${env.APP_TIMEZONE}`
    );
  });
}

bootstrap();
