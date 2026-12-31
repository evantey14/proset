import { test } from "node:test";
import assert from "node:assert/strict";
import {
  findSet,
  formatDuration,
  intToBinaryArray,
  sameCards,
  scoreGains,
  secondsLeft,
  togglePresence,
} from "./helpers.js";

test("findSet finds a valid set among 7 cards", () => {
  const s = findSet([1, 2, 4, 8, 16, 32, 63]);
  assert.equal(
    s.reduce((a, b) => a ^ b),
    0,
  );
});

test("togglePresence", () => {
  assert.deepEqual(togglePresence([1, 2], 2), [1]);
  assert.deepEqual(togglePresence([1], 2), [1, 2]);
});

test("intToBinaryArray", () => {
  assert.deepEqual(intToBinaryArray(5, 3), [true, false, true]);
});

test("formatDuration shows m:ss", () => {
  assert.equal(formatDuration(0), "0:00");
  assert.equal(formatDuration(11_400), "0:11");
  assert.equal(formatDuration(301_000), "5:01");
  assert.equal(formatDuration(3_725_000), "62:05");
});

test("sameCards compares tables position by position", () => {
  assert.equal(sameCards([1, 2, 3], [1, 2, 3]), true);
  assert.equal(sameCards([1, 2, 3], [1, 2, 4]), false);
  assert.equal(sameCards([], [1]), false);
});

test("secondsLeft rounds up and never goes negative", () => {
  assert.equal(secondsLeft(10_000, 0), 10);
  assert.equal(secondsLeft(10_000, 500), 10);
  assert.equal(secondsLeft(10_000, 9_001), 1);
  assert.equal(secondsLeft(10_000, 10_000), 0);
  assert.equal(secondsLeft(10_000, 99_000), 0);
});

test("scoreGains reports only players whose score rose", () => {
  const before = [
    { name: "Churro", score: 3 },
    { name: "Flan", score: 5 },
  ];
  const after = [
    { name: "Churro", score: 7 },
    { name: "Flan", score: 5 },
    { name: "Tiramisu", score: 4 }, // just joined
  ];
  assert.deepEqual(scoreGains(before, after), { Churro: 4 });
  assert.deepEqual(scoreGains([], after), {});
});
