module.exports = function handler(req, res) {
  return res.status(200).json({
    googleClientId: process.env.GOOGLE_CLIENT_ID || null,
  });
};