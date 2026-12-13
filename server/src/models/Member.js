import mongoose from 'mongoose';
import { cleanJson, caseInsensitive } from './plugins.js';

const memberSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 40 },
  },
  { timestamps: true },
);

memberSchema.index({ name: 1 }, { unique: true, collation: caseInsensitive });
memberSchema.plugin(cleanJson);

export const Member = mongoose.model('Member', memberSchema);
