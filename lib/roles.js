const { getDb } = require('./db');
const { getUserId } = require('./session');

const STAFF = ['admin', 'manager'];

/**
 * Verifies the authenticated user's session and checks their current role in MongoDB.
 * Sends 401, 403, or 503 responses directly when access cannot be granted.
 * @param {import('http').IncomingMessage} req
 * @param {Object} res Vercel response object.
 * @param {string[]} [roles=STAFF] Allowed roles.
 * @returns {Promise<{ db: Object, user: Object } | null>}
 */
async function requireRole(req, res, roles = STAFF) {
  res.setHeader('Cache-Control', 'no-store');
  const googleId = await getUserId(req);
  if (!googleId) {
    res.status(401).json({ error: 'Please log in' });
    return null;
  }

  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: 'Database not connected' });
    return null;
  }

  const user = await db.collection('users').findOne({ googleId });
  if (!roles.includes(user?.role)) {
    res.status(403).json({ error: 'Not allowed' });
    return null;
  }

  return { db, user };
}

module.exports = { requireRole, STAFF };