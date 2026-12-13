import { Router } from 'express';
import { listMessages, postMessage } from '../controllers/messageController.js';
import { requireMember } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { messageBody, messageListQuery } from '../validators/schemas.js';

const router = Router();
router.get('/', validate({ query: messageListQuery }), listMessages);
router.post('/', requireMember, validate({ body: messageBody }), postMessage);
export default router;
