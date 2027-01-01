/**
 * Standard Product shape: the "products" collection in MongoDB, the CSV columns, and what
 * every /api endpoint returns. In MongoDB the id is stored as _id
 * (a whole number). null always means "we have no data", so the page can say so.
 * @typedef {Object} Product
 * @property {string} id
 * @property {string} brand       - not null
 * @property {string} name        - not null
 * @property {string} category    - not null
 * @property {string} subgroup    - used for finding alternatives, such as "Fresh Milk";
 *                                  the category when the CSV leaves it empty
 * @property {string} size        - not null, pack size such as "1L" or "200g"
 * @property {number} price       - not null, RM
 * @property {'in'|'low'|'out'|null} stock - null = not checked
 * @property {string} aisle       - Store aisle location
 * @property {string} image       - Image URL/path
 * @property {string} ingredients
 * @property {number|null} calories - kcal per 100 g/ml
 * @property {number|null} sugar  - g per 100 g/ml
 * @property {number|null} carbs  - g per 100 g/ml
 * @property {number|null} protein - g per 100 g/ml
 * @property {number|null} fat    - g per 100 g/ml
 * @property {number|null} sodium - mg per 100 g/ml
 * @property {'A+'|'A'|'B'|'C'|'D'|'E'|'F'|null} greenScore - environmental grade from Open
 *                                  Food Facts, A+ is best, null = not rated
 * @property {string} brandScore  - sustainability score or certificate of the company behind the
 *                                  brand, with its source, such as "85% (WWF Palm Oil 2026)"
 * @property {string} company
 * @property {string} origin      - country of the brand
 * @property {string} made        - country of manufacture
 * @property {boolean} umkm       - Micro-SME flag
 * @property {boolean|null} lactose - true = contains, false = lactose free, null = unknown
 */

// Short names used only by older CSV files and the offline demo data.
const SHORT_NAMES = {
  b: "brand",
  n: "name",
  c: "category",
  s: "size",
  p: "price",
  st: "stock",
  img: "image",
  ing: "ingredients",
  kcal: "calories",
  su: "sugar",
  ca: "carbs",
  pro: "protein",
  na: "sodium",
  eco: "greenScore",
};

/** Rename short keys to full names. Other keys stay as they are. */
const withFullNames = (row) =>
  Object.fromEntries(
    Object.entries(row).map(([key, value]) => [
      key === "ecoRating" ? "greenScore" : SHORT_NAMES[key] || key,
      value,
    ]),
  );

const toNumOrNull = (val) => {
  if (val === undefined || val === null || val === "") return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
};

/**
 * Turn a MongoDB document or a row with short names into a Product.
 * @returns {Product}
 */
function normalizeProduct(input) {
  const row = withFullNames(input);
  const category = row.category ?? "";
  return {
    id: String(row._id ?? row.id),
    brand: row.brand ?? "",
    name: row.name ?? "",
    category,
    subgroup: row.subgroup || category,
    size: row.size ?? "",
    price: Number(row.price),
    stock: row.stock || null,
    aisle: row.aisle ?? "",
    image: row.image ?? "",
    ingredients: row.ingredients ?? "",
    calories: toNumOrNull(row.calories),
    sugar: toNumOrNull(row.sugar),
    carbs: toNumOrNull(row.carbs),
    protein: toNumOrNull(row.protein),
    fat: toNumOrNull(row.fat),
    sodium: toNumOrNull(row.sodium),
    greenScore: row.greenScore || null,
    brandScore: row.brandScore ?? "",
    company: row.company ?? "",
    origin: row.origin ?? "",
    made: row.made ?? "",
    umkm: row.umkm === true,
    lactose: typeof row.lactose === "boolean" ? row.lactose : null,
  };
}

module.exports = { normalizeProduct, withFullNames };
