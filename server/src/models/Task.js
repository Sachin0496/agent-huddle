import mongoose from 'mongoose';
import { AUTHOR_KINDS, TASK_STATUSES } from '../constants.js';
import { cleanJson } from './plugins.js';

const updateSchema = new mongoose.Schema(
  {
    authorKind: { type: String, enum: AUTHOR_KINDS, required: true },
    authorId: { type: mongoose.Schema.Types.ObjectId, required: true },
    authorName: { type: String, required: true },
    note: { type: String, required: true, trim: true, maxlength: 1000 },
    status: { type: String, enum: TASK_STATUSES },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
updateSchema.plugin(cleanJson);

const taskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 120 },
    details: { type: String, trim: true, maxlength: 2000, default: '' },
    agent: { type: mongoose.Schema.Types.ObjectId, ref: 'Agent', required: true },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true },
    status: { type: String, enum: TASK_STATUSES, default: 'open' },
    updateRequested: { type: Boolean, default: false },
    updateRequestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Member' },
    updates: [updateSchema],
  },
  { timestamps: true },
);

taskSchema.index({ agent: 1, status: 1 });
taskSchema.plugin(cleanJson);

export const Task = mongoose.model('Task', taskSchema);
