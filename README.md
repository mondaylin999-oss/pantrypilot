# PantryPilot

Agentic meal and grocery planner for a shared student flat. Built for **ChaiAndCode**.

The agent reads the shared pantry and each flatmate's budget and diet, plans the week's meals, lists missing ingredients, and splits the grocery cost. Each step is shown in a visible trace: check pantry, plan meals, find gaps, split costs. Logging a cooked meal or using an item updates inventory and revises the plan.

The planner is rule-based by default, so the demo runs with no paid API. If `GROQ_API_KEY` is set, the agent can add a short model note after the rule-based plan. If that call fails, the rule-based plan stays.

## Run locally

Requirements: Node.js 22 or newer. The API uses Node's built-in SQLite module.

```bash
cd pantrypilot
npm install
npm run dev
```

Open [http://127.0.0.1:5175](http://127.0.0.1:5175).

The API listens on [http://127.0.0.1:8789](http://127.0.0.1:8789).

### Production-style local run

```bash
npm install
npm run build
npm start
```

Open [http://127.0.0.1:8789](http://127.0.0.1:8789).

### Optional live model note

```bash
GROQ_API_KEY=your_key npm run dev
```

Without a key, **Run weekly agent** still produces a full plan.

## Seeded demo data

`data/seed.json` loads four flatmates and a starter pantry, including spinach, bread, and tomatoes that expire soon. Demo date is 28 Dec 2026 so expiry alerts stay stable.

Use **Restore demo data** to reset.

## Main workflow

1. Review the seeded flatmates and pantry.
2. Click **Run weekly agent**. Watch the four trace steps.
3. Read the meal plan, use-soon alerts, grocery list, and cost split.
4. Click **Use 1** on spinach or **Log cooked** on a meal. The agent replans from the new inventory.
5. Add a pantry item or flatmate if you want to change the constraints, then run the agent again.

## Idea PDF

Round 1 asks for a structured PDF. This zip includes:

- `PantryPilot-idea.pdf`
- `PantryPilot-idea.md` (source)

## Round 3 improvement ideas

If this project continues past the prototype, three named improvements are:

1. Expiry-based recipe suggestions that rank leftover quantities, not only dates
2. Cost history across weeks
3. Shared notifications when a staple hits zero

## Limitations

- Shared meals follow the strictest diet in the flat, so one vegan flatmate makes the week vegan.
- Grocery prices are demo estimates, not live store prices.
- Data stays in a local SQLite file.

## GitHub Pages demo

The docs/ folder is a static copy of this app for GitHub Pages. It runs entirely in the browser. There is no Node or Python server on Pages.

The original server behavior is included in docs/static-api.js, with the seeded demo data. Requests the app would send to /api are handled in the page. Changes that the original app saved on the server are stored in this browser's localStorage, so they stay after a reload on the same browser and are not shared with anyone else. Asset paths are relative, so the demo works from https://mondaylin999-oss.github.io/pantrypilot/docs/.

To publish it, set GitHub Pages to deploy from the main branch and the /docs folder. To try it locally, serve this repository folder with any static file server and open /docs/. Opening docs/index.html directly from disk may not load the scripts.

The source app at the repository root still runs with its own local server, as described above. The GitHub Pages copy in docs/ uses the same interface, with asset paths kept relative so the demo continues to load from /pantrypilot/.
