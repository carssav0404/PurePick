const endpoint = require("../lib/http");

const MAX_PRODUCTS = 500;
const MAX_QUANTITY = 999;

function validItems(items) {
  if (!items || typeof items !== "object" || Array.isArray(items)) return false;
  const entries = Object.entries(items);
  return (
    entries.length <= MAX_PRODUCTS &&
    entries.every(
      ([id, qty]) =>
        /^[1-9]\d{0,9}$/.test(id) && Number.isInteger(qty) && qty > 0 && qty <= MAX_QUANTITY,
    )
  );
}

module.exports = endpoint(
  ["GET", "POST"],
  async (req, res, { db, user }) => {
    const baskets = db.collection("baskets");
    const userId = user._id.toString();
    if (req.method === "GET") {
      const basket = await baskets.findOne({ userId });
      return res.status(200).json({ items: basket?.items || {} });
    }
    const items = req.body?.items;
    if (!validItems(items)) return res.status(400).json({ error: "Invalid basket items" });
    await baskets.updateOne(
      { userId },
      { $set: { items, updatedAt: new Date() } },
      { upsert: true },
    );
    return res.status(200).json({ ok: true });
  },
  { private: true },
);
