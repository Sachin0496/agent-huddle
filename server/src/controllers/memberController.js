import { Member } from '../models/index.js';
import { caseInsensitive } from '../models/plugins.js';
import { ApiError } from '../utils/ApiError.js';

export async function listMembers(_req, res) {
  const members = await Member.find().sort({ name: 1 }).collation(caseInsensitive);
  res.json(members);
}

export async function getMember(req, res) {
  const member = await Member.findById(req.valid.params.id);
  if (!member) throw ApiError.notFound('Member not found');
  res.json(member);
}

// Joining with a name that already exists signs you in as that teammate.
export async function joinRoom(req, res) {
  const { name } = req.valid.body;
  const existing = await Member.findOne({ name }).collation(caseInsensitive);
  if (existing) return res.status(200).json(existing);
  try {
    const member = await Member.create({ name });
    res.status(201).json(member);
  } catch (err) {
    // Someone else joined with the same name between the lookup and the insert.
    if (err.code !== 11000) throw err;
    res.status(200).json(await Member.findOne({ name }).collation(caseInsensitive));
  }
}
