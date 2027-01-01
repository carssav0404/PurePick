const { ObjectId } = require("mongodb");
const { getDb } = require("./db");
const { readToken } = require("./session");

async function findUser(db, authorization) {
  const token = /^Bearer (\S+)$/i.exec(authorization || "")?.[1];
  const userId = token && readToken(token);
  return userId ? db.collection("users").findOne({ _id: new ObjectId(userId) }) : null;
}

/**
 * Wrap an API handler with the method check, database connection, login check and errors.
 * handler(req, res, { db, user }); user is set only with { private: true }.
 */
function endpoint(methods, handler, options = {}) {
  return async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!methods.includes(req.method)) {
      res.setHeader("Allow", methods.join(", "));
      return res.status(405).json({ error: "Method not allowed" });
    }
    if (!process.env.MONGODB_URI) return res.status(503).json({ error: "Database not connected" });
    try {
      if (options.private && !req.headers.authorization) {
        return res.status(401).json({ error: "Please log in" });
      }
      const db = await getDb();
      const user = options.private ? await findUser(db, req.headers.authorization) : null;
      if (options.private && !user) return res.status(401).json({ error: "Please log in" });
      return await handler(req, res, { db, user });
    } catch (error) {
      console.error(req.method, req.url.split("?")[0], error.name, error.message);
      if (!res.headersSent) return res.status(502).json({ error: "Service unavailable" });
    }
  };
}

module.exports = endpoint;
