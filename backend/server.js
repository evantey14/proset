import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";
import { Game } from "./game.js";
import { openScores } from "./scores.js";

const CONTENT_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".json": "application/json",
  ".txt": "text/plain; charset=utf-8",
};

async function serveStatic(distDir, req, res) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, "http://x").pathname);
  } catch {
    pathname = null;
  }
  if (pathname === "/") pathname = "/index.html";
  const file = pathname && resolve(distDir, "." + pathname);
  if (!file || !file.startsWith(distDir + sep)) {
    res.writeHead(404).end("not found");
    return;
  }
  try {
    const body = await readFile(file);
    const type = CONTENT_TYPES[extname(file)] ?? "application/octet-stream";
    res.writeHead(200, { "content-type": type }).end(body);
  } catch {
    res.writeHead(404).end("not found");
  }
}

export function createApp({ distDir, dbPath, pingIntervalMs = 30_000 }) {
  distDir = resolve(distDir);
  const scores = openScores(dbPath);
  const game = new Game();

  const server = createServer((req, res) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405).end();
    } else if (req.url === "/healthz") {
      res.writeHead(200, { "content-type": "text/plain" }).end("ok");
    } else {
      serveStatic(distDir, req, res);
    }
  });

  // Guesses are a handful of small ints; anything bigger is junk.
  const wss = new WebSocketServer({ server, path: "/ws", maxPayload: 4096 });
  const broadcast = (msg) => {
    const data = JSON.stringify(msg);
    for (const ws of wss.clients) if (ws.readyState === ws.OPEN) ws.send(data);
  };
  const refreshGame = () => broadcast({ type: "refreshGame", ...game.snapshot() });

  wss.on("connection", (ws) => {
    ws.isAlive = true;
    ws.on("pong", () => (ws.isAlive = true));
    // Protocol errors (e.g. oversized frames) close the socket; without a
    // listener they'd be thrown as uncaught exceptions and kill the server.
    ws.on("error", (err) => console.warn(`socket error: ${err.message}`));

    const name = game.addPlayer();
    ws.send(JSON.stringify({ type: "initialize", name, highScores: scores.top() }));
    refreshGame();

    ws.on("message", (data) => {
      let msg;
      try {
        msg = JSON.parse(data);
      } catch {
        return;
      }
      if (msg?.type === "newGame") {
        console.log(`${name} started a new game`);
        game.restart();
        refreshGame();
        return;
      }
      if (msg?.type !== "guess" || !game.guess(name, msg.cards)) return;
      console.log(`${name} found a set: ${msg.cards} (${game.deck.length} remaining)`);
      if (game.isOver()) {
        scores.record(Date.now() - game.startTime);
        broadcast({ type: "refreshHighScores", highScores: scores.top() });
        // Still show who found the winning set.
        game.restart({ keepLastSet: true });
      }
      refreshGame();
    });

    ws.on("close", () => {
      game.removePlayer(name);
      refreshGame();
    });
  });

  const pinger = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.isAlive) {
        ws.terminate();
        continue;
      }
      ws.isAlive = false;
      ws.ping();
    }
  }, pingIntervalMs);

  return {
    server,
    async close() {
      clearInterval(pinger);
      for (const ws of wss.clients) ws.terminate();
      await new Promise((r) => wss.close(r));
      await new Promise((r) => server.close(r));
      scores.close();
    },
  };
}

if (import.meta.main) {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const port = Number(process.env.PORT ?? 4000);
  const app = createApp({
    distDir: join(root, "dist"),
    dbPath: process.env.DB_PATH ?? join(root, "data", "proset.db"),
  });
  app.server.listen(port, () => console.log(`listening on :${port}`));
  const shutdown = () => app.close().then(() => process.exit(0));
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}
