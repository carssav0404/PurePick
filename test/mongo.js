// A throwaway MongoDB for tests. It never touches Atlas: the real MONGODB_URI is ignored.
// The first run downloads MongoDB. To use a server you already have, set MONGODB_TEST_URI.
const { MongoClient } = require("mongodb");

async function startMongo() {
  let uri = process.env.MONGODB_TEST_URI;
  let server;
  if (!uri) {
    const { MongoMemoryServer } = require("mongodb-memory-server-core");
    server = await MongoMemoryServer.create();
    uri = server.getUri();
  }
  const name = "purepick_test_" + process.pid;
  const client = await new MongoClient(uri).connect();
  const db = client.db(name);
  await db.dropDatabase();
  // FerretDB speaks the MongoDB protocol but has no schema validation.
  const validators = !Object.keys(await db.admin().buildInfo()).some((k) => /ferret/i.test(k));
  Object.assign(process.env, { MONGODB_URI: uri, MONGODB_DB: name });
  return {
    db,
    validators,
    async stop() {
      await db.dropDatabase();
      await client.close();
      await server?.stop();
    },
  };
}

module.exports = { startMongo };
