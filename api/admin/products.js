const { requireRole } = require('../../lib/roles');
const { parseProduct } = require('../../lib/productInput');

/**
 * Inserts a product with the next integer `_id >= 1`, retrying on duplicate keys.
 * @param {Object} products MongoDB products collection.
 * @param {Object} fields Validated product fields.
 * @returns {Promise<Object>}
 */
async function insertProduct(products, fields) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const [last] = await products.find().sort({ _id: -1 }).limit(1).toArray();
    const nextId = Number.isInteger(last?._id) && last._id >= 1 ? last._id + 1 : 1;
    const doc = { _id: nextId, ...fields };
    try {
      await products.insertOne(doc);
      return doc;
    } catch (error) {
      if (error.code !== 11000) throw error;
    }
  }
  throw new Error('Could not assign a product id');
}

/**
 * GET /api/admin/products lists all products.
 * POST /api/admin/products creates a product.
 * PUT /api/admin/products?id=<int> updates an existing product.
 * @param {import('http').IncomingMessage} req
 * @param {Object} res Vercel response object.
 */
module.exports = async function handler(req, res) {
  try {
    const auth = await requireRole(req, res);
    if (!auth) return;
    const products = auth.db.collection('products');

    if (req.method === 'GET') {
      return res.status(200).json(await products.find().sort({ _id: 1 }).toArray());
    }

    if (req.method !== 'POST' && req.method !== 'PUT') {
      res.setHeader('Allow', 'GET, POST, PUT');
      return res.status(405).json({ error: 'Method not allowed' });
    }

    const { set, unset, error } = parseProduct(req.body);
    if (error) return res.status(400).json({ error });
    set.updatedAt = new Date();

    if (req.method === 'POST') {
      return res.status(201).json(await insertProduct(products, set));
    }

    const id = Number(req.query?.id);
    if (!Number.isInteger(id) || id < 1) {
      return res.status(400).json({ error: 'Invalid product id' });
    }

    const update = Object.keys(unset).length ? { $set: set, $unset: unset } : { $set: set };
    const result = await products.updateOne({ _id: id }, update);
    if (!result.matchedCount) return res.status(404).json({ error: 'Product not found' });
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error(`${req.method} /api/admin/products failed:`, error);
    return res.status(500).json({ error: 'Could not save. Check the server log.' });
  }
};