import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";

export function openScores(dbPath) {
  if (dbPath !== ":memory:") mkdirSync(dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec(`CREATE TABLE IF NOT EXISTS games (
    id INTEGER PRIMARY KEY,
    finished_at TEXT NOT NULL,
    duration_ms INTEGER NOT NULL
  )`);
  const insert = db.prepare("INSERT INTO games (finished_at, duration_ms) VALUES (?, ?)");
  const best = db.prepare("SELECT duration_ms FROM games ORDER BY duration_ms ASC LIMIT ?");

  return {
    record(durationMs) {
      insert.run(new Date().toISOString(), Math.round(durationMs));
    },
    top(n = 10) {
      return best.all(n).map((row) => row.duration_ms);
    },
    close() {
      db.close();
    },
  };
}
