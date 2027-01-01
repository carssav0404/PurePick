const endpoint = require("../lib/http");
const { getProducts } = require("../lib/store");
const { runQuery } = require("../lib/catalog");

module.exports = endpoint(["GET"], async (req, res, { db }) => {
  const { status, body } = runQuery("alternatives", await getProducts(db), req.url);
  if (status === 200) res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=300");
  return res.status(status).json(body);
});
