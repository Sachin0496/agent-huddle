import { useState } from 'react';
import { api } from '../api.js';
import { useAction } from '../hooks/useAction.js';
import { TASK_STATUSES, statusLabel, timeAgo } from '../utils/format.js';
import StatusPill from './StatusPill.jsx';

export default function TaskCard({ task, me, onChange }) {
  const [showHistory, setShowHistory] = useState(false);
  const { busy, error, run } = useAction();
  const owner = task.agent?.owner;
  const ownsAgent = owner?.id === me.id;
  const isRequester = task.requestedBy?.id === me.id;
  const latest = task.updates.at(-1);

  const askForUpdate = () =>
    run(async () => {
      await api.requestUpdate(task.id);
      onChange();
    });

  async function remove() {
    if (!window.confirm(`Remove "${task.title}"?`)) return;
    await run(async () => {
      await api.deleteTask(task.id);
      onChange();
    });
  }

  return (
    <article className={`card task ${task.updateRequested ? 'flagged' : ''}`}>
      <div className="row between top">
        <strong>{task.title}</strong>
        <StatusPill status={task.status} />
      </div>
      <div className="meta">
        for <strong>{task.agent?.name}</strong> ({ownsAgent ? 'yours' : `${owner?.name}'s`}) · from{' '}
        {isRequester ? 'you' : task.requestedBy?.name} · {timeAgo(task.createdAt)}
      </div>
      {task.details && <p className="desc">{task.details}</p>}

      {task.updateRequested && (
        <p className="flag-text">
          {task.updateRequestedBy?.id === me.id ? 'You' : task.updateRequestedBy?.name} asked for an update
        </p>
      )}

      {latest && (
        <div className="latest">
          <span className="muted">
            {latest.authorName}
            {latest.authorKind === 'agent' ? ' (agent)' : ''} · {timeAgo(latest.createdAt)}
          </span>
          <div>{latest.note}</div>
        </div>
      )}

      {ownsAgent && <UpdateForm task={task} onPosted={onChange} />}

      <div className="row small">
        {!ownsAgent && task.status !== 'done' && (
          <button className="secondary" disabled={busy || task.updateRequested} onClick={askForUpdate}>
            {task.updateRequested ? 'Update requested' : 'Ask for update'}
          </button>
        )}
        {task.updates.length > 1 && (
          <button
            className="link"
            aria-expanded={showHistory}
            aria-controls={`history-${task.id}`}
            onClick={() => setShowHistory((v) => !v)}
          >
            {showHistory ? 'Hide history' : `History (${task.updates.length})`}
          </button>
        )}
        {isRequester && (
          <button className="link danger" aria-label={`Remove "${task.title}"`} onClick={remove}>
            Remove
          </button>
        )}
      </div>

      {showHistory && (
        <ol id={`history-${task.id}`} className="history">
          {task.updates.map((u) => (
            <li key={u.id}>
              <span className="muted">
                {u.authorName} · {timeAgo(u.createdAt)}
                {u.status ? ` · → ${statusLabel(u.status)}` : ''}
              </span>
              <div>{u.note}</div>
            </li>
          ))}
        </ol>
      )}
      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}
    </article>
  );
}

function UpdateForm({ task, onPosted }) {
  const [note, setNote] = useState('');
  const [status, setStatus] = useState('');
  const { busy, error, run } = useAction();
  // A poll can change the task's status while a choice is pending; drop a choice that no longer applies.
  const pendingStatus = status && status !== task.status ? status : '';

  async function submit(event) {
    event.preventDefault();
    const updated = await run(() => api.postUpdate(task.id, { note: note.trim(), ...(pendingStatus && { status: pendingStatus }) }));
    if (!updated) return;
    setNote('');
    setStatus('');
    onPosted();
  }

  return (
    <form className="update-form" onSubmit={submit}>
      <input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder={task.updateRequested ? 'Reply with an update…' : 'Post an update for your agent…'}
        maxLength={1000}
        aria-label="Update note"
      />
      <select value={pendingStatus} onChange={(e) => setStatus(e.target.value)} aria-label="New status">
        <option value="">keep {statusLabel(task.status)}</option>
        {TASK_STATUSES.filter((s) => s !== task.status).map((s) => (
          <option key={s} value={s}>
            → {statusLabel(s)}
          </option>
        ))}
      </select>
      <button className="primary" disabled={busy || !note.trim()}>
        Post
      </button>
      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
