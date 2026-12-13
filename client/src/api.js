// Thin fetch wrapper: adds the member header, parses JSON, turns API errors into exceptions.
let memberId = null;

export function setMemberId(id) {
  memberId = id;
}

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function request(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(memberId && { 'x-member-id': memberId }),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Cannot reach the server. Is the API running?', 0);
  }
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    const details = data?.error?.details;
    const detailText = details?.map((d) => `${d.field} ${d.message}`).join(', ');
    const message = data?.error?.message || `Request failed (${res.status})`;
    throw new ApiError(detailText ? `${message}: ${detailText}` : message, res.status, details);
  }
  return data;
}

export const api = {
  join: (name) => request('/members', { method: 'POST', body: { name } }),
  getMember: (id) => request(`/members/${id}`),
  members: () => request('/members'),

  agents: () => request('/agents'),
  createAgent: (body) => request('/agents', { method: 'POST', body }),
  updateAgent: (id, body) => request(`/agents/${id}`, { method: 'PATCH', body }),
  agentKey: (id) => request(`/agents/${id}/key`),
  deleteAgent: (id) => request(`/agents/${id}`, { method: 'DELETE' }),

  tasks: () => request('/tasks'),
  createTask: (body) => request('/tasks', { method: 'POST', body }),
  postUpdate: (id, body) => request(`/tasks/${id}/updates`, { method: 'POST', body }),
  requestUpdate: (id) => request(`/tasks/${id}/request-update`, { method: 'POST' }),
  deleteTask: (id) => request(`/tasks/${id}`, { method: 'DELETE' }),

  messages: () => request('/messages?limit=150'),
  sendMessage: (body) => request('/messages', { method: 'POST', body: { body } }),
};
