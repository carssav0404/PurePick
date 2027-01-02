const { requireRole } = require('../lib/roles');

/**
 * GET /api/me -> { role } for client UI gating only.
 * @param {import('http').IncomingMessage} req
 * @param {Object} res Vercel response object.
 */
module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const auth = await requireRole(req, res, ['user', 'admin', 'manager']);
    if (!auth) return;
    return res.status(200).json({ role: auth.user.role });
  } catch (error) {
    console.error('/api/me failed:', error);
    return res.status(500).json({ error: 'Server error' });
  }
};