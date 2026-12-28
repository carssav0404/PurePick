module.exports = (req, res) => {
  const url = process.env.SUPABASE_URL;
  if (!url) return res.status(503).json({ error: "Database not connected" });
  const back = encodeURIComponent(`https://${req.headers.host}`);
  res.redirect(302, `${url}/auth/v1/authorize?provider=google&redirect_to=${back}`);
};
