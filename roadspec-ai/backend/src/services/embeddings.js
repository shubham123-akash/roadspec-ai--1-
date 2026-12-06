import { GoogleGenerativeAI } from '@google/generative-ai';
import { config } from '../config.js';

const genAI = new GoogleGenerativeAI(config.geminiKey);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function withRetry(fn, tries = 4) {
  for (let i = 0; ; i++) {
    try { return await fn(); }
    catch (e) {
      if (i >= tries - 1) throw e;
      await sleep(1000 * 2 ** i);
    }
  }
}

/** taskType: RETRIEVAL_DOCUMENT for chunks, RETRIEVAL_QUERY for questions. */
export async function embedTexts(texts, taskType = 'RETRIEVAL_DOCUMENT') {
  const model = genAI.getGenerativeModel({ model: config.embedModel });
  const out = [];
  for (let i = 0; i < texts.length; i += 50) {
    const batch = texts.slice(i, i + 50);
    const res = await withRetry(() =>
      model.batchEmbedContents({
        requests: batch.map((t) => ({ content: { role: 'user', parts: [{ text: t }] }, taskType })),
      })
    );
    out.push(...res.embeddings.map((e) => e.values));
  }
  return out;
}
