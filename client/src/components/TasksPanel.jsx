import { useState } from 'react';
import { api } from '../api.js';
import { useAction } from '../hooks/useAction.js';
import { TASK_STATUSES, statusLabel } from '../utils/format.js';
import TaskCard from './TaskCard.jsx';

const VIEWS = [
  { id: 'all', label: 'All' },
  { id: 'mine', label: 'On my agents' },
  { id: 'asked', label: 'I assigned' },
  { id: 'waiting', label: 'Update asked' },
];

function inView(task, view, me) {
  if (view === 'mine') return task.agent?.owner.id === me.id;
  if (view === 'asked') return task.requestedBy.id === me.id;
  if (view === 'waiting') return task.updateRequested;
  return true;
}

export default function TasksPanel({ tasks, agents, me, onChange }) {
  const [view, setView] = useState('all');
  const [status, setStatus] = useState('');
  const visible = tasks.filter((t) => inView(t, view, me) && (!status || t.status === status));

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Work</h2>
        <span className="muted">{tasks.filter((t) => t.status !== 'done').length} open</span>
      </div>
      <div className="panel-body">
        <AssignTaskForm agents={agents} me={me} onCreated={onChange} />
        <div className="filters">
          <div className="tabs" role="tablist">
            {VIEWS.map((v) => (
              <button
                key={v.id}
                role="tab"
                aria-selected={view === v.id}
                className={view === v.id ? 'tab active' : 'tab'}
                onClick={() => setView(v.id)}
              >
                {v.label}
              </button>
            ))}
          </div>
          <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
            <option value="">any status</option>
            {TASK_STATUSES.map((s) => (
              <option key={s} value={s}>
                {statusLabel(s)}
              </option>
            ))}
          </select>
        </div>
        {visible.length === 0 && <p className="empty">No tasks here.</p>}
        {visible.map((task) => (
          <TaskCard key={task.id} task={task} me={me} onChange={onChange} />
        ))}
      </div>
    </section>
  );
}

function AssignTaskForm({ agents, me, onCreated }) {
  const [agentId, setAgentId] = useState('');
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const { busy, error, run } = useAction();

  const owners = [...new Map(agents.map((a) => [a.owner.id, a.owner])).values()];

  async function submit(event) {
    event.preventDefault();
    const task = await run(() => api.createTask({ agentId, title: title.trim(), details: details.trim() }));
    if (!task) return;
    setTitle('');
    setDetails('');
    onCreated();
  }

  if (agents.length === 0) {
    return <p className="empty">Add an agent (yours or a teammate's) to start assigning work.</p>;
  }

  return (
    <form className="stack form-box" onSubmit={submit}>
      <strong>Assign work to an agent</strong>
      <select value={agentId} onChange={(e) => setAgentId(e.target.value)} aria-label="Agent">
        <option value="">Choose an agent…</option>
        {owners.map((owner) => (
          <optgroup key={owner.id} label={owner.id === me.id ? 'Your agents' : `${owner.name}'s agents`}>
            {agents
              .filter((a) => a.owner.id === owner.id)
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.status})
                </option>
              ))}
          </optgroup>
        ))}
      </select>
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What needs doing?" maxLength={120} />
      <textarea
        value={details}
        onChange={(e) => setDetails(e.target.value)}
        placeholder="Details, links, acceptance criteria (optional)"
        rows={2}
        maxLength={2000}
      />
      {error && <p className="error-text">{error}</p>}
      <button className="primary" disabled={busy || !agentId || title.trim().length < 3}>
        Assign
      </button>
    </form>
  );
}
