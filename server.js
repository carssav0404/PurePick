const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const routes = new Map(
  ["products", "basket", "auth", "login"].map((name) => ["/api/" + name, require("./api/" + name)])
);
const types = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" };

function createServer({ demo = false } = {}) {
  return http.createServer(async (req, res) => {
    res.status = (code) => {
      res.statusCode = code;
      return res;
    };
    res.json = (data) => {
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify(data));
    };
    res.redirect = (code, url) => {
      res.writeHead(code, { Location: url });
      res.end();
    };
    try {
      const route = new URL(req.url, "http://localhost").pathname;
      if (demo && route.startsWith("/api/")) {
        if (route !== "/api/products") return res.status(404).json({ error: "Offline demo" });
        if (req.method !== "GET") return res.status(405).json({ error: "GET only" });
        const { DatabaseSync } = require("node:sqlite");
        const db = new DatabaseSync(path.join(__dirname, "database", "purepick-dummy.sqlite"), {
          readOnly: true
        });
        try {
          const rows = db.prepare("SELECT * FROM products ORDER BY id").all();
          for (const row of rows) {
            for (const key of ["umkm", "lactose"])
              if (row[key] !== null) row[key] = Boolean(row[key]);
          }
          return res.json(rows);
        } finally {
          db.close();
        }
      }
      if (routes.has(route)) {
        if (req.method === "POST" && route === "/api/basket") {
          let bytes = 0,
            parts = [];
          for await (const chunk of req) {
            bytes += chunk.length;
            if (bytes > 65536) return res.status(413).json({ error: "Basket too large" });
            parts.push(chunk);
          }
          try {
            req.body = JSON.parse(Buffer.concat(parts).toString());
          } catch {
            return res.status(400).json({ error: "Expected JSON" });
          }
        }
        return await routes.get(route)(req, res);
      }
      const image = route.match(/^\/images\/[a-z0-9_.-]+\.(png|jpe?g|webp)$/i);
      if (route !== "/" && route !== "/index.html" && !image) return res.status(404).end();
      const data = await fs.readFile(path.join(__dirname, "public", image ? route : "index.html"));
      res.setHeader(
        "Content-Type",
        image ? types[image[1].toLowerCase()] : "text/html; charset=utf-8"
      );
      res.end(demo && !image ? data.toString().replace("<body>", '<body data-demo="true">') : data);
    } catch (e) {
      if (!res.headersSent)
        res.status(e.code === "ENOENT" ? 404 : 500).json({ error: "Request failed" });
    }
  });
}
module.exports = createServer;
if (require.main === module) {
  const demo = process.argv.includes("--demo");
  const port = Number(process.env.PORT || (demo ? 3400 : 3000));
  process.env.APP_URL ||= "http://127.0.0.1:" + port;
  createServer({ demo }).listen(port, "127.0.0.1", () =>
    console.log("PurePick http://127.0.0.1:" + port)
  );
}
