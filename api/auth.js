module.exports = function handler(req, res) {
  return res.status(404).json({ error: 'Use /api/auth/google or /api/auth/callback' });
};