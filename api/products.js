const endpoint = require("../lib/http");

module.exports = endpoint(["GET"], async (req, res, request) => {
  const products = [];
  // Use the returned range so lower project row limits also work.
  for (;;) {
    const offset = products.length;
    const response = await request("/rest/v1/products?select=*&order=id", {
      headers: { Range: offset + "-" + (offset + 499), Prefer: "count=exact" },
    });
    if (!response) return;
    const rows = await response.json();
    if (!Array.isArray(rows)) return res.status(502).json({ error: "Invalid catalog" });
    products.push(...rows);
    const range = response.headers.get("content-range");
    const total = Number(range?.split("/")[1]);
    if (!Number.isFinite(total) || products.length >= total) break;
    if (!rows.length || Number(range.split("-")[0]) !== offset) {
      return res.status(502).json({ error: "Incomplete catalog" });
    }
  }
  res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=300");
  return res.status(200).json(products);
});
