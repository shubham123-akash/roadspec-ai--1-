import fs from 'node:fs/promises';
import { Document } from '../models/index.js';
import { extractPdf } from './pdfExtract.js';
import { chunkPage } from './chunking.js';
import { embedTexts } from './embeddings.js';
import { addChunks, deleteByDoc } from './vectorStore.js';

/**
 * PDF -> text/tables/OCR -> chunks -> Gemini embeddings -> ChromaDB.
 * Idempotent (safe to retry). For a replacement upload, the OLD version's vectors are
 * removed only after the new version is fully indexed, so users are never left without
 * an answer, and never see old content once the swap completes.
 */
export async function indexDocument(docId) {
  const doc = await Document.findById(docId);
  if (!doc) throw new Error(`Document ${docId} not found`);
  const set = (patch) => Document.updateOne({ _id: doc._id }, patch);

  await set({ status: 'processing', progress: 1, error: null });
  const buffer = await fs.readFile(doc.filePath);

  const { pages, ocrPages, tablesFound } = await extractPdf(buffer, (n, total) =>
    set({ progress: Math.max(1, Math.round((n / total) * 60)), pagesTotal: total })
  );

  const chunks = pages.flatMap((p) => chunkPage(p));
  if (!chunks.length) throw new Error('No text could be extracted from this PDF');
  await set({ progress: 62, ocrPages, tablesFound });

  const texts = chunks.map((c) => `${doc.name} (${doc.type}), page ${c.page}\n${c.text}`);
  const embeddings = await embedTexts(texts);
  await set({ progress: 90 });

  const base = {
    docId: String(doc._id),
    docName: doc.name,
    docType: doc.type,
    packageId: String(doc.packageId),
    effectiveDate: doc.effectiveDate.toISOString().slice(0, 10),
    effectiveTs: doc.effectiveDate.getTime(),
    isActive: true,
  };
  await deleteByDoc(doc._id); // makes retries idempotent
  await addChunks({
    ids: chunks.map((c) => `${doc._id}:${c.page}:${c.index}`),
    embeddings,
    documents: chunks.map((c) => c.text),
    metadatas: chunks.map((c) => ({ ...base, page: c.page, chunkType: c.type, refs: c.refs.join(',') })),
  });

  if (doc.replacesId) {
    const old = await Document.findById(doc.replacesId);
    if (old) {
      await deleteByDoc(old._id);
      await Document.updateOne({ _id: old._id }, { isActive: false, status: 'superseded' });
      // keep amendment links pointing at the live version
      await Document.updateMany({ amends: old._id }, { $addToSet: { amends: doc._id } });
    }
  }
  await set({ status: 'indexed', isActive: true, progress: 100, chunkCount: chunks.length });
}
