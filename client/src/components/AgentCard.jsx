import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAction } from '../hooks/useAction.js';
import { AGENT_STATUSES } from '../utils/format.js';
import StatusPill from './StatusPill.jsx';

export default function AgentCard({ agent, isMine = false, onChange }) {
  return (
    <article className="card agent">
      <div className="row between">
        <strong className="agent-name">{agent.name}</strong>
        <StatusPill status={agent.status} />
      </div>
      <div className="meta">
        {isMine ? 'your agent' : `${agent.owner.name}'s agent`} · {agent.openTasks} open task
        {agent.openTasks === 1 ? '' : 's'}
      </div>
      {agent.description && <p className="desc">{agent.description}</p>}
      {agent.statusNote && <p className="status-note">“{agent.statusNote}”</p>}
      {isMine && <OwnerControls agent={agent} onChange={onChange} />}
    </article>
  );
}

function OwnerControls({ agent, onChange }) {
  const [note, setNote] = useState(agent.statusNote);
  const [key, setKey] = useState('');
  const { busy, error, run } = useAction();

  // The agent can change its own note through the API; follow it.
  useEffect(() => setNote(agent.statusNote), [agent.statusNote]);

  const save = (body) =>
    run(async () => {
      await api.updateAgent(agent.id, body);
      onChange();
    });

  async function toggleKey() {
    if (key) return setKey('');
    const res = await run(() => api.agentKey(agent.id));
    if (res) setKey(res.apiKey);
  }

  async function remove() {
    if (!window.confirm(`Remove ${agent.name}? Its finished tasks are removed too.`)) return;
    await run(async () => {
      await api.deleteAgent(agent.id);
      onChange();
    });
  }

  return (
    <div className="owner-controls">
      <div className="row">
        <select
          value={agent.status}
          onChange={(e) => save({ status: e.target.value })}
          disabled={busy}
          aria-label="Agent status"
        >
          {AGENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="What is it doing?"
          maxLength={140}
          aria-label="Status note"
        />
        <button className="secondary" disabled={busy || note === agent.statusNote} onClick={() => save({ statusNote: note })}>
          Save
        </button>
      </div>
      <div className="row small">
        <button className="link" onClick={toggleKey}>
          {key ? 'Hide key' : 'Show API key'}
        </button>
        <button className="link danger" onClick={remove}>
          Remove
        </button>
      </div>
      {key && <code className="key">{key}</code>}
      {error && <p className="error-text">{error}</p>}
    </div>
  );
}
