import { Router } from 'express';
import { myTasks, postAgentMessage, postMyUpdate, setMyStatus, whoAmI } from '../controllers/agentApiController.js';
import { requireAgent } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { agentStatusBody, agentTaskQuery, idParam, messageBody, taskUpdateBody } from '../validators/schemas.js';

// Everything here is called by an agent, not a browser.
const router = Router();
router.use(requireAgent);
router.get('/me', whoAmI);
router.get('/tasks', validate({ query: agentTaskQuery }), myTasks);
router.post('/tasks/:id/updates', validate({ params: idParam, body: taskUpdateBody }), postMyUpdate);
router.put('/status', validate({ body: agentStatusBody }), setMyStatus);
router.post('/messages', validate({ body: messageBody }), postAgentMessage);
export default router;
