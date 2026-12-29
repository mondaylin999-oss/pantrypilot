import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import cors from "cors";
import express from "express";
import { maybeEnrichWithLlm, runPlanner } from "./agent.mjs";
import { db } from "./db.mjs";
import { reseed } from "./seed.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const app = express();
const port = Number(process.env.PORT || 8789);
const prod = process.argv.includes("--prod");

app.use(cors());
app.use(express.json());

function today() {
  return db.prepare("SELECT value FROM meta WHERE key = 'today'").get()?.value || "2026-12-28";
}

function snapshot() {
  return {
    today: today(),
    flatmates: db.prepare("SELECT * FROM flatmates ORDER BY name").all(),
    pantry: db.prepare("SELECT * FROM pantry ORDER BY expiry, name").all(),
    plan: latestPlan(),
  };
}

function latestPlan() {
  const row = db.prepare("SELECT payload FROM plans ORDER BY id DESC LIMIT 1").get();
  return row ? JSON.parse(row.payload) : null;
}

async function replan() {
  const state = snapshot();
  const cookedMealIds = (state.plan?.meals || []).filter((meal) => meal.cooked).map((meal) => meal.id);
  const plan = await maybeEnrichWithLlm(
    runPlanner({
      pantry: state.pantry,
      flatmates: state.flatmates,
      today: state.today,
      cookedMealIds,
    }),
  );
  db.prepare("INSERT INTO plans (created_at, payload) VALUES (?, ?)").run(
    new Date().toISOString(),
    JSON.stringify(plan),
  );
  return plan;
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, app: "PantryPilot" });
});

app.get("/api/state", (_req, res) => {
  res.json(snapshot());
});

app.post("/api/flatmates", (req, res) => {
  const { name, weekly_budget, diet, notes } = req.body || {};
  if (!name || !weekly_budget || !diet) {
    res.status(400).json({ error: "Name, weekly budget, and diet are required." });
    return;
  }
  db.prepare("INSERT INTO flatmates (name, weekly_budget, diet, notes) VALUES (?, ?, ?, ?)").run(
    name,
    Number(weekly_budget),
    diet,
    notes || "",
  );
  res.status(201).json(snapshot());
});

app.post("/api/pantry", (req, res) => {
  const { name, qty, unit, expiry, category } = req.body || {};
  if (!name || qty == null || !unit || !expiry) {
    res.status(400).json({ error: "Name, quantity, unit, and expiry are required." });
    return;
  }
  db.prepare("INSERT INTO pantry (name, qty, unit, expiry, category) VALUES (?, ?, ?, ?, ?)").run(
    name,
    Number(qty),
    unit,
    expiry,
    category || "other",
  );
  res.status(201).json(snapshot());
});

app.post("/api/pantry/:id/use", async (req, res) => {
  const item = db.prepare("SELECT * FROM pantry WHERE id = ?").get(Number(req.params.id));
  if (!item) {
    res.status(404).json({ error: "Item not found" });
    return;
  }
  const used = Number(req.body?.qty || 1);
  const nextQty = Math.max(0, Number((item.qty - used).toFixed(2)));
  db.prepare("UPDATE pantry SET qty = ? WHERE id = ?").run(nextQty, item.id);
  const plan = await replan();
  res.json({ ...snapshot(), plan });
});

app.post("/api/plan", async (_req, res) => {
  const plan = await replan();
  res.json({ ...snapshot(), plan });
});

app.post("/api/meals/:id/cook", async (req, res) => {
  const plan = latestPlan();
  if (!plan) {
    res.status(400).json({ error: "Run the planner first." });
    return;
  }
  const meal = plan.meals.find((item) => item.id === req.params.id);
  if (!meal) {
    res.status(404).json({ error: "Meal not found" });
    return;
  }
  const { RECIPES } = await import("./recipes.mjs");
  const recipe = RECIPES.find((item) => item.id === meal.recipeId);
  for (const ingredient of recipe.ingredients) {
    const row = db.prepare("SELECT * FROM pantry WHERE lower(name) = lower(?)").get(ingredient.name);
    if (!row) continue;
    const nextQty = Math.max(0, Number((row.qty - ingredient.qty).toFixed(2)));
    db.prepare("UPDATE pantry SET qty = ? WHERE id = ?").run(nextQty, row.id);
  }
  meal.cooked = true;
  db.prepare("INSERT INTO plans (created_at, payload) VALUES (?, ?)").run(
    new Date().toISOString(),
    JSON.stringify(plan),
  );
  const next = await replan();
  res.json({ ...snapshot(), plan: next });
});

app.post("/api/demo/reset", (_req, res) => {
  reseed(db);
  res.json(snapshot());
});

if (prod) {
  const dist = join(root, "dist");
  if (!existsSync(dist)) {
    console.error("Build the frontend first with npm run build.");
    process.exit(1);
  }
  app.use(express.static(dist));
  app.get("*", (_req, res) => {
    res.sendFile(join(dist, "index.html"));
  });
}

app.listen(port, "127.0.0.1", () => {
  console.log(`PantryPilot API on http://127.0.0.1:${port}`);
});
