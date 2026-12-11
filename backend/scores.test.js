import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openScores } from "./scores.js";

test("records and returns top 10 ascending", () => {
  const s = openScores(":memory:");
  for (const d of [500, 100, 300, 200, 400, 600, 700, 800, 900, 1000, 1100]) s.record(d);
  assert.deepEqual(s.top(), [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000]);
  assert.deepEqual(s.top(2), [100, 200]);
  s.close();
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
