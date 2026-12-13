import { Message } from '../models/index.js';

export async function listMessages(req, res) {
  const { limit } = req.valid.query;
  const latest = await Message.find().sort({ createdAt: -1, _id: -1 }).limit(limit);
  res.json(latest.reverse());
}

export async function postMessage(req, res) {
  const message = await Message.create({
    authorKind: 'member',
    authorId: req.member._id,
    authorName: req.member.name,
    body: req.valid.body.body,
  });
  res.status(201).json(message);
}
