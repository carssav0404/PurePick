module.exports = async (req, res) => {
  const { SUPABASE_URL: url, SUPABASE_KEY: key } = process.env;
  if (!url || !key) return res.status(503).json({ error: "Database not connected" });
  const auth = req.headers.authorization;
  if (!auth) return res.status(401).json({ error: "Please log in" });
  const headers = { apikey: key, Authorization: auth, "Content-Type": "application/json" };
  const save = req.method === "POST";
  const r = await fetch(`${url}/rest/v1/baskets${save ? "" : "?select=items"}`, {
    method: save ? "POST" : "GET",
    headers: save ? { ...headers, Prefer: "resolution=merge-duplicates" } : headers,
    body: save ? JSON.stringify({ items: req.body.items }) : undefined,
  });
  if (!r.ok) return res.status(r.status).json({ error: "Basket error" });
  if (save) return res.status(200).json({ ok: true });
  const rows = await r.json();
  res.status(200).json({ items: rows[0]?.items || {} });
};
