// One shared MongoDB connection. Serverless functions are reused between requests, so the
// client is kept for the life of the process instead of reconnecting every time.
const dns = require("node:dns");
const { MongoClient } = require("mongodb");

// A mongodb+srv:// address needs a special DNS lookup that some home, campus and Windows
// setups refuse. If it fails, ask public DNS servers once before giving up.
const isLookupError = (error) => /^query(Srv|Txt)$/i.test(error.syscall || "");

async function connect() {
  const open = () => {
    client = new MongoClient(process.env.MONGODB_URI, {
      appName: "purepick",
      maxPoolSize: 5,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 8000,
    });
    return client.connect();
  };
  try {
    return await open();
  } catch (error) {
    if (!isLookupError(error)) throw error;
    dns.setServers(["1.1.1.1", "8.8.8.8"]);
    return open();
  }
}

let client;
let connecting;

/** @returns {Promise<import("mongodb").Db>} */
async function getDb() {
  if (!connecting) {
    connecting = connect();
    // A failed attempt must not be remembered, or every later request would fail too.
    connecting.catch(() => {
      connecting = undefined;
    });
  }
  await connecting;
  return client.db(process.env.MONGODB_DB || "purepick");
}

async function closeDb() {
  const open = connecting && client;
  connecting = undefined;
  if (open) await open.close();
}

module.exports = { getDb, closeDb };
