const { MongoClient } = require('mongodb');

const DB_NAME = 'purepick';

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
    clientPromise = new MongoClient(uri).connect().catch((error) => {
      clientPromise = null; // let the next request try again
      throw error;
    });
  }
  return (await clientPromise).db(DB_NAME);
}

module.exports = { getDb };