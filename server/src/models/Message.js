import mongoose from 'mongoose';
import { AUTHOR_KINDS, MESSAGE_KINDS } from '../constants.js';
import { cleanJson } from './plugins.js';

const messageSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: MESSAGE_KINDS, default: 'chat' },
    authorKind: { type: String, enum: AUTHOR_KINDS, required: true },
    authorId: { type: mongoose.Schema.Types.ObjectId, required: true },
    // A copy of the name at the time of writing, so the feed reads the same later.
    authorName: { type: String, required: true },
    body: { type: String, required: true, trim: true, minlength: 1, maxlength: 2000 },
    task: { type: mongoose.Schema.Types.ObjectId, ref: 'Task' },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

messageSchema.index({ createdAt: -1 });
messageSchema.plugin(cleanJson);

export const Message = mongoose.model('Message', messageSchema);
