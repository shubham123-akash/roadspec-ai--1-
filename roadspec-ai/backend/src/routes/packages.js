import { Router } from 'express';
import { auth, requireAdmin } from '../middleware/auth.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';
import * as ctrl from '../controllers/packageController.js';

const router = Router();
router.get('/', auth, h(ctrl.listPackages));
router.post('/', auth, requireAdmin, h(ctrl.createPackage));
export default router;
