const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const createServer = require("../server");
test("HTTP catalog combines two local REST pages", async (t) => {
  const db = http.createServer((req, res) => {
    const i = req.headers.range.startsWith("0-") ? 0 : 1;
    res.writeHead(206, { "Content-Range": i + "-" + i + "/2", "Content-Type": "application/json" });
    res.end(JSON.stringify([{ id: i + 1 }]));
  });
  const app = createServer();
  for (const server of [db, app]) {
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    t.after(() => server.close());
  }
  process.env.SUPABASE_URL = "http://127.0.0.1:" + db.address().port;
  process.env.SUPABASE_KEY = "fixture";
  const url = "http://127.0.0.1:" + app.address().port;
  assert.equal((await fetch(url)).status, 200);
  assert.deepEqual(await (await fetch(url + "/api/products")).json(), [{ id: 1 }, { id: 2 }]);
  assert.equal((await fetch(url + "/api/basket", { method: "POST", body: "" })).status, 400);
});
