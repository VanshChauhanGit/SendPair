import IORedis from 'ioredis';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

export function createRedisConnection(label = 'default') {
  const client = new IORedis(env.REDIS_URL, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    retryStrategy(times) {
      return Math.min(times * 200, 5000);
    },
  });

  client.on('connect', () => logger.info(`Redis connected (${label})`));
  client.on('error', (err) => logger.error(`Redis error (${label})`, { error: err.message }));

  return client;
}

let sharedConnection = null;

export function getSharedRedis() {
  if (!sharedConnection) {
    sharedConnection = createRedisConnection('shared');
  }
  return sharedConnection;
}

export async function closeSharedRedis() {
  if (sharedConnection) {
    await sharedConnection.quit();
    sharedConnection = null;
  }
}
