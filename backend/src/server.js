import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { closeSharedRedis } from './config/redis.js';
import { createApp } from './app.js';
import { closeEmailQueue } from './services/queue/emailQueue.js';
import { startEmailWorker } from './services/queue/emailWorker.js';
import { logger } from './utils/logger.js';

let worker = null;

async function main() {
  await connectDB();

  if (env.RUN_INLINE_WORKER) {
    worker = startEmailWorker();
  }

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info(`SendPair API server listening on port ${env.PORT}`, {
      env: env.NODE_ENV,
      inlineWorker: env.RUN_INLINE_WORKER,
      googleOAuth: env.isGoogleOAuthEnabled,
      microsoftOAuth: env.isMicrosoftOAuthEnabled,
    });
  });

  async function shutdown(signal) {
    logger.info(`Received ${signal}, shutting down gracefully...`);
    server.close(async () => {
      try {
        if (worker) await worker.close();
        await closeEmailQueue();
        await closeSharedRedis();
        await disconnectDB();
        process.exit(0);
      } catch (err) {
        logger.error('Error during shutdown', { error: err.message });
        process.exit(1);
      }
    });
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err) => {
  logger.error('Fatal startup error', { error: err.message });
  process.exit(1);
});
