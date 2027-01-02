// views/compare.js
// Compare tab: up to 3 products side by side, at least 2 to show the table.

const MIN_ITEMS = 2;
const MAX_ITEMS = 3;
const ECO_SCORE = { A: 3, B: 2, C: 1 };
const BUTTON_COLOURS = ['c-green', 'c-pink', 'c-lavender'];
const STOCK_LABELS = { in: 'In stock', low: 'Low stock', out: 'Out of stock' };
const HTML_ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/**
 * Escapes HTML special characters. Use on all product data.
 * @param {*} value
 * @returns {string}
 */
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => HTML_ENTITIES[c]);

/**
 * @param {*} value
 * @returns {?number} A finite number, or null if missing or invalid.
 */
const toNumber = (value) =>
  value === null || value === undefined || value === '' || !Number.isFinite(Number(value))
    ? null
    : Number(value);

/** @param {*} value @returns {string} Price in MYR, or a dash. */
const rm = (value) => (toNumber(value) === null ? '—' : `RM ${Number(value).toFixed(2)}`);

/** @param {*} value @param {string} unit @returns {string} */
const fmtVal = (value, unit) => (toNumber(value) === null ? '—' : `${Number(value)} ${unit}`);

/** @param {Object} product @returns {string} The product's id as text. */
const idOf = (product) => String(product._id ?? product.id);

/** @param {Object} product @returns {string} Brand and name. */
const titleOf = (product) => `${product.brand ?? ''} ${product.name ?? ''}`.trim();

/**
 * "Verified" needs a certificate number that has not expired.
 * @param {Object} product
 * @returns {string}
 */
function halalStatus(product) {
  if (product.category === 'Household') return 'Not applicable';
  const today = new Date().toISOString().slice(0, 10);
  const expiry = String(product.halalExpiry ?? '').slice(0, 10);
  return product.halal && expiry >= today ? 'Verified' : 'Not verified';
}

/** @param {?boolean} lactose @returns {string} Unknown stays unknown. */
function lactoseStatus(lactose) {
  if (lactose === true) return 'Contains lactose';
  return lactose === false ? 'Lactose free' : '—';
}

/**
 * Table rows. Rows with a score highlight the best value:
 * dir -1 means lower is better, 1 means higher is better.
 * @type {Array<{label: string, text: function(Object): string,
 *   score?: function(Object): ?number, dir?: number}>}
 */
const ROWS = [
  { label: 'Product', text: titleOf },
  { label: 'Price', text: (p) => rm(p.price), score: (p) => toNumber(p.price), dir: -1 },
  { label: 'Size', text: (p) => p.size || '—' },
  { label: 'Ingredients', text: (p) => p.ingredients || 'Not provided' },
  { label: 'Sugar /100', text: (p) => fmtVal(p.sugar, 'g'), score: (p) => toNumber(p.sugar), dir: -1 },
  { label: 'Carbs /100', text: (p) => fmtVal(p.carbs, 'g'), score: (p) => toNumber(p.carbs), dir: -1 },
  { label: 'Energy /100', text: (p) => fmtVal(p.kcal, 'kcal') },
  { label: 'Protein /100', text: (p) => fmtVal(p.protein, 'g') },
  { label: 'Fat /100', text: (p) => fmtVal(p.fat, 'g') },
  { label: 'Sodium /100', text: (p) => fmtVal(p.sodium, 'mg') },
  { label: 'Company', text: (p) => p.company || '—' },
  { label: 'Brand from', text: (p) => p.origin || '—' },
  { label: 'Made in', text: (p) => p.made || '—' },
  { label: 'Local', text: (p) => (p.origin === 'Malaysia' || p.umkm ? '✓' : '—') },
  { label: 'Lactose', text: (p) => lactoseStatus(p.lactose) },
  {
    label: 'Eco rating',
    text: (p) => (ECO_SCORE[p.greenScore] ? `Eco ${p.greenScore}` : '—'),
    score: (p) => ECO_SCORE[p.greenScore] ?? null,
    dir: 1,
  },
  { label: 'Halal', text: halalStatus },
  { label: 'Stock', text: (p) => STOCK_LABELS[p.stock] ?? 'Not checked' },
];

/**
 * Flags the best cells. Missing values never win, and a full tie flags nothing.
 * @param {Array<?number>} values
 * @param {number} dir -1 when lower is better, 1 when higher is better.
 * @returns {boolean[]}
 */
function bestFlags(values, dir) {
  const known = values.filter((v) => v !== null);
  if (known.length < 2) return values.map(() => false);
  const target = dir > 0 ? Math.max(...known) : Math.min(...known);
  const winners = values.filter((v) => v === target).length;
  return values.map((v) => v === target && winners < values.length);
}

/** @param {Object[]} items @returns {string} The comparison table. */
function tableHtml(items) {
  const rows = ROWS.map(({ label, text, score, dir }) => {
    const flags = score ? bestFlags(items.map(score), dir) : [];
    const cells = items
      .map((p, i) => `<td${flags[i] ? ' class="best"' : ''}>${esc(text(p))}</td>`)
      .join('');
    return `<tr><th scope="row">${label}</th>${cells}</tr>`;
  }).join('');

  const buttons = items
    .map(
      (p, i) => `<td><button type="button" class="card-btn ${BUTTON_COLOURS[i]}"
        data-add="${esc(idOf(p))}"${p.stock === 'out' ? ' disabled' : ''}>+ Basket</button></td>`,
    )
    .join('');

  return `<div class="cmp-table-wrap">
    <table class="cmp-table"><tbody>${rows}<tr><td></td>${buttons}</tr></tbody></table>
  </div>`;
}

/** @param {Object[]} items @returns {string} Cheapest note and reset button. */
function summaryHtml(items) {
  const priced = items.filter((p) => toNumber(p.price) !== null);
  const cheapest = [...priced].sort((a, b) => Number(a.price) - Number(b.price))[0];
  const note = cheapest
    ? `Cheapest: <strong>${esc(titleOf(cheapest))}</strong> at ${rm(cheapest.price)}. `
    : '';
  return `<div class="cmp-summary">💡 ${note}Green cells show the best value in each row.
      Add only the one you choose to your basket.</div>
    <button type="button" class="card-btn c-blue cmp-wide" data-clear>Start over</button>`;
}

/** @param {Object[]} items @returns {string} Product cards and the add card. */
function slotsHtml(items) {
  // With exactly two items the table is ready, so they can only be changed.
  const removable = items.length !== MIN_ITEMS;
  const cards = items.map(
    (p, i) => `<div class="cmp-slot">
      <div class="cmp-slot-thumb cmp-thumb-${i}" aria-hidden="true">${esc(p.emoji || '🛒')}</div>
      <strong>${esc(p.brand)}</strong>
      <span>${esc(p.name)}</span>
      <div class="cmp-slot-actions">
        <button type="button" class="pill" data-pk="${i}">Change</button>
        ${removable ? `<button type="button" class="pill" data-rm="${i}" aria-label="Remove ${esc(titleOf(p))}">✕</button>` : ''}
      </div>
    </div>`,
  );
  if (items.length < MAX_ITEMS) {
    cards.push(`<div class="cmp-slot cmp-slot-add">
      <button type="button" class="card-btn c-orange" data-pk="${items.length}">+ Add product</button>
    </div>`);
  }
  return `<div class="compare-slots">${cards.join('')}</div>`;
}

/**
 * Shows the product picker in #sheet.
 * @param {Object} options
 * @param {Object[]} options.products All products.
 * @param {Object[]} options.chosen Products already being compared.
 * @param {number} options.slot Slot being filled.
 * @param {function(string[]): void} [options.setCompare]
 */
function openPicker({ products, chosen, slot, setCompare }) {
  const root = document.getElementById('sheet');
  if (!root) return;

  const others = chosen.filter((_, i) => i !== slot);
  const category = others[0]?.category;
  const taken = new Set(chosen.map(idOf));
  const pool = products.filter(
    (p) => !taken.has(idOf(p)) && (!category || p.category === category),
  );

  const options = pool
    .map(
      (p) => `<button type="button" class="picker-item" data-id="${esc(idOf(p))}">
        <span>${esc(titleOf(p))} · ${esc(p.size)}</span><strong>${rm(p.price)}</strong>
      </button>`,
    )
    .join('');

  root.innerHTML = `
    <div class="pp-overlay cmp-picker">
      <div class="pp-modal" role="dialog" aria-modal="true" aria-label="Choose a product">
        <div class="cmp-picker-head">
          <strong>Choose a product</strong>
          <button type="button" class="pill" data-close>Close</button>
        </div>
        ${category ? `<p class="product-meta">Showing ${esc(category)} only for a fair comparison.</p>` : ''}
        ${options || '<p class="product-meta">No other products to compare.</p>'}
      </div>
    </div>`;

  const overlay = root.querySelector('.pp-overlay');
  const close = () => {
    root.innerHTML = '';
  };

  overlay.addEventListener('click', (event) => {
    if (event.target === overlay || event.target.closest('[data-close]')) return close();
    const option = event.target.closest('[data-id]');
    if (!option) return;
    const ids = chosen.map(idOf);
    ids[slot] = option.dataset.id;
    close();
    setCompare?.(ids);
  });
  overlay.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') close();
  });
  overlay.querySelector('[data-close]').focus();
}

/**
 * Renders the Compare view.
 * @param {HTMLElement} container
 * @param {Object} [ctx]
 * @param {Object[]} [ctx.products] All products.
 * @param {Array<string|number>} [ctx.cmp] Ids being compared.
 * @param {function(string): void} [ctx.addToBasket]
 * @param {function(string[]): void} [ctx.setCompare] Saves ids and re-renders.
 * @param {function(string): void} [ctx.navigate]
 * @returns {void}
 */
export function render(container, ctx = {}) {
  const { products = [], cmp = [], addToBasket, setCompare, navigate } = ctx;

  // Unknown ids are dropped, so slot numbers always match this list.
  const chosen = cmp
    .map((id) => products.find((p) => idOf(p) === String(id)))
    .filter(Boolean)
    .slice(0, MAX_ITEMS);

  const content =
    chosen.length >= MIN_ITEMS
      ? tableHtml(chosen) + summaryHtml(chosen)
      : `<div class="picks-state">Add at least ${MIN_ITEMS} products to compare side by side.</div>
         <button type="button" class="card-btn c-blue" data-finder>Back to Finder</button>`;

  container.innerHTML = `
    <section class="compare-view">
      <h2 class="finder-title">Compare</h2>
      <p class="product-meta">Choose up to ${MAX_ITEMS} products from the same category.</p>
      ${slotsHtml(chosen)}
      ${content}
    </section>`;

  // Listeners sit on the new section, so re-rendering never stacks them.
  container.querySelector('.compare-view').addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    const { pk, rm: remove, add } = button.dataset;

    if (pk !== undefined) {
      openPicker({ products, chosen, slot: Number(pk), setCompare });
    } else if (remove !== undefined) {
      setCompare?.(chosen.map(idOf).filter((_, i) => i !== Number(remove)));
    } else if (add !== undefined) {
      addToBasket?.(add);
    } else if ('clear' in button.dataset) {
      setCompare?.([]);
    } else if ('finder' in button.dataset) {
      navigate?.('finder');
    }
  });
}