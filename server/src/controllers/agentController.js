import { Agent, Message, Task } from '../models/index.js';
import { caseInsensitive } from '../models/plugins.js';
import { agentPopulate } from '../services/populate.js';
import { ApiError } from '../utils/ApiError.js';

async function findOwnedAgent(id, member) {
  const agent = await Agent.findById(id).populate(agentPopulate);
  if (!agent) throw ApiError.notFound('Agent not found');
  if (!agent.owner._id.equals(member._id)) throw ApiError.forbidden('Only the owner can change this agent');
  return agent;
}

export async function listAgents(_req, res) {
  const agents = await Agent.find().populate(agentPopulate).lean();
  agents.sort((a, b) => a.owner.name.localeCompare(b.owner.name) || a.name.localeCompare(b.name));
  const openCounts = await Task.aggregate([
    { $match: { status: { $ne: 'done' } } },
    { $group: { _id: '$agent', count: { $sum: 1 } } },
  ]);
  const countByAgent = new Map(openCounts.map((row) => [String(row._id), row.count]));
  res.json(
    agents.map(({ _id, __v, owner, ...rest }) => ({
      id: String(_id),
      ...rest,
      owner: { id: String(owner._id), name: owner.name },
      openTasks: countByAgent.get(String(_id)) || 0,
    })),
  );
}

export async function createAgent(req, res) {
  const { name, description } = req.valid.body;
  const taken = await Agent.exists({ owner: req.member._id, name }).collation(caseInsensitive);
  if (taken) throw ApiError.conflict(`You already have an agent called ${name}`);
  let agent;
  try {
    agent = await Agent.create({ name, description, owner: req.member._id });
  } catch (err) {
    // Two requests can both pass the check above; the unique index stops the second one.
    if (err.code === 11000) throw ApiError.conflict(`You already have an agent called ${name}`);
    throw err;
  }
  await agent.populate(agentPopulate);
  // The key is shown once here; the owner can fetch it again from /agents/:id/key.
  const apiKey = (await Agent.findById(agent._id).select('+apiKey')).apiKey;
  res.status(201).json({ ...agent.toJSON(), apiKey });
}

export async function updateAgent(req, res) {
  const agent = await findOwnedAgent(req.valid.params.id, req.member);
  Object.assign(agent, req.valid.body);
  await agent.save();
  res.json(agent);
}

export async function getAgentKey(req, res) {
  const agent = await findOwnedAgent(req.valid.params.id, req.member);
  const { apiKey } = await Agent.findById(agent._id).select('+apiKey');
  res.json({ apiKey });
}

export async function deleteAgent(req, res) {
  const agent = await findOwnedAgent(req.valid.params.id, req.member);
  const active = await Task.countDocuments({ agent: agent._id, status: { $ne: 'done' } });
  if (active > 0) {
    throw ApiError.conflict(`${agent.name} still has ${active} unfinished task(s). Finish or remove them first.`);
  }
  const taskIds = await Task.find({ agent: agent._id }).distinct('_id');
  await Message.updateMany({ task: { $in: taskIds } }, { $unset: { task: 1 } });
  await Task.deleteMany({ agent: agent._id });
  await agent.deleteOne();
  res.status(204).end();
}
