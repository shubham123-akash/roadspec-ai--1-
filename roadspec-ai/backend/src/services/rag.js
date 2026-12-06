import { Document } from '../models/index.js';
import { config } from '../config.js';
import { allowedPackageIds, buildChromaFilter } from './accessControl.js';
import { resolveAmendments } from './amendments.js';
import { embedTexts } from './embeddings.js';
import { search } from './vectorStore.js';
import { generateText, streamText } from './llm.js';

const SYSTEM = `You are RoadSpec AI, an assistant for road-construction engineers.
Answer ONLY from the numbered CONTEXT passages. Never use outside knowledge and never guess.
Rules:
1. Cite every factual statement with its source tag, e.g. [S2]. Use only tags that exist in CONTEXT.
2. A passage marked "SUPERSEDED BY" has been amended by a later document. Give the rule from the amending document and mention that it amends the earlier one. Do not present the superseded value as current.
3. Tables are given as markdown. Read the correct row and column; quote units exactly.
4. If CONTEXT does not contain the answer, reply with exactly: INSUFFICIENT_CONTEXT
5. Be concise and precise. Use a markdown table only when the answer is tabular.`;

async function findAmenders(docIds, user) {
  if (!docIds.length) return [];
  const q = { amends: { $in: docIds }, isActive: true, status: 'indexed' };
  const pk = allowedPackageIds(user);
  if (pk !== null) q.packageId = { $in: pk };
  return Document.find(q).lean();
}

/** Access-filtered vector search + amendment expansion/resolution. */
export async function retrieve(question, user, { k = config.topK } = {}) {
  const where = buildChromaFilter(user);
  if (!where) return { hits: [], best: Infinity };

  const [qe] = await embedTexts([question], 'RETRIEVAL_QUERY');
  let hits = await search(qe, where, Math.max(k + 2, 8));
  const best = hits.length ? Math.min(...hits.map((h) => h.distance)) : Infinity;

  // Pull in later circulars that amend the documents we found, if relevant to the question.
  const amenders = await findAmenders([...new Set(hits.map((h) => h.meta.docId))], user);
  const amendedBy = new Map();
  if (amenders.length) {
    const ids = amenders.map((a) => String(a._id));
    const w2 = buildChromaFilter(user, [ids.length === 1 ? { docId: ids[0] } : { docId: { $in: ids } }]);
    const extra = (await search(qe, w2, 3)).filter((e) => e.distance <= best + config.amendMargin);
    const seen = new Set(hits.map((h) => h.id));
    hits = hits.concat(extra.filter((e) => !seen.has(e.id)));
    for (const a of amenders)
      for (const target of a.amends) {
        const key = String(target);
        if (!amendedBy.has(key)) amendedBy.set(key, []);
        amendedBy.get(key).push({ id: String(a._id), name: a.name, effectiveTs: a.effectiveDate.getTime() });
      }
  }
  hits.sort((a, b) => a.distance - b.distance);
  return { hits: resolveAmendments(hits, amendedBy), best };
}

const toSource = (c, i) => ({
  id: `S${i + 1}`,
  docId: c.meta.docId,
  docName: c.meta.docName,
  docType: c.meta.docType,
  page: c.meta.page,
  effectiveDate: c.meta.effectiveDate,
  chunkType: c.meta.chunkType,
  snippet: c.text.slice(0, 500),
  superseded: !!c.superseded,
  supersededBy: c.supersededBy || [],
});

const buildContext = (ctx) =>
  ctx
    .map((c, i) => {
      const tag = c.superseded ? ` | SUPERSEDED BY: ${c.supersededBy.join(', ')}` : '';
      return `[S${i + 1}] ${c.meta.docName} (${c.meta.docType}, effective ${c.meta.effectiveDate}) | page ${c.meta.page}${tag}\n${c.text}`;
    })
    .join('\n\n---\n\n');

async function standaloneQuestion(question, history) {
  if (!history.length) return question;
  const convo = history.slice(-4).map((m) => `${m.role}: ${m.content}`).join('\n');
  const out = await generateText({
    system: 'Rewrite the final user question as one self-contained search question, resolving pronouns and references from the conversation. Output only the question.',
    prompt: `${convo}\nuser: ${question}`,
  });
  return out || question;
}

export const NOT_FOUND_TEXT =
  "I couldn't find this in the project documents you have access to, so I won't guess. The closest passages are listed below.";

/**
 * Full grounded answer. `onToken` receives streamed text (used for SSE).
 * Returns { answer, sources, notFound, retrieved }.
 */
export async function streamAnswer({ user, question, history = [], onToken = () => {} }) {
  const standalone = await standaloneQuestion(question, history);
  const { hits, best } = await retrieve(standalone, user);
  const ctx = hits.slice(0, config.topK + 2);
  const closest = ctx.slice(0, 3).map(toSource);

  const refuse = async () => {
    onToken(NOT_FOUND_TEXT);
    return { answer: NOT_FOUND_TEXT, sources: closest, notFound: true, retrieved: ctx };
  };
  if (!ctx.length || best > config.notFoundDistance) return refuse();

  const convo = history.slice(-4).map((m) => `${m.role}: ${m.content}`).join('\n');
  const prompt = `${convo ? `CONVERSATION SO FAR:\n${convo}\n\n` : ''}CONTEXT:\n${buildContext(ctx)}\n\nQUESTION: ${standalone}`;

  let buf = '';
  let decided = false;
  let answer = '';
  for await (const t of streamText({ system: SYSTEM, prompt })) {
    if (decided) { answer += t; onToken(t); continue; }
    buf += t;
    if (buf.length < 20) continue;           // hold back until we know it isn't a refusal
    decided = true;
    if (buf.trim().startsWith('INSUFFICIENT_CONTEXT')) return refuse();
    answer = buf;
    onToken(buf);
  }
  if (!decided) {
    if (buf.trim().startsWith('INSUFFICIENT_CONTEXT') || !buf.trim()) return refuse();
    answer = buf;
    onToken(buf);
  }

  const cited = new Set([...answer.matchAll(/\[S(\d+)\]/g)].map((m) => Number(m[1]) - 1));
  const all = ctx.map(toSource);
  const sources = cited.size ? all.filter((_, i) => cited.has(i)) : all.slice(0, 3);
  return { answer, sources, notFound: false, retrieved: ctx };
}
