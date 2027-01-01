// npm run db:setup
const { getDb, closeDb } = require("../lib/db");
const { setupDatabase, collections } = require("../lib/schema");

(async () => {
  if (!process.env.MONGODB_URI) throw new Error("Add MONGODB_URI to .env.local first");
  const db = await getDb();
  await setupDatabase(db);
  console.log(`Ready: ${db.databaseName} has ${Object.keys(collections).join(", ")}`);
})()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(closeDb);
