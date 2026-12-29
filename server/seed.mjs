import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const seedPath = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "seed.json");

export function seedIfEmpty(db) {
  const count = db.prepare("SELECT COUNT(*) AS n FROM flatmates").get().n;
  if (count > 0) return;
  const seed = JSON.parse(readFileSync(seedPath, "utf8"));
  db.prepare("INSERT INTO meta (key, value) VALUES ('today', ?)").run(seed.today);
  const mate = db.prepare(
    "INSERT INTO flatmates (name, weekly_budget, diet, notes) VALUES (?, ?, ?, ?)",
  );
  for (const row of seed.flatmates) mate.run(row.name, row.weekly_budget, row.diet, row.notes);
  const item = db.prepare(
    "INSERT INTO pantry (name, qty, unit, expiry, category) VALUES (?, ?, ?, ?, ?)",
  );
  for (const row of seed.pantry) item.run(row.name, row.qty, row.unit, row.expiry, row.category);
}

export function reseed(db) {
  db.exec("DELETE FROM plans; DELETE FROM pantry; DELETE FROM flatmates; DELETE FROM meta;");
  seedIfEmpty(db);
}
