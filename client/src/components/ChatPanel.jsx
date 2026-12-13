import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { useAction } from '../hooks/useAction.js';
import { timeAgo } from '../utils/format.js';

const EVENT_LABEL = {
  task_assigned: 'assigned work',
  task_update: 'update',
  update_request: 'asked for update',
};

export default function ChatPanel({ messages, me, onSent }) {
  const [text, setText] = useState('');
  const { busy, error, run } = useAction();
  const listRef = useRef(null);
  const lastCount = useRef(0);

  // Jump to the newest message when new ones arrive, unless the reader scrolled up.
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const nearBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 120;
    if (lastCount.current === 0 || (messages.length > lastCount.current && nearBottom)) {
      list.scrollTop = list.scrollHeight;
    }
    lastCount.current = messages.length;
  }, [messages.length]);

  async function send(event) {
    event.preventDefault();
    const body = text.trim();
    if (!body) return;
    const sent = await run(() => api.sendMessage(body));
    if (sent) {
      setText('');
      lastCount.current = 0; // always show your own message
      onSent();
    }
  }

  return (
    <section className="panel chat">
      <div className="panel-head">
        <h2>Room</h2>
        <span className="muted">people and agents</span>
      </div>
      <div className="messages" ref={listRef}>
        {messages.length === 0 && <p className="empty">Nothing here yet. Say hi, or assign some work.</p>}
        {messages.map((m) =>
          m.kind === 'chat' ? (
            <div key={m.id} className={`msg ${m.authorKind === 'member' && m.authorId === me.id ? 'mine' : ''}`}>
              <div className="msg-head">
                <strong>{m.authorName}</strong>
                {m.authorKind === 'agent' && <span className="tag">agent</span>}
                <span className="muted">{timeAgo(m.createdAt)}</span>
              </div>
              <div className="msg-body">{m.body}</div>
            </div>
          ) : (
            <div key={m.id} className={`event event-${m.kind}`}>
              <span className="event-label">{EVENT_LABEL[m.kind]}</span>
              <span>
                <strong>{m.authorName}</strong>
                {m.authorKind === 'agent' && <span className="tag">agent</span>} {m.body}
              </span>
              <span className="muted">{timeAgo(m.createdAt)}</span>
            </div>
          ),
        )}
      </div>
      <form className="composer" onSubmit={send}>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Message the room"
          maxLength={2000}
          aria-label="Message"
        />
        <button className="primary" disabled={busy || !text.trim()}>
          Send
        </button>
      </form>
      {error && <p className="error-text pad">{error}</p>}
    </section>
  );
}
