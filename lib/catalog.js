// Query handling for the catalog endpoints: read the URL parameters, apply the rules in
// recommend.js and return { status, body }. Used by api/ and by the offline demo server.
const rules = require("./recommend");

class BadRequest extends Error {}

const ID = /^[1-9]\d{0,9}$/;
const FLAGS = { true: true, 1: true, false: false, 0: false };

function flag(params, name) {
  const value = params.get(name);
  if (!value) return false;
  if (!Object.hasOwn(FLAGS, value)) throw new BadRequest(name + " must be true or false");
  return FLAGS[value];
}

function choice(params, name, allowed) {
  const value = params.get(name) || "";
  if (value && !Object.hasOwn(allowed, value)) {
    throw new BadRequest(name + " must be one of: " + Object.keys(allowed).join(", "));
  }
  return value;
}

function integer(params, name, fallback, min, max) {
  const value = params.get(name);
  if (!value) return fallback;
  const n = /^\d{1,9}$/.test(value) ? Number(value) : NaN;
  if (!(n >= min && n <= max)) throw new BadRequest(`${name} must be from ${min} to ${max}`);
  return n;
}

function search(products, params) {
  const price = params.get("maxPrice");
  const maxPrice = price ? Number(price) : null;
  if (maxPrice !== null && !(Number.isFinite(maxPrice) && maxPrice >= 0)) {
    throw new BadRequest("maxPrice must be a number, 0 or more");
  }
  const limit = integer(params, "limit", 24, 1, 100);
  const offset = integer(params, "offset", 0, 0, 1e6);
  const found = rules.filterProducts(products, {
    q: params.get("q") || "",
    category: params.get("category") || "All",
    maxPrice,
    goal: choice(params, "goal", rules.GOALS),
    sort: choice(params, "sort", rules.SORTS),
    local: flag(params, "local"),
    hideOut: flag(params, "hideOut"),
    hideLowGreen: flag(params, "hideLowGreen"),
  });
  return {
    status: 200,
    body: { total: found.length, limit, offset, items: found.slice(offset, offset + limit) },
  };
}

function alternatives(products, params) {
  const id = params.get("id") || "";
  if (!ID.test(id)) throw new BadRequest("id must be a product id");
  const product = products.find((p) => p.id === id);
  if (!product) return { status: 404, body: { error: "Product not found" } };
  const items = rules.findAlternatives(products, product);
  const fallback = product.stock === "out" ? rules.findFallback(items, product) : null;
  return { status: 200, body: { product, fallback, alternatives: items } };
}

function compare(products, params) {
  const ids = (params.get("ids") || "").split(",").map((id) => id.trim());
  if (!ids.every((id) => ID.test(id)) || new Set(ids).size !== ids.length) {
    throw new BadRequest("ids must be different product ids, such as ids=1,5");
  }
  if (ids.length < 2 || ids.length > 3) throw new BadRequest("Choose 2 or 3 products");
  const items = ids.map((id) => products.find((p) => p.id === id));
  if (items.includes(undefined)) return { status: 404, body: { error: "Product not found" } };
  if (new Set(items.map((p) => p.category)).size > 1) {
    throw new BadRequest("Choose products from the same category");
  }
  return { status: 200, body: { products: items, best: rules.bestValues(items) } };
}

const queries = { search, alternatives, compare };

/** Run one query against Product objects. url is the request URL. */
function runQuery(name, products, url) {
  const params = new URL(url, "http://localhost").searchParams;
  try {
    return queries[name](products, params);
  } catch (error) {
    if (error instanceof BadRequest) return { status: 400, body: { error: error.message } };
    throw error;
  }
}

module.exports = { runQuery, queryNames: Object.keys(queries) };
