import { Router } from 'express';
import { auth, requireAdmin } from '../middleware/auth.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';
import * as ctrl from '../controllers/userController.js';

const router = Router();
router.use(auth, requireAdmin);
router.get('/', h(ctrl.listUsers));
router.post('/', h(ctrl.createUser));
router.patch('/:id/packages', h(ctrl.updateUserPackages));
export default router;
