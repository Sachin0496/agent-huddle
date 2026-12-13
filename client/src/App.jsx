import { useCallback, useEffect, useState } from 'react';
import { api, setMemberId } from './api.js';
import { usePolling } from './hooks/usePolling.js';
import JoinScreen from './components/JoinScreen.jsx';
import AgentsPanel from './components/AgentsPanel.jsx';
import ChatPanel from './components/ChatPanel.jsx';
import TasksPanel from './components/TasksPanel.jsx';

const STORAGE_KEY = 'agent-huddle:member';

function loadStoredMember() {
  try {
    const member = JSON.parse(localStorage.getItem(STORAGE_KEY));
    setMemberId(member?.id ?? null);
    return member;
  } catch {
    return null;
  }
}

export default function App() {
  const [me, setMe] = useState(loadStoredMember);

  function signIn(member) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ id: member.id, name: member.name }));
    setMemberId(member.id);
    setMe({ id: member.id, name: member.name });
  }

  function signOut() {
    localStorage.removeItem(STORAGE_KEY);
    setMemberId(null);
    setMe(null);
  }

  // If the database was reset, the stored teammate no longer exists.
  useEffect(() => {
    if (!me) return;
    api.getMember(me.id).catch((err) => {
      if (err.status === 404 || err.status === 400) signOut();
    });
    // Only check once, on first load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!me) return <JoinScreen onJoined={signIn} />;
  return <Room me={me} onSignOut={signOut} />;
}

function Room({ me, onSignOut }) {
  const [data, setData] = useState({ agents: [], tasks: [], messages: [] });
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    try {
      const [agents, tasks, messages] = await Promise.all([api.agents(), api.tasks(), api.messages()]);
      setData({ agents, tasks, messages });
      setLoaded(true);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, []);

  // Simple polling keeps everyone's view in sync without websockets.
  usePolling(refresh, 3000);

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <strong>Agent Huddle</strong>
          <span className="muted">team room</span>
        </div>
        <div className="whoami">
          <span>
            You are <strong>{me.name}</strong>
          </span>
          <button className="link" onClick={onSignOut}>
            Switch person
          </button>
        </div>
      </header>

      {error && <div className="banner error">{error}</div>}
      {!loaded && !error && <div className="banner">Loading the room…</div>}

      {loaded && (
        <main className="layout">
          <AgentsPanel agents={data.agents} me={me} onChange={refresh} />
          <ChatPanel messages={data.messages} me={me} onSent={refresh} />
          <TasksPanel tasks={data.tasks} agents={data.agents} me={me} onChange={refresh} />
        </main>
      )}
    </div>
  );
}
