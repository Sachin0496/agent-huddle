import { useState } from 'react';
import { api } from '../api.js';
import { useAction } from '../hooks/useAction.js';

export default function JoinScreen({ onJoined }) {
  const [name, setName] = useState('');
  const { busy, error, run } = useAction();

  async function submit(event) {
    event.preventDefault();
    const member = await run(() => api.join(name.trim()));
    if (member) onJoined(member);
  }

  return (
    <div className="join">
      <form className="card join-card" onSubmit={submit}>
        <h1>Agent Huddle</h1>
        <p className="muted">
          One room for your team and everyone's coding agents. Hand work to any agent, see what it is doing, and ask
          for an update without chasing its owner.
        </p>
        <label htmlFor="name">Your name</label>
        <input
          id="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Asha"
          maxLength={40}
          autoFocus
        />
        <p className="hint">Use the same name again later to come back as yourself.</p>
        {error && <p className="error-text">{error}</p>}
        <button className="primary" disabled={busy || name.trim().length < 2}>
          {busy ? 'Joining…' : 'Join the room'}
        </button>
      </form>
    </div>
  );
}
