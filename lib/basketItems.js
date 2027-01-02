/** Same rule as the Atlas validator: whole-number product ids as keys. */
const PRODUCT_ID = /^[1-9][0-9]*$/;
const MAX_ITEMS = 200;
const MAX_QUANTITY = 999;

/**
 * Checks basket items before they reach the database.
 * @param {*} items Expected: { "<productId>": quantity }.
 * @returns {?Object<string, number>} A clean copy, or null if anything is invalid.
 */
function parseItems(items) {
  if (!items || typeof items !== 'object' || Array.isArray(items)) return null;

  const entries = Object.entries(items);
  if (entries.length > MAX_ITEMS) return null;

  const valid = entries.every(
    ([id, quantity]) =>
      PRODUCT_ID.test(id) &&
      Number.isInteger(quantity) &&
      quantity >= 1 &&
      quantity <= MAX_QUANTITY,
  );
  return valid ? Object.fromEntries(entries) : null;
}

module.exports = { parseItems };