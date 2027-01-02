// views/home.js

/**
 * @typedef {Object} Product
 * @property {number|string} _id Unique product identifier.
 * @property {string} [brand] Product brand name.
 * @property {string} name Display name of the product.
 * @property {string} [category] Category name (e.g., "Food", "Drinks", "Household").
 * @property {string} [size] Pack size or volume (e.g., "250ml", "100g").
 * @property {number|null} [price] Product price in MYR.
 * @property {string} [stock] Stock status ("in", "low", "out").
 * @property {string} [image] URL to the product thumbnail image.
 * @property {string|null} [greenScore] Eco rating score (A+ through F).
 * @property {number|null} [sugar] Sugar content per 100 g/ml.
 * @property {number|null} [carbs] Carbohydrate content per 100 g/ml.
 * @property {string} [origin] Country of origin.
 * @property {boolean} [lactose] Whether the dairy product contains lactose.
 * @property {boolean|string} [halal] Halal certification status or code.
 */

/**
 * @typedef {Object} HomeViewContext
 * @property {Product[]|null} [products=null] Preloaded product list, or null to fetch from /api/products.
 * @property {(hash: string) => void} [navigate] Router navigation callback.
 * @property {(query: string) => void} [onSearch] Callback fired when the hero search form is submitted.
 * @property {(category: string) => void} [onSelectCategory] Callback fired when a category pill is clicked.
 * @property {(product: Product) => void} [onSelectProduct] Callback fired when a popular pick card is clicked.
 * @property {(productId: string|number) => void} [addToBasket] Callback fired when "+ Basket" is clicked.
 */

const FALLBACK_ICONS = {
  drinks: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M7 8h10l-1.2 12H8.2L7 8Z"/>
      <path d="M12 8l1.8-4.5H17"/>
      <path d="M7.5 12h9"/>
    </svg>`,
  food: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M4 12h16a8 8 0 0 1-16 0Z"/>
      <path d="M8 8V6M12 8V5M16 8V6"/>
    </svg>`,
  household: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M9 3h6v3H9z"/>
      <path d="M8 6h8l2 4v9a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-9l2-4Z"/>
      <path d="M9 14h6"/>
    </svg>`,
  default: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/>
      <path d="M3 6h18"/>
      <path d="M16 10a4 4 0 0 1-8 0"/>
    </svg>`,
};

/**
 * Returns the inline SVG icon markup matching a product category.
 * @param {string|undefined|null} category Product category name.
 * @returns {string}
 */
function getCategoryIcon(category) {
  const key = String(category || '').toLowerCase();
  if (/household|softener|clean|laundry/i.test(key)) return FALLBACK_ICONS.household;
  if (/dairy|beverage|drink|milk|water|tea|coffee|juice/i.test(key)) return FALLBACK_ICONS.drinks;
  return FALLBACK_ICONS[key] || FALLBACK_ICONS.food;
}

/**
 * Escapes HTML special characters to prevent XSS.
 * @param {*} str Value to escape.
 * @returns {string}
 */
function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));
}

/**
 * Formats a price in MYR.
 * @param {number|null|undefined} v Price value.
 * @returns {string}
 */
function rm(v) {
  return v == null || Number.isNaN(Number(v)) ? '—' : `RM ${Number(v).toFixed(2)}`;
}

/**
 * Renders color-theory product tag pills.
 * @param {Product} p Product document.
 * @returns {string}
 */
function renderTags(p) {
  return (p.tags || [])
    .map((t) => `<span class="tag tag-${escapeHtml(t.key)}">${escapeHtml(t.label)}</span>`)
    .join('');
}

/**
 * Generates placeholder skeleton card markup shown while product data is loading.
 * @param {number} [count=4] Number of skeleton cards to render.
 * @returns {string}
 */
function renderSkeletons(count = 4) {
  return Array.from({ length: count })
    .map(
      () => `
      <article class="product-card" aria-hidden="true">
        <div class="product-thumb skeleton-block"></div>
        <div class="skeleton-line skeleton-line-sm"></div>
        <div class="skeleton-line skeleton-line-lg"></div>
      </article>`
    )
    .join('');
}

/**
 * Renders HTML markup for the popular picks product cards with semantic buttons
 * and automatic SVG icon fallback when an image fails to load.
 * @param {Product[]} products Array of normalized product objects.
 * @returns {string}
 */
function renderProductCards(products) {
  return products
    .map((p) => {
      const meta = [p.brand, p.size].filter(Boolean).join(' · ');
      const fallbackSvg = getCategoryIcon(p.category);
      const thumb = p.image
        ? `<img
             src="${escapeHtml(p.image)}"
             alt="${escapeHtml(p.name)}"
             loading="lazy"
             data-fallback="${escapeHtml(fallbackSvg)}"
             onerror="this.replaceWith(Object.assign(document.createElement('span'), { className: 'product-icon', innerHTML: this.dataset.fallback }))"
           />`
        : `<span class="product-icon">${fallbackSvg}</span>`;
      const isOut = p.stock === 'out';
      const isFoodOrDrink = !/household|softener|clean|laundry/i.test(p.category || '');
      const hasNut = isFoodOrDrink && (p.sugar != null || p.carbs != null);

      return `
        <article class="product-card" data-id="${escapeHtml(p._id)}">
          <div class="product-thumb" data-open="${escapeHtml(p._id)}">${thumb}</div>
          <div class="product-meta">${escapeHtml(meta)}</div>
          <div class="product-name">${escapeHtml(p.name)}</div>
          <div class="product-price">${rm(p.price)}</div>
          <div class="${isOut ? 'stock-out' : 'stock-in'}">${isOut ? '● Out of stock' : '● In stock'}</div>
          <div class="tag-row">${renderTags(p)}</div>
          ${hasNut ? `<div class="product-nut">Sugar ${p.sugar ?? '—'} g · Carbs ${p.carbs ?? '—'} g</div>` : ''}
          <div class="card-actions">
            <button type="button" class="btn-secondary" data-open="${escapeHtml(p._id)}">Alternatives</button>
            <button type="button" class="btn-primary" data-add="${escapeHtml(p._id)}" ${isOut ? 'disabled' : ''}>+ Basket</button>
          </div>
        </article>`;
    })
    .join('');
}

/**
 * Renders the Home view into the given container and wires up navigation,
 * search, category filtering, and live product loading.
 * @param {HTMLElement} container Target DOM element.
 * @param {HomeViewContext} [ctx={}] View context.
 * @returns {void}
 */
export function render(container, ctx = {}) {
  const {
    products = null,
    navigate = (hash) => {
      window.location.hash = hash;
    },
    onSearch,
    onSelectCategory,
    onSelectProduct,
    addToBasket,
  } = ctx;

  container.innerHTML = `
    <section class="home-view">
      <!-- Hero Banner -->
      <div class="hero-card">
        <div class="hero-left">
          <h1 class="hero-title">
            <span class="hero-title-primary">Pure Pick.</span>
            <span class="hero-title-accent">Shop Smart.</span>
          </h1>
          <p class="hero-subtitle">
            Compare groceries by price, nutrition and what matters to you.
          </p>
          <form class="hero-search-form" id="home-search-form">
            <input
              type="search"
              id="home-search-input"
              class="hero-search-input"
              placeholder="Search for groceries..."
              autocomplete="off"
            />
            <button type="submit" class="hero-search-btn">Search</button>
          </form>
        </div>

        <div class="hero-right" aria-hidden="true">
          <svg class="hero-basket-svg" viewBox="0 0 220 200" fill="none" xmlns="http://www.w3.org/2000/svg">
            <circle cx="112" cy="100" r="78" fill="rgba(255,255,255,0.12)" />
            <g transform="rotate(-24 58 68)">
              <rect x="40" y="22" width="32" height="86" rx="16" fill="#ffad5c" stroke="#1a1c22" stroke-width="3"/>
              <path d="M46 42L66 36M46 58L66 52M46 74L66 68" stroke="#ffe0bd" stroke-width="3" stroke-linecap="round"/>
            </g>
            <path d="M98 92C86 72 86 44 102 30C114 40 120 62 114 92Z" fill="#6ee7b7" stroke="#1a1c22" stroke-width="3"/>
            <path d="M110 92C108 66 120 42 138 36C142 54 134 78 122 92Z" fill="#34d399" stroke="#1a1c22" stroke-width="3"/>
            <circle cx="88" cy="86" r="18" fill="#fca5a5" stroke="#1a1c22" stroke-width="3"/>
            <g transform="rotate(14 152 72)">
              <polygon points="134,36 170,36 174,54 130,54" fill="#dbeafe" stroke="#1a1c22" stroke-width="3"/>
              <rect x="130" y="54" width="44" height="54" rx="4" fill="#eff6ff" stroke="#1a1c22" stroke-width="3"/>
              <rect x="132" y="64" width="40" height="16" fill="#93c5fd"/>
              <rect x="142" y="28" width="20" height="8" rx="2" fill="#93c5fd" stroke="#1a1c22" stroke-width="3"/>
            </g>
            <polygon points="44,108 180,108 164,174 60,174" fill="#93c5fd" stroke="#1a1c22" stroke-width="3.5" stroke-linejoin="round"/>
            <rect x="38" y="96" width="148" height="16" rx="8" fill="#f8fafc" stroke="#1a1c22" stroke-width="3.5"/>
            <path d="M68 100C76 62 148 62 156 100" stroke="#1a1c22" stroke-width="4" stroke-linecap="round" fill="none"/>
            <path d="M74 126V158M93 126V158M112 126V158M131 126V158M150 126V158" stroke="#ffffff" stroke-width="6" stroke-linecap="round"/>
          </svg>
        </div>
      </div>

      <!-- Shop by category (Color Theory) -->
      <div class="home-section">
        <h2 class="section-title">Shop by category</h2>
        <div class="category-row">
          <button type="button" class="category-pill cat-all" data-cat="All">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
            <span>All</span>
          </button>
          <button type="button" class="category-pill cat-food" data-cat="Food">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12h16a8 8 0 0 1-16 0Z"/><path d="M8 8V6M12 8V5M16 8V6"/></svg>
            <span>Food</span>
          </button>
          <button type="button" class="category-pill cat-drinks" data-cat="Drinks">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 8h12l-1.5 13h-9L6 8Z"/><path d="M12 8l2-5h3"/></svg>
            <span>Drinks</span>
          </button>
          <button type="button" class="category-pill cat-household" data-cat="Household">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Z"/></svg>
            <span>Household</span>
          </button>
        </div>
      </div>

      <!-- Our features (Reverted Pastel Cards) -->
      <div class="home-section">
        <h2 class="section-title">Our features</h2>
        <div class="features-grid-4">
          <button type="button" class="feature-card feature-purple" data-route="finder">
            <span class="feature-icon-svg" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>
            </span>
            <strong class="feature-title">Smart Alternative Finder</strong>
            <span class="feature-desc">Find cheaper or healthier alternatives.</span>
          </button>

          <button type="button" class="feature-card feature-peach" data-route="compare">
            <span class="feature-icon-svg" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="6" height="16" rx="1"/><rect x="14" y="4" width="6" height="16" rx="1"/></svg>
            </span>
            <strong class="feature-title">Side-by-Side Comparison</strong>
            <span class="feature-desc">Compare price, size and ingredients.</span>
          </button>

          <button type="button" class="feature-card feature-green" data-route="basket">
            <span class="feature-icon-svg" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 11h14l-1.5 9h-11L5 11Z"/><path d="M9 11l2-5M15 11l-2-5M9 15v2M12 15v2M15 15v2"/></svg>
            </span>
            <strong class="feature-title">Smart Grocery Basket</strong>
            <span class="feature-desc">Save your monthly grocery list.</span>
          </button>

          <button type="button" class="feature-card feature-pink" data-route="finder">
            <span class="feature-icon-svg" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h10M18 7h2M4 12h4M12 12h8M4 17h12"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="17" r="2"/></svg>
            </span>
            <strong class="feature-title">Smart Filtering System</strong>
            <span class="feature-desc">Narrow results by goal and budget.</span>
          </button>
        </div>
      </div>

      <!-- Popular picks -->
      <div class="home-section">
        <div class="section-header-row">
          <h2 class="section-title">Popular picks</h2>
          <a href="#finder" class="view-all-link">View all →</a>
        </div>
        <div class="popular-grid" id="popular-picks-grid" aria-live="polite">
          ${renderSkeletons(4)}
        </div>
      </div>
    </section>
  `;

  const gridEl = container.querySelector('#popular-picks-grid');

  /**
   * Attaches click handlers for opening product details and adding to basket.
   * @param {Product[]} items Displayed product objects.
   * @returns {void}
   */
  function bindCardEvents(items) {
    gridEl?.querySelectorAll('[data-open]').forEach((el) => {
      el.addEventListener('click', () => {
        const item = items.find((p) => String(p._id) === el.dataset.open);
        if (typeof onSelectProduct === 'function' && item) {
          onSelectProduct(item);
        } else {
          navigate('finder');
        }
      });
    });

    gridEl?.querySelectorAll('[data-add]').forEach((btn) => {
      btn.addEventListener('click', () => addToBasket?.(btn.dataset.add));
    });
  }

  /**
   * Displays up to four products or an empty state message.
   * @param {Product[]} list Full list of products.
   * @returns {void}
   */
  function showProducts(list) {
    if (!gridEl) return;
    const items = Array.isArray(list) ? list.slice(0, 4) : [];

    if (items.length === 0) {
      gridEl.innerHTML = `<div class="picks-state">No products available yet.</div>`;
      return;
    }

    gridEl.innerHTML = renderProductCards(items);
    bindCardEvents(items);
  }

  /**
   * Fetches live products from `/api/products`.
   * @returns {Promise<void>}
   */
  async function loadProducts() {
    if (!gridEl) return;
    gridEl.innerHTML = renderSkeletons(4);

    try {
      const res = await fetch('/api/products');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!container.isConnected) return;
      showProducts(data);
    } catch {
      if (!container.isConnected) return;
      gridEl.innerHTML = `
        <div class="picks-state">
          <span>Could not load products.</span>
          <button type="button" class="btn-secondary" style="width:auto;margin-left:12px;" id="picks-retry">Retry</button>
        </div>
      `;
      gridEl.querySelector('#picks-retry')?.addEventListener('click', loadProducts);
    }
  }

  if (Array.isArray(products) && products.length > 0) {
    showProducts(products);
  } else {
    loadProducts();
  }

  const form = container.querySelector('#home-search-form');
  const input = container.querySelector('#home-search-input');
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = input.value.trim();
    if (typeof onSearch === 'function') {
      onSearch(q);
    } else {
      window.location.hash = q ? `finder?q=${encodeURIComponent(q)}` : 'finder';
    }
  });

  container.querySelectorAll('.category-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.cat;
      if (typeof onSelectCategory === 'function') {
        onSelectCategory(cat);
      } else {
        window.location.hash =
          cat && cat !== 'All' ? `finder?cat=${encodeURIComponent(cat)}` : 'finder';
      }
    });
  });

  container.querySelectorAll('.feature-card').forEach((card) => {
    card.addEventListener('click', () => {
      const target = card.getAttribute('data-route');
      if (target) navigate(target);
    });
  });
}