/**
 * Standard Product shape matching the PurePick MongoDB Atlas $jsonSchema validator
 * @typedef {Object} Product
 * @property {number} _id                        - Integer >= 1 (required)
 * @property {string} brand                      - Non-empty string (required)
 * @property {string} name                       - Non-empty string (required)
 * @property {string} category                   - Non-empty string (required)
 * @property {string} subgroup                   - Non-empty string (required, used for finding alternatives)
 * @property {string} size                       - Non-empty string (required)
 * @property {number} price                      - Number >= 0 (required)
 * @property {'A+'|'A'|'B'|'C'|'D'|'E'|'F'|null} [greenScore]
 * @property {'in'|'low'|'out'|null} [stock]
 * @property {number|null} [sugar]               - Number >= 0 or null
 * @property {number|null} [carbs]               - Number >= 0 or null
 * @property {number|null} [calories]            - Number >= 0 or null (was kcal)
 * @property {number|null} [protein]             - Number >= 0 or null (was pro)
 * @property {number|null} [fat]                 - Number >= 0 or null
 * @property {number|null} [sodium]              - Number >= 0 or null (was na)
 * @property {string} [ingredients]
 * @property {string} [aisle]                    - Store aisle location
 * @property {string} [brandScore]
 * @property {string} [company]
 * @property {string} [origin]
 * @property {string} [made]
 * @property {boolean} [umkm]                    - Micro-SME flag
 * @property {string} [image]                    - Image URL/path
 * @property {boolean|null} [lactose]
 * @property {Date} [updatedAt]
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

