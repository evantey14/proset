import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { WebSocket } from "ws";
import { createApp } from "./server.js";
import { findSet } from "../frontend/src/helpers.js";

let app;
let base;
let port;

before(async () => {
  const distDir = mkdtempSync(join(tmpdir(), "proset-dist-"));
  writeFileSync(join(distDir, "index.html"), "<p>hi</p>");
  app = createApp({ distDir, dbPath: ":memory:" });
  app.server.listen(0);
  await once(app.server, "listening");
  port = app.server.address().port;
  base = `http://localhost:${port}`;
});

after(() => app.close());

async function client() {
  const ws = new WebSocket(`ws://localhost:${port}/ws`);
  const queue = [];
  const waiters = [];
  ws.on("message", (data) => {
    const msg = JSON.parse(data);
    const i = waiters.findIndex((w) => w.type === msg.type && w.pred(msg));
    if (i >= 0) waiters.splice(i, 1)[0].resolve(msg);
    else queue.push(msg);
  });
  await once(ws, "open");
  return {
    ws,
    send: (msg) => ws.send(JSON.stringify(msg)),
    next(type, pred = () => true) {
      const i = queue.findIndex((m) => m.type === type && pred(m));
      if (i >= 0) return Promise.resolve(queue.splice(i, 1)[0]);
      return new Promise((resolve) => waiters.push({ type, pred, resolve }));
    },
  };
}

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
  c.send({ type: "guess", cards: findSet(cards) });
  const updated = await c.next("refreshGame", (m) =>
    m.players.some((p) => p.name === init.name && p.score >= 3),
  );
  assert.ok(updated);
  c.ws.close();
});

test("malformed frames are ignored and the socket stays open", async () => {
  const c = await client();
  await c.next("initialize");
  c.ws.send("not json");
  c.send({ type: "guess", cards: "x" });
  c.send({ type: "guess", cards: [999, 1000] });
  c.send({ type: "nope" });
  c.send(null);
  assert.equal((await fetch(`${base}/healthz`)).status, 200);
  assert.equal(c.ws.readyState, WebSocket.OPEN);
  c.ws.close();
});

test("disconnect removes player", async () => {
  const a = await client();
  const { name } = await a.next("initialize");
  const b = await client();
  await b.next("initialize");
  a.ws.close();
  const msg = await b.next("refreshGame", (m) => !m.players.some((p) => p.name === name));
  assert.ok(msg);
  b.ws.close();
});

test("oversized frames close the socket", async () => {
  const c = await client();
  await c.next("initialize");
  c.ws.send(JSON.stringify({ type: "guess", cards: Array(10_000).fill(1) }));
  const [code] = await once(c.ws, "close");
  assert.equal(code, 1009);
  assert.equal((await fetch(`${base}/healthz`)).status, 200);
});

test("newGame restarts the table without recording a high score", async () => {
  const c = await client();
  await c.next("initialize");
  const before = await c.next("refreshGame");
  await new Promise((r) => setTimeout(r, 5)); // so the new startTime differs
  c.send({ type: "newGame" });
  const after = await c.next("refreshGame", (m) => m.startTime !== before.startTime);
  assert.ok(Date.parse(after.startTime) > Date.parse(before.startTime));
  assert.equal(after.cards.length, 7);
  assert.ok(after.cards.every((card) => card !== 0));
  const fresh = await client();
  assert.deepEqual((await fresh.next("initialize")).highScores, []);
  c.ws.close();
  fresh.ws.close();
});
