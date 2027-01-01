/**
 * Standard Product shape: the "products" collection in MongoDB, and what /api/search,
 * /api/alternatives and /api/compare return. In MongoDB the id is stored as _id (a whole
 * number). The short names in brackets are the CSV columns, also used by /api/products.
 * null always means "we have no data", so the page can say so instead of guessing.
 * @typedef {Object} Product
 * @property {string} id
 * @property {string} brand       - (b) not null
 * @property {string} name        - (n) not null
 * @property {string} category    - (c) not null
 * @property {string} size        - (s) not null, pack size such as "1L" or "200g"
 * @property {string} subgroup    - used for finding alternatives, such as "Fresh Milk";
 *                                  the category when the CSV leaves it empty
 * @property {number} price       - (p) not null, RM
 * @property {string} emoji       - (e)
 * @property {'A'|'B'|'C'|null} ecoRating - (eco) null = not rated
 * @property {'in'|'low'|'out'|null} stock - (st) null = not checked
 * @property {number|null} sugar  - (su) per 100 g/ml
 * @property {number|null} carbs  - (ca) per 100 g/ml
 * @property {string} ingredients - (ing)
 * @property {string} aisle       - Store aisle location
 * @property {number|null} kcal   - per 100 g/ml
 * @property {number|null} pro    - protein per 100 g/ml
 * @property {number|null} fat    - fat per 100 g/ml
 * @property {number|null} na     - sodium (mg) per 100 g/ml
 * @property {string} company
 * @property {string} origin
 * @property {string} made
 * @property {boolean} umkm       - Micro-SME flag
 * @property {string} source
 * @property {string} img         - Image URL/path
 * @property {boolean|null} lactose - true = contains, false = lactose free, null = unknown
 */

const toNumOrNull = (val) => {
  if (val === undefined || val === null || val === "") return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
};

/**
 * Turn a MongoDB document or a row with short names into a Product.
 * @returns {Product}
 */
function normalizeProduct(row) {
  const category = row.category ?? row.c ?? "";
  return {
    id: String(row._id ?? row.id),
    brand: row.brand ?? row.b ?? "",
    name: row.name ?? row.n ?? "",
    category,
    size: row.size ?? row.s ?? "",
    subgroup: row.subgroup || category,
    price: Number(row.price ?? row.p),
    emoji: row.emoji ?? row.e ?? "",
    ecoRating: (row.ecoRating ?? row.eco) || null,
    stock: (row.stock ?? row.st) || null,
    sugar: toNumOrNull(row.sugar ?? row.su),
    carbs: toNumOrNull(row.carbs ?? row.ca),
    ingredients: row.ingredients ?? row.ing ?? "",
    aisle: row.aisle ?? "",
    kcal: toNumOrNull(row.kcal),
    pro: toNumOrNull(row.pro),
    fat: toNumOrNull(row.fat),
    na: toNumOrNull(row.na),
    company: row.company ?? "",
    origin: row.origin ?? "",
    made: row.made ?? "",
    umkm: row.umkm === true,
    source: row.source ?? "",
    img: row.img ?? "",
    lactose: typeof row.lactose === "boolean" ? row.lactose : null,
  };
}

/** The short-name format that public/index.html reads from /api/products. */
function toPageRow(p) {
  const { id, brand, name, category, size, price, emoji, ecoRating, stock, ...rest } = p;
  const { sugar, carbs, ingredients, subgroup, ...same } = rest;
  return {
    id: Number(id),
    b: brand,
    n: name,
    c: category,
    s: size,
    p: price,
    e: emoji,
    eco: ecoRating,
    st: stock,
    su: sugar,
    ca: carbs,
    ing: ingredients,
    ...same,
  };
}

module.exports = { normalizeProduct, toPageRow };
