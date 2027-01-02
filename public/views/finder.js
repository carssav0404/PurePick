// views/finder.js

/**
 * Escapes HTML special characters to prevent XSS.
 * @param {*} str Value to escape.
 * @returns {string} Escaped string.
 */
const esc = (str) =>
  String(str ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));

const FALLBACK_ICONS = {
  drinks: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 8h10l-1.2 12H8.2L7 8Z"/><path d="M12 8l1.8-4.5H17"/><path d="M7.5 12h9"/></svg>`,
  food: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16a8 8 0 0 1-16 0Z"/><path d="M8 8V6M12 8V5M16 8V6"/></svg>`,
  household: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6v3H9z"/><path d="M8 6h8l2 4v9a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-9l2-4Z"/><path d="M9 14h6"/></svg>`,
  default: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>`,
};

/**
 * Groups raw category names into Food, Drinks, or Household.
 * @param {string|undefined} category
 * @returns {"Food"|"Drinks"|"Household"}
 */
function groupCategory(category) {
  const c = String(category || '');
  if (/household|softener|clean|laundry/i.test(c)) return 'Household';
  if (/dairy|beverage|drink|milk|water|tea|coffee|juice/i.test(c)) return 'Drinks';
  return 'Food';
}

/**
 * Returns inline SVG icon markup for a product category.
 * @param {string|undefined} category
 * @returns {string}
 */
function getIcon(category) {
  const g = groupCategory(category).toLowerCase();
  return FALLBACK_ICONS[g] || FALLBACK_ICONS.default;
}

/**
 * Formats a price in MYR.
 * @param {number|null|undefined} v
 * @returns {string}
 */
const rm = (v) => (v == null || Number.isNaN(Number(v)) ? '—' : `RM ${Number(v).toFixed(2)}`);

/**
 * Renders color-theory product tag pills.
 * @param {Object} p Product document.
 * @returns {string}
 */
function renderTags(p) {
  return (p.tags || [])
    .map((t) => `<span class="tag tag-${esc(t.key)}">${esc(t.label)}</span>`)
    .join('');
}

/**
 * Renders the Alternative Finder view with a sidebar filter layout, product card grid,
 * semantic buttons, and automatic SVG icon fallback when an image fails to load.
 * @param {HTMLElement} container
 * @param {Object} ctx
 * @returns {void}
 */
export function render(container, ctx = {}) {
  const {
    products = [],
    initialQuery = '',
    initialCategory = 'All',
    addToBasket,
    onSelectProduct,
  } = ctx;

  const maxCatalogPrice = Math.max(
    10,
    Math.ceil(Math.max(...products.map((p) => Number(p.price) || 0), 0))
  );

  const state = {
    query: initialQuery || '',
    category: initialCategory || 'All',
    goal: '',
    halalOnly: false,
    maxPrice: maxCatalogPrice,
    sort: 'default',
  };

  container.innerHTML = `
    <section class="finder-view">
      <h1 class="finder-title">Alternative Finder</h1>
      <p class="finder-subtitle">Pick a product to see its alternatives.</p>

      <div class="finder-search-wrap">
        <input
          type="search"
          id="finder-search"
          class="finder-search-input"
          placeholder="Search brand or product..."
          autocomplete="off"
          value="${esc(state.query)}"
        />
        <button type="button" id="finder-search-clear" class="finder-search-clear" aria-label="Clear search">✕</button>
      </div>

      <div class="finder-layout">
        <aside class="finder-sidebar">
          <div class="sidebar-head">
            <strong>Filters</strong>
            <button type="button" class="reset-btn" id="finder-clear">Reset all</button>
          </div>

          <div>
            <span class="sidebar-label">Category</span>
            <div id="finder-categories">
              ${['All', 'Food', 'Drinks', 'Household']
                .map(
                  (cat) => `
                <button type="button" class="side-cat-btn ${state.category === cat ? 'on' : ''}" data-cat="${cat}">
                  ${cat}
                </button>`
                )
                .join('')}
            </div>
          </div>

          <div class="price-card">
            <div class="price-card-top">
              <span>Max price</span>
              <strong id="finder-price-label">Any price</strong>
            </div>
            <input
              type="range"
              id="finder-price"
              class="price-slider"
              min="1"
              max="${maxCatalogPrice}"
              step="1"
              value="${maxCatalogPrice}"
            />
          </div>

          <div>
            <label class="sidebar-label" for="finder-goal">Shopping goal</label>
            <select id="finder-goal" class="goal-select">
              <option value="">Any goal</option>
              <option value="sugar">Low sugar</option>
              <option value="carbs">Low carb</option>
              <option value="eco">Eco A</option>
            </select>
          </div>

          <div class="toggle-chip-row">
            <button type="button" class="pill" id="finder-halal">Halal only</button>
          </div>
        </aside>

        <div class="finder-main">
          <div class="results-top">
            <span id="finder-count" class="finder-count">0 products at AEON</span>
            <select id="finder-sort" class="sort-select" aria-label="Sort products">
              <option value="default">Default order</option>
              <option value="price-asc">Price: low to high</option>
              <option value="price-desc">Price: high to low</option>
            </select>
          </div>

          <div id="finder-results" class="finder-grid"></div>
        </div>
      </div>
    </section>
  `;

  const searchEl = container.querySelector('#finder-search');
  const searchClearEl = container.querySelector('#finder-search-clear');
  const goalEl = container.querySelector('#finder-goal');
  const clearEl = container.querySelector('#finder-clear');
  const halalEl = container.querySelector('#finder-halal');
  const priceEl = container.querySelector('#finder-price');
  const priceLabelEl = container.querySelector('#finder-price-label');
  const sortEl = container.querySelector('#finder-sort');
  const countEl = container.querySelector('#finder-count');
  const resultsEl = container.querySelector('#finder-results');
  const catBtns = container.querySelectorAll('#finder-categories .side-cat-btn');

  function updateSliderVisual() {
    const val = Number(priceEl.value);
    const max = Number(priceEl.max);
    priceLabelEl.textContent = val >= max ? 'Any price' : `RM ${val}`;
  }

  function applyFilters() {
    const q = state.query.trim().toLowerCase();

    let filtered = products.filter((p) => {
      const grp = groupCategory(p.category);
      const isFoodOrDrink = grp !== 'Household';
      if (state.category !== 'All' && grp !== state.category) return false;
      if (q && !`${p.brand || ''} ${p.name || ''} ${p.category || ''}`.toLowerCase().includes(q)) return false;
      if (state.maxPrice < maxCatalogPrice && Number(p.price) > state.maxPrice) return false;
      if (state.goal === 'sugar' && !(isFoodOrDrink && p.sugar != null && Number(p.sugar) <= 5)) return false;
      if (state.goal === 'carbs' && !(isFoodOrDrink && p.carbs != null && Number(p.carbs) <= 10)) return false;
      if (state.goal === 'eco' && p.greenScore !== 'A') return false;
      if (state.halalOnly && !p.halal) return false;
      return true;
    });

    if (state.sort === 'price-asc') {
      filtered = [...filtered].sort((a, b) => Number(a.price ?? 9e9) - Number(b.price ?? 9e9));
    } else if (state.sort === 'price-desc') {
      filtered = [...filtered].sort((a, b) => Number(b.price ?? -1) - Number(a.price ?? -1));
    }

    countEl.textContent = `${filtered.length} product${filtered.length === 1 ? '' : 's'} at AEON`;

    if (filtered.length === 0) {
      resultsEl.innerHTML = `<div class="picks-state">No products match. Try clearing a filter.</div>`;
      return;
    }

    resultsEl.innerHTML = filtered
      .map((p) => {
        const meta = [p.brand, p.size].filter(Boolean).join(' · ');
        const fallbackSvg = getIcon(p.category);
        const thumb = p.image
          ? `<img
               src="${esc(p.image)}"
               alt="${esc(p.name)}"
               loading="lazy"
               data-fallback="${esc(fallbackSvg)}"
               onerror="this.replaceWith(Object.assign(document.createElement('span'), { className: 'product-icon', innerHTML: this.dataset.fallback }))"
             />`
          : `<span class="product-icon">${fallbackSvg}</span>`;
        const isOut = p.stock === 'out';
        const hasNut = groupCategory(p.category) !== 'Household' && (p.sugar != null || p.carbs != null);

        return `
          <article class="product-card">
            <div class="product-thumb" data-open="${esc(p._id)}">${thumb}</div>
            <div class="product-meta">${esc(meta)}</div>
            <div class="product-name">${esc(p.name)}</div>
            <div class="product-price">${rm(p.price)}</div>
            <div class="${isOut ? 'stock-out' : 'stock-in'}">${isOut ? '● Out of stock' : '● In stock'}</div>
            <div class="tag-row">${renderTags(p)}</div>
            ${
              hasNut
                ? `<div class="product-nut">Sugar ${p.sugar ?? '—'} g · Carbs ${p.carbs ?? '—'} g</div>`
                : ''
            }
            <div class="card-actions">
              <button type="button" class="btn-secondary" data-open="${esc(p._id)}">Alternatives</button>
              <button type="button" class="btn-primary" data-add="${esc(p._id)}" ${isOut ? 'disabled' : ''}>+ Basket</button>
            </div>
          </article>`;
      })
      .join('');

    resultsEl.querySelectorAll('[data-open]').forEach((el) => {
      el.addEventListener('click', () => {
        const item = filtered.find((p) => String(p._id) === el.dataset.open);
        if (item && typeof onSelectProduct === 'function') onSelectProduct(item);
      });
    });

    resultsEl.querySelectorAll('[data-add]').forEach((btn) => {
      btn.addEventListener('click', () => addToBasket?.(btn.dataset.add));
    });
  }

  searchEl?.addEventListener('input', () => {
    state.query = searchEl.value;
    applyFilters();
  });

  searchClearEl?.addEventListener('click', () => {
    state.query = '';
    searchEl.value = '';
    applyFilters();
  });

  catBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      catBtns.forEach((b) => b.classList.remove('on'));
      btn.classList.add('on');
      state.category = btn.dataset.cat;
      applyFilters();
    });
  });

  goalEl?.addEventListener('change', () => {
    state.goal = goalEl.value;
    applyFilters();
  });

  halalEl?.addEventListener('click', () => {
    state.halalOnly = !state.halalOnly;
    halalEl.classList.toggle('on', state.halalOnly);
    applyFilters();
  });

  priceEl?.addEventListener('input', () => {
    state.maxPrice = Number(priceEl.value);
    updateSliderVisual();
    applyFilters();
  });

  sortEl?.addEventListener('change', () => {
    state.sort = sortEl.value;
    applyFilters();
  });

  clearEl?.addEventListener('click', () => {
    state.query = '';
    state.category = 'All';
    state.goal = '';
    state.halalOnly = false;
    state.maxPrice = maxCatalogPrice;
    state.sort = 'default';

    searchEl.value = '';
    goalEl.value = '';
    sortEl.value = 'default';
    priceEl.value = String(maxCatalogPrice);
    halalEl.classList.remove('on');
    catBtns.forEach((b) => b.classList.toggle('on', b.dataset.cat === 'All'));

    updateSliderVisual();
    applyFilters();
  });

  updateSliderVisual();
  applyFilters();
}