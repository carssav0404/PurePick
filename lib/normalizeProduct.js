const toNumOrNull = (val) => {
  if (val === undefined || val === null || val === '') return null;
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

const VALID_GREEN_SCORES = ['A+', 'A', 'B', 'C', 'D', 'E', 'F'];
const VALID_STOCK = ['in', 'low', 'out'];

function normalizeProduct(doc) {
  const text = (v) => (v ?? '');
  return {
    _id: Number(doc._id ?? doc.id),
    brand: text(doc.brand),
    name: text(doc.name),
    category: text(doc.category),
    subgroup: text(doc.subgroup),
    size: text(doc.size),
    price: toNumOrNull(doc.price) ?? 0,
    greenScore: VALID_GREEN_SCORES.includes(doc.greenScore) ? doc.greenScore : null,
    stock: VALID_STOCK.includes(doc.stock) ? doc.stock : null,
    sugar: toNumOrNull(doc.sugar),
    carbs: toNumOrNull(doc.carbs),
    calories: toNumOrNull(doc.calories),
    protein: toNumOrNull(doc.protein),
    fat: toNumOrNull(doc.fat),
    sodium: toNumOrNull(doc.sodium),
    ingredients: text(doc.ingredients),
    aisle: text(doc.aisle),
    brandScore: text(doc.brandScore),
    company: text(doc.company),
    origin: text(doc.origin),
    made: text(doc.made),
    umkm: doc.umkm === true,
    image: text(doc.image),
    lactose: typeof doc.lactose === 'boolean' ? doc.lactose : null,
    updatedAt: doc.updatedAt instanceof Date ? doc.updatedAt : new Date(),
  };
}

module.exports = { normalizeProduct };