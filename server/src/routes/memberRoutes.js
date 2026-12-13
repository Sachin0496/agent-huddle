import { Router } from 'express';
import { getMember, joinRoom, listMembers } from '../controllers/memberController.js';
import { validate } from '../middleware/validate.js';
import { idParam, joinBody } from '../validators/schemas.js';

const router = Router();
router.get('/', listMembers);
router.post('/', validate({ body: joinBody }), joinRoom);
router.get('/:id', validate({ params: idParam }), getMember);
export default router;
