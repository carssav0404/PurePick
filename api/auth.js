module.exports = async (req, res) => {
  const { SUPABASE_URL: url, SUPABASE_KEY: key } = process.env;
  if (!url || !key) return res.status(503).json({ error: "Database not connected" });
  const auth = req.headers.authorization;
  if (!auth) return res.status(401).json({ error: "Please log in" });
  const r = await fetch(`${url}/auth/v1/user`, { headers: { apikey: key, Authorization: auth } });
  if (!r.ok) return res.status(401).json({ error: "Please log in" });
  const u = await r.json();
  res.status(200).json({ name: u.user_metadata?.name || u.email.split("@")[0] });
};
