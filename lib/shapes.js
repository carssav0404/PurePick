/**
 * Standard Product shape matching the PurePick database schema (supabase.sql)
 * @typedef {Object} Product
 * @property {string} id
 * @property {string} brand       - (b) not null
 * @property {string} name        - (n) not null
 * @property {string} category    - (c) not null
 * @property {string} subgroup    - (s) not null (used for finding alternatives)
 * @property {number} price       - (p) not null
 * @property {string} emoji       - (e)
 * @property {'A'|'B'|'C'} ecoRating - (eco)
 * @property {'in'|'low'|'out'} stock - (st)
 * @property {number|null} sugar  - (su)
 * @property {number|null} carbs  - (ca)
 * @property {string} ingredients - (ing)
 * @property {string} halal       - JAKIM cert no.
 * @property {string} aisle       - Store aisle location
 * @property {number|null} kcal   - per 100 g/ml
 * @property {number|null} pro    - protein per 100 g/ml
 * @property {number|null} fat    - fat per 100 g/ml
 * @property {number|null} na     - sodium per 100 g/ml
 * @property {string} company
 * @property {string} origin
 * @property {string} made
 * @property {boolean} umkm       - Micro-SME flag
 * @property {string} source
 * @property {string} img         - Image URL/path
 * @property {boolean} lactose
 */

/**
 * One document in the "users" collection.
 * @typedef {Object} User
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
 * @property {string} userId                 - the user's _id as text
 * @property {Object<string, number>} items  - product id to quantity
 * @property {Date} updatedAt
 */

