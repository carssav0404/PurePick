const endpoint = require("../lib/http");

function validItems(items) {
  return (
    !!items &&
    typeof items === "object" &&
    !Array.isArray(items) &&
    Object.entries(items).every(
      ([id, qty]) =>
        /^[1-9]\d*$/.test(id) && Number(id) <= 2147483647 && Number.isSafeInteger(qty) && qty > 0,
    )
  );
}

module.exports = endpoint(
  ["GET", "POST"],
  async (req, res, request) => {
    if (req.method === "POST") {
      const items = req.body?.items;
      if (!validItems(items)) return res.status(400).json({ error: "Invalid basket items" });
      const saved = await request("/rest/v1/rpc/save_basket", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      });
      if (saved) return res.status(200).json({ ok: true });
      return;
    }
    const response = await request("/rest/v1/baskets?select=items");
    if (!response) return;
    const rows = await response.json();
    if (!Array.isArray(rows) || rows.length > 1 || (rows.length && !validItems(rows[0]?.items))) {
      return res.status(502).json({ error: "Invalid saved basket" });
    }
    return res.status(200).json({ items: rows[0]?.items || {} });
  },
  { private: true },
);
