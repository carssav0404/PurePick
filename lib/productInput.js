const REQUIRED = ['brand', 'name', 'category', 'subgroup', 'size'];
const TEXT = ['ingredients', 'aisle', 'brandScore', 'company', 'origin', 'made', 'image'];
const NUMBERS = ['sugar', 'carbs', 'calories', 'protein', 'fat', 'sodium'];
const CHOICES = {
  greenScore: ['A+', 'A', 'B', 'C', 'D', 'E', 'F'],
  stock: ['in', 'low', 'out'],
};

/**
 * Validates and normalizes product fields for MongoDB `$set` / `$unset` writes.
 * Whitelists allowed fields so `_id` cannot be overwritten from the request body.
 * @param {Object} [body={}] Raw request payload.
 * @returns {{ set: Object, unset: Object } | { error: string }}
 */
function parseProduct(body = {}) {
  const payload = body && typeof body === 'object' ? body : {};
  const set = {};
  const unset = {};

  const isBlank = (v) => v === undefined || v === null || String(v).trim() === '';
  const toNonNegativeNumber = (v) => {
    if (typeof v === 'boolean') return undefined;
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? n : undefined;
  };

  for (const key of REQUIRED) {
    if (isBlank(payload[key])) return { error: `${key} is required` };
    set[key] = String(payload[key]).trim();
  }

  const price = toNonNegativeNumber(payload.price);
  if (isBlank(payload.price) || price === undefined) {
    return { error: 'price must be 0 or more' };
  }
  set.price = price;

  for (const key of TEXT) {
    if (isBlank(payload[key])) unset[key] = '';
    else set[key] = String(payload[key]).trim();
  }

  for (const key of NUMBERS) {
    if (isBlank(payload[key])) {
      set[key] = null;
      continue;
    }
    const n = toNonNegativeNumber(payload[key]);
    if (n === undefined) return { error: `${key} must be 0 or more` };
    set[key] = n;
  }

  for (const [key, allowed] of Object.entries(CHOICES)) {
    if (isBlank(payload[key])) {
      set[key] = null;
      continue;
    }
    const value = String(payload[key]).trim();
    if (!allowed.includes(value)) return { error: `Invalid ${key}` };
    set[key] = value;
  }

  set.umkm = payload.umkm === true || String(payload.umkm).toLowerCase() === 'true';
  set.lactose = isBlank(payload.lactose)
    ? null
    : payload.lactose === true || String(payload.lactose).toLowerCase() === 'true';

  return { set, unset };
}

module.exports = { parseProduct };