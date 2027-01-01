// The MongoDB collections: their shapes, the rules Atlas enforces and the indexes.
// Apply with: npm run db:setup

/**
 * One document in the "users" collection.
 * @typedef {Object} User
 * @property {import("mongodb").ObjectId} _id
 * @property {string} googleId      - Google account ID, unique
 * @property {string} email         - unique
 * @property {string} name          - shown in the header
 * @property {'user'|'admin'} role  - defaults to 'user'
 * @property {Date} createdAt
 * @property {Date} lastLoginAt
 */

/**
 * One document per user in the "baskets" collection.
 * @typedef {Object} Basket
 * @property {string} userId                 - the user's _id as text, unique
 * @property {Object<string, number>} items  - product id to quantity
 * @property {Date} updatedAt
 */

// Documents in "products" are Product objects (see productShape.js) with the id stored as a
// whole-number _id. "counters" holds the last product id used, so ids are never reused and a
// saved basket can never point at a different product.

const text = { bsonType: "string" };
const required = { bsonType: "string", minLength: 1 };
const amount = { bsonType: ["number", "null"], minimum: 0 };

const collections = {
  products: {
    schema: {
      bsonType: "object",
      required: ["_id", "brand", "name", "category", "subgroup", "size", "price"],
      properties: {
        _id: { bsonType: "int", minimum: 1 },
        brand: required,
        name: required,
        category: required,
        subgroup: required,
        size: required,
        price: { bsonType: "number", minimum: 0 },
        greenScore: { enum: ["A+", "A", "B", "C", "D", "E", "F", null] },
        stock: { enum: ["in", "low", "out", null] },
        sugar: amount,
        carbs: amount,
        calories: amount,
        protein: amount,
        fat: amount,
        sodium: amount,
        ingredients: text,
        aisle: text,
        brandScore: text,
        company: text,
        origin: text,
        made: text,
        umkm: { bsonType: "bool" },
        image: text,
        lactose: { bsonType: ["bool", "null"] },
        updatedAt: { bsonType: "date" },
      },
    },
    indexes: [{ key: { brand: 1, name: 1, size: 1 }, unique: true }],
  },
  users: {
    schema: {
      bsonType: "object",
      required: ["googleId", "email", "name", "role", "createdAt", "lastLoginAt"],
      properties: {
        googleId: required,
        email: required,
        name: required,
        role: { enum: ["user", "admin"] },
        createdAt: { bsonType: "date" },
        lastLoginAt: { bsonType: "date" },
      },
    },
    indexes: [
      { key: { googleId: 1 }, unique: true },
      { key: { email: 1 }, unique: true },
    ],
  },
  baskets: {
    schema: {
      bsonType: "object",
      required: ["userId", "items", "updatedAt"],
      properties: {
        userId: required,
        items: {
          bsonType: "object",
          patternProperties: { "^[1-9][0-9]*$": { bsonType: "int", minimum: 1 } },
          additionalProperties: false,
        },
        updatedAt: { bsonType: "date" },
      },
    },
    indexes: [{ key: { userId: 1 }, unique: true }],
  },
};

/**
 * Create or update the collections. Safe to run again: it never deletes documents.
 * @param {import("mongodb").Db} db
 * @param {{validators?: boolean}} [options] validators: false is for test servers without support
 */
async function setupDatabase(db, { validators = true } = {}) {
  const existing = new Set(
    (await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name),
  );
  for (const [name, { schema, indexes }] of Object.entries(collections)) {
    const rules = validators ? { validator: { $jsonSchema: schema } } : {};
    if (!existing.has(name)) await db.createCollection(name, rules);
    else if (validators) await db.command({ collMod: name, ...rules });
    await db.collection(name).createIndexes(indexes);
  }
}

module.exports = { collections, setupDatabase };
