const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { startMongo } = require("./mongo");
const { closeDb } = require("../lib/db");
const { setupDatabase } = require("../lib/schema");
const { readCsv, saveProducts } = require("../lib/importer");
const { createToken, readToken } = require("../lib/session");
const createServer = require("../server");

let mongo, db, server, url;
const realFetch = globalThis.fetch;

before(async () => {
  mongo = await startMongo();
  db = mongo.db;
  Object.assign(process.env, {
    APP_URL: "https://purepick.example",
    GOOGLE_CLIENT_ID: "client",
    GOOGLE_CLIENT_SECRET: "fixture",
    SESSION_SECRET: "s".repeat(32),
  });
  await setupDatabase(db, mongo);
  // Running it twice must be safe. FerretDB crashes on existing indexes, so only on MongoDB.
  if (mongo.validators) await setupDatabase(db, mongo);
  server = createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  url = "http://127.0.0.1:" + server.address().port;
});
after(async () => {
  server?.close();
  await closeDb();
  await mongo?.stop();
});
beforeEach(async () => {
  for (const name of ["products", "users", "baskets", "counters"])
    await db.collection(name).deleteMany({});
});

const HEAD = "brand,name,category,size,price,stock,lactose,subgroup\n";
const load = (lines, options) => {
  const { products, errors } = readCsv(HEAD + lines);
  assert.deepEqual(errors, []);
  return saveProducts(db, products, options);
};
const get = async (path, token) => {
  const response = await realFetch(
    url + path,
    token && { headers: { Authorization: "Bearer " + token } },
  );
  return {
    status: response.status,
    body: await response.json(),
    cache: response.headers.get("cache-control"),
  };
};
const post = async (path, token, body) => {
  const headers = { "Content-Type": "application/json", Authorization: "Bearer " + token };
  const response = await realFetch(url + path, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  return response.status;
};

// Log in through the real endpoints with a stand-in for Google's token endpoint.
async function login(t, claims = {}, { cookie } = {}) {
  const start = await realFetch(url + "/api/login", { redirect: "manual" });
  const google = new URL(start.headers.get("location"));
  const state = google.searchParams.get("state");
  const payload = {
    iss: "https://accounts.google.com",
    aud: "client",
    exp: Date.now() / 1000 + 60,
    nonce: state,
    sub: "g-1",
    email: "Aina@Example.com",
    email_verified: true,
    name: "Aina",
    ...claims,
  };
  const mock = t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      id_token: "x." + Buffer.from(JSON.stringify(payload)).toString("base64url") + ".x",
    }),
  );
  const response = await realFetch(`${url}/api/callback?code=abc&state=${state}`, {
    redirect: "manual",
    headers: { cookie: cookie ?? start.headers.get("set-cookie").split(";")[0] },
  });
  mock.mock.restore();
  return {
    google,
    setCookie: start.headers.get("set-cookie"),
    calls: mock.mock.callCount(),
    token: response.headers.get("location").split("#access_token=")[1],
  };
}

test("the 300 demo products import and use full field names", async () => {
  const { products, errors } = readCsv(fs.readFileSync("database/products-dummy.csv", "utf8"));
  assert.deepEqual(errors, []);
  assert.deepEqual(await saveProducts(db, products), { added: 300, updated: 0, deleted: 0 });
  const { body, cache } = await get("/api/products");
  assert.match(cache, /s-maxage/);
  assert.equal(body.length, 300);
  const { id, brand, name, category, size, price, sugar, umkm, lactose, ingredients } = body[0];
  assert.deepEqual(
    [id, brand, name, category, size, price, sugar, umkm, lactose, ingredients],
    ["1", "Demo Padi", "Fresh Milk", "Dairy", "250ml", 2.35, 2, true, true, ""],
  );
});

test("search, alternatives and compare read MongoDB", async () => {
  await load(
    "A,Fresh Milk,Dairy,1L,8,out,true,Milk\nB,Milk,Dairy,2L,7,in,true,Milk\nC,Yoghurt,Dairy,1L,3,in,true,Yoghurt\n",
  );
  assert.equal((await get("/api/search?q=milk&sort=low")).body.items[0].brand, "B");
  const { body } = await get("/api/alternatives?id=1");
  assert.deepEqual(
    body.alternatives.map((p) => p.id),
    ["2"],
  );
  assert.equal(body.fallback.id, "2");
  assert.deepEqual((await get("/api/compare?ids=1,3")).body.best.price, ["3"]);
  const bad = await get("/api/search?limit=0");
  assert.deepEqual([bad.status, bad.cache], [400, "no-store"]);
  assert.equal((await get("/api/alternatives?id=9")).status, 404);
});

test("importing again keeps ids, and deleted ids are never reused", async () => {
  await load("A,Milk,Dairy,1L,8,in,,\nB,Milk,Dairy,1L,7,in,,\n");
  assert.deepEqual(await load("B,Milk,Dairy,1L,5,low,,\nC,Milk,Dairy,1L,6,in,,\n"), {
    added: 1,
    updated: 1,
    deleted: 0,
  });
  assert.equal((await db.collection("products").findOne({ _id: 2 })).price, 5);
  assert.deepEqual(await load("A,Milk,Dairy,1L,8,in,,\n", { prune: true }), {
    added: 0,
    updated: 1,
    deleted: 2,
  });
  await load("D,Milk,Dairy,1L,9,in,,\n");
  const all = await db.collection("products").find().sort({ _id: 1 }).toArray();
  assert.deepEqual(
    all.map((p) => [p._id, p.brand]),
    [
      [1, "A"],
      [4, "D"],
    ],
  );
});

test("empty fields are not stored, and read back as unknown", async () => {
  await load("A,Milk,Dairy,1L,8,,,\n");
  const { updatedAt, ...saved } = await db.collection("products").findOne();
  assert.deepEqual(saved, {
    _id: 1,
    brand: "A",
    name: "Milk",
    category: "Dairy",
    subgroup: "Dairy",
    size: "1L",
    price: 8,
  });
  const { product } = (await get("/api/alternatives?id=1")).body;
  assert.deepEqual(
    [product.stock, product.sugar, product.made, product.umkm],
    [null, null, "", false],
  );
});

test("the importer reports every mistake with its line", () => {
  const { errors } = readCsv(
    HEAD +
      "A,Milk,Dairy,1L,RM 8,in,,\nB,,Dairy,1L,-1,maybe,yes,\nC,Tea,Tea,1L,2,,,\nC,Tea,Tea,1L,3,,,\n",
  );
  assert.deepEqual(errors, [
    'Line 2: "price" must be a plain number, not "RM 8"',
    'Line 3: "name" is empty',
    'Line 3: "price" must be a plain number, not "-1"',
    'Line 3: "lactose" must be true, false or empty',
    'Line 3: "stock" must be in, low, out or empty',
    "Line 5: same brand, name and size as line 4",
  ]);
  assert.match(readCsv("brand,name\nA,B\n").errors[0], /Missing column "category"/);
  assert.match(readCsv("b,n,c,s,p,weight\nA,B,C,1L,2,2\n").errors[0], /Unknown column "weight"/);
});

test("first login creates a user, the next one updates it and keeps the role", async (t) => {
  const first = await login(t);
  assert.equal(
    first.google.searchParams.get("redirect_uri"),
    "https://purepick.example/api/callback",
  );
  assert.match(first.setCookie, /HttpOnly; SameSite=Lax; Secure/);
  assert.deepEqual((await get("/api/auth", first.token)).body, { name: "Aina" });
  const user = await db.collection("users").findOne();
  assert.deepEqual([user.googleId, user.email, user.role], ["g-1", "aina@example.com", "user"]);
  assert.ok(user.createdAt instanceof Date);

  await db.collection("users").updateOne({}, { $set: { role: "admin" } });
  await login(t, { name: "Aina B" });
  const again = await db.collection("users").find().toArray();
  assert.equal(again.length, 1);
  assert.deepEqual([again[0].role, again[0].name], ["admin", "Aina B"]);
  assert.deepEqual(again[0].createdAt, user.createdAt);
});

for (const [name, claims] of [
  ["another app's token", { aud: "other" }],
  ["an expired token", { exp: 1 }],
  ["a replayed token", { nonce: "old" }],
  ["an unverified email", { email_verified: false }],
  ["a wrong issuer", { iss: "https://evil.example" }],
]) {
  test("login rejects " + name, async (t) => {
    const { token } = await login(t, claims);
    assert.equal((await get("/api/auth", token)).status, 401);
    assert.equal(await db.collection("users").countDocuments(), 0);
  });
}
test("login rejects a request this browser did not start", async (t) => {
  const { calls, token } = await login(t, {}, { cookie: "pp_login=other" });
  assert.deepEqual([calls, token], [0, "failed"]);
});

test("tokens cannot be changed and expire", () => {
  const token = createToken("abc");
  assert.equal(readToken(token), "abc");
  assert.equal(readToken(token.replace(/^./, (c) => (c === "a" ? "b" : "a"))), null);
  assert.equal(readToken(token + ".x"), null);
  assert.equal(readToken(createToken("abc", Date.now() - 8 * 864e5)), null);
  for (const bad of ["", "x", "x.y", undefined]) assert.equal(readToken(bad), null);
});

test("baskets are saved per user, replaced and cleared", async (t) => {
  const a = (await login(t)).token;
  const b = (await login(t, { sub: "g-2", email: "b@example.com" })).token;
  assert.deepEqual((await get("/api/basket", a)).body, { items: {} });
  for (const items of [{ 1: 2, 5: 1 }, { 1: 3 }, {}]) {
    assert.equal(await post("/api/basket", a, { items }), 200);
    assert.deepEqual((await get("/api/basket", a)).body, { items });
  }
  await post("/api/basket", a, { items: { 7: 1 } });
  assert.deepEqual((await get("/api/basket", b)).body, { items: {} });
  const saved = await db.collection("baskets").find().toArray();
  assert.equal(saved.length, 1);
  assert.equal(
    saved[0].userId,
    (await db.collection("users").findOne({ googleId: "g-1" }))._id.toString(),
  );
});
test("basket rejects bad items and strangers", async (t) => {
  const { token } = await login(t);
  for (const items of [
    [],
    null,
    { 1: 0 },
    { 1: 1.5 },
    { 1: 1000 },
    { abc: 1 },
    { $set: 1 },
    { 1.2: 1 },
  ])
    assert.equal(await post("/api/basket", token, { items }), 400, JSON.stringify(items));
  assert.equal((await get("/api/basket")).status, 401);
  assert.equal(await post("/api/basket", "x.y", { items: {} }), 401);
  await db.collection("users").deleteMany({});
  assert.equal((await get("/api/basket", token)).status, 401);
});

test("unique indexes stop duplicates", async () => {
  await load("A,Milk,Dairy,1L,8,in,,\n");
  const { _id, ...copy } = await db.collection("products").findOne();
  await assert.rejects(db.collection("products").insertOne({ ...copy, _id: 50 }), { code: 11000 });
});
test("MongoDB itself rejects invalid documents", async (t) => {
  if (!mongo.validators) return t.skip("this server has no schema validation");
  await load("A,Milk,Dairy,1L,8,in,,\n");
  const { _id, ...good } = await db.collection("products").findOne();
  const insert = (more) =>
    db.collection("products").insertOne({ ...good, _id: 60, brand: "Z", ...more });
  for (const more of [
    { price: "8" },
    { price: -1 },
    { stock: "yes" },
    { greenScore: "G" },
    { _id: "60" },
    { name: "" },
  ])
    await assert.rejects(insert(more), { code: 121 }, JSON.stringify(more));
  await insert({});
  await assert.rejects(
    db.collection("baskets").insertOne({ userId: "1", items: { x: 1 }, updatedAt: new Date() }),
    { code: 121 },
  );
});

test("wrong methods and missing settings", async () => {
  for (const name of ["products", "search", "auth", "login", "callback"])
    assert.equal((await realFetch(url + "/api/" + name, { method: "POST" })).status, 405, name);
  const { MONGODB_URI, SESSION_SECRET } = process.env;
  delete process.env.MONGODB_URI;
  process.env.SESSION_SECRET = "short";
  assert.deepEqual((await get("/api/products")).body, { error: "Database not connected" });
  assert.deepEqual((await get("/api/login")).body, { error: "Login is not set up" });
  Object.assign(process.env, { MONGODB_URI, SESSION_SECRET });
});
