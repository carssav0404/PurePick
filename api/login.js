const { OAuth2Client } = require('google-auth-library');
const { getDb } = require('../lib/db');

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

/**
 * POST /api/login
 * Body: { idToken: string } (from Google Identity Services on the frontend)
 * Verifies the Google token, creates or updates the user in MongoDB,
 * and returns the public user object.
 */
module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { idToken } = req.body || {};
  if (!idToken || typeof idToken !== 'string') {
    return res.status(400).json({ error: 'Missing Google idToken' });
  }

  try {
    // 1. Verify the token with Google
    const ticket = await client.verifyIdToken({
      idToken,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    if (!payload || !payload.sub || !payload.email) {
      return res.status(401).json({ error: 'Invalid Google token' });
    }

    const db = await getDb();
    if (!db) return res.status(503).json({ error: 'Database not connected' });

    const now = new Date();
    const users = db.collection('users');

    // 2. Find existing user or create a new one (upsert)
    const result = await users.findOneAndUpdate(
      { googleId: payload.sub },
      {
        $set: {
          email: payload.email,
          name: payload.name || payload.email.split('@')[0],
          lastLoginAt: now,
        },
        $setOnInsert: {
          googleId: payload.sub,
          role: 'user',
          createdAt: now,
        },
      },
      { upsert: true, returnDocument: 'after' }
    );

    const user = result;
    return res.status(200).json({
      user: {
        id: String(user._id),
        email: user.email,
        name: user.name,
        role: user.role,
      },
    });
  } catch (error) {
    console.error('POST /api/login failed:', error);
    return res.status(401).json({ error: 'Authentication failed' });
  }
};