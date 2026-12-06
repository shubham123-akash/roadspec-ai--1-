import mongoose from 'mongoose';

export const DOC_TYPES = [
  'specification',
  'circular',
  'contract',
  'quality_manual',
  'meeting_minutes',
  'drawing_note',
  'other',
];
export const DOC_STATUSES = ['queued', 'processing', 'indexed', 'failed', 'superseded'];

const { ObjectId } = mongoose.Schema.Types;

const documentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    docKey: { type: String, index: true },            // stable key shared by every version of a document
    version: { type: Number, default: 1 },
    type: { type: String, enum: DOC_TYPES, required: true },
    packageId: { type: ObjectId, ref: 'Package', required: true, index: true },
    effectiveDate: { type: Date, required: true },
    amends: [{ type: ObjectId, ref: 'Document' }],    // documents this one amends
    replacesId: { type: ObjectId, ref: 'Document' },  // previous version, when this is a replacement

    status: { type: String, enum: DOC_STATUSES, default: 'queued' },
    isActive: { type: Boolean, default: false },      // true only for the live, indexed version
    progress: { type: Number, default: 0 },
    pagesTotal: Number,
    ocrPages: [Number],
    tablesFound: { type: Number, default: 0 },
    chunkCount: { type: Number, default: 0 },
    error: String,

    originalName: String,
    filePath: String,
    uploadedBy: { type: ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export default mongoose.model('Document', documentSchema);
