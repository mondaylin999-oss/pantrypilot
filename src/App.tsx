import { useEffect, useMemo, useState, type FormEvent } from "react";

type Flatmate = {
  id: number;
  name: string;
  weekly_budget: number;
  diet: string;
  notes: string;
};

type PantryItem = {
  id: number;
  name: string;
  qty: number;
  unit: string;
  expiry: string;
  category: string;
};

type Meal = {
  id: string;
  date: string;
  slot: string;
  name: string;
  cooked: boolean;
};

type Plan = {
  mode: string;
  diet: string;
  groceryTotal: number;
  meals: Meal[];
  grocery: { name: string; qty: number; unit: string; price: number }[];
  split: { name: string; weeklyBudget: number; share: number; remaining: number }[];
  useSoon: { name: string; daysLeft: number; qty: number; unit: string }[];
  useSoonRecipes: string[];
  trace: { step: string; title: string; detail: string }[];
  note?: string;
};

type State = {
  today: string;
  flatmates: Flatmate[];
  pantry: PantryItem[];
  plan: Plan | null;
};

const DIET_LABELS: Record<string, string> = {
  none: "No restriction",
  vegetarian: "Vegetarian",
  vegan: "Vegan",
  "no-pork": "No pork",
};

async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data as T;
}

function daysUntil(expiry: string, today: string) {
  const start = Date.parse(`${today}T00:00:00`);
  const end = Date.parse(`${expiry}T00:00:00`);
  return Math.round((end - start) / 86_400_000);
}

function formatDay(iso: string) {
  const date = new Date(`${iso}T00:00:00`);
  return date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}

function dietLabel(diet: string) {
  return DIET_LABELS[diet] || diet;
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}

function expiryTone(days: number) {
  if (days <= 1) return "urgent";
  if (days <= 3) return "soon";
  return "ok";
}

function expiryLabel(days: number) {
  if (days < 0) return "Expired";
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  return `${days} days`;
}

export default function App() {
  const [state, setState] = useState<State | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [visibleSteps, setVisibleSteps] = useState(0);
  const isBrowserDemo = Boolean((globalThis as { __STATIC_APP_ID__?: string }).__STATIC_APP_ID__);

  async function load() {
    setState(await api<State>("/api/state"));
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, []);

  async function runPlan() {
    setBusy(true);
    setError("");
    setVisibleSteps(0);
    try {
      const next = await api<State>("/api/plan", { method: "POST" });
      setState(next);
      const steps = next.plan?.trace.length || 0;
      for (let i = 1; i <= steps; i += 1) {
        setVisibleSteps(i);
        await new Promise((resolve) => setTimeout(resolve, 380));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Planner failed");
    } finally {
      setBusy(false);
    }
  }

  async function addPantry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    try {
      setState(
        await api<State>("/api/pantry", {
          method: "POST",
          body: JSON.stringify({
            name: form.get("name"),
            qty: Number(form.get("qty")),
            unit: form.get("unit"),
            expiry: form.get("expiry"),
            category: form.get("category"),
          }),
        }),
      );
      formEl.reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add item");
    }
  }

  async function addFlatmate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    try {
      setState(
        await api<State>("/api/flatmates", {
          method: "POST",
          body: JSON.stringify({
            name: form.get("name"),
            weekly_budget: Number(form.get("weekly_budget")),
            diet: form.get("diet"),
            notes: form.get("notes"),
          }),
        }),
      );
      formEl.reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add flatmate");
    }
  }

  async function useItem(id: number) {
    setBusy(true);
    try {
      const next = await api<State>(`/api/pantry/${id}/use`, {
        method: "POST",
        body: JSON.stringify({ qty: 1 }),
      });
      setState(next);
      setVisibleSteps(next.plan?.trace.length || 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update item");
    } finally {
      setBusy(false);
    }
  }

  async function cookMeal(id: string) {
    setBusy(true);
    try {
      const next = await api<State>(`/api/meals/${encodeURIComponent(id)}/cook`, { method: "POST" });
      setState(next);
      setVisibleSteps(next.plan?.trace.length || 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not log the meal");
    } finally {
      setBusy(false);
    }
  }

  async function resetDemo() {
    setState(await api<State>("/api/demo/reset", { method: "POST" }));
    setVisibleSteps(0);
  }

  const mealsByDay = useMemo(() => {
    const groups = new Map<string, Meal[]>();
    for (const meal of state?.plan?.meals || []) {
      const list = groups.get(meal.date) || [];
      list.push(meal);
      groups.set(meal.date, list);
    }
    return [...groups.entries()];
  }, [state]);

  if (!state) {
    return (
      <div className="boot-screen">
        <div className="boot-mark" aria-hidden="true" />
        <p className="boot">Loading PantryPilot…</p>
      </div>
    );
  }

  const plan = state.plan;
  const trace = plan?.trace.slice(0, visibleSteps || plan.trace.length) || [];
  const useSoonCount = plan?.useSoon.length || state.pantry.filter((item) => daysUntil(item.expiry, state.today) <= 3).length;
  const cookedCount = plan?.meals.filter((meal) => meal.cooked).length || 0;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true" />
          <div>
            <p className="eyebrow">ChaiAndCode · Agentic meal planner</p>
            <h1>PantryPilot</h1>
          </div>
        </div>
        <div className="topbar-meta">
          {isBrowserDemo ? <span className="chip chip-demo">Browser demo</span> : null}
          <span className="chip">Demo date {state.today}</span>
        </div>
        <div className="actions">
          <button onClick={runPlan} disabled={busy}>
            {busy ? "Planning…" : "Run weekly agent"}
          </button>
          <button className="ghost" onClick={resetDemo}>
            Restore demo data
          </button>
        </div>
      </header>

      <main className="page">
        <section className="hero">
          <div>
            <p className="kicker">Shared kitchen, one weekly plan</p>
            <h2>Check the pantry, plan the meals, split the shop.</h2>
            <p className="lede">
              A shared-flat agent checks the pantry, plans the week, finds missing ingredients, and splits the grocery bill.
              Demo date: {state.today}.
            </p>
          </div>
          <ol className="hero-steps">
            <li>Check pantry</li>
            <li>Plan meals</li>
            <li>Find gaps</li>
            <li>Split costs</li>
          </ol>
        </section>

        {error ? <p className="error">{error}</p> : null}

        <section className="stats" aria-label="Kitchen snapshot">
          <article>
            <span>Flatmates</span>
            <strong>{state.flatmates.length}</strong>
          </article>
          <article>
            <span>Pantry items</span>
            <strong>{state.pantry.length}</strong>
          </article>
          <article>
            <span>Use soon</span>
            <strong>{useSoonCount}</strong>
          </article>
          <article>
            <span>{plan ? "Grocery total" : "Meals cooked"}</span>
            <strong>{plan ? `₹${plan.groceryTotal}` : cookedCount}</strong>
          </article>
        </section>

        <section className="grid two">
          <article className="panel">
            <div className="panel-head">
              <h2>Flatmates</h2>
              <span>{state.flatmates.length} people</span>
            </div>
            <ul className="people">
              {state.flatmates.map((mate) => (
                <li key={mate.id}>
                  <span className="avatar" aria-hidden="true">
                    {initials(mate.name)}
                  </span>
                  <div>
                    <strong>{mate.name}</strong>
                    <span>
                      {dietLabel(mate.diet)} · ₹{mate.weekly_budget}/week
                    </span>
                    <small>{mate.notes}</small>
                  </div>
                </li>
              ))}
            </ul>
            <form onSubmit={addFlatmate} className="stack-form">
              <p className="form-label">Add a flatmate</p>
              <div className="form-grid">
                <input name="name" placeholder="Name" required />
                <input name="weekly_budget" type="number" placeholder="Weekly budget" required />
                <select name="diet" defaultValue="none">
                  <option value="none">No restriction</option>
                  <option value="vegetarian">Vegetarian</option>
                  <option value="vegan">Vegan</option>
                  <option value="no-pork">No pork</option>
                </select>
                <input name="notes" placeholder="Notes" />
              </div>
              <button type="submit">Add flatmate</button>
            </form>
          </article>

          <article className="panel">
            <div className="panel-head">
              <h2>Pantry</h2>
              <span>Soonest expiry first</span>
            </div>
            <ul className="pantry-list">
              {state.pantry.map((item) => {
                const days = daysUntil(item.expiry, state.today);
                return (
                  <li key={item.id}>
                    <div>
                      <strong>{item.name}</strong>
                      <span>
                        {item.qty} {item.unit} · {item.category}
                      </span>
                    </div>
                    <span className={`expiry ${expiryTone(days)}`}>{expiryLabel(days)}</span>
                    <button className="small" onClick={() => useItem(item.id)} disabled={busy || item.qty <= 0}>
                      Use 1
                    </button>
                  </li>
                );
              })}
            </ul>
            <form onSubmit={addPantry} className="stack-form">
              <p className="form-label">Add a pantry item</p>
              <div className="form-grid pantry-form">
                <input name="name" placeholder="Item" required />
                <input name="qty" type="number" step="0.1" placeholder="Qty" required />
                <input name="unit" placeholder="Unit" required />
                <input name="expiry" type="date" required />
                <input name="category" placeholder="Category" defaultValue="veg" />
              </div>
              <button type="submit">Add item</button>
            </form>
          </article>
        </section>

        <section className="grid two">
          <article className="panel">
            <div className="panel-head">
              <h2>Agent trace</h2>
              <span>{plan ? `${trace.length} of ${plan.trace.length} steps` : "Waiting"}</span>
            </div>
            {!plan ? <p className="empty">Run the weekly agent to see each step.</p> : null}
            <ol className="trace">
              {trace.map((step, index) => (
                <li key={step.step}>
                  <span className="step-index">{index + 1}</span>
                  <div>
                    <strong>{step.title}</strong>
                    <p>{step.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
            {plan?.note ? <p className="note">{plan.note}</p> : null}
            {plan ? (
              <p className="mode">
                Planner mode: {plan.mode}. Shared diet: {plan.diet}.
              </p>
            ) : null}
          </article>

          <article className="panel">
            <div className="panel-head">
              <h2>Use soon</h2>
              <span>Expiry alerts</span>
            </div>
            {plan?.useSoon?.length ? (
              <ul className="alert-list">
                {plan.useSoon.map((item) => (
                  <li key={item.name}>
                    <strong>{item.name}</strong>
                    <span>
                      {item.qty} {item.unit} · {item.daysLeft} day(s) left
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="empty">Run the agent to see expiry alerts.</p>
            )}
            {plan?.useSoonRecipes?.length ? (
              <div className="recipe-row">
                <p>Suggested recipes</p>
                <div>
                  {plan.useSoonRecipes.map((recipe) => (
                    <span key={recipe} className="chip">
                      {recipe}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </article>
        </section>

        {plan ? (
          <section className="grid plan-grid">
            <article className="panel">
              <div className="panel-head">
                <h2>Weekly meal plan</h2>
                <span>
                  {cookedCount}/{plan.meals.length} cooked
                </span>
              </div>
              <div className="week">
                {mealsByDay.map(([date, meals]) => (
                  <section key={date} className="day-card">
                    <h3>{formatDay(date)}</h3>
                    {meals.map((meal) => (
                      <div key={meal.id} className={`meal ${meal.cooked ? "is-cooked" : ""}`}>
                        <div>
                          <span className="slot">{meal.slot}</span>
                          <strong>{meal.name}</strong>
                        </div>
                        {meal.cooked ? (
                          <span className="cooked-pill">Cooked</span>
                        ) : (
                          <button className="small" onClick={() => cookMeal(meal.id)} disabled={busy}>
                            Log cooked
                          </button>
                        )}
                      </div>
                    ))}
                  </section>
                ))}
              </div>
            </article>
            <article className="panel receipt">
              <div className="panel-head">
                <h2>Grocery list · ₹{plan.groceryTotal}</h2>
                <span>Estimated shop</span>
              </div>
              <ul className="grocery">
                {plan.grocery.map((item) => (
                  <li key={item.name}>
                    <span>
                      {item.name}
                      <small>
                        {item.qty} {item.unit}
                      </small>
                    </span>
                    <strong>₹{item.price}</strong>
                  </li>
                ))}
              </ul>
              <h3>Split</h3>
              <ul className="split">
                {plan.split.map((row) => {
                  const used = row.weeklyBudget ? Math.min(100, Math.round((row.share / row.weeklyBudget) * 100)) : 0;
                  return (
                    <li key={row.name}>
                      <div className="split-row">
                        <strong>{row.name}</strong>
                        <span>
                          pays ₹{row.share} · budget left ₹{row.remaining}
                        </span>
                      </div>
                      <div className="meter" aria-hidden="true">
                        <span style={{ width: `${used}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </article>
          </section>
        ) : null}
      </main>

      <div className="mobile-dock">
        <button onClick={runPlan} disabled={busy}>
          {busy ? "Planning…" : "Run weekly agent"}
        </button>
        <button className="ghost" onClick={resetDemo}>
          Restore demo data
        </button>
      </div>
    </div>
  );
}
