// Product rules with no database or HTTP code. Every function takes Product objects
// (see productShape.js). The rules match the Finder in public/index.html.

/** Food, Drinks or Household: the three groups shown in the app. */
function groupOf(p) {
  if (/household|softener|clean|laundry/i.test(p.category)) return "Household";
  return /dairy|beverage|drink/i.test(p.category) ? "Drinks" : "Food";
}

const isEdible = (p) => groupOf(p) !== "Household";
const isLocal = (p) => p.origin === "Malaysia" || p.umkm;
const isAvailable = (p) => p.stock === "in" || p.stock === "low";
const byPrice = (a, b) => a.price - b.price;

const GOALS = {
  su: (p) => isEdible(p) && p.sugar !== null && p.sugar <= 5,
  ca: (p) => isEdible(p) && p.carbs !== null && p.carbs <= 10,
  eco: (p) => p.greenScore === "A+" || p.greenScore === "A",
  lf: (p) => p.category === "Dairy" && p.lactose === false,
};

const SORTS = {
  low: byPrice,
  high: (a, b) => b.price - a.price,
  name: (a, b) => a.name.localeCompare(b.name),
};

/**
 * @param {import("./productShape").Product[]} products
 * @param {{q?: string, category?: string, maxPrice?: number|null, goal?: string,
 *   local?: boolean, hideOut?: boolean, hideLowGreen?: boolean, sort?: string}} options
 */
function filterProducts(products, options = {}) {
  const { category, maxPrice = null, goal, local, hideOut, hideLowGreen, sort } = options;
  const term = (options.q || "").trim().toLowerCase();
  const wanted = (category || "All").toLowerCase();
  const list = products.filter(
    (p) =>
      (!term || `${p.brand} ${p.name}`.toLowerCase().includes(term)) &&
      (wanted === "all" ||
        groupOf(p).toLowerCase() === wanted ||
        p.category.toLowerCase() === wanted) &&
      (maxPrice === null || p.price <= maxPrice) &&
      (!goal || GOALS[goal](p)) &&
      (!local || isLocal(p)) &&
      (!hideOut || p.stock !== "out") &&
      (!hideLowGreen || !["E", "F"].includes(p.greenScore)),
  );
  return sort ? list.sort(SORTS[sort]) : list;
}

/**
 * Other brands in the same group, cheapest first. Out-of-stock items are kept
 * so the page can show them with the basket button greyed out.
 */
function findAlternatives(products, target) {
  return products
    .filter((p) => p.subgroup === target.subgroup && p.brand !== target.brand)
    .sort(byPrice);
}

/**
 * The one product to suggest when the target is out of stock: the cheapest alternative
 * that is on the shelf. It never drops a lactose-free status the
 * shopper had. Returns null when nothing is safe to suggest.
 */
function findFallback(alternatives, target) {
  return (
    alternatives.find((p) => isAvailable(p) && (target.lactose !== false || p.lactose === false)) ||
    null
  );
}

/**
 * Ids with the best value in each row. Unknown values never win, and a row where every
 * product ties has no winner.
 */
function bestValues(products) {
  const lowest = [
    "price",
    ...(products.every(isEdible) ? ["calories", "sugar", "carbs", "fat", "sodium"] : []),
  ];
  const highest = products.every(isEdible) ? ["protein"] : [];
  const pick = (field, choose) => {
    const known = products.map((p) => p[field]).filter((v) => v !== null);
    if (!known.length) return [];
    const winners = products.filter((p) => p[field] === choose(...known));
    return winners.length < products.length ? winners.map((p) => p.id) : [];
  };
  return Object.fromEntries([
    ...lowest.map((f) => [f, pick(f, Math.min)]),
    ...highest.map((f) => [f, pick(f, Math.max)]),
  ]);
}

module.exports = { filterProducts, findAlternatives, findFallback, bestValues, GOALS, SORTS };
