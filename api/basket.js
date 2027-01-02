const { getDb } = require('../lib/db');
const { getUserId } = require('../lib/session');
const { parseItems } = require('../lib/basketItems');

/**
 * GET /api/basket          -> { items }
 * PUT /api/basket {items}  -> replaces the logged-in user's basket
 * @param {Object} req Vercel request.
 * @param {Object} res Vercel response.
 */
module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store'); // private, per-user data

  if (req.method !== 'GET' && req.method !== 'PUT') {
    res.setHeader('Allow', 'GET, PUT');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const userId = await getUserId(req);
    if (!userId) return res.status(401).json({ error: 'Please log in' });

    const db = await getDb();
    if (!db) return res.status(503).json({ error: 'Database not connected' });
    const baskets = db.collection('baskets');

    if (req.method === 'GET') {
      const basket = await baskets.findOne({ userId });
      return res.status(200).json({ items: basket?.items ?? {} });
    }

    const items = parseItems(req.body?.items);
    if (!items) return res.status(400).json({ error: 'Invalid basket' });

    // Whole numbers are stored as BSON int, as the validator requires.
    await baskets.updateOne(
      { userId },
      { $set: { items, updatedAt: new Date() } },
      { upsert: true },
    );
    return res.status(200).json({ items });
  } catch (error) {
    console.error(`${req.method} /api/basket failed:`, error);
    return res.status(500).json({ error: 'Could not access the basket' });
  }
};