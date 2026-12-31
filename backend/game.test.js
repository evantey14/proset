import { test } from "node:test";
import assert from "node:assert/strict";
import { Game, isValidSet } from "./game.js";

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
    assert.equal(g.guess(n, bad), false, JSON.stringify(bad));
  }
  assert.equal(g.players[0].score, 0);
});

test("stale guess rejected after overlapping guess", () => {
  const g = new Game();
  g.table = [1, 2, 3, 4, 5, 8, 16];
  g.deck = [];
  const a = g.addPlayer();
  const b = g.addPlayer();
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
  g.players = [
    { name: "b", score: 0 },
    { name: "c", score: 2 },
    { name: "a", score: 1 },
  ];
  g.removePlayer("b");
  assert.deepEqual(g.snapshot().players, [
    { name: "a", score: 1 },
    { name: "c", score: 2 },
  ]);
  assert.equal(typeof g.snapshot().startTime, "string");
});

test("joining after five minutes with nobody connected starts a new game", () => {
  let t = 0;
  const g = new Game({ now: () => t });
  const a = g.addPlayer();
  g.table = [1, 2, 3, 0, 0, 0, 0]; // a game in progress
  g.deck = [];
  t = 5_000;
  g.removePlayer(a); // room is empty from t = 5s
  t = 5_000 + 5 * 60_000;
  g.addPlayer();
  assert.equal(g.startTime, 305_000);
  assert.equal(g.table.length, 7);
  assert.ok(g.table.every((c) => c !== 0));
  assert.equal(g.deck.length, 56);
});

test("timer keeps running if the room was empty for under five minutes", () => {
  let t = 0;
  const g = new Game({ now: () => t });
  const a = g.addPlayer();
  t = 5_000;
  g.removePlayer(a);
  t = 5_000 + 5 * 60_000 - 1;
  g.addPlayer();
  assert.equal(g.startTime, 0);
});

test("timer keeps running while at least one player stays connected", () => {
  let t = 0;
  const g = new Game({ now: () => t });
  g.addPlayer();
  const b = g.addPlayer();
  g.removePlayer(b);
  t = 10 * 60_000;
  g.addPlayer();
  assert.equal(g.startTime, 0);
});

test("a fresh server counts as empty from the start", () => {
  let t = 0;
  const g = new Game({ now: () => t });
  t = 5 * 60_000;
  g.addPlayer();
  assert.equal(g.startTime, 5 * 60_000);
});

test("lastSet records the finder and cards in table order until the next game", () => {
  const g = new Game();
  assert.equal(g.snapshot().lastSet, null);
  const n = g.addPlayer();
  g.table = [1, 2, 3, 4, 8, 16, 32];
  g.guess(n, [4, 8]); // rejected
  assert.equal(g.snapshot().lastSet, null);
  g.guess(n, [3, 1, 2]);
  assert.deepEqual(g.snapshot().lastSet, { name: n, cards: [1, 2, 3] });
  g.restart({ keepLastSet: true });
  assert.deepEqual(g.snapshot().lastSet, { name: n, cards: [1, 2, 3] });
  g.restart();
  assert.equal(g.snapshot().lastSet, null);
});
