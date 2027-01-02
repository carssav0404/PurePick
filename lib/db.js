const { MongoClient } = require('mongodb');
require("dotenv").config({ path: ".env.local" });

const DB_NAME = 'PurePick';

/** @type {Promise<MongoClient>|null} Shared between requests. */
let clientPromise = null;

/**
 * Gets the database, reusing one connection.
 * @returns {Promise<?import('mongodb').Db>} null if MONGODB_URI isn't set.
 */
async function getDb() {
  const uri = process.env.MONGODB_URI;
  if (!uri) return null;

  if (!clientPromise) {
    clientPromise = new MongoClient(uri, {
        serverSelectionTimeoutMS: 5000,
    })
    .connect()
    .catch((error) => {
      clientPromise = null; // let the next request try again
      throw error;
    });
  }
  return (await clientPromise).db(DB_NAME);
}

module.exports = { getDb };