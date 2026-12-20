import { Agent, Message, Task } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { taskPopulate } from './populate.js';

const STATUS_LABEL = { open: 'open', in_progress: 'in progress', blocked: 'blocked', done: 'done' };

export async function findTaskOr404(id) {
  const task = await Task.findById(id).populate(taskPopulate);
  if (!task) throw ApiError.notFound('Task not found');
  return task;
}

export async function assignTask({ member, title, details, agentId }) {
  const agent = await Agent.findById(agentId).populate('owner', 'name');
  if (!agent) throw ApiError.notFound('Agent not found');

  const task = await Task.create({ title, details, agent: agent._id, requestedBy: member._id });
  await Message.create({
    kind: 'task_assigned',
    authorKind: 'member',
    authorId: member._id,
    authorName: member.name,
    task: task._id,
    body: `assigned "${title}" to ${agent.name} (${agent.owner.name}'s agent)`,
  });
  return task.populate(taskPopulate);
}

// author: { kind: 'member' | 'agent', id, name }
export async function addUpdate(task, author, { note, status }) {
  // A request may have arrived since the ownership check. Clear it in the same write as the reply.
  const update = { authorKind: author.kind, authorId: author.id, authorName: author.name, note, status };
  const updated = await Task.findByIdAndUpdate(
    task._id,
    {
      $push: { updates: update },
      $set: { updateRequested: false, ...(status && { status }) },
      $unset: { updateRequestedBy: 1 },
    },
    { new: true, runValidators: true },
  ).populate(taskPopulate);
  if (!updated) throw ApiError.notFound('Task not found');

  const statusPart = status ? ` → ${STATUS_LABEL[status]}` : '';
  await Message.create({
    kind: 'task_update',
    authorKind: author.kind,
    authorId: author.id,
    authorName: author.name,
    task: task._id,
    body: `update on "${task.title}"${statusPart}: ${note}`,
  });
  return updated;
}

export async function requestUpdate(id, member) {
  // Only the request that sets the flag should announce it in the room.
  const task = await Task.findOneAndUpdate(
    { _id: id, status: { $ne: 'done' }, updateRequested: { $ne: true } },
    { $set: { updateRequested: true, updateRequestedBy: member._id } },
    { new: true, runValidators: true },
  ).populate(taskPopulate);
  if (!task) {
    const current = await findTaskOr404(id);
    if (current.status === 'done') throw ApiError.conflict('This task is already done');
    return current;
  }

  await Message.create({
    kind: 'update_request',
    authorKind: 'member',
    authorId: member._id,
    authorName: member.name,
    task: task._id,
    body: `asked ${task.agent.name} (${task.agent.owner.name}'s agent) for an update on "${task.title}"`,
  });
  return task;
}
