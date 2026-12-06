import { ChromaClient } from 'chromadb';
import { config } from '../config.js';

const client = new ChromaClient({ path: config.chromaUrl });
// Embeddings are always computed by us (Gemini); Chroma must never embed on its own.
const noEmbed = { generate: async () => { throw new Error('Embeddings are supplied explicitly'); } };

let col;
export async function collection() {
  col ??= await client.getOrCreateCollection({
    name: 'roadspec',
    metadata: { 'hnsw:space': 'cosine' },
    embeddingFunction: noEmbed,
  });
  return col;
}

export async function addChunks({ ids, embeddings, documents, metadatas }) {
  const c = await collection();
  for (let i = 0; i < ids.length; i += 100) {
    await c.upsert({
      ids: ids.slice(i, i + 100),
      embeddings: embeddings.slice(i, i + 100),
      documents: documents.slice(i, i + 100),
      metadatas: metadatas.slice(i, i + 100),
    });
  }
}

/** Remove every vector that belongs to a document (replacement / deletion / re-index). */
export async function deleteByDoc(docId) {
  const c = await collection();
  await c.delete({ where: { docId: String(docId) } });
}

/** Returns [{ id, text, meta, distance }] ordered best-first. `where` must come from buildChromaFilter. */
export async function search(queryEmbedding, where, nResults) {
  if (!where) return [];
  const c = await collection();
  const r = await c.query({ queryEmbeddings: [queryEmbedding], nResults, where });
  return (r.ids[0] || []).map((id, i) => ({
    id,
    text: r.documents[0][i],
    meta: r.metadatas[0][i],
    distance: r.distances[0][i],
  }));
}
