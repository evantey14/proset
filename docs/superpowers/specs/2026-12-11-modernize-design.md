# Proset modernization — design

Date: 2026-12-11

## Intent

Proset hasn't been touched since March 2022. It runs on Node 14, Create React App, socket.io 2 and Mongo, and it's set up to deploy on Heroku. The goal is to bring it up to date and run it on Evan's Hetzner box under Coolify, next to other apps. **What players see and how the game plays stays the same.** Anything under the hood can be replaced if the replacement is simpler or better.

## Goals

- Same UI: layout, CSS, card animation, scoreboard, timer, high scores, Solve button, and keys 1–7.
- Same game: one shared game for everyone who connects. Each player gets a random dessert name. A valid guess scores its card count for that player. When the deck and table are empty, the game's duration is recorded as a high score and a new game starts with the same players.
- Current, maintained stack with few dependencies.
- A single Docker image that Coolify can build from the repo, with persistent data on a volume.
- A simple local dev loop with no Docker required.

## Non-goals

- New features such as rooms, accounts, chosen names, or mobile layout.
- Visual redesign.

## Anti-goals

- Anything that makes the box harder to run, like an extra database service or required external services.
- Behavior changes players would notice, apart from the bug fixes listed below.

## Approaches considered

- **A. Node, modernized (picked).** Vite + React 19, Node 24, `ws`, built-in `node:sqlite`. It's the standard current stack and has the smallest learning curve when returning to it later.
- **B. Bun all-in-one.** Bun.serve with WebSockets, `bun:sqlite`, and Bun's bundler. It has fewer dependencies, but it switches runtimes and the dev tooling is less polished, which isn't worth it for an app this size.
- A third option was considered and dropped: just bump versions (socket.io 4, Mongoose 8, CRA → Vite). It keeps Mongo, which Evan was happy to drop, and keeps socket.io, which is overkill here.

## Design

### Stack

- **Runtime:** Node 24 LTS. *(My call: the local machine already has 24.18.)*
- **Package manager:** npm with a single root `package.json`. Yarn and the split `frontend/` / `backend/` package files go away. *(My call: npm ships with Node, and one lockfile is simpler.)*
- **Frontend:** Vite + React 19, with the source in `frontend/`. `App.css` and `index.css` are carried over unchanged. Components move to `.jsx` with minimal edits: `createRoot` replaces `ReactDOM.render`, and the CRA service worker, test stub and `manifest.json` boilerplate are dropped.
- **Backend:** plain `node:http` plus `ws`, with the source in `backend/`. Express, Jade, morgan, cookie-parser, nodemon and Mongoose are all removed. The server serves the built frontend from `dist/` as static files and upgrades `/ws` to a WebSocket. *(My call: a static handler for one `dist/` folder is about 30 lines and doesn't need Express. If that turns out messy, using a tiny static library like `sirv` is acceptable.)*
- **Storage:** `node:sqlite` with a single table, `games(id INTEGER PRIMARY KEY, finished_at TEXT, duration_ms INTEGER)`. The database path comes from `DB_PATH` (default `./data/proset.db`), and the folder is created if it's missing.
- **Live game state is in memory.** Only finished game durations are stored. Restarting the server starts a fresh game, which is fine.

### WebSocket protocol

All messages are JSON objects of the form `{ type, ...payload }`. They map one-to-one to the old socket.io events:

| Direction | type | payload |
|---|---|---|
| server → one client | `initialize` | `{ name, highScores }` |
| server → all | `refreshGame` | `{ cards, players, startTime }` |
| server → all | `refreshHighScores` | `{ highScores }` |
| client → server | `guess` | `{ cards: number[] }` |

- The client connects to `ws(s)://<same host>/ws`. In dev, Vite proxies `/ws` to the backend, so the client code doesn't change between dev and production. The old `localhost` → `127.0.0.1:4000` special case is removed.
- **Reconnects:** if the socket closes, the client waits 1s, then 2s, then 4s, up to 10s, and reconnects. On reconnect the server treats it as a new player with a new name, which matches today's behavior after a refresh.
- The server sends a ping every 30s so Coolify's Traefik proxy doesn't drop idle connections.

### Game logic (`backend/game.js`)

These are pure functions or a small class, testable without sockets:

- Cards are 1–63, where each card is a 6-bit dot mask. The deck is shuffled with a Fisher–Yates shuffle, replacing the biased `sort(() => Math.random() - 0.5)`. Seven cards are dealt to the table. `0` marks an empty slot.
- `guess(name, cards)` is accepted only if every card is currently on the table, there are no duplicates, the list is non-empty, and the cards XOR to 0. Each card is replaced in place from the deck, or with 0 if the deck is empty. The player's score increases by the number of cards.
- The game is over when every table slot is 0. Its duration is recorded and a new game starts with the same players, with scores kept as they are today.
- Names: a random dessert that no current player is using. If all are taken, a number is appended.
- High scores: durations sorted ascending, **top 10**. *(My call: today the list grows forever and is shown in full.)*

### Bug fixes picked up along the way

- `startTIme` typo on disconnect.
- Unawaited `save()` calls, which could cause race conditions. These go away with in-memory state.
- Two players with the same dessert name would share a score. Fixed by the unique-name rule above.
- A guess containing cards not on the table, or duplicate cards, was accepted if it XORed to 0. It's now validated.
- The keydown effect re-subscribes on every render. Use a ref, or keep the existing deps but include the handler correctly.

### Dev and tooling

- `npm run dev` runs the Vite dev server and `node --watch backend/server.js` together via `concurrently`, or with two scripts if that's simpler.
- `npm run build` runs `vite build` and outputs to `dist/`. `npm start` runs `node backend/server.js`.
- `npm test` uses `node --test` for game logic and `frontend/helpers.js` (`findSet`, `togglePresence`). There are no UI tests. *(My call.)*
- Linting and formatting use `oxlint` (with the react and react-hooks rules) and `oxfmt`, run with `npm run lint` and `npm run fmt`. ESLint, Prettier, Husky and lint-staged are removed. *(Evan's choice.)*
- `Procfile`, `heroku-postbuild`, `docker-compose.yml`, the two old Dockerfiles, `.eslintrc.yml`, `frontend/.env`, and the Jade views are removed.

### Deploy (Coolify)

- One root multi-stage `Dockerfile`, based on `node:24-slim`:
  1. **deps:** `npm ci`
  2. **build:** `vite build`
  3. **runtime:** production dependencies + `backend/` + `dist/`, `NODE_ENV=production`, `PORT=4000`, `DB_PATH=/data/proset.db`, running as a non-root user, `EXPOSE 4000`.
- A `GET /healthz` endpoint returns 200 for Coolify's health check.
- `.dockerignore` excludes `node_modules`, `dist`, `data` and `.git`.
- In Coolify: a Dockerfile build pack, port 4000, a persistent volume mounted at `/data`, and a domain of Evan's choosing. Coolify's proxy handles TLS and WebSocket upgrades with no extra configuration. Setting up Coolify itself is done separately, later.

## Left to the builder

- File names and module structure within `backend/` and `frontend/`.
- Exact reconnect timings and ping interval, within reason.
- Whether `Info`'s "source" link stays as is. It should, unless the repo moves.
