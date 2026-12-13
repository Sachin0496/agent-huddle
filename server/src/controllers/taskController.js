import { Agent, Message, Task } from '../models/index.js';
import { taskPopulate } from '../services/populate.js';
import { addUpdate, assignTask, findTaskOr404, requestUpdate } from '../services/taskService.js';
import { ApiError } from '../utils/ApiError.js';

export async function listTasks(req, res) {
  const { agent, owner, requestedBy, status } = req.valid.query;
  const filter = {};
  if (agent) filter.agent = agent;
  if (owner) {
    const agentIds = await Agent.find({ owner }).distinct('_id');
    filter.agent = agent ? (agentIds.some((id) => id.equals(agent)) ? agent : null) : { $in: agentIds };
  }
  if (requestedBy) filter.requestedBy = requestedBy;
  if (status) filter.status = status;
  const tasks = await Task.find(filter).populate(taskPopulate).sort({ updatedAt: -1 });
  res.json(tasks);
}

export async function getTask(req, res) {
  res.json(await findTaskOr404(req.valid.params.id));
}

export async function createTask(req, res) {
  const task = await assignTask({ member: req.member, ...req.valid.body });
  res.status(201).json(task);
}

// A teammate posts an update for a task on one of their own agents.
export async function postTaskUpdate(req, res) {
  const task = await findTaskOr404(req.valid.params.id);
  if (!task.agent.owner._id.equals(req.member._id)) {
    throw ApiError.forbidden(`Only ${task.agent.owner.name} (or their agent) can post updates on this task`);
  }
  const author = { kind: 'member', id: req.member._id, name: req.member.name };
  res.status(201).json(await addUpdate(task, author, req.valid.body));
}

export async function askForUpdate(req, res) {
  const task = await findTaskOr404(req.valid.params.id);
  res.json(await requestUpdate(task, req.member));
}

export async function deleteTask(req, res) {
  const task = await findTaskOr404(req.valid.params.id);
  if (!task.requestedBy._id.equals(req.member._id)) {
    throw ApiError.forbidden('Only the teammate who assigned this task can remove it');
  }
  await Message.updateMany({ task: task._id }, { $unset: { task: 1 } });
  await task.deleteOne();
  res.status(204).end();
}
