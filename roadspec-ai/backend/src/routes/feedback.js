import { Router } from 'express';
import { auth, requireAdmin } from '../middleware/auth.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';
import * as ctrl from '../controllers/feedbackController.js';

const router = Router();
router.post('/', auth, h(ctrl.createFeedback));
router.get('/', auth, requireAdmin, h(ctrl.listFeedback));
export default router;
