const test = require("node:test");
const assert = require("node:assert/strict");
const handlers = Object.fromEntries(
  ["products", "auth", "basket", "login"].map((k) => [k, require("../api/" + k)]),
);
async function run(t, route, status, response, method = "GET", body, loggedIn = true) {
  const previous = { ...process.env };
  process.env.SUPABASE_URL = "https://example.invalid/";
  process.env.SUPABASE_KEY = "fixture";
  process.env.APP_URL = "https://purepick.example";
  t.after(() => {
    process.env = previous;
  });
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    calls.push({ url, init });
    if (response instanceof Error) throw response;
    return response instanceof Response ? response : Response.json(response);
  });
  const res = {
    headers: {},
    setHeader(k, v) {
      this.headers[k] = v;
    },
    status(n) {
      this.code = n;
      return this;
    },
    json(d) {
      this.data = d;
    },
    redirect(n, url) {
      this.code = n;
      this.url = url;
    },
  };
  await handlers[route](
    { method, headers: loggedIn ? { authorization: "Bearer fixture" } : {}, body },
    res,
  );
  assert.equal(res.code, status);
  if (route !== "products" || status !== 200)
    assert.equal(res.headers["Cache-Control"], "no-store");
  return { res, calls };
}
for (const route of Object.keys(handlers)) {
  test(route + " method", async (t) =>
    assert.equal((await run(t, route, 405, null, "DELETE")).calls.length, 0),
  );
}
test("empty catalog", async (t) =>
  assert.deepEqual((await run(t, "products", 200, [])).res.data, []));
test("invalid catalog", (t) => run(t, "products", 502, {}));
test("timeout", (t) => run(t, "products", 504, new DOMException("Timeout", "TimeoutError")));
test("offline", (t) => run(t, "products", 502, new Error("Offline")));
test("missing login", (t) => run(t, "basket", 401, null, "GET", null, false));
test("expired login", (t) => run(t, "auth", 401, new Response(null, { status: 401 })));
test("profile fallback", async (t) =>
  assert.equal((await run(t, "auth", 200, { id: "1" })).res.data.name, "Shopper"));
test("Google redirect", async (t) => {
  const u = new URL((await run(t, "login", 302)).res.url);
  assert.equal(u.searchParams.get("redirect_to"), "https://purepick.example");
  assert.equal(u.searchParams.get("provider"), "google");
});
test("new basket", async (t) =>
  assert.deepEqual((await run(t, "basket", 200, [])).res.data, { items: {} }));
test("saved basket", async (t) =>
  assert.deepEqual((await run(t, "basket", 200, [{ items: { 1: 2 } }])).res.data, {
    items: { 1: 2 },
  }));
for (const items of [[], null, { 1: 0 }, { 1: 1.5 }, { abc: 1 }]) {
  test("invalid items " + JSON.stringify(items), async (t) =>
    assert.equal((await run(t, "basket", 400, null, "POST", { items })).calls.length, 0),
  );
}
test("save basket", async (t) => {
  const { calls, res } = await run(t, "basket", 200, new Response(null, { status: 201 }), "POST", {
    items: { 1: 2 },
  });
  assert.deepEqual(JSON.parse(calls[0].init.body), { items: { 1: 2 } });
  assert.deepEqual(res.data, { ok: true });
});
