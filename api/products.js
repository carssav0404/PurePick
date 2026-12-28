module.exports = async (req, res) => {
  const { SUPABASE_URL: url, SUPABASE_KEY: key } = process.env;
  if (!url || !key) return res.status(503).json({ error: "Database not connected" });
  const r = await fetch(`${url}/rest/v1/products?select=*&order=id`, { headers: { apikey: key } });
  if (!r.ok) return res.status(502).json({ error: "Database error" });
  res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=300");
  res.status(200).json(await r.json());
};
