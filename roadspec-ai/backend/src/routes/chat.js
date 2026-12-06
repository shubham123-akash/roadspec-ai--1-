import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';
import * as ctrl from '../controllers/chatController.js';

const router = Router();
router.use(auth);
router.get('/', h(ctrl.listChats));
router.post('/stream', h(ctrl.streamChat));
router.get('/:id', h(ctrl.getChat));
router.delete('/:id', h(ctrl.deleteChat));
export default router;
