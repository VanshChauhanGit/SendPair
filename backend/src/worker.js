import { connectDB, disconnectDB } from './config/db.js';
import { closeSharedRedis } from './config/redis.js';
import { startEmailWorker } from './services/queue/emailWorker.js';
import { logger } from './utils/logger.js';

async function main() {
  await connectDB();
  const worker = startEmailWorker();

  async function shutdown(signal) {
    logger.info(`Worker received ${signal}, closing...`);
    await worker.close();
    await closeSharedRedis();
    await disconnectDB();
    process.exit(0);
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err) => {
  logger.error('Worker fatal error', { error: err.message });
  process.exit(1);
});
