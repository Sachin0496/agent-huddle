import { Router } from 'express';
import {
  askForUpdate,
  createTask,
  deleteTask,
  getTask,
  listTasks,
  postTaskUpdate,
} from '../controllers/taskController.js';
import { requireMember } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createTaskBody, idParam, taskListQuery, taskUpdateBody } from '../validators/schemas.js';

const router = Router();
router.get('/', validate({ query: taskListQuery }), listTasks);
router.post('/', requireMember, validate({ body: createTaskBody }), createTask);
router.get('/:id', validate({ params: idParam }), getTask);
router.delete('/:id', requireMember, validate({ params: idParam }), deleteTask);
router.post('/:id/updates', requireMember, validate({ params: idParam, body: taskUpdateBody }), postTaskUpdate);
router.post('/:id/request-update', requireMember, validate({ params: idParam }), askForUpdate);
export default router;
