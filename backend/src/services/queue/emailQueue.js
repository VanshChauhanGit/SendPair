import { Queue } from 'bullmq';
import { createRedisConnection } from '../../config/redis.js';

export const EMAIL_QUEUE_NAME = 'sendpair-emails';

let queueInstance = null;

export function getEmailQueue() {
  if (!queueInstance) {
    queueInstance = new Queue(EMAIL_QUEUE_NAME, {
      connection: createRedisConnection('email-queue'),
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'sendpair_exp',
        },
        removeOnComplete: { age: 86400, count: 1000 },
        removeOnFail: { age: 7 * 86400, count: 5000 },
      },
    });
  }
  return queueInstance;
}

export async function enqueueEmailJob(jobData) {
  const queue = getEmailQueue();
  return queue.add('send-email', jobData, {
    jobId: `email_${jobData.emailLogId}_${Date.now()}`,
  });
}

export async function closeEmailQueue() {
  if (queueInstance) {
    await queueInstance.close();
    queueInstance = null;
  }
}
