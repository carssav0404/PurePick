// Read a product CSV (see products-template.csv) and save it to MongoDB.
const { parse } = require("csv-parse/sync");
const { normalizeProduct, withFullNames } = require("./productShape");

const REQUIRED = ["brand", "name", "category", "size", "price"];
const NUMBERS = ["price", "calories", "sugar", "carbs", "protein", "fat", "sodium"];
const BOOLEANS = ["umkm", "lactose"];
const TEXT = ["aisle", "image", "ingredients", "brandScore", "company", "origin", "made"];
const OPTIONS = { stock: ["in", "low", "out"], greenScore: ["A+", "A", "B", "C", "D", "E", "F"] };
// Columns that older files may still have. They are not saved.
const IGNORED = ["id", "e", "halal", "source"];
const COLUMNS = [
  ...REQUIRED,
  ...NUMBERS,
  ...BOOLEANS,
  ...TEXT,
  ...Object.keys(OPTIONS),
  "subgroup",
  ...IGNORED,
];

const keyOf = (p) => JSON.stringify([p.brand, p.name, p.size]);

/** Check every row. Returns { products, errors }; products have no id yet. */
function readCsv(content) {
  const errors = [];
  let records;
  try {
    records = parse(content, {
      bom: true,
      columns: true,
      trim: true,
      skip_empty_lines: true,
      info: true,
    });
  } catch (error) {
    return { products: [], errors: [error.message] };
  }
  if (!records.length) return { products: [], errors: ["The file has no products"] };
  // Files with the old short column names (b, n, c...) still work.
  const header = Object.keys(withFullNames(records[0].record));
  for (const name of REQUIRED) if (!header.includes(name)) errors.push(`Missing column "${name}"`);
  for (const name of header) if (!COLUMNS.includes(name)) errors.push(`Unknown column "${name}"`);
  if (errors.length) return { products: [], errors };

  const seen = new Map();
  const products = [];
  for (const { record, info } of records) {
    const fail = (message) => errors.push(`Line ${info.lines}: ${message}`);
    const row = withFullNames(record);
    for (const name of REQUIRED) if (!row[name]) fail(`"${name}" is empty`);
    for (const name of NUMBERS) {
      if (row[name] && !/^\d+(\.\d+)?$/.test(row[name])) {
        fail(`"${name}" must be a plain number, not "${row[name]}"`);
      }
    }
    for (const name of BOOLEANS) {
      const value = (row[name] || "").toLowerCase();
      if (!["", "true", "false"].includes(value)) fail(`"${name}" must be true, false or empty`);
      row[name] = value === "" ? null : value === "true";
    }
    for (const [name, allowed] of Object.entries(OPTIONS)) {
      if (row[name] && !allowed.includes(row[name])) {
        fail(`"${name}" must be ${allowed.join(", ")} or empty`);
      }
    }
    const { id, ...product } = normalizeProduct(row);
    const key = keyOf(product);
    if (seen.has(key)) fail(`same brand, name and size as line ${seen.get(key)}`);
    seen.set(key, info.lines);
    // Leave empty fields out, so MongoDB only shows what is known. umkm is false when unknown.
    const filled = Object.entries(product).filter(
      ([name, value]) => value !== null && value !== "" && (name !== "umkm" || row.umkm !== null),
    );
    products.push(Object.fromEntries(filled));
  }
  return { products, errors };
}

/**
 * Save checked products. A product with the same brand, name and size is updated and keeps
 * its id, so saved baskets stay correct. New products get the next free id.
 * With prune, products that are not in the file are deleted.
 * @param {import("mongodb").Db} db
 */
async function saveProducts(db, products, { prune = false } = {}) {
  const collection = db.collection("products");
  const existing = await collection
    .find({}, { projection: { brand: 1, name: 1, size: 1 } })
    .toArray();
  const ids = new Map(existing.map((p) => [keyOf(p), p._id]));
  const added = products.filter((p) => !ids.has(keyOf(p)));
  if (added.length) {
    const counters = db.collection("counters");
    const highest = existing.reduce((max, p) => Math.max(max, p._id), 0);
    await counters.updateOne({ _id: "products" }, { $max: { seq: highest } }, { upsert: true });
    const { seq } = await counters.findOneAndUpdate(
      { _id: "products" },
      { $inc: { seq: added.length } },
      { returnDocument: "after" },
    );
    added.forEach((p, i) => ids.set(keyOf(p), seq - added.length + 1 + i));
  }
  const updatedAt = new Date();
  const writes = products.map((p) => ({
    replaceOne: {
      filter: { _id: ids.get(keyOf(p)) },
      replacement: { ...p, updatedAt },
      upsert: true,
    },
  }));
  // Small batches, so a slow connection does not hit the time limit in db.js.
  for (let i = 0; i < writes.length; i += 50) await collection.bulkWrite(writes.slice(i, i + 50));
  let deleted = 0;
  if (prune) {
    const keep = products.map((p) => ids.get(keyOf(p)));
    deleted = (await collection.deleteMany({ _id: { $nin: keep } })).deletedCount;
  }
  return { added: added.length, updated: products.length - added.length, deleted };
}

module.exports = { readCsv, saveProducts };
