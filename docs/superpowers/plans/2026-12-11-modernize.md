# Proset Modernization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace proset's 2022 stack (CRA, Express, socket.io 2, Mongo, Heroku) with Vite + React 19, `node:http` + `ws`, and `node:sqlite`, packaged as one Docker image for Coolify. The UI and gameplay stay the same.

**Architecture:** A single npm package. `backend/` is a Node 24 ES-module server. It keeps one shared game in memory, speaks JSON over a WebSocket at `/ws`, stores finished-game durations in SQLite, and serves the Vite build from `dist/`. `frontend/` is the Vite root and holds the existing React components.

**Tech Stack:** Node 24, npm, vite 8, @vitejs/plugin-react 6, react/react-dom 19, ws 8, node:sqlite, node:test, oxlint, oxfmt, concurrently.

**Spec:** `docs/superpowers/specs/2026-12-11-modernize-design.md`

## Global Constraints

- Node 24 (`"engines": { "node": ">=24" }`), with `"type": "module"` in the root `package.json`. Use npm only, and delete every `yarn.lock`.
- Runtime dependencies are only `ws`. React and Vite are dev dependencies because they're bundled into `dist/`.
- Server environment: `PORT` (default `4000`) and `DB_PATH` (default `./data/proset.db`). `NODE_ENV` is not needed.
- WebSocket path is `/ws`. Messages are `{ type, ...payload }` JSON: `initialize {name, highScores}`, `refreshGame {cards, players, startTime}`, `refreshHighScores {highScores}`, and `guess {cards}`.
- High scores are durations in ms, sorted ascending, **top 10**.
- `App.css` and `index.css` don't change. Rendered UI text and layout stay identical.
- Lint and format with `oxlint` and `oxfmt` only. No ESLint, Prettier or Husky.

## Review Focus

1. **Hostile or malformed client messages** (non-JSON, `cards` not an array, non-integers, cards not on the table, duplicate cards, an empty array): the server ignores them, doesn't crash, and awards no points. Tested in Task 1 (`guess` validation) and Task 3 (malformed frames).
2. **Stale guesses:** two players claim overlapping cards at nearly the same time. Only the first is scored, and the second is rejected because its cards are no longer on the table. Tested in Task 1.
3. **Many players connecting:** every live player has a unique name, even after the dessert list runs out. Tested in Task 1.
4. **A server restart with an existing database file:** previous high scores are still there. Tested in Task 2.
5. **Requests for paths outside `dist/`** (for example `/../package.json` or encoded `%2e%2e`): they return 404 and never serve the file. Tested in Task 3.

---

## File Structure

```
package.json            root: scripts, deps (replaces 3 old package.json files)
.oxlintrc.json          oxlint config (react, react-hooks plugins)
.oxfmtrc.json           oxfmt config (defaults; ignore dist, data)
vite.config.js          root=frontend, outDir=../dist, /ws proxy
Dockerfile              multi-stage node:24-slim
.dockerignore
README.md               dev + Coolify deploy notes
backend/
  desserts.js           ESM export of existing names list
  game.js               Game class + isValidSet + pickName (pure, no I/O)
  game.test.js
  scores.js             openScores(dbPath) → { record, top, close }
  scores.test.js
  server.js             createApp({distDir, dbPath}) + main entry
  server.test.js
frontend/
  index.html            moved from public/, CRA comments/manifest stripped
  src/main.jsx          createRoot entry (replaces index.js)
  src/App.jsx Card.jsx Info.jsx Scoreboard.jsx   renamed, minimal edits
  src/socket.js         connect({onMessage}) with reconnect backoff
  src/helpers.js constants.js App.css index.css  kept
  src/helpers.test.js
```

Files to delete: `Procfile`, `docker-compose.yml`, `.eslintrc.yml`, `yarn.lock`, `backend/{Dockerfile,package.json,yarn.lock,app.js,bin/www,socketAPI.js,models.js,views/,public/}`, `frontend/{Dockerfile,package.json,yarn.lock,.env,.gitignore,README.md,public/,src/index.js,src/serviceWorker.js,src/App.test.js,src/setupTests.js}`.

---

### Task 1: Root tooling + game logic

**Files:**
- Create: `package.json`, `.oxlintrc.json`, `.oxfmtrc.json`, `backend/game.js`, `backend/game.test.js`
- Modify: `backend/desserts.js` (change to `export default desserts`), `.gitignore` (add `node_modules`, `dist`, `data`)
- Delete: root `yarn.lock`, `.eslintrc.yml`, `backend/package.json`, `backend/yarn.lock`, `frontend/package.json`, `frontend/yarn.lock`

**Interfaces:**
- Produces (`backend/game.js`):
  - `isValidSet(cards: number[]): boolean`: returns true when the array is non-empty, has no zeros or duplicates, and XORs to 0.
  - `pickName(taken: Set<string>, rng?: () => number): string`: returns a random dessert not in `taken`. If all are taken, it returns `"<dessert> <n>"` with the smallest n ≥ 2 that's free.
  - `class Game`:
    - `constructor({ rng = Math.random, now = Date.now } = {})`
    - Fields: `table: number[]` (7 slots), `deck: number[]`, `players: {name: string, score: number}[]`, `startTime: number` (ms)
    - `addPlayer(): string`
    - `removePlayer(name: string): void`
    - `guess(name: string, cards: unknown): boolean`: validates the input, replaces cards in place from the deck (or 0 when the deck is empty), adds `cards.length` to the player's score, and returns whether the guess was accepted.
    - `isOver(): boolean`
    - `restart(): void`: new deck and table, `startTime = now()`, and players and scores kept.
    - `snapshot(): { cards: number[], players: {name, score}[], startTime: string /* ISO */ }`: players sorted by name.

- [ ] **Step 1: Create `package.json`, then install**

  Scripts:
  - `"dev": "concurrently -k \"node --watch backend/server.js\" \"vite\""`
  - `"build": "vite build"`
  - `"start": "node backend/server.js"`
  - `"test": "node --test"`
  - `"lint": "oxlint"`
  - `"fmt": "oxfmt"`
  - `"fmt:check": "oxfmt --check"`

  Dependencies: `ws@^8.23`. Dev dependencies: `vite@^8`, `@vitejs/plugin-react@^6`, `react@^19`, `react-dom@^19`, `oxlint`, `oxfmt`, `concurrently`. Set `"private": true`, `"type": "module"`, and `"engines": {"node": ">=24"}`.

  Run: `npm install`. Expected: `package-lock.json` is created.

- [ ] **Step 2: Write the failing tests in `backend/game.test.js`**

  Use `node:test` and `node:assert/strict`.

  ```js
  test("isValidSet", () => {
    assert.equal(isValidSet([1, 2, 3]), true);
    assert.equal(isValidSet([1, 2]), false);
    assert.equal(isValidSet([]), false);
    assert.equal(isValidSet([0, 1, 1]), false);
    assert.equal(isValidSet([5, 5]), false); // duplicates
  });
  test("new game deals 7 of 63 distinct cards", () => {
    const g = new Game();
    assert.equal(g.table.length, 7);
    assert.equal(g.deck.length, 56);
    assert.equal(new Set([...g.table, ...g.deck]).size, 63);
    assert.ok([...g.table, ...g.deck].every((c) => c >= 1 && c <= 63));
  });
  test("accepted guess replaces cards in place and scores", () => {
    const g = new Game();
    g.table = [1, 2, 3, 4, 8, 16, 32];
    g.deck = [40, 41];
    const name = g.addPlayer();
    assert.equal(g.guess(name, [1, 2, 3]), true);
    assert.deepEqual(g.table, [40, 41, 0, 4, 8, 16, 32]);
    assert.equal(g.players[0].score, 3);
  });
  test("rejects cards not on table, duplicates, invalid xor, bad shapes", () => {
    const g = new Game();
    g.table = [1, 2, 3, 4, 8, 16, 32];
    const n = g.addPlayer();
    for (const bad of [[1, 2, 5], [1, 1], [4, 8], "x", null, [1.5], [1, "2", 3]]) {
      assert.equal(g.guess(n, bad), false);
    }
    assert.equal(g.players[0].score, 0);
  });
  test("stale guess rejected after overlapping guess", () => {
    const g = new Game();
    g.table = [1, 2, 3, 4, 5, 8, 16];
    g.deck = [];
    const a = g.addPlayer(), b = g.addPlayer();
    assert.equal(g.guess(a, [1, 2, 3]), true);
    assert.equal(g.guess(b, [1, 4, 5]), false);
  });
  test("isOver and restart keep players and scores", () => {
    let t = 1000;
    const g = new Game({ now: () => t });
    const n = g.addPlayer();
    g.table = [1, 2, 3, 0, 0, 0, 0];
    g.deck = [];
    g.guess(n, [1, 2, 3]);
    assert.equal(g.isOver(), true);
    t = 5000;
    g.restart();
    assert.equal(g.isOver(), false);
    assert.equal(g.startTime, 5000);
    assert.deepEqual(g.players, [{ name: n, score: 3 }]);
  });
  test("names stay unique past the dessert list", () => {
    const g = new Game();
    const names = Array.from({ length: 200 }, () => g.addPlayer());
    assert.equal(new Set(names).size, 200);
  });
  test("removePlayer and snapshot sorting", () => {
    const g = new Game();
    g.players = [{ name: "b", score: 0 }, { name: "a", score: 1 }];
    g.removePlayer("b");
    assert.deepEqual(g.snapshot().players, [{ name: "a", score: 1 }]);
    assert.equal(typeof g.snapshot().startTime, "string");
  });
  ```

- [ ] **Step 3: Run tests and confirm they fail**

  Run: `node --test backend/game.test.js`. Expected: FAIL (module not found).

- [ ] **Step 4: Implement `backend/game.js`**

  Use a Fisher–Yates shuffle with the injected `rng` over cards 1..63. `guess` must check that `cards` is an array of integers and that each one is on the table (`table.includes`) before calling `isValidSet`. Then convert `desserts.js` to ESM.

- [ ] **Step 5: Run tests and confirm they pass**

  Run: `node --test backend/game.test.js`. Expected: all pass.

- [ ] **Step 6: Add the lint and format config, delete the old files, then lint and format**

  - `.oxlintrc.json` enables the `react` and `react-hooks` plugins.
  - `.oxfmtrc.json` ignores `dist`, `data` and `package-lock.json`.
  - Delete the files listed under Delete above.

  Run: `npm run lint && npm run fmt`. Expected: no lint errors in `backend/game*.js`. Errors in old files that Task 3 or 4 delete are acceptable for now, so run `npx oxlint backend/game.js backend/game.test.js` to confirm.

- [ ] **Step 7: Commit**

  `git add -A && git commit -m "Add root npm package, oxlint/oxfmt, in-memory game logic"`

---

### Task 2: High score store

**Files:**
- Create: `backend/scores.js`, `backend/scores.test.js`

**Interfaces:**
- Produces: `openScores(dbPath: string): { record(durationMs: number): void, top(n?: number /* default 10 */): number[], close(): void }`
  - It uses `DatabaseSync` from `node:sqlite` and runs `CREATE TABLE IF NOT EXISTS games (id INTEGER PRIMARY KEY, finished_at TEXT NOT NULL, duration_ms INTEGER NOT NULL)`.
  - It creates the parent directory with `mkdirSync({recursive: true})` unless `dbPath === ":memory:"`.
  - `top` returns durations in ascending order.

- [ ] **Step 1: Write the failing tests**

  ```js
  test("records and returns top 10 ascending", () => {
    const s = openScores(":memory:");
    for (const d of [500, 100, 300, 200, 400, 600, 700, 800, 900, 1000, 1100]) s.record(d);
    assert.deepEqual(s.top(), [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000]);
    assert.deepEqual(s.top(2), [100, 200]);
  });
  test("persists across reopen and creates the directory", () => {
    const dir = mkdtempSync(join(tmpdir(), "proset-"));
    const path = join(dir, "nested", "p.db");
    const a = openScores(path);
    a.record(1234);
    a.close();
    const b = openScores(path);
    assert.deepEqual(b.top(), [1234]);
    b.close();
  });
  ```

- [ ] **Step 2: Run and confirm failure**

  Run: `node --test backend/scores.test.js`. Expected: FAIL.

- [ ] **Step 3: Implement `backend/scores.js`**

  Use prepared statements.

- [ ] **Step 4: Run and confirm pass**

  Run: `node --test backend/scores.test.js`. Expected: pass. An ExperimentalWarning from sqlite is acceptable.

- [ ] **Step 5: Commit**

  `git commit -m "Add SQLite high score store"`

---

### Task 3: HTTP + WebSocket server

**Files:**
- Create: `backend/server.js`, `backend/server.test.js`
- Delete: `backend/app.js`, `backend/bin/`, `backend/socketAPI.js`, `backend/models.js`, `backend/views/`, `backend/public/`, `backend/Dockerfile`, `Procfile`, `docker-compose.yml`

**Interfaces:**
- Consumes: `Game`, `openScores` (Tasks 1–2).
- Produces:
  - `createApp({ distDir: string, dbPath: string, pingIntervalMs?: number /* default 30000 */ }): { server: http.Server, close(): Promise<void> }`
    - The caller calls `server.listen`.
    - `close()` terminates sockets, clears the ping interval, closes the HTTP server, and closes the DB.
  - When run directly (`import.meta.main`), it listens on `PORT` (default 4000) with `distDir = <repo>/dist` and `dbPath = process.env.DB_PATH ?? "./data/proset.db"`, and logs `listening on :PORT`.
- Behavior:
  - `GET /healthz` returns 200 with body `ok`.
  - Any other GET serves a file from `distDir`. `/` maps to `index.html`. Content type comes from the extension (html, js, css, svg, png, ico, json, txt). A missing file or a resolved path outside `distDir` returns 404.
  - WebSocket upgrades are accepted only on `/ws`, using `new WebSocketServer({ server, path: "/ws" })`.
  - **On connect:**
    1. `name = game.addPlayer()`
    2. Send `initialize {name, highScores: scores.top()}` to this client.
    3. Broadcast `refreshGame` with `game.snapshot()`.
  - **On message:**
    - Parse it in a try/catch. Ignore anything that isn't `{type: "guess"}`.
    - If `game.guess(name, msg.cards)` returns true:
      - If `game.isOver()`:
        - `scores.record(now - game.startTime)`
        - Broadcast `refreshHighScores`.
        - `game.restart()`
      - Broadcast `refreshGame`.
  - **On close:** `game.removePlayer(name)`, then broadcast `refreshGame`.
  - **Ping:** every `pingIntervalMs`, terminate sockets that didn't respond with a pong since the last tick, then ping the rest.

- [ ] **Step 1: Write the failing tests**

  - Start `createApp` with a temp `distDir` containing `index.html` (`<p>hi</p>`) and `dbPath: ":memory:"`, and listen on port 0.
  - Add a helper `client()` that opens `ws://localhost:<port>/ws` and queues parsed messages, plus a `next(type)` that awaits the next message of that type.

  ```js
  test("healthz and static", async () => {
    assert.equal((await fetch(`${base}/healthz`)).status, 200);
    assert.match(await (await fetch(`${base}/`)).text(), /hi/);
    assert.equal((await fetch(`${base}/nope.js`)).status, 404);
    assert.equal((await fetch(`${base}/..%2fpackage.json`)).status, 404);
    assert.equal((await fetch(`${base}/%2e%2e/%2e%2e/package.json`)).status, 404);
  });
  test("connect → initialize + refreshGame; valid guess scores", async () => {
    const c = await client();
    const init = await c.next("initialize");
    assert.equal(typeof init.name, "string");
    assert.deepEqual(init.highScores, []);
    const { cards } = await c.next("refreshGame");
    c.send({ type: "guess", cards: findSet(cards) }); // findSet from frontend/src/helpers.js
    const after = await c.next("refreshGame");
    assert.ok(after.players.find((p) => p.name === init.name).score >= 3);
  });
  test("malformed frames are ignored and the socket stays open", async () => {
    const c = await client();
    await c.next("initialize");
    c.ws.send("not json");
    c.send({ type: "guess", cards: "x" });
    c.send({ type: "guess", cards: [999, 1000] });
    c.send({ type: "nope" });
    assert.equal((await fetch(`${base}/healthz`)).status, 200);
    assert.equal(c.ws.readyState, WebSocket.OPEN);
  });
  test("disconnect removes player", async () => {
    const a = await client();
    const { name } = await a.next("initialize");
    const b = await client();
    await b.next("initialize");
    a.ws.close();
    // wait for b's refreshGame where name is absent
  });
  ```

  `findSet` doesn't take the `0` filter into account, but a fresh game's 7 cards always contain a set because any 7 cards of the 63 do.

- [ ] **Step 2: Run and confirm failure**

  Run: `node --test backend/server.test.js`. Expected: FAIL.

- [ ] **Step 3: Implement `backend/server.js`**

  For the path guard: `decodeURIComponent` the pathname, `path.resolve(distDir, "." + pathname)`, then check that the result starts with `distDir + path.sep`. A decode error returns 404.

- [ ] **Step 4: Run and confirm pass, delete the old backend files, then run the full suite and lint**

  Run: `npm test && npx oxlint backend`. Expected: all pass, no lint errors.

- [ ] **Step 5: Commit**

  `git commit -m "Replace Express/socket.io/Mongo with node:http + ws + sqlite"`

---

### Task 4: Frontend on Vite + React 19

**Files:**
- Create: `vite.config.js`, `frontend/index.html`, `frontend/src/main.jsx`, `frontend/src/socket.js`, `frontend/src/helpers.test.js`
- Rename: `App.js`→`App.jsx`, `Card.js`→`Card.jsx`, `Info.js`→`Info.jsx`, `Scoreboard.js`→`Scoreboard.jsx` (use `git mv`)
- Delete: `frontend/public/`, `frontend/src/index.js`, `serviceWorker.js`, `App.test.js`, `setupTests.js`, `frontend/.env`, `frontend/.gitignore`, `frontend/README.md`, `frontend/Dockerfile`

**Interfaces:**
- Consumes: the WebSocket protocol from Task 3.
- Produces:
  - `connect({ onMessage: (msg: object) => void }): { send(msg: object): void, close(): void }` in `frontend/src/socket.js`
    - URL: `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`
    - Reconnects on close with delays of 1s, 2s, 4s, 8s and 10s (capped), resetting after a successful open.
    - `send` drops messages while the socket isn't open.
    - `close()` stops reconnecting.

- [ ] **Step 1: Write `frontend/src/helpers.test.js`**

  ```js
  test("findSet finds a valid set among 7 cards", () => {
    const s = findSet([1, 2, 4, 8, 16, 32, 63]);
    assert.equal(s.reduce((a, b) => a ^ b), 0);
  });
  test("togglePresence", () => {
    assert.deepEqual(togglePresence([1, 2], 2), [1]);
    assert.deepEqual(togglePresence([1], 2), [1, 2]);
  });
  test("intToBinaryArray", () => {
    assert.deepEqual(intToBinaryArray(5, 3), [true, false, true]);
  });
  ```

  Run: `node --test frontend/src/helpers.test.js`. Expected: pass, since the helpers already exist. This pins existing behavior before the move.

- [ ] **Step 2: Add `vite.config.js` and `frontend/index.html`**

  `vite.config.js`:
  ```js
  export default defineConfig({
    root: "frontend",
    plugins: [react()],
    build: { outDir: "../dist", emptyOutDir: true },
    server: { proxy: { "/ws": { target: "ws://localhost:4000", ws: true } } },
  });
  ```

  `frontend/index.html` is the old `public/index.html` without the CRA comments, the manifest link and `%PUBLIC_URL%`. It keeps `<title>Pro Set</title>` and `<div id="root">`, and adds `<script type="module" src="/src/main.jsx"></script>`.

- [ ] **Step 3: Write `main.jsx` and `socket.js`, then rewire `App.jsx`**

  - `main.jsx`: `createRoot(document.getElementById("root")).render(<StrictMode><App /></StrictMode>)` and import `./index.css`.
  - In `App.jsx`, replace socket.io with `connect`. Dispatch on `msg.type` to the same state setters as today, and `guess` sends `{ type: "guess", cards }`.
  - Fix the keydown effect so it doesn't re-subscribe on every render: keep a ref to the latest `handleKey` and register the listener once.
  - Remove the `console.log(data)` in `refreshHighScores`.
  - `Card`, `Info` and `Scoreboard` only change if lint requires it (for example `.map` callbacks returning nothing → `null`). The rendered markup must stay the same.

- [ ] **Step 4: Build and lint**

  Run: `npm run build && npm run lint && npm test`. Expected: `dist/index.html` exists, no lint errors, all tests pass.

- [ ] **Step 5: Manual check in the browser**

  1. Run `npm run dev` and open the Vite URL in two browser windows.
  2. Both windows should show 7 cards, the scoreboard should list both dessert names, and the timer should tick.
  3. Select a set by clicking or with keys 1–7. Both windows should update and the score should increase.
  4. Solve should highlight a set and submit it after 3s.
  5. Kill and restart the backend. The clients should reconnect within about 10s.

  Then run `npm run build && npm start` and repeat on `:4000`.

- [ ] **Step 6: Commit**

  `git commit -m "Move frontend to Vite + React 19 with native WebSocket client"`

---

### Task 5: Docker image + docs

**Files:**
- Create: `Dockerfile`, `.dockerignore`, `README.md`
- Delete: `frontend/Dockerfile` if it's still present.

- [ ] **Step 1: Write the `Dockerfile`**

  Three stages, all based on `node:24-slim`:
  - **deps:** `npm ci`
  - **build:** `npm run build`
  - **runtime:**
    - `npm ci --omit=dev`, then copy `backend/` and `dist/`.
    - `ENV PORT=4000 DB_PATH=/data/proset.db`
    - `RUN mkdir /data && chown node:node /data`
    - `USER node`, `EXPOSE 4000`, `VOLUME /data`
    - `HEALTHCHECK CMD node -e "fetch('http://localhost:4000/healthz').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"`
    - `CMD ["node","backend/server.js"]`

  `.dockerignore`: `node_modules`, `dist`, `data`, `.git`, `docs`.

- [ ] **Step 2: Build and run the image**

  Run:
  ```bash
  docker build -t proset . && docker run -d --name proset-test -p 4000:4000 -v proset-data:/data proset
  curl -fsS localhost:4000/healthz
  ```
  Expected: `ok`. Opening `http://localhost:4000` should show the game.

- [ ] **Step 3: Check that data persists**

  Finish a game, which you can speed up with Solve. Then run `docker rm -f proset-test` and start the container again with the same volume. The high score should still be listed. Clean up with `docker rm -f proset-test && docker volume rm proset-data`.

- [ ] **Step 4: Write `README.md`**

  Cover the dev commands (`npm install`, `npm run dev`, `npm test`, `npm run lint`, `npm run fmt`) and the Coolify setup: Dockerfile build pack, port 4000, persistent storage mounted at `/data`, health check path `/healthz`, and a domain of your choice.

- [ ] **Step 5: Commit**

  `git commit -m "Add production Dockerfile and README for Coolify"`
