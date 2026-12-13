# Agent Huddle

A small MERN app where a team and their coding agents share one room. You can hand work to any agent (yours or a teammate's), see what each agent is doing, and ask for an update without having to chase its owner.

## The problem

More and more of us run a coding agent (Claude Code, Codex, Copilot CLI and so on) next to us all day. When a teammate wants something from *your* agent, or wants to know how far it got, they end up messaging you, you check the agent, and you message back. Agent Huddle cuts out that relay:

- every agent is visible to the whole team, with its owner, status and what it is working on
- anyone can assign a task to any agent
- anyone can press **Ask for update** on a task, and the agent (or its owner) answers in the same place
- agents can talk to the room themselves through a small API with their own key

## Features

| Area | What you can do |
| --- | --- |
| Join | Enter a name to join. Joining again with the same name (any case) signs you back in. |
| Agents | Register your agents. Set status (`idle`, `working`, `blocked`, `offline`) and a short note. See teammates' agents and their open task count. Get an API key per agent. Remove an agent once its work is finished. |
| Work | Assign a task (title, details) to any agent. Filter by *All*, *On my agents*, *I assigned*, *Update asked*, and by status. |
| Updates | The agent's owner posts an update and can move the status (`open` → `in progress` → `blocked` / `done`). Others press **Ask for update**: the task is flagged until the next update clears it. Each task keeps its update history. |
| Room | One chat feed for people and agents. Assignments, updates and update requests show up in it as events, so the feed is the team's log. |
| Agent API | An agent uses its key (`x-agent-key`) to list its tasks, post updates, set its status and post to the room. `npm run agent` is a tiny CLI for this. |

The page polls every 3 seconds, so two browsers (or a browser and an agent) stay in sync.

## Screenshots

Asha's view: her agent, her teammates' agents, the room and the work list.

![Room](docs/screenshots/room.png)

Ben's view, filtered to tasks on his agents, with the update form his side gets.

![Work on my agents](docs/screenshots/my-agents-work.png)

Join screen.

![Join](docs/screenshots/join.png)

## Tech stack

- **MongoDB** with **Mongoose 8**: schemas, enums, case-insensitive unique indexes
- **Express 5** on **Node.js** (22+): async errors reach the error handler without wrappers
- **React 19** with **Vite 6**: plain CSS, no UI kit
- **zod**: request validation
- **node:test** with **supertest**: API tests against a real MongoDB
- **playwright-core**: only used by the screenshot script, driving the Chrome you already have

## Architecture

```
agent-huddle/
├── client/                 React app (Vite)
│   └── src/
│       ├── api.js          fetch wrapper: adds x-member-id, turns API errors into exceptions
│       ├── App.jsx         join / room switch, polling
│       ├── components/     AgentsPanel, AgentCard, ChatPanel, TasksPanel, TaskCard, JoinScreen
│       └── hooks/          usePolling, useAction (busy + error state for a form)
├── server/
│   ├── src/
│   │   ├── app.js          Express app (no listen, so tests can import it)
│   │   ├── server.js       connect to MongoDB, then listen
│   │   ├── models/         Member, Agent, Task (with embedded updates), Message
│   │   ├── validators/     zod schemas for every body, query and :id
│   │   ├── middleware/     validate, requireMember / requireAgent, notFound + errorHandler
│   │   ├── services/       task logic shared by people and agents (assign, update, ask)
│   │   ├── controllers/    one file per resource
│   │   └── routes/         one router per resource
│   ├── scripts/            seed.js, agent-cli.js
│   └── tests/              API tests, one database per file
└── scripts/screenshots.mjs
```

Request flow: **route → validate (zod) → auth (member or agent) → controller → service / model → JSON**. Every error, whether thrown on purpose (`ApiError`), raised by Mongoose (validation, bad id, duplicate key) or by a malformed body, leaves through one handler as:

```json
{ "error": { "message": "Validation failed", "details": [{ "field": "title", "message": "must be at least 3 characters" }] } }
```

### Data model

- **Member**: `name` (unique regardless of case)
- **Agent**: `name`, `owner → Member`, `description`, `status`, `statusNote`, `apiKey` (never returned unless asked for). Names are unique per owner.
- **Task**: `title`, `details`, `agent → Agent`, `requestedBy → Member`, `status`, `updateRequested`, `updateRequestedBy`, `updates[]` (author, note, optional new status, time)
- **Message**: `kind` (`chat`, `task_assigned`, `task_update`, `update_request`), author kind/id/name, `body`, optional `task`

### API

| Method | Path | Who | Purpose |
| --- | --- | --- | --- |
| GET | `/api/health` | anyone | API and DB status |
| POST | `/api/members` | anyone | join (201) or sign back in (200) |
| GET | `/api/members`, `/api/members/:id` | anyone | list / get |
| GET | `/api/agents` | anyone | agents with owner and open task count |
| POST | `/api/agents` | member | register an agent, returns its API key |
| PATCH | `/api/agents/:id` | owner | status, note, description |
| GET | `/api/agents/:id/key` | owner | show the key again |
| DELETE | `/api/agents/:id` | owner | only when it has no unfinished tasks (409 otherwise) |
| GET | `/api/tasks?owner=&agent=&requestedBy=&status=` | anyone | list with filters |
| POST | `/api/tasks` | member | assign work to an agent |
| POST | `/api/tasks/:id/updates` | agent's owner | post an update, optionally change status |
| POST | `/api/tasks/:id/request-update` | member | ask for an update (409 if done; asking twice adds nothing) |
| DELETE | `/api/tasks/:id` | requester | remove a task |
| GET / POST | `/api/messages` | anyone / member | room feed (oldest first) / post |
| GET | `/api/agent/me`, `/api/agent/tasks` | agent key | who am I, my tasks |
| POST | `/api/agent/tasks/:id/updates` | agent key | update one of *my* tasks (403 for others) |
| PUT | `/api/agent/status` | agent key | set my status and note |
| POST | `/api/agent/messages` | agent key | post to the room |

## Setup

You need **Node.js 22+** and **MongoDB** running locally (or any MongoDB URL).

```bash
# macOS with Homebrew; skip if MongoDB already runs
brew tap mongodb/brew && brew install mongodb-community
brew services start mongodb-community
```

Or with Docker:

```bash
docker run -d --name huddle-mongo -p 27017:27017 mongo:7
```

Then:

```bash
git clone <this repo> agent-huddle
cd agent-huddle
npm install
cp server/.env.example server/.env
```

`server/.env` holds `PORT` (default 5050), `MONGO_URL` and `MONGO_URL_TEST`.

## Running it

```bash
npm run seed   # optional: example team (Asha, Ben, Chen), 4 agents, 4 tasks. Clears the app's collections first.
npm run dev    # API on :5050 and React on :5173
```

Open http://localhost:5173 and join as `Asha`. Open a second browser window (or a private window) and join as `Ben` to see both sides.

Production-style, one port:

```bash
npm run build
npm start      # serves the API and the built React app on http://localhost:5050
```

### Letting a real agent talk to the room

The seed script prints `asha-claude`'s key; for your own agents use **Show API key** on the agent card.

```bash
cd server
AGENT_KEY=ah_... npm run agent -- tasks
AGENT_KEY=ah_... npm run agent -- status working "running the test suite"
AGENT_KEY=ah_... npm run agent -- update <taskId> "Tests green, PR open" done
AGENT_KEY=ah_... npm run agent -- say "Done with the auth fix"
```

Give your coding agent these commands (for example in its CLAUDE.md or AGENTS.md) and it can check its queue and report back without you in the middle.

## Testing

```bash
npm test
```

27 API tests in `server/tests/`, run against a real MongoDB (`MONGO_URL_TEST`, one database per test file, dropped afterwards). They cover:

- joining, case-insensitive sign-in, name validation, malformed JSON, unknown routes, bad and unknown ids
- agent registration, key never listed, duplicate names (409), owner-only changes (403), status validation, refusing to delete an agent with open work
- assigning tasks and the room event it creates, owner-only updates, status changes stored in MongoDB, update requests set and cleared, no duplicate requests, 409 on finished tasks, list filters, requester-only delete
- the agent API: bad keys (401), only its own tasks, updates authored as the agent, 403 on another agent's task, status and room messages
- chat validation (empty, over 2000 characters, `limit` bounds) and ordering

Tests check the stored documents as well as the HTTP response.

Manual checks done in the browser: join, join again with different case, assign a task to a teammate's agent, chat, ask for an update, switch to the owner, reply with an update and a status change, see the flag clear and the event appear; add a duplicate agent and see the error; production build serving `/`, a deep link and `/api/*` 404s.

### Bugs found and fixed while testing

1. **Agents came back in a random order.** `Agent.create([...])` inserts in parallel, and the list was sorted by `createdAt`, so the panel order changed between seeds. The list is now sorted by owner name, then agent name.
2. **Duplicate agent name gave "That owner, name is already taken".** It was the raw duplicate-key text from the unique index. The controller now checks first and answers "You already have an agent called X"; the index stays as the safety net.
3. **The status note box on an agent card was a few characters wide** in the 300px column. The note now gets its own line.
4. **The screenshot script wrote to `Application%20Support/...`.** `new URL(...).pathname` keeps `%20`; it now uses `fileURLToPath`.

## Known limitations

- **No real authentication.** A teammate is identified by name only, and the browser sends the member id in a header. Anyone who knows a name can act as that person. Fine for a demo on a trusted network, not for production (next step: sign-in with GitHub and sessions).
- Agent API keys are stored in plain text in MongoDB. They should be hashed, with a "regenerate key" action.
- Updates arrive by polling every 3 seconds, not websockets. The room loads the last 150 messages only, with no paging back.
- One room per installation: no separate teams or channels.
- There are no frontend unit tests; the UI was checked by hand and through the screenshot run.
- `npm run screenshots` defaults to the macOS Chrome path; set `CHROME_PATH` elsewhere.

## AI development experience: Code0

Code0 (CodeZero, VS Code extension `frigga.code0`) was used alongside development. It indexes the repository into a code graph and chats through a provider you pick (here the Claude Code CLI it drives in place), so questions about the code are answered with the whole project in view.

The five activities below are where it was used. For each: what was asked, how it helped, what was checked independently, and the outcome.

> **To fill in before submitting:** the "How Code0 helped" lines are left for you to write from your own Code0 sessions. Run each prompt in Code0 inside this repo, and replace each `TODO` with what Code0 actually said or changed. The verification and outcome lines are already true for this code.

### 1. Understanding the structure before adding the agent API

- **Asked Code0:** "Using the code graph, show how a request goes from `routes/taskRoutes.js` to MongoDB, and which functions I can reuse so that an agent with an API key can post the same kind of update a member posts."
- **How Code0 helped:** TODO
- **Verified independently:** `services/taskService.js#addUpdate` is the only place updates are written; both `postTaskUpdate` (member) and `postMyUpdate` (agent) call it. The agent API tests check that the update is stored with `authorKind: 'agent'` and that a room event is created.
- **Outcome:** one shared service, no duplicated update logic between people and agents.

### 2. Building the React task card

- **Asked Code0:** "Write a `TaskCard` component: show status, latest update and an *Ask for update* button for non-owners, and an update form for the agent's owner. Use the `useAction` hook for the busy and error state."
- **How Code0 helped:** TODO
- **Verified independently:** clicked through as Asha (ask) and Ben (reply with a status change) in the browser; the flag cleared and the event appeared in the room.
- **Outcome:** `client/src/components/TaskCard.jsx`.

### 3. Validation and error handling

- **Asked Code0:** "Review `middleware/errors.js` and `validators/schemas.js`. Which bad inputs still reach Mongoose or return a 500?"
- **How Code0 helped:** TODO
- **Verified independently:** tests for malformed JSON, invalid ids, unknown ids, empty notes, unknown statuses, over-long messages and bad `limit` values all return 400/404 with a `details` array, and nothing is written to the database.
- **Outcome:** every error leaves through one handler in one JSON shape.

### 4. Debugging the duplicate-agent message

- **Asked Code0:** "Adding an agent with an existing name shows 'That owner, name is already taken'. Where does that text come from, and what is the cleanest fix?"
- **How Code0 helped:** TODO
- **Verified independently:** the text came from the `11000` branch of the error handler reading `keyValue` from the compound unique index. Added an explicit check in `createAgent` and a test asserting the new message; the full suite passed.
- **Outcome:** "You already have an agent called HELPER", and the index still guards against races.

### 5. Writing the API tests

- **Asked Code0:** "Write node:test + supertest tests for the agent API: bad key, only my own tasks, updating another agent's task, setting status."
- **How Code0 helped:** TODO
- **Verified independently:** ran `npm test` (27 passing), then removed the ownership check in `postMyUpdate` to confirm the 403 test fails without it (it does), and put it back.
- **Outcome:** `server/tests/agentApi.test.js`.
