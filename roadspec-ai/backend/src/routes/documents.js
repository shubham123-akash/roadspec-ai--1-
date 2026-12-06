import { Router } from 'express';
import { auth, requireAdmin } from '../middleware/auth.js';
import { uploadPdf } from '../middleware/upload.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';
import * as ctrl from '../controllers/documentController.js';

const router = Router();
router.get('/', auth, h(ctrl.listDocuments));
router.post('/', auth, requireAdmin, uploadPdf, h(ctrl.uploadDocument));
router.post('/:id/reindex', auth, requireAdmin, h(ctrl.reindexDocument));
router.get('/:id/file', auth, h(ctrl.getDocumentFile));
router.delete('/:id', auth, requireAdmin, h(ctrl.deleteDocument));
export default router;
