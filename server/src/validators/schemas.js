import { z } from 'zod';
import { AGENT_STATUSES, TASK_STATUSES } from '../constants.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'must be a valid id');
const name = z
  .string({ required_error: 'is required' })
  .trim()
  .min(2, 'must be at least 2 characters')
  .max(40, 'must be at most 40 characters')
  .regex(/^[\p{L}\p{N} ._-]+$/u, 'may only use letters, numbers, spaces, dots, dashes and underscores');

export const idParam = z.object({ id: objectId });

export const joinBody = z.object({ name });

export const createAgentBody = z.object({
  name,
  description: z.string().trim().max(200).optional().default(''),
});

export const updateAgentBody = z
  .object({
    status: z.enum(AGENT_STATUSES).optional(),
    statusNote: z.string().trim().max(140).optional(),
    description: z.string().trim().max(200).optional(),
  })
  .strict()
  .refine((body) => Object.keys(body).length > 0, 'send at least one of status, statusNote, description');

export const createTaskBody = z.object({
  title: z.string({ required_error: 'is required' }).trim().min(3, 'must be at least 3 characters').max(120),
  details: z.string().trim().max(2000).optional().default(''),
  agentId: objectId,
});

export const taskListQuery = z.object({
  agent: objectId.optional(),
  owner: objectId.optional(),
  requestedBy: objectId.optional(),
  status: z.enum(TASK_STATUSES).optional(),
});

export const taskUpdateBody = z.object({
  note: z.string({ required_error: 'is required' }).trim().min(1, 'cannot be empty').max(1000),
  status: z.enum(TASK_STATUSES).optional(),
});

export const agentTaskQuery = z.object({
  status: z.enum(TASK_STATUSES).optional(),
});

export const agentStatusBody = z.object({
  status: z.enum(AGENT_STATUSES),
  statusNote: z.string().trim().max(140).optional().default(''),
});

export const messageBody = z.object({
  body: z.string({ required_error: 'is required' }).trim().min(1, 'cannot be empty').max(2000),
});

export const messageListQuery = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(100),
});
