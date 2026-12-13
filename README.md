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

31 API tests in `server/tests/`, run against a real MongoDB (`MONGO_URL_TEST`, one database per test file, dropped afterwards). They cover:

- joining, case-insensitive sign-in, name validation, malformed JSON, unknown routes, bad and unknown ids
- agent registration, key never listed, duplicate names (409, including two adds that race past the check), owner-only changes (403), status validation, refusing to delete an agent with open work
- assigning tasks and the room event it creates, owner-only updates, status changes stored in MongoDB, update requests set and cleared, no duplicate requests, 409 on finished tasks, list filters, requester-only delete
- the agent API: bad keys (401), an agent key on a member route or as a Bearer token (401), only its own tasks, updates authored as the agent, 403 on another agent's task, 404/400 for unknown and malformed task ids, replying clears a pending update request, extra fields like `owner` and `apiKey` ignored when setting status, status and room messages
- chat validation (empty, over 2000 characters, `limit` bounds) and ordering

Tests check the stored documents as well as the HTTP response.

Manual checks done in the browser: join, join again with different case, assign a task to a teammate's agent, chat, ask for an update, switch to the owner, reply with an update and a status change, see the flag clear and the event appear; add a duplicate agent and see the error; production build serving `/`, a deep link and `/api/*` 404s.

### Bugs found and fixed while testing

1. **Agents came back in a random order.** `Agent.create([...])` inserts in parallel, and the list was sorted by `createdAt`, so the panel order changed between seeds. The list is now sorted by owner name, then agent name.
2. **Duplicate agent name gave "That owner, name is already taken".** The first version of the error handler built that text from the duplicate-key error's `keyValue` (the compound `{owner, name}` index). The controller now checks first and answers "You already have an agent called X", and the handler's generic `11000` text is "That already exists".
3. **The status note box on an agent card was a few characters wide** in the 300px column. The note now gets its own line.
4. **The screenshot script wrote to `Application%20Support/...`.** `new URL(...).pathname` keeps `%20`; it now uses `fileURLToPath`.
5. **Two requests at once could get the generic message** (found by the Code0 review). The duplicate checks in `createAgent` and `joinRoom` run before the insert, so two requests could both pass. The unique index stopped the duplicate, but the loser got "That already exists" (or a 409 instead of being signed in). Both now catch the duplicate-key error: a second agent add gets "You already have an agent called X", and a second join signs in as the member the first one created.

## Known limitations

- **No real authentication.** A teammate is identified by name only, and the browser sends the member id in a header. Anyone who knows a name can act as that person. Fine for a demo on a trusted network, not for production (next step: sign-in with GitHub and sessions).
- Agent API keys are stored in plain text in MongoDB. They should be hashed, with a "regenerate key" action.
- Updates arrive by polling every 3 seconds, not websockets. The room loads the last 150 messages only, with no paging back.
- One room per installation: no separate teams or channels.
- There are no frontend unit tests; the UI was checked by hand and through the screenshot run.
- An owner (or their agent) can still post an update on a task marked done. That is on purpose, so a task can be reopened, but there is no separate "reopen" action.
- `npm run screenshots` defaults to the macOS Chrome path; set `CHROME_PATH` elsewhere.

## AI development experience: Code0

Code0 (CodeZero, VS Code extension `frigga.code0`) was used as a reviewer once the app worked. It runs an AI agent inside VS Code with tools for reading and searching the open project. I sent it one prompt with five parts, one per activity below, and asked for file paths and function names for every claim so each one could be checked. It reported that its code index had no entry for this repository, so it read the files in the checkout directly. It was asked not to edit anything; the changes below were made afterwards and tested.

The prompt asked it to: (1) trace a request from `routes/taskRoutes.js` to MongoDB and say what an agent could reuse, (2) review `TaskCard.jsx`, (3) find bad inputs that could still reach Mongoose or return a 500, (4) explain the old "That owner, name is already taken" message and judge the fix, and (5) list missing agent API tests.

### 1. Understanding the code: one request from route to MongoDB

- **How Code0 helped:** traced `POST /api/tasks/:id/updates` step by step: `requireMember`, then `validate` with `idParam` and `taskUpdateBody`, then `postTaskUpdate`, `findTaskOr404` with the populate chain, the owner check in the controller, and `addUpdate`, which saves the task and creates the `task_update` message. It confirmed the agent API already reuses `addUpdate` and `findTaskOr404`. It also pointed out two gaps: the ownership check sits in each controller rather than the service, and `addUpdate` does not refuse a task that is done while `requestUpdate` does.
- **Verified independently:** read the same files and line numbers; every step matched. `postTaskUpdate` and `postMyUpdate` both call `addUpdate`, and `server/tests/agentApi.test.js` checks the stored update has `authorKind: 'agent'` and that a room event is created. On the two gaps: the per-controller ownership check is deliberate (members and agents have different ownership rules), and allowing updates on a done task is intended so a task can be reopened; that is now listed under Known limitations.
- **Outcome:** confirmed one shared update path for people and agents. No code change was needed; one limitation was documented.

### 2. Component review: `TaskCard.jsx`

- **How Code0 helped:** suggested three changes with snippets: (a) accessibility: `role="alert"` on error text, `aria-expanded`/`aria-controls` on the History toggle, and a task-specific `aria-label` on each Remove button; (b) consistent `?.` on `task.agent.owner` and `task.requestedBy`; (c) derive the pending status in the update form, so a poll that changes the task's status can't leave the select on a value that is no longer an option.
- **Verified independently:** checked each against the component. (c) is real: the form kept its own `status` state while the task refreshed every 3 seconds underneath it. (b) is not reachable through the API today (members can't be deleted and deleting an agent deletes its tasks), but costs nothing. Applied all three, rebuilt the client (`vite build`) and ran the full test suite.
- **Outcome:** `client/src/components/TaskCard.jsx` now announces errors to screen readers, exposes the History toggle's state, labels each Remove button by task, and never sends a stale status.

### 3. Validation and error handling

- **How Code0 helped:** went through the inputs one by one, with an example request for each: bad JSON (400), a 60 kb body (413), malformed ids (400 with `details`), wrong types and repeated query parameters (400), `text/plain` bodies (400), unknown fields (stripped, except on `PATCH /api/agents/:id`, which is strict). It said a 500 is only possible if a populated reference is missing, which the API can't produce. It also claimed that `mongoose.isValidObjectId` accepts any 12-character string, so a 12-character `x-member-id` header could reach `findById` and return 400 instead of 401. It said it couldn't run this.
- **Verified independently:** tested the 12-character claim directly against the installed Mongoose 8: `isValidObjectId('abcdefghijkl')` is `false`, as are non-ASCII 12- and 13-character strings, and only 24-character hex strings pass. The claim does not hold for this version, so `requireMember` was left as it is. The remaining cases match the error handler, and the existing tests already cover malformed JSON, invalid ids, unknown ids, empty notes, unknown statuses, over-long messages and bad `limit` values.
- **Outcome:** no code change. The review confirmed that every error leaves through one handler in one JSON shape, and one wrong claim was caught before it led to an unnecessary change.

### 4. Debugging the duplicate-agent message

- **How Code0 helped:** found that the quoted text no longer exists in the code (only in this README) and that the `11000` branch now answers "That already exists". It linked the error to the unique `{owner, name}` index and judged the explicit check in `createAgent` correct for one request at a time. It then found a race: the check and the insert are not atomic, so two requests at once can both pass the check, and the second one gets the generic message. It proposed catching `11000` in `createAgent`, spotted the same pattern in `joinRoom`, and warned that an older index built without the collation would make both case-sensitive.
- **Verified independently:** confirmed the race by reading the code. Applied the catch in `createAgent` and `joinRoom`, and added a test that stubs the duplicate check so the insert hits the unique index, as a racing request would. That test fails when the catch is removed ("That already exists") and passes with it. Checked the index in the dev database with `getIndexes()`: it has the case-insensitive collation (strength 2), so the collation warning doesn't apply here.
- **Outcome:** the friendly 409 message now holds under concurrent requests, a second simultaneous join signs in instead of failing, and the fix is listed under Bugs found and fixed.

### 5. Testing: missing agent API cases

- **How Code0 helped:** listed the gaps in `server/tests/agentApi.test.js` by priority (auth, ownership, validation, status changes, mass assignment, edge cases) and wrote an example test, "clears a pending update request when the agent replies", in the file's own `node:test` + supertest style. It noted it had not run the test.
- **Verified independently:** added its example test unchanged, plus two more from its list: an agent key on a member route and as a Bearer token both get 401, an unknown task id gets 404 and a malformed one 400; and extra `owner` and `apiKey` fields sent with a status change are ignored. Ran `npm test`: 31 passing (up from 27). Earlier I had also removed the ownership check in `postMyUpdate` to confirm the 403 test fails without it, and put it back.
- **Outcome:** `server/tests/agentApi.test.js` now covers update requests from the agent side, header mix-ups and mass assignment, and `server/tests/agents.test.js` covers the race from activity 4.
