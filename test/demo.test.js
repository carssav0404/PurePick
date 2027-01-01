const test = require("node:test");
const assert = require("node:assert/strict");
const createServer = require("../server");
test("offline mode serves SQLite and isolates account routes", async (t) => {
  const server = createServer({ demo: true });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const url = "http://127.0.0.1:" + server.address().port;
  assert.ok((await (await fetch(url)).text()).includes('<body data-demo="true">'));
  const rows = await (await fetch(url + "/api/products")).json();
  assert.equal(rows.length, 300);
  assert.ok(rows.every((p) => p.brand && p.name && p.price > 0 && !("b" in p)));
  assert.equal(rows.filter((p) => p.lactose === false).length, 4);
  for (const route of ["auth", "basket", "login"])
    assert.equal((await fetch(url + "/api/" + route)).status, 404);
});
