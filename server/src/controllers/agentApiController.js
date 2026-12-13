// Endpoints for the agents themselves, authenticated with x-agent-key.
import { Message, Task } from '../models/index.js';
import { taskPopulate } from '../services/populate.js';
import { addUpdate, findTaskOr404 } from '../services/taskService.js';
import { ApiError } from '../utils/ApiError.js';

const asAuthor = (agent) => ({ kind: 'agent', id: agent._id, name: agent.name });

export function whoAmI(req, res) {
  res.json(req.agent);
}

export async function myTasks(req, res) {
  const filter = { agent: req.agent._id };
  if (req.valid.query.status) filter.status = req.valid.query.status;
  const tasks = await Task.find(filter).populate(taskPopulate).sort({ updatedAt: -1 });
  res.json(tasks);
}

export async function postMyUpdate(req, res) {
  const task = await findTaskOr404(req.valid.params.id);
  if (!task.agent._id.equals(req.agent._id)) throw ApiError.forbidden('This task belongs to a different agent');
  res.status(201).json(await addUpdate(task, asAuthor(req.agent), req.valid.body));
}

export async function setMyStatus(req, res) {
  Object.assign(req.agent, req.valid.body);
  await req.agent.save();
  res.json(req.agent);
}

export async function postAgentMessage(req, res) {
  const message = await Message.create({
    authorKind: 'agent',
    authorId: req.agent._id,
    authorName: req.agent.name,
    body: req.valid.body.body,
  });
  res.status(201).json(message);
}
