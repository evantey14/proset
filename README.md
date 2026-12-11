# Pro Set

A multiplayer [Projective Set](https://en.wikipedia.org/wiki/Projective_Set_(game)) game. Everyone who opens the page joins the same game. Find a group of cards with an even number of each color dot.

## Development

Requires Node 24+.

```sh
npm install
npm run dev        # backend on :4000 + Vite dev server (proxies /ws)
npm test           # node --test
npm run lint       # oxlint
npm run fmt        # oxfmt
```

Production locally:

```sh
npm run build && npm start   # serves dist/ and /ws on :4000
```

## How it works

- `backend/server.js`: `node:http` serves `dist/` and `/healthz`. `ws` handles `/ws`.
- `backend/game.js`: the single shared game, kept in memory.
- `backend/scores.js`: finished game durations in SQLite (`node:sqlite`) at `DB_PATH`.
- `frontend/`: Vite + React app.

## Deploying on Coolify

1. Create a new resource from this Git repo and pick the **Dockerfile** build pack.
2. Set the port to **4000**.
3. Under persistent storage, add a **Volume Mount** (not a Directory/bind mount) at **`/data`**. This is where the high scores database lives. If you use a bind mount, the host directory must be writable by uid 1000.
4. Leave Coolify's own health check **disabled**. The image defines a Docker `HEALTHCHECK` against `/healthz`, and the slim image has no `curl` or `wget` for Coolify's probe.
5. Add a domain. Coolify's proxy handles TLS and WebSocket upgrades.

Environment variables (optional): `PORT` (default `4000`) and `DB_PATH` (default `/data/proset.db` in the image).
