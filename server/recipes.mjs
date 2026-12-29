export const RECIPES = [
  {
    id: "dal-rice",
    name: "Dal and rice",
    diet: "vegan",
    cost: 90,
    ingredients: [
      { name: "Toor dal", qty: 0.2, unit: "kg", price: 28 },
      { name: "Rice", qty: 0.3, unit: "kg", price: 18 },
      { name: "Onion", qty: 1, unit: "pcs", price: 6 },
      { name: "Tomato", qty: 1, unit: "pcs", price: 8 },
    ],
  },
  {
    id: "palak-dal",
    name: "Palak dal",
    diet: "vegan",
    cost: 80,
    ingredients: [
      { name: "Toor dal", qty: 0.15, unit: "kg", price: 22 },
      { name: "Spinach", qty: 1, unit: "bunch", price: 20 },
      { name: "Onion", qty: 1, unit: "pcs", price: 6 },
      { name: "Tomato", qty: 1, unit: "pcs", price: 8 },
    ],
  },
  {
    id: "aloo-jeera",
    name: "Aloo jeera with rice",
    diet: "vegan",
    cost: 70,
    ingredients: [
      { name: "Potato", qty: 0.4, unit: "kg", price: 16 },
      { name: "Rice", qty: 0.3, unit: "kg", price: 18 },
      { name: "Onion", qty: 1, unit: "pcs", price: 6 },
    ],
  },
  {
    id: "chana-masala",
    name: "Chickpea masala",
    diet: "vegan",
    cost: 95,
    ingredients: [
      { name: "Chickpeas", qty: 0.2, unit: "kg", price: 30 },
      { name: "Onion", qty: 1, unit: "pcs", price: 6 },
      { name: "Tomato", qty: 2, unit: "pcs", price: 16 },
      { name: "Rice", qty: 0.25, unit: "kg", price: 15 },
    ],
  },
  {
    id: "tomato-pasta",
    name: "Tomato spinach pasta",
    diet: "vegan",
    cost: 85,
    ingredients: [
      { name: "Pasta", qty: 0.25, unit: "kg", price: 28 },
      { name: "Tomato", qty: 2, unit: "pcs", price: 16 },
      { name: "Spinach", qty: 1, unit: "bunch", price: 20 },
    ],
  },
  {
    id: "veg-pulao",
    name: "Vegetable pulao",
    diet: "vegan",
    cost: 100,
    ingredients: [
      { name: "Rice", qty: 0.35, unit: "kg", price: 21 },
      { name: "Onion", qty: 1, unit: "pcs", price: 6 },
      { name: "Potato", qty: 0.2, unit: "kg", price: 8 },
      { name: "Carrot", qty: 2, unit: "pcs", price: 12 },
    ],
  },
  {
    id: "masoor-khichdi",
    name: "Masoor khichdi",
    diet: "vegan",
    cost: 75,
    ingredients: [
      { name: "Rice", qty: 0.25, unit: "kg", price: 15 },
      { name: "Masoor dal", qty: 0.15, unit: "kg", price: 24 },
      { name: "Onion", qty: 1, unit: "pcs", price: 6 },
    ],
  },
  {
    id: "tomato-toast",
    name: "Tomato toast and salad",
    diet: "vegan",
    cost: 60,
    ingredients: [
      { name: "Bread", qty: 1, unit: "loaf", price: 35 },
      { name: "Tomato", qty: 2, unit: "pcs", price: 16 },
      { name: "Onion", qty: 1, unit: "pcs", price: 6 },
    ],
  },
  {
    id: "lemon-rice",
    name: "Lemon rice",
    diet: "vegan",
    cost: 55,
    ingredients: [
      { name: "Rice", qty: 0.3, unit: "kg", price: 18 },
      { name: "Lemon", qty: 2, unit: "pcs", price: 10 },
    ],
  },
  {
    id: "paneer-bhurji",
    name: "Paneer bhurji",
    diet: "vegetarian",
    cost: 140,
    ingredients: [
      { name: "Paneer", qty: 0.2, unit: "kg", price: 80 },
      { name: "Onion", qty: 1, unit: "pcs", price: 6 },
      { name: "Tomato", qty: 1, unit: "pcs", price: 8 },
    ],
  },
  {
    id: "egg-fried-rice",
    name: "Egg fried rice",
    diet: "eggetarian",
    cost: 90,
    ingredients: [
      { name: "Rice", qty: 0.3, unit: "kg", price: 18 },
      { name: "Eggs", qty: 4, unit: "pcs", price: 28 },
      { name: "Onion", qty: 1, unit: "pcs", price: 6 },
    ],
  },
  {
    id: "chicken-curry",
    name: "Chicken curry",
    diet: "none",
    cost: 180,
    ingredients: [
      { name: "Chicken", qty: 0.5, unit: "kg", price: 140 },
      { name: "Onion", qty: 2, unit: "pcs", price: 12 },
      { name: "Tomato", qty: 2, unit: "pcs", price: 16 },
    ],
  },
];

const DIET_RANK = { vegan: 0, vegetarian: 1, eggetarian: 2, "no-pork": 3, none: 4 };

export function sharedDiet(flatmates) {
  let strictest = "none";
  for (const mate of flatmates) {
    const diet = mate.diet || "none";
    if ((DIET_RANK[diet] ?? 4) < (DIET_RANK[strictest] ?? 4)) strictest = diet;
  }
  if (strictest === "no-pork") return "none";
  return strictest;
}

export function recipeAllowed(recipe, diet) {
  if (diet === "vegan") return recipe.diet === "vegan";
  if (diet === "vegetarian") return recipe.diet === "vegan" || recipe.diet === "vegetarian";
  if (diet === "eggetarian") return recipe.diet !== "none";
  return true;
}
