import fs from 'node:fs';
import path from 'node:path';
import { Document, DOC_TYPES } from '../models/index.js';
import { allowedPackageIds, canAccessDocument } from '../services/accessControl.js';
import { deleteByDoc } from '../services/vectorStore.js';
import { enqueueIndexing } from '../queue.js';

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Admins see every document and status; engineers only see live, indexed documents in their packages.
export async function listDocuments(req, res) {
  const pk = allowedPackageIds(req.user);
  const query = pk === null ? {} : { packageId: { $in: pk }, status: 'indexed', isActive: true };
  res.json(await Document.find(query).populate('packageId', 'name').sort('-createdAt').lean());
}

// New document, or a replacement version when `replacesId` is supplied.
export async function uploadDocument(req, res) {
  const { name, type, packageId, effectiveDate, amends = '', replacesId } = req.body;
  if (!req.file) return res.status(400).json({ error: 'Choose a PDF to upload' });
  if (!name || !DOC_TYPES.includes(type) || !packageId || !effectiveDate)
    return res.status(400).json({ error: 'Name, type, package and effective date are required' });

  let version = 1;
  let docKey = slug(name);
  let amendList = amends.split(',').map((s) => s.trim()).filter(Boolean);

  if (replacesId) {
    const previous = await Document.findById(replacesId);
    if (!previous) return res.status(404).json({ error: 'The document to replace was not found' });
    version = previous.version + 1;
    docKey = previous.docKey;
    if (!amendList.length) amendList = previous.amends.map(String); // inherit amendment links
  }

  const doc = await Document.create({
    name, type, packageId, effectiveDate, version, docKey,
    amends: amendList,
    replacesId: replacesId || undefined,
    originalName: req.file.originalname,
    filePath: req.file.path,
    uploadedBy: req.user._id,
  });
  await enqueueIndexing(doc._id);
  res.status(201).json(doc);
}

export async function reindexDocument(req, res) {
  const doc = await Document.findById(req.params.id);
  if (!doc) return res.status(404).json({ error: 'Document not found' });
  await Document.updateOne({ _id: doc._id }, { status: 'queued', progress: 0, error: null });
  await enqueueIndexing(doc._id);
  res.json({ ok: true });
}

// Same package rule as retrieval, so a restricted PDF can't be opened by guessing its id.
export async function getDocumentFile(req, res) {
  const doc = await Document.findById(req.params.id).lean();
  if (!doc || !canAccessDocument(req.user, doc)) return res.status(404).json({ error: 'Document not found' });
  res.type('application/pdf').sendFile(path.resolve(doc.filePath));
}

export async function deleteDocument(req, res) {
  const doc = await Document.findById(req.params.id);
  if (!doc) return res.status(404).json({ error: 'Document not found' });
  await deleteByDoc(doc._id);
  fs.rm(doc.filePath, { force: true }, () => {});
  await doc.deleteOne();
  res.json({ ok: true });
}
