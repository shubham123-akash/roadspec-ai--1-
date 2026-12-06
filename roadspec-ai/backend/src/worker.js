import { Worker } from 'bullmq';
import { connection } from './queue.js';
import { connectDb } from './db.js';
import { Document } from './models/index.js';
import { indexDocument } from './services/indexer.js';

await connectDb();

const worker = new Worker('indexing', (job) => indexDocument(job.data.docId), {
  connection,
  concurrency: 2,
});

worker.on('completed', (job) => console.log(`Indexed ${job.data.docId}`));
worker.on('failed', async (job, err) => {
  console.error(`Indexing failed for ${job?.data?.docId}:`, err.message);
  // Only mark failed once all retries are used up
  if (job && job.attemptsMade >= (job.opts.attempts || 1))
    await Document.updateOne({ _id: job.data.docId }, { status: 'failed', error: err.message });
});
console.log('Indexing worker ready');
