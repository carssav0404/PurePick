const { getDb } = require('../lib/db');
const { normalizeProduct } = require('../lib/normalizeProduct');

/**
 * Computes display tags for a normalized product on the server.
 * @param {Object} p Normalized product document.
 * @returns {Array<{ label: string, key: string }>}
 */
function computeTags(p) {
  const isFoodOrDrink = !/household|softener|clean|laundry/i.test(p.category || '');
  const tags = [];

  if (p.lactose === false) tags.push({ label: 'Lactose free', key: 'lactose-free' });
  if (p.lactose === true) tags.push({ label: 'Contains lactose', key: 'lactose' });
  if (p.origin === 'Malaysia') tags.push({ label: 'Local brand', key: 'local' });
  if (isFoodOrDrink && p.sugar != null && Number(p.sugar) <= 5) tags.push({ label: 'Low sugar', key: 'low-sugar' });
  if (isFoodOrDrink && p.carbs != null && Number(p.carbs) <= 10) tags.push({ label: 'Low carb', key: 'low-carb' });
  if (p.greenScore === 'A') tags.push({ label: 'Eco A', key: 'eco' });
  if (p.halal) tags.push({ label: 'Halal', key: 'halal' });

  return tags;
}

/**
 * GET /api/products: every displayable product, ordered by id, with server-computed tags.
 * @param {import('http').IncomingMessage} req
 * @param {Object} res Vercel response.
 */
module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const db = await getDb();
    if (!db) return res.status(503).json({ error: 'Database not connected' });

    const docs = await db
      .collection('products')
      .find({})
      .sort({ _id: 1 })
      .toArray();

    const products = docs.map((doc) => {
      const normalized = normalizeProduct(doc);
      return { ...normalized, tags: computeTags(normalized) };
    });

    return res.status(200).json(products);
  } catch (error) {
    console.error('GET /api/products failed:', error);
    return res.status(500).json({ error: 'Could not load products' });
  }
};