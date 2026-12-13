import { Router } from 'express';
import { createAgent, deleteAgent, getAgentKey, listAgents, updateAgent } from '../controllers/agentController.js';
import { requireMember } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createAgentBody, idParam, updateAgentBody } from '../validators/schemas.js';

const router = Router();
router.get('/', listAgents);
router.post('/', requireMember, validate({ body: createAgentBody }), createAgent);
router.patch('/:id', requireMember, validate({ params: idParam, body: updateAgentBody }), updateAgent);
router.get('/:id/key', requireMember, validate({ params: idParam }), getAgentKey);
router.delete('/:id', requireMember, validate({ params: idParam }), deleteAgent);
export default router;
