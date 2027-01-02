// app.js
import * as home from './views/home.js';
import * as finder from './views/finder.js';
import * as compare from './views/compare.js';
import * as basket from './views/basket.js';
import * as account from './views/account.js';
import * as recommendationView from './views/recommendation.js';
import * as admin from './views/admin.js';

/**
 * @typedef {Object} Product
 * @property {number|string} _id Unique product identifier from MongoDB.
 * @property {string} [brand] Product brand name.
 * @property {string} name Display name of the product.
 * @property {string} [category] Category name (e.g., "Food", "Drinks", "Household").
 * @property {string} [size] Pack size or volume (e.g., "1L", "250ml").
 * @property {number|null} [price] Product price in MYR.
 * @property {string} [stock] Stock status ("in", "low", "out").
 * @property {string} [image] URL to product image.
 * @property {string|null} [greenScore] Eco rating score (e.g., "A", "B", "C").
 * @property {number|null} [sugar] Sugar content per 100 g/ml.
 * @property {number|null} [carbs] Carbohydrate content per 100 g/ml.
 * @property {string} [ingredients] Ingredient list.
 * @property {boolean|string} [halal] Halal certification status or code.
 */

/**
 * @typedef {Object} AppState
 * @property {string} view Active route name.
 * @property {Product[]} products Live products loaded from `/api/products`.
 * @property {Object<string, number>} cart Map of product `_id` to quantity.
 * @property {Array<number|string>} cmp Product IDs currently selected for comparison.
 * @property {number|string|null} pid Active product ID for detail view.
 * @property {string|null} selectedProductId Active product ID for recommendation view.
 * @property {string} q Active search query passed between views.
 * @property {string} cat Active category filter passed between views.
 * @property {string|null} user Display name of the signed-in user.
 * @property {'user'|'admin'|'manager'|null} role Server-verified role for UI gating.
 * @property {string|null} token OAuth access token.
 * @property {boolean} hideOut Hide out-of-stock products setting.
 * @property {boolean} ecoOnly Hide Eco C products setting.
 */

const STORAGE_KEY = 'pp_state';
const AUTH_TOKEN_KEY = 'pp_access_token';
const AUTH_NAME_KEY = 'pp_user_name';

const STAFF_ROLES = new Set(['admin', 'manager']);
const PROTECTED_ROUTES = new Set(['admin']);

/** @type {Object<string, { render: Function }>} Map of route names to view modules. */
const ROUTES = {
  home,
  finder,
  recommendation: recommendationView,
  compare,
  basket,
  account,
  admin,
};

/** @type {AppState} Global client-side application state. */
const state = {
  view: 'home',
  products: [],
  cart: {},
  cmp: [],
  pid: null,
  selectedProductId: null,
  q: '',
  cat: 'All',
  user: null,
  role: null,
  token: null,
  hideOut: false,
  ecoOnly: false,
};

/**
 * Checks whether the current session role may access a route on the client.
 * UX guard only; `/api/admin/*` routes still enforce `requireRole` server-side.
 * @param {string} routeName
 * @returns {boolean}
 */
function canAccessRoute(routeName) {
  if (!PROTECTED_ROUTES.has(routeName)) return true;
  return STAFF_ROLES.has(state.role);
}

/**
 * Resolves a requested route name to an allowed route, redirecting unauthorized
 * `#admin` visits back to `home` (or `account` when logged out).
 * @param {string} routeName
 * @returns {{ route: string, redirected: boolean }}
 */
function resolveRouteAccess(routeName) {
  const target = ROUTES[routeName] ? routeName : 'home';
  if (canAccessRoute(target)) {
    return { route: target, redirected: false };
  }
  return { route: state.token ? 'home' : 'account', redirected: true };
}

/**
 * Loads persisted basket, user settings, and auth tokens from `localStorage`.
 * Silently ignores corrupted JSON or unavailable storage.
 * @returns {void}
 */
function loadPersistedState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    if (saved.cart && typeof saved.cart === 'object') state.cart = saved.cart;
    if (typeof saved.hideOut === 'boolean') state.hideOut = saved.hideOut;
    if (typeof saved.ecoOnly === 'boolean') state.ecoOnly = saved.ecoOnly;

    state.token = localStorage.getItem(AUTH_TOKEN_KEY) || saved.token || null;
    state.user = localStorage.getItem(AUTH_NAME_KEY) || saved.user || null;
  } catch {
    // Ignore storage read errors
  }
}

/**
 * Persists basket items and user preferences to `localStorage`.
 * @returns {void}
 */
function saveState() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        cart: state.cart,
        hideOut: state.hideOut,
        ecoOnly: state.ecoOnly,
      }),
    );

    if (state.token) {
      localStorage.setItem(AUTH_TOKEN_KEY, state.token);
    } else {
      localStorage.removeItem(AUTH_TOKEN_KEY);
    }

    if (state.user) {
      localStorage.setItem(AUTH_NAME_KEY, state.user);
    } else {
      localStorage.removeItem(AUTH_NAME_KEY);
    }
  } catch {
    // Ignore storage write errors
  }
}

/**
 * Escapes HTML special characters to prevent XSS in shared header/nav templates.
 * @param {*} str Value to escape.
 * @returns {string} Escaped safe HTML string.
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
 * Looks up a product in the loaded catalog by its `_id`.
 * @param {number|string} id Product identifier.
 * @returns {Product|undefined} Matching product or `undefined`.
 */
function getProductById(id) {
  return state.products.find((p) => String(p._id) === String(id));
}

/**
 * Displays a temporary toast message at the bottom of the screen.
 * @param {string} message Text to display.
 * @param {number} [durationMs=1800] Duration in milliseconds before fading out.
 * @returns {void}
 */
function toast(message, durationMs = 1800) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.style.opacity = '1';
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => {
    el.style.opacity = '0';
  }, durationMs);
}

/**
 * Fetches the authenticated user's current role from `/api/me` for UI gating.
 * Never grants staff UI if the request fails or returns a non-staff role.
 * @returns {Promise<void>}
 */
async function syncUserRole() {
  if (!state.token) {
    state.role = null;
    if (state.view === 'admin') {
      navigate('account');
      toast('Admin access required');
      return;
    }
    renderHeader();
    return;
  }

  try {
    const res = await fetch('/api/me', {
      cache: 'no-store',
      credentials: 'same-origin',
      headers: { Authorization: `Bearer ${state.token}` },
    });
    if (!res.ok) {
      state.role = null;
    } else {
      const data = await res.json().catch(() => null);
      state.role = data?.role === 'admin' || data?.role === 'manager' ? data.role : 'user';
    }
  } catch {
    state.role = null;
  }

  if (state.view === 'admin' && !canAccessRoute('admin')) {
    navigate('home');
    toast('Admin access required');
    return;
  }

  renderHeader();
}

/**
 * Intercepts the Google OAuth callback hash (`#access_token=...&user_name=...`),
 * stores the credentials, cleans the URL, and routes cleanly to `#account`.
 * @returns {boolean} `true` if an OAuth token was captured from the URL hash.
 */
function handleOAuthCallbackHash() {
  const rawHash = window.location.hash.slice(1);
  if (!rawHash.includes('access_token=')) return false;

  const params = new URLSearchParams(rawHash);
  const token = params.get('access_token');
  const userName = params.get('user_name');

  if (!token) return false;

  state.token = token;
  if (userName) state.user = userName;
  saveState();

  history.replaceState(null, '', `${window.location.pathname}#account`);
  state.view = 'account';
  return true;
}

/**
 * Clears the current user session, removes tokens from storage, and re-renders.
 * @returns {void}
 */
function logout() {
  state.token = null;
  state.user = null;
  state.role = null;
  state.cart = {};
  saveState();
  toast('Signed out');
  if (state.view === 'admin') {
    navigate('home');
    return;
  }
  render();
}

/**
 * Adds a product to the grocery basket and persists the update.
 * @param {number|string} productId Product `_id` to increment.
 * @returns {void}
 */
function addToBasket(productId) {
  const key = String(productId);
  state.cart[key] = (state.cart[key] || 0) + 1;
  saveState();
  toast('Added to basket');
  renderNav();
}

/**
 * Decrements a product quantity in the basket, deleting it if it drops below 1.
 * @param {number|string} productId Product `_id` to decrement.
 * @returns {void}
 */
function decrementBasket(productId) {
  const key = String(productId);
  if (!state.cart[key]) return;
  state.cart[key] -= 1;
  if (state.cart[key] < 1) delete state.cart[key];
  saveState();
  renderNav();
}

/**
 * Navigates to a route, updates the URL hash, renders the view, and scrolls to top.
 * @param {string} hash Target route name (optionally with query string).
 * @returns {void}
 */
function navigate(hash) {
  const cleanHash = String(hash || 'home').replace(/^#/, '');
  const [routeName, queryString] = cleanHash.split('?');
  const { route: target, redirected } = resolveRouteAccess(routeName);

  if (queryString && !redirected) {
    const params = new URLSearchParams(queryString);
    if (params.has('q')) state.q = params.get('q') || '';
    if (params.has('cat')) state.cat = params.get('cat') || 'All';
    if (params.has('id')) state.selectedProductId = params.get('id');
  }

  state.view = target;
  const nextHash = redirected ? target : cleanHash;
  if (window.location.hash !== `#${nextHash}`) {
    window.location.hash = nextHash;
  }
  if (redirected) toast('Admin access required');
  render();
  window.scrollTo(0, 0);
}

/**
 * Parses the current `window.location.hash` and synchronizes `state.view` and query params.
 * @returns {void}
 */
function syncRouteFromHash() {
  const raw = window.location.hash.slice(1) || 'home';
  const [routeName, queryString] = raw.split('?');
  const { route: target, redirected } = resolveRouteAccess(routeName);
  state.view = target;

  if (redirected) {
    history.replaceState(null, '', `${window.location.pathname}#${target}`);
    toast('Admin access required');
    return;
  }

  if (queryString) {
    const params = new URLSearchParams(queryString);
    if (params.has('q')) state.q = params.get('q') || '';
    if (params.has('cat')) state.cat = params.get('cat') || 'All';
    if (params.has('id')) state.selectedProductId = params.get('id');
  }
}

/**
 * Renders the top-right header controls, showing the Admin button only for staff roles.
 * @returns {void}
 */
function renderHeader() {
  const headerRight = document.getElementById('hr');
  if (!headerRight) return;

  const label = state.user ? escapeHtml(state.user) : 'Login';
  const isLight = document.documentElement.dataset.theme === 'light';
  const isStaff = STAFF_ROLES.has(state.role);

  headerRight.innerHTML = `
    <button type="button" class="theme-btn" id="theme-toggle" aria-label="Toggle theme">
      ${isLight ? 'Dark' : 'Light'}
    </button>
    <button type="button" class="header-login-btn" id="header-account-btn" aria-label="${label}">
      ${label}
    </button>
    ${
      isStaff
        ? `<button type="button" class="header-admin-btn ${state.view === 'admin' ? 'on' : ''}" id="header-admin-btn">Admin</button>`
        : ''
    }
  `;

  headerRight.querySelector('#theme-toggle')?.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    document.documentElement.dataset.theme = next;
    localStorage.setItem('pp_theme', next);
    renderHeader();
  });

  headerRight.querySelector('#header-account-btn')?.addEventListener('click', () => {
    navigate('account');
  });

  headerRight.querySelector('#header-admin-btn')?.addEventListener('click', () => {
    navigate('admin');
  });
}

/**
 * Renders the single shared bottom navigation bar with active state and basket badge count.
 * @returns {void}
 */
function renderNav() {
  const nav = document.getElementById('nav');
  if (!nav) return;

  const itemCount = Object.values(state.cart).reduce((sum, qty) => sum + (Number(qty) || 0), 0);

  const tabs = [
    { id: 'home', label: 'Home' },
    { id: 'finder', label: 'Finder' },
    { id: 'compare', label: 'Compare' },
    { id: 'basket', label: itemCount > 0 ? `Basket (${itemCount})` : 'Basket' },
  ];

  nav.innerHTML = tabs
    .map(
      (tab) => `
      <button
        type="button"
        class="${state.view === tab.id ? 'on' : ''}"
        data-route="${tab.id}"
      >
        ${escapeHtml(tab.label)}
      </button>
    `,
    )
    .join('');

  nav.querySelectorAll('button[data-route]').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.dataset.route));
  });
}

/**
 * Builds the context object passed to every view module's `render(container, ctx)`.
 * @returns {Object} Shared view context with state snapshots and action callbacks.
 */
function buildViewContext() {
  return {
    products: state.products,
    cart: state.cart,
    cmp: state.cmp,
    selectedProductId: state.selectedProductId,
    initialQuery: state.q,
    initialCategory: state.cat,
    user: state.token ? { name: state.user || 'Account', token: state.token } : null,
    role: state.role,
    settings: {
      hideOut: state.hideOut,
      ecoOnly: state.ecoOnly,
    },
    navigate,
    getProductById,
    addToBasket,
    decrementBasket,
    toast,
    logout,
    onProductsChanged: loadProducts,
    onSearch: (q) => {
      state.q = q;
      navigate(q ? `finder?q=${encodeURIComponent(q)}` : 'finder');
    },
    onSelectCategory: (cat) => {
      state.cat = cat || 'All';
      navigate(cat && cat !== 'All' ? `finder?cat=${encodeURIComponent(cat)}` : 'finder');
    },
    onSelectProduct: (product) => {
      state.selectedProductId = String(product._id);
      navigate(`recommendation?id=${encodeURIComponent(product._id)}`);
    },
    toggleSetting: (key) => {
      if (key !== 'hideOut' && key !== 'ecoOnly') return;
      state[key] = !state[key];
      saveState();
      render();
    },
    setCompare: (ids) => {
      state.cmp = ids.slice(0, 3);
      render();
    },
    clearBasket: () => {
      state.cart = {};
      saveState();
      toast('Basket cleared');
      render();
    },
  };
}

/**
 * Renders the shared header, bottom navigation bar, and the active view module into `#app`.
 * @returns {void}
 */
function render() {
  renderHeader();
  renderNav();

  const appEl = document.getElementById('app');
  if (!appEl) return;

  const { route: activeRoute } = resolveRouteAccess(state.view);
  state.view = activeRoute;

  const viewModule = ROUTES[activeRoute] || ROUTES.home;
  if (typeof viewModule.render === 'function') {
    viewModule.render(appEl, buildViewContext());
  }
}

/**
 * Fetches live normalized products from `GET /api/products` and re-renders the current view.
 * @returns {Promise<void>}
 */
async function loadProducts() {
  try {
    const res = await fetch('/api/products');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (Array.isArray(data)) {
      state.products = data;
      render();
    }
  } catch (err) {
    console.error('[PurePick] Failed to load products:', err);
  }
}

/**
 * Restores the saved basket when logged in and the local one is empty.
 * @returns {Promise<void>}
 */
async function restoreBasket() {
  if (!state.token || Object.keys(state.cart).length) return;
  try {
    const items = await basket.loadBasket(state.token);
    if (Object.keys(state.cart).length) return;
    state.cart = items;
    saveState();
    render();
  } catch (err) {
    if (err.status === 401) {
      state.token = null;
      state.user = null;
      state.role = null;
      saveState();
      render();
    }
    console.error('[PurePick] Failed to load basket:', err);
  }
}

/**
 * Bootstraps the application: loads local state, captures OAuth hash if present,
 * syncs role/products/basket, and binds route listeners.
 * @returns {void}
 */
function init() {
  loadPersistedState();
  const capturedAuth = handleOAuthCallbackHash();
  if (!capturedAuth) syncRouteFromHash();

  window.addEventListener('hashchange', () => {
    if (handleOAuthCallbackHash()) {
      render();
      syncUserRole();
      restoreBasket();
      return;
    }
    syncRouteFromHash();
    render();
  });

  render();
  syncUserRole();
  loadProducts();
  restoreBasket();
}

init();