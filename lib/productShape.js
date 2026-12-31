/**
 * Standard Product shape matching the PurePick database schema (supabase.sql)
 * @typedef {Object} Product
 * @property {string} id
 * @property {string} brand       - (b) not null
 * @property {string} name        - (n) not null
 * @property {string} category    - (c) not null
 * @property {string} subgroup    - (s) not null (used for finding alternatives)
 * @property {number} price       - (p) not null
 * @property {string} emoji       - (e)
 * @property {'A'|'B'|'C'} ecoRating - (eco)
 * @property {'in'|'low'|'out'} stock - (st)
 * @property {number|null} sugar  - (su)
 * @property {number|null} carbs  - (ca)
 * @property {string} ingredients - (ing)
 * @property {string} halal       - JAKIM cert no.
 * @property {string} aisle       - Store aisle location
 * @property {number|null} kcal   - per 100 g/ml
 * @property {number|null} pro    - protein per 100 g/ml
 * @property {number|null} fat    - fat per 100 g/ml
 * @property {number|null} na     - sodium per 100 g/ml
 * @property {string} company
 * @property {string} origin
 * @property {string} made
 * @property {boolean} umkm       - Micro-SME flag
 * @property {string} source
 * @property {string} img         - Image URL/path
 * @property {boolean} lactose
 */

const toNumOrNull = (val) => {
  if (val === undefined || val === null || val === '') return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
};

function normalizeProduct(doc) {
  return {
    id: String(doc._id ?? doc.id),
    brand: doc.brand ?? doc.b ?? '',
    name: doc.name ?? doc.n ?? '',
    category: doc.category ?? doc.c ?? '',
    subgroup: doc.subgroup ?? doc.s ?? '',
    price: Number(doc.price ?? doc.p ?? 0),
    emoji: doc.emoji ?? doc.e ?? '',
    ecoRating: doc.ecoRating ?? doc.eco ?? 'C',
    stock: doc.stock ?? doc.st ?? 'out',
    sugar: toNumOrNull(doc.sugar ?? doc.su),
    carbs: toNumOrNull(doc.carbs ?? doc.ca),
    ingredients: doc.ingredients ?? doc.ing ?? '',
    halal: doc.halal ?? '',
    aisle: doc.aisle ?? '',
    kcal: toNumOrNull(doc.kcal),
    pro: toNumOrNull(doc.pro),
    fat: toNumOrNull(doc.fat),
    na: toNumOrNull(doc.na),
    company: doc.company ?? '',
    origin: doc.origin ?? '',
    made: doc.made ?? '',
    umkm: Boolean(doc.umkm),
    source: doc.source ?? '',
    img: doc.img ?? '',
    lactose: Boolean(doc.lactose),
  };
}

module.exports = { normalizeProduct };