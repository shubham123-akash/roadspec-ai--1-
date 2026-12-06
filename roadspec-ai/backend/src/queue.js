import IORedis from 'ioredis';
import { Queue } from 'bullmq';
import { config } from './config.js';

export const connection = new IORedis(config.redisUrl, { maxRetriesPerRequest: null });
export const indexQueue = new Queue('indexing', { connection });

export const enqueueIndexing = (docId) =>
  indexQueue.add('index', { docId: String(docId) }, {
    attempts: 2,
    backoff: { type: 'exponential', delay: 5000 },
    removeOnComplete: true,
    removeOnFail: 50,
  });
