// Shared populate options, so every task response has the same shape.
export const taskPopulate = [
  { path: 'agent', select: 'name status owner', populate: { path: 'owner', select: 'name' } },
  { path: 'requestedBy', select: 'name' },
  { path: 'updateRequestedBy', select: 'name' },
];

export const agentPopulate = { path: 'owner', select: 'name' };
