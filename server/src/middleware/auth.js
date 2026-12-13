import mongoose from 'mongoose';
import { Agent, Member } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';

// There are no passwords in this app: a teammate "joins" with a name and the
// browser sends their member id with every write. See README "Known limitations".
export async function requireMember(req, _res, next) {
  const id = req.get('x-member-id');
  if (!id || !mongoose.isValidObjectId(id)) {
    throw ApiError.unauthorized('Join the room first: the x-member-id header is missing or invalid');
  }
  const member = await Member.findById(id);
  if (!member) throw ApiError.unauthorized('Unknown member, join the room again');
  req.member = member;
  next();
}

// Agents authenticate with the API key their owner got when registering them.
export async function requireAgent(req, _res, next) {
  const key = req.get('x-agent-key');
  if (!key) throw ApiError.unauthorized('The x-agent-key header is missing');
  const agent = await Agent.findOne({ apiKey: key }).populate('owner', 'name');
  if (!agent) throw ApiError.unauthorized('Unknown agent key');
  req.agent = agent;
  next();
}
