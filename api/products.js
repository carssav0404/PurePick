const endpoint = require("../lib/http");
const { getProducts } = require("../lib/store");
const { toPageRow } = require("../lib/productShape");

// Short field names, because public/index.html reads this format.
module.exports = endpoint(["GET"], async (req, res, { db }) => {
  const products = await getProducts(db);
  res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=300");
  return res.status(200).json(products.map(toPageRow));
});
