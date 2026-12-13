#!/usr/bin/env node
// A tiny client an agent (Claude Code, Codex, a script) can call to talk to the room.
//
//   AGENT_KEY=ah_... npm run agent -- tasks
//   AGENT_KEY=ah_... npm run agent -- update <taskId> "note" [open|in_progress|blocked|done]
//   AGENT_KEY=ah_... npm run agent -- status <idle|working|blocked|offline> ["note"]
//   AGENT_KEY=ah_... npm run agent -- say "message for the room"
const base = (process.env.HUDDLE_URL || 'http://localhost:5050').replace(/\/$/, '');
const key = process.env.AGENT_KEY;
const [command, ...args] = process.argv.slice(2);

async function call(method, path, body) {
  const res = await fetch(`${base}/api/agent${path}`, {
    method,
    headers: { 'x-agent-key': key, ...(body && { 'Content-Type': 'application/json' }) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const details = data?.error?.details?.map((d) => `  ${d.field}: ${d.message}`).join('\n');
    throw new Error(`${res.status} ${data?.error?.message || res.statusText}${details ? `\n${details}` : ''}`);
  }
  return data;
}

const commands = {
  async tasks() {
    const tasks = await call('GET', '/tasks');
    if (!tasks.length) return console.log('No tasks assigned to this agent.');
    for (const t of tasks) {
      const flag = t.updateRequested ? '  <- update requested' : '';
      console.log(`${t.id}  [${t.status}]  ${t.title}  (from ${t.requestedBy.name})${flag}`);
    }
  },
  async update(taskId, note, status) {
    const task = await call('POST', `/tasks/${taskId}/updates`, { note, ...(status && { status }) });
    console.log(`Posted. "${task.title}" is now ${task.status}.`);
  },
  async status(status, note = '') {
    const agent = await call('PUT', '/status', { status, statusNote: note });
    console.log(`${agent.name} is now ${agent.status}${agent.statusNote ? ` (${agent.statusNote})` : ''}.`);
  },
  async say(body) {
    await call('POST', '/messages', { body });
    console.log('Sent.');
  },
};

if (!key || !commands[command]) {
  console.error('Usage: AGENT_KEY=<key> npm run agent -- <tasks | update <taskId> "note" [status] | status <status> ["note"] | say "text">');
  process.exit(1);
}

commands[command](...args).catch((err) => {
  console.error(err.message);
  process.exit(1);
});
