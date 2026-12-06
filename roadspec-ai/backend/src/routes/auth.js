import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';
import * as ctrl from '../controllers/authController.js';

const router = Router();
router.post('/login', h(ctrl.login));
router.get('/me', auth, ctrl.me);
export default router;
