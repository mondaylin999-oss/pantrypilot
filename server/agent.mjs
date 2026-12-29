import { RECIPES, recipeAllowed, sharedDiet } from "./recipes.mjs";

function daysUntil(expiry, today) {
  const ms = new Date(expiry).getTime() - new Date(today).getTime();
  return Math.round(ms / 86400000);
}

function pantryMap(pantry) {
  const map = new Map();
  for (const item of pantry) map.set(item.name.toLowerCase(), { ...item });
  return map;
}

function missingFor(recipe, stock) {
  const gaps = [];
  for (const ingredient of recipe.ingredients) {
    const have = stock.get(ingredient.name.toLowerCase());
    const available = have ? Number(have.qty) : 0;
    if (available + 1e-9 < ingredient.qty) {
      gaps.push({
        name: ingredient.name,
        qty: Number((ingredient.qty - available).toFixed(2)),
        unit: ingredient.unit,
        price: ingredient.price,
      });
    }
  }
  return gaps;
}

function consume(recipe, stock) {
  for (const ingredient of recipe.ingredients) {
    const key = ingredient.name.toLowerCase();
    const have = stock.get(key);
    if (!have) continue;
    have.qty = Math.max(0, Number((have.qty - ingredient.qty).toFixed(2)));
  }
}

function expiryScore(recipe, pantry, today, stock) {
  let score = 0;
  for (const ingredient of recipe.ingredients) {
    const item = pantry.find((row) => row.name.toLowerCase() === ingredient.name.toLowerCase());
    if (!item) continue;
    const remaining = stock ? Number(stock.get(item.name.toLowerCase())?.qty || 0) : Number(item.qty);
    if (remaining <= 0) continue;
    const days = daysUntil(item.expiry, today);
    if (days <= 3) score += 5;
    else if (days <= 7) score += 2;
  }
  return score;
}

export function runPlanner({ pantry, flatmates, today, cookedMealIds = [] }) {
  const trace = [];
  const diet = sharedDiet(flatmates);
  const weeklyBudget = flatmates.reduce((sum, mate) => sum + Number(mate.weekly_budget), 0);

  const useSoon = pantry
    .map((item) => ({ ...item, daysLeft: daysUntil(item.expiry, today) }))
    .filter((item) => item.daysLeft <= 3)
    .sort((a, b) => a.daysLeft - b.daysLeft);

  trace.push({
    step: "check_pantry",
    title: "Check pantry",
    detail: `${pantry.length} items on the shelf. ${useSoon.length} expire within 3 days. Shared diet for cooked meals: ${diet}. Combined weekly budget: ₹${weeklyBudget}.`,
    data: { useSoon, diet, weeklyBudget },
  });

  const allowed = RECIPES.filter((recipe) => recipeAllowed(recipe, diet));
  const stock = pantryMap(pantry);
  const meals = [];
  const slots = ["Lunch", "Dinner"];
  let plannedCost = 0;

  for (let day = 0; day < 7; day += 1) {
    const date = new Date(today);
    date.setDate(date.getDate() + day);
    const iso = date.toISOString().slice(0, 10);
    for (const slot of slots) {
      const ranked = allowed
        .map((recipe) => {
          const gaps = missingFor(recipe, stock);
          const gapCost = gaps.reduce((sum, gap) => sum + gap.price, 0);
          const usedCount = meals.filter((meal) => meal.recipeId === recipe.id).length;
          const last = meals.at(-1);
          return {
            recipe,
            gaps,
            gapCost,
            score:
              expiryScore(recipe, pantry, today, stock) * 10 -
              gapCost -
              usedCount * 18 -
              (last?.recipeId === recipe.id ? 30 : 0),
          };
        })
        .sort((a, b) => b.score - a.score);
      const pick =
        ranked.find((item) => plannedCost + item.gapCost <= weeklyBudget && item.recipe.id !== meals.at(-1)?.recipeId) ||
        ranked.find((item) => plannedCost + item.gapCost <= weeklyBudget) ||
        ranked[0];
      consume(pick.recipe, stock);
      plannedCost += pick.gapCost;
      meals.push({
        id: `${iso}-${slot.toLowerCase()}`,
        date: iso,
        slot,
        recipeId: pick.recipe.id,
        name: pick.recipe.name,
        diet: pick.recipe.diet,
        estimatedCost: pick.recipe.cost,
        cooked: cookedMealIds.includes(`${iso}-${slot.toLowerCase()}`),
      });
    }
  }

  trace.push({
    step: "plan_meals",
    title: "Plan meals",
    detail: `Built ${meals.length} shared meals for the week, preferring recipes that use items close to expiry and staying near the ₹${weeklyBudget} grocery budget.`,
    data: { meals: meals.map((meal) => `${meal.date} ${meal.slot}: ${meal.name}`) },
  });

  const groceryMap = new Map();
  const freshStock = pantryMap(pantry);
  for (const meal of meals) {
    if (meal.cooked) continue;
    const recipe = RECIPES.find((item) => item.id === meal.recipeId);
    for (const gap of missingFor(recipe, freshStock)) {
      const key = gap.name.toLowerCase();
      const current = groceryMap.get(key) || { ...gap, qty: 0, price: 0 };
      current.qty = Number((current.qty + gap.qty).toFixed(2));
      current.price += gap.price;
      groceryMap.set(key, current);
    }
    consume(recipe, freshStock);
  }
  const grocery = [...groceryMap.values()];
  const groceryTotal = grocery.reduce((sum, item) => sum + item.price, 0);

  trace.push({
    step: "find_gaps",
    title: "Find gaps",
    detail: grocery.length
      ? `${grocery.length} ingredients are short. Estimated grocery total: ₹${groceryTotal}.`
      : "The pantry already covers the planned meals.",
    data: { grocery, groceryTotal },
  });

  const share = flatmates.length ? Math.round(groceryTotal / flatmates.length) : 0;
  const split = flatmates.map((mate) => ({
    name: mate.name,
    weeklyBudget: mate.weekly_budget,
    share,
    remaining: mate.weekly_budget - share,
  }));

  trace.push({
    step: "split_costs",
    title: "Split costs",
    detail: `₹${groceryTotal} split equally across ${flatmates.length} flatmates, ₹${share} each.`,
    data: { split },
  });

  const useSoonRecipes = allowed
    .filter((recipe) => expiryScore(recipe, pantry, today) > 0)
    .slice(0, 4)
    .map((recipe) => recipe.name);

  return {
    mode: "rules",
    today,
    diet,
    weeklyBudget,
    meals,
    grocery,
    groceryTotal,
    split,
    useSoon,
    useSoonRecipes,
    trace,
  };
}

export async function maybeEnrichWithLlm(plan, env = process.env) {
  if (!env.GROQ_API_KEY && !env.GEMINI_API_KEY) return plan;
  try {
    const prompt = `Give one short sentence of cooking advice for this shared flat meal plan: ${plan.meals
      .slice(0, 4)
      .map((meal) => meal.name)
      .join(", ")}.`;
    let note = "";
    if (env.GROQ_API_KEY) {
      const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.GROQ_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "llama-3.1-8b-instant",
          messages: [{ role: "user", content: prompt }],
        }),
      });
      const data = await response.json();
      note = data.choices?.[0]?.message?.content || "";
    }
    if (!note) return plan;
    return {
      ...plan,
      mode: "llm-assisted",
      trace: [
        ...plan.trace,
        { step: "llm_note", title: "Optional model note", detail: note.trim(), data: {} },
      ],
    };
  } catch {
    return { ...plan, note: "Live model unavailable. Rule-based plan kept." };
  }
}
