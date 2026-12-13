import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { AGENT_STATUSES } from '../constants.js';
import { cleanJson, caseInsensitive } from './plugins.js';

export function newApiKey() {
  return `ah_${crypto.randomBytes(18).toString('hex')}`;
}

const agentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 40 },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true },
    description: { type: String, trim: true, maxlength: 200, default: '' },
    status: { type: String, enum: AGENT_STATUSES, default: 'idle' },
    statusNote: { type: String, trim: true, maxlength: 140, default: '' },
    // Lets the real agent (a CLI, a script) talk to the API. Never returned unless asked for.
    apiKey: { type: String, required: true, unique: true, select: false, default: newApiKey },
  },
  { timestamps: true },
);

// One owner cannot have two agents with the same name; two teammates can.
agentSchema.index({ owner: 1, name: 1 }, { unique: true, collation: caseInsensitive });
agentSchema.plugin(cleanJson);

export const Agent = mongoose.model('Agent', agentSchema);
