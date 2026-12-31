/**
 * 
 * @param {*} products 
 * @param {*} param1 
 * @returns 
 */
function filterProducts(products, { q, category, maxPrice, sort } = {}) {
  const term = (q || '').trim().toLowerCase();
  const list = products.filter((p) =>
    (!term || `${p.b} ${p.n}`.toLowerCase().includes(term)) &&
    (!category || category === 'All' || p.c === category) &&
    (!maxPrice || p.p <= Number(maxPrice)));
  if (sort === 'price') list.sort((a, b) => a.p - b.p);
  return list;
}

// Other brands in the same group, cheapest first. Out-of-stock items are kept
// so the page can show them with the basket button greyed out.
function findAlternatives(products, id) {
  const target = products.find((p) => String(p.id) === String(id));
  if (!target) return [];
  return products
    .filter((p) => p.s === target.s && p.b !== target.b)
    .sort((a, b) => a.p - b.p);
}

module.exports = { filterProducts, findAlternatives };
