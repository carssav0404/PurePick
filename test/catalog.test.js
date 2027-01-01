const test = require("node:test");
const assert = require("node:assert/strict");
const createServer = require("../server");
const { runQuery } = require("../lib/catalog");
const { normalizeProduct } = require("../lib/productShape");

const row = (id, b, n, c, s, p, more) => ({ id, b, n, c, s, p, ...more });
const products = [
  row(1, "Alpha", "Fresh Milk", "Dairy", "1L", 8, {
    st: "out",
    lactose: false,
    su: 4,
    ca: 5,
    pro: 3,
    eco: "A",
    origin: "Malaysia",
  }),
  row(2, "Beta", "Milk", "Dairy", "500ml", 5, {
    st: "in",
    lactose: false,
    su: 6,
    pro: 4,
    eco: "E",
  }),
  row(3, "Gamma", "Milk", "Dairy", "2L", 6, { st: "in", lactose: true, su: 4 }),
  row(4, "Delta", "Milk", "Dairy", "1L", 7, {
    st: "low",
    lactose: false,
    umkm: true,
  }),
  row(5, "Alpha", "Choco Milk", "Dairy", "1L", 3, { st: "in", lactose: false }),
  row(6, "Beta", "Green Tea", "Tea Drinks", "1L", 2, { st: "in", su: 0 }),
  row(7, "Beta", "Crackers", "Snacks", "200g", 4, {}),
  row(8, "Beta", "Dish Soap", "Household", "1L", 9, { st: "in", su: 0 }),
].map(normalizeProduct);
const ids = (list) => list.map((p) => p.id).join();
const search = (q) => runQuery("search", products, "/api/search?" + q);

test("unknown values stay unknown", () => {
  const p = products[6];
  for (const key of ["greenScore", "stock", "lactose", "sugar"]) assert.equal(p[key], null);
  assert.equal(p.size, "200g");
  assert.equal(p.subgroup, "Snacks");
  assert.equal(normalizeProduct({ ...products[6], subgroup: "Biscuits" }).subgroup, "Biscuits");
});

for (const [query, expected] of [
  ["", "1,2,3,4,5,6,7,8"],
  ["q=ALPHA%20fresh", "1"],
  ["category=Drinks", "1,2,3,4,5,6"],
  ["category=Food", "7"],
  ["category=Dairy&sort=low", "5,2,3,4,1"],
  ["category=Dairy&sort=high", "1,4,3,2,5"],
  ["maxPrice=3", "5,6"],
  ["maxPrice=0", ""],
  ["local=1", "1,4"],
  ["goal=su", "1,3,6"],
  ["goal=eco", "1"],
  ["goal=lf", "1,2,4,5"],
  ["hideOut=true&category=Dairy", "2,3,4,5"],
  ["hideLowGreen=true&category=Dairy", "1,3,4,5"],
]) {
  test("search " + query, () => assert.equal(ids(search(query).body.items), expected));
}

test("search pages", () => {
  const { body } = search("limit=3&offset=6");
  assert.equal(body.total, 8);
  assert.equal(ids(body.items), "7,8");
});

for (const query of [
  "maxPrice=abc",
  "maxPrice=-1",
  "sort=price",
  "goal=constructor",
  "limit=0",
  "limit=101",
  "offset=-1",
  "local=maybe",
]) {
  test("search rejects " + query, () => assert.equal(search(query).status, 400));
}

test("alternatives match the category, not the pack size", () => {
  const { body } = runQuery("alternatives", products, "/api/alternatives?id=1");
  assert.equal(ids(body.alternatives), "2,3,4");
  // 2 is the cheapest in stock. 3 contains lactose, so it can never be suggested.
  assert.equal(body.fallback.id, "2");
});
test("no fallback for a product in stock", () =>
  assert.equal(runQuery("alternatives", products, "/?id=2").body.fallback, null));
test("no fallback when nothing is safe", () =>
  assert.equal(runQuery("alternatives", [products[0], products[2]], "/?id=1").body.fallback, null));
test("alternatives errors", () => {
  assert.equal(runQuery("alternatives", products, "/?id=99").status, 404);
  assert.equal(runQuery("alternatives", products, "/?id=x").status, 400);
  assert.equal(runQuery("alternatives", products, "/").status, 400);
});

test("compare marks the best values", () => {
  const { body } = runQuery("compare", products, "/?ids=1,2,3");
  assert.equal(ids(body.products), "1,2,3");
  assert.deepEqual(body.best.price, ["2"]);
  assert.deepEqual(body.best.sugar, ["1", "3"]);
  assert.deepEqual(body.best.protein, ["2"]);
  assert.deepEqual(body.best.fat, []);
});
for (const [query, status] of [
  ["ids=1", 400],
  ["ids=1,1", 400],
  ["ids=1,2,3,4", 400],
  ["ids=1,6", 400],
  ["ids=1,99", 404],
  ["", 400],
]) {
  test("compare rejects " + query, () =>
    assert.equal(runQuery("compare", products, "/?" + query).status, status),
  );
}

async function listen(t, server) {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  return "http://127.0.0.1:" + server.address().port;
}

test("new endpoints work in the offline demo", async (t) => {
  const url = await listen(t, createServer({ demo: true }));
  const found = await (await fetch(url + "/api/search?category=Drinks&q=milk&sort=low")).json();
  assert.equal(found.total, 20);
  assert.equal(found.items[0].price, 2.35);
  const swap = await (await fetch(url + "/api/alternatives?id=10")).json();
  assert.equal(swap.product.stock, "out");
  assert.equal(swap.fallback.category, swap.product.category);
  assert.ok(["in", "low"].includes(swap.fallback.stock));
});
