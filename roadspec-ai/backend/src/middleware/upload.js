import fs from 'node:fs';
import multer from 'multer';
import { config } from '../config.js';

fs.mkdirSync(config.uploadDir, { recursive: true });

const isPdf = (file) => file.mimetype === 'application/pdf';

const multerUpload = multer({
  storage: multer.diskStorage({
    destination: config.uploadDir,
    filename: (_req, file, cb) => cb(null, `${Date.now()}-${file.originalname.replace(/[^\w.-]/g, '_')}`),
  }),
  fileFilter: (_req, file, cb) => cb(isPdf(file) ? null : new Error('Only PDF files are accepted'), isPdf(file)),
  limits: { fileSize: 200 * 1024 * 1024 },
});

/** Accepts a single PDF in the `file` field; turns multer errors into clean 400 responses. */
export const uploadPdf = (req, res, next) =>
  multerUpload.single('file')(req, res, (err) => (err ? res.status(400).json({ error: err.message }) : next()));
