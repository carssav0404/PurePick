const { requireRole, STAFF } = require('../../lib/roles');

/** Role transitions: authorized callers, required starting role, and target role. */
const CHANGES = {
  promote: { by: STAFF, from: 'user', to: 'admin' },
  demote: { by: ['manager'], from: 'admin', to: 'user' },
};

/**
 * GET /api/admin/users lists users and whether the caller can demote admins.
 * POST /api/admin/users promotes a user to admin or demotes an admin to user.
 * @param {import('http').IncomingMessage} req
 * @param {Object} res Vercel response object.
 */
module.exports = async function handler(req, res) {
  try {
    const auth = await requireRole(req, res);
    if (!auth) return;
    const users = auth.db.collection('users');

    if (req.method === 'GET') {
      const list = await users
        .find({}, { projection: { _id: 0, email: 1, name: 1, role: 1 } })
        .sort({ email: 1 })
        .toArray();
      return res.status(200).json({ users: list, canDemote: auth.user.role === 'manager' });
    }

    if (req.method !== 'POST') {
      res.setHeader('Allow', 'GET, POST');
      return res.status(405).json({ error: 'Method not allowed' });
    }

    const { email, action } = req.body ?? {};
    const change = Object.hasOwn(CHANGES, action) ? CHANGES[action] : null;
    if (!change || typeof email !== 'string' || !email.trim()) {
      return res.status(400).json({ error: 'Invalid request' });
    }
    if (!change.by.includes(auth.user.role)) {
      return res.status(403).json({ error: 'Managers only' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    // Matching `role: change.from` guarantees managers cannot be altered here.
    const result = await users.updateOne(
      { email: normalizedEmail, role: change.from },
      { $set: { role: change.to, updatedAt: new Date() } },
    );

    if (!result.matchedCount) {
      return res.status(409).json({ error: `That person is not a ${change.from}` });
    }
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error('/api/admin/users failed:', error);
    return res.status(500).json({ error: 'Server error' });
  }
};