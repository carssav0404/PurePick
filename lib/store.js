// The only file that knows where catalog data comes from.
const { normalizeProduct } = require("./productShape");

/**
 * All products from MongoDB, oldest id first.
 * @param {import("mongodb").Db} db
 * @returns {Promise<import("./productShape").Product[]>}
 */
async function getProducts(db) {
  const documents = await db.collection("products").find().sort({ _id: 1 }).toArray();
  return documents.map(normalizeProduct);
}

/** The 300 synthetic products used by npm run demo, as rows with the short column names. */
function getDemoProducts() {
  const path = require("node:path");
  const { DatabaseSync } = require("node:sqlite");
  const file = path.join(__dirname, "..", "database", "purepick-dummy.sqlite");
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const rows = db.prepare("SELECT * FROM products ORDER BY id").all();
    for (const row of rows) {
      for (const key of ["umkm", "lactose"]) if (row[key] !== null) row[key] = Boolean(row[key]);
    }
    return rows;
  } finally {
    db.close();
  }
}

module.exports = { getProducts, getDemoProducts };
