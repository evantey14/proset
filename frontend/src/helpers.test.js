import { test } from "node:test";
import assert from "node:assert/strict";
import { findSet, formatDuration, intToBinaryArray, togglePresence } from "./helpers.js";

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
