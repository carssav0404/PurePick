const { getDb } = require('../lib/db');
const { normalizeProduct } = require('../lib/normalizeProduct');

const ECO_RANK = { A: 1, B: 2, C: 3 };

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
 * Normalizes subgroup strings for exact matching (e.g., "Yogurt" -> "yogurt").
 * @param {*} value
 * @returns {string}
 */
function normalizeSubgroup(value) {
  return String(value ?? '').trim().toLowerCase();
}

/**
 * GET /api/alternatives?id=<productId>
 * Returns the selected product and up to 3 ranked alternatives from the same subgroup.
 */
module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { id } = req.query;
  if (!id) return res.status(400).json({ error: 'Missing product id' });

  try {
    const db = await getDb();
    if (!db) return res.status(503).json({ error: 'Database not connected' });

    const docs = await db.collection('products').find({}).toArray();
    const all = docs.map((doc) => {
      const normalized = normalizeProduct(doc);
      const subgroup = doc.subgroup ?? normalized.subgroup ?? null;
      return {
        ...normalized,
        subgroup,
        tags: computeTags(normalized),
      };
    });

    const target = all.find((p) => String(p._id) === String(id));
    if (!target) return res.status(404).json({ error: 'Product not found' });

    const targetSubgroup = normalizeSubgroup(target.subgroup);
    const others = all.filter((p) => String(p._id) !== String(target._id));

    const subgroupMatches = targetSubgroup
      ? others.filter((p) => normalizeSubgroup(p.subgroup) === targetSubgroup)
      : [];

    const candidates =
      subgroupMatches.length > 0
        ? subgroupMatches
        : others.filter((p) => p.category === target.category);

    const alternatives = candidates
      .map((p) => {
        let score = 0;
        const reasons = [];

        if (p.price != null && target.price != null && p.price < target.price) {
          score += 3;
          reasons.push(`Save RM ${(target.price - p.price).toFixed(2)}`);
        }
        if (p.sugar != null && target.sugar != null && p.sugar < target.sugar) {
          score += 2;
          reasons.push(`Less sugar (${p.sugar}g vs ${target.sugar}g)`);
        }
        if (p.carbs != null && target.carbs != null && p.carbs < target.carbs) {
          score += 1;
          reasons.push('Less carbs');
        }
        if (
          p.greenScore &&
          target.greenScore &&
          (ECO_RANK[p.greenScore] || 9) < (ECO_RANK[target.greenScore] || 9)
        ) {
          score += 1;
          reasons.push(`Eco ${p.greenScore}`);
        }
        if (p.origin === 'Malaysia') {
          score += 1;
          reasons.push('Local brand');
        }

        const priceDiff =
          p.price != null && target.price != null ? Number((p.price - target.price).toFixed(2)) : null;

        return { ...p, score, priceDiff, reasons };
      })
      .sort((a, b) => b.score - a.score || (a.price ?? 9e9) - (b.price ?? 9e9))
      .slice(0, 3);

    return res.status(200).json({ target, alternatives });
  } catch (err) {
    console.error('GET /api/alternatives failed:', err);
    return res.status(500).json({ error: 'Could not load alternatives' });
  }
};