const { getDb } = require('../lib/db');
const { normalizeProduct, isDisplayable } = require('../lib/normalizeProduct');

/**
 * GET /api/products: every displayable product, ordered by id.
 * Searching, filtering and comparing happen in the browser.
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

    const docs = await db.collection('products').find({}).sort({ id: 1 }).toArray();
    return res.status(200).json(docs.map(normalizeProduct).filter(isDisplayable));
  } catch (error) {
    console.error('GET /api/products failed:', error);
    return res.status(500).json({ error: 'Could not load products' });
  }
};