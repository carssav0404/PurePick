const { closeDb } = require("../lib/db");
const server = require("../server")();
server.listen(0, "127.0.0.1", async () => {
  try {
    const response = await fetch("http://127.0.0.1:" + server.address().port + "/api/products");
    const data = await response.json();
    if (!response.ok || !Array.isArray(data))
      throw Error("Catalog check failed, HTTP " + response.status);
    console.log("Catalog reachable. Rows:", data.length);
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  } finally {
    server.close();
    await closeDb();
  }
});
