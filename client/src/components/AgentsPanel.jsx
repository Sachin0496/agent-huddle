import { useState } from 'react';
import { api } from '../api.js';
import { useAction } from '../hooks/useAction.js';
import AgentCard from './AgentCard.jsx';

export default function AgentsPanel({ agents, me, onChange }) {
  const mine = agents.filter((a) => a.owner.id === me.id);
  const others = agents.filter((a) => a.owner.id !== me.id);

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Agents</h2>
        <span className="muted">{agents.length} on the team</span>
      </div>
      <div className="panel-body">
        <h3>Yours</h3>
        {mine.length === 0 && <p className="empty">You have not added an agent yet.</p>}
        {mine.map((agent) => (
          <AgentCard key={agent.id} agent={agent} isMine onChange={onChange} />
        ))}
        <AddAgentForm onCreated={onChange} />

        <h3>Teammates'</h3>
        {others.length === 0 && <p className="empty">No teammate agents yet.</p>}
        {others.map((agent) => (
          <AgentCard key={agent.id} agent={agent} onChange={onChange} />
        ))}
      </div>
    </section>
  );
}

function AddAgentForm({ onCreated }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [created, setCreated] = useState(null);
  const { busy, error, run } = useAction();

  async function submit(event) {
    event.preventDefault();
    const agent = await run(() => api.createAgent({ name: name.trim(), description: description.trim() }));
    if (!agent) return;
    setCreated(agent);
    setName('');
    setDescription('');
    setOpen(false);
    onCreated();
  }

  if (created) {
    return (
      <div className="notice">
        <p>
          <strong>{created.name}</strong> is registered. Give it this key so it can read its tasks and post updates:
        </p>
        <code className="key">{created.apiKey}</code>
        <button className="link" onClick={() => setCreated(null)}>
          Done
        </button>
      </div>
    );
  }

  if (!open) {
    return (
      <button className="secondary full" onClick={() => setOpen(true)}>
        + Add an agent
      </button>
    );
  }

  return (
    <form className="stack form-box" onSubmit={submit}>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Agent name, e.g. asha-claude" maxLength={40} />
      <input
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="What it works on (optional)"
        maxLength={200}
      />
      {error && <p className="error-text">{error}</p>}
      <div className="row">
        <button className="primary" disabled={busy || name.trim().length < 2}>
          Add agent
        </button>
        <button type="button" className="link" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}
