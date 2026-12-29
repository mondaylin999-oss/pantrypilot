import { useEffect, useState, type FormEvent } from "react";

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

async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data as T;
}

export default function App() {
  const [state, setState] = useState<State | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [visibleSteps, setVisibleSteps] = useState(0);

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

  if (!state) return <p className="boot">Loading PantryPilot…</p>;

  const plan = state.plan;
  const trace = plan?.trace.slice(0, visibleSteps || plan.trace.length) || [];

  return (
    <div className="page">
      <header>
        <div>
          <p className="eyebrow">ChaiAndCode · Agentic meal planner</p>
          <h1>PantryPilot</h1>
          <p>
            A shared-flat agent checks the pantry, plans the week, finds missing ingredients, and splits the grocery bill.
            Demo date: {state.today}.
          </p>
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

      {error ? <p className="error">{error}</p> : null}

      <section className="grid">
        <article className="panel">
          <h2>Flatmates</h2>
          <ul className="plain">
            {state.flatmates.map((mate) => (
              <li key={mate.id}>
                <strong>{mate.name}</strong>
                <span>
                  {mate.diet} · ₹{mate.weekly_budget}/week
                </span>
                <small>{mate.notes}</small>
              </li>
            ))}
          </ul>
          <form onSubmit={addFlatmate}>
            <input name="name" placeholder="Name" required />
            <input name="weekly_budget" type="number" placeholder="Weekly budget" required />
            <select name="diet" defaultValue="none">
              <option value="none">No restriction</option>
              <option value="vegetarian">Vegetarian</option>
              <option value="vegan">Vegan</option>
              <option value="no-pork">No pork</option>
            </select>
            <input name="notes" placeholder="Notes" />
            <button type="submit">Add flatmate</button>
          </form>
        </article>

        <article className="panel">
          <h2>Pantry</h2>
          <table>
            <thead>
              <tr>
                <th>Item</th>
                <th>Qty</th>
                <th>Expiry</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {state.pantry.map((item) => (
                <tr key={item.id}>
                  <td>{item.name}</td>
                  <td>
                    {item.qty} {item.unit}
                  </td>
                  <td>{item.expiry}</td>
                  <td>
                    <button className="small" onClick={() => useItem(item.id)} disabled={busy || item.qty <= 0}>
                      Use 1
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <form onSubmit={addPantry}>
            <input name="name" placeholder="Item" required />
            <input name="qty" type="number" step="0.1" placeholder="Qty" required />
            <input name="unit" placeholder="Unit" required />
            <input name="expiry" type="date" required />
            <input name="category" placeholder="Category" defaultValue="veg" />
            <button type="submit">Add item</button>
          </form>
        </article>
      </section>

      <section className="grid">
        <article className="panel">
          <h2>Agent trace</h2>
          {!plan ? <p>Run the weekly agent to see each step.</p> : null}
          <ol className="trace">
            {trace.map((step) => (
              <li key={step.step}>
                <strong>{step.title}</strong>
                <p>{step.detail}</p>
              </li>
            ))}
          </ol>
          {plan?.note ? <p>{plan.note}</p> : null}
          {plan ? <p className="mode">Planner mode: {plan.mode}. Shared diet: {plan.diet}.</p> : null}
        </article>

        <article className="panel">
          <h2>Use soon</h2>
          {plan?.useSoon?.length ? (
            <ul>
              {plan.useSoon.map((item) => (
                <li key={item.name}>
                  {item.name}: {item.qty} {item.unit}, {item.daysLeft} day(s) left
                </li>
              ))}
            </ul>
          ) : (
            <p>Run the agent to see expiry alerts.</p>
          )}
          {plan?.useSoonRecipes?.length ? (
            <p>Suggested recipes: {plan.useSoonRecipes.join(", ")}</p>
          ) : null}
        </article>
      </section>

      {plan ? (
        <section className="grid">
          <article className="panel">
            <h2>Weekly meal plan</h2>
            <table>
              <thead>
                <tr>
                  <th>When</th>
                  <th>Meal</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {plan.meals.map((meal) => (
                  <tr key={meal.id}>
                    <td>
                      {meal.date} · {meal.slot}
                    </td>
                    <td>{meal.name}</td>
                    <td>
                      {meal.cooked ? (
                        "Cooked"
                      ) : (
                        <button className="small" onClick={() => cookMeal(meal.id)} disabled={busy}>
                          Log cooked
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </article>
          <article className="panel">
            <h2>Grocery list · ₹{plan.groceryTotal}</h2>
            <ul>
              {plan.grocery.map((item) => (
                <li key={item.name}>
                  {item.name}: {item.qty} {item.unit} · ₹{item.price}
                </li>
              ))}
            </ul>
            <h3>Split</h3>
            <ul>
              {plan.split.map((row) => (
                <li key={row.name}>
                  {row.name} pays ₹{row.share} · budget left ₹{row.remaining}
                </li>
              ))}
            </ul>
          </article>
        </section>
      ) : null}
    </div>
  );
}
