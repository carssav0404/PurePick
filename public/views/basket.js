// views/basket.js
const HTML_ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/**
 * Escapes HTML special characters.
 * @param {*} str
 * @returns {string}
 */
const esc = (str) => String(str ?? '').replace(/[&<>"']/g, (c) => HTML_ENTITIES[c]);

/** @param {Object} product @returns {string} Numeric id first: the database needs it. */
const idOf = (product) => String(product.id ?? product._id);

/** Saves run one after another, so an older save cannot overwrite a newer one. */
let saveQueue = Promise.resolve();

/**
 * @param {Response} response
 * @returns {Promise<Object>} The JSON body; rejects with error.status.
 */
async function readJson(response) {
  if (!response.ok) {
    const error = new Error(`Basket request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }
  return response.json();
}

/**
 * Saves the basket to the logged-in user's account.
 * @param {Object<string, number>} items
 * @param {string} token Access token of the logged-in user.
 * @returns {Promise<Object>}
 */
export function saveBasket(items, token) {
  const body = JSON.stringify({ items }); // copy now, before the cart changes
  const request = () =>
    fetch('/api/basket', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body,
    }).then(readJson);
  const result = saveQueue.then(request);
  saveQueue = result.catch(() => {}); // a failure must not block later saves
  return result;
}

/**
 * Loads the saved basket. Call this after login.
 * @param {string} token
 * @returns {Promise<Object<string, number>>}
 */
export async function loadBasket(token) {
  const headers = { Authorization: `Bearer ${token}` };
  const data = await fetch('/api/basket', { headers }).then(readJson);
  return data.items;
}

/**
 * Saves and tells the user what happened.
 * @param {Object<string, number>} items
 * @param {?string} token
 * @param {function(string): void} [toast]
 */
async function saveAndNotify(items, token, toast) {
  if (!token) return toast?.('Log in to save your list');
  try {
    await saveBasket(items, token);
    toast?.('List saved to your account');
  } catch (error) {
    toast?.(error.status === 401 ? 'Log in to save your list' : 'Could not save your list');
  }
}

/**
 * Opens the "clear basket" confirmation in #sheet.
 * @param {function(): void} onConfirm
 */
function confirmClear(onConfirm) {
  const sheet = document.getElementById('sheet');
  if (!sheet) return;
  sheet.innerHTML = `
    <div class="pp-overlay basket-confirm">
      <div class="pp-modal" style="max-width:360px;" role="dialog" aria-modal="true" aria-label="Clear your basket?">
        <strong style="font-size:1.05rem;">Clear your basket?</strong>
        <p class="product-meta" style="margin:8px 0 0;">All items will be removed from your basket.</p>
        <div class="confirm-actions">
          <button type="button" class="btn-secondary" style="width:auto;padding:8px 16px;" data-cancel>Cancel</button>
          <button type="button" class="btn-danger" style="width:auto;padding:8px 18px;" data-confirm>Clear basket</button>
        </div>
      </div>
    </div>`;

  const overlay = sheet.querySelector('.basket-confirm');
  overlay.addEventListener('click', (event) => {
    const confirmed = Boolean(event.target.closest('[data-confirm]'));
    if (confirmed || event.target === overlay || event.target.closest('[data-cancel]')) {
      sheet.innerHTML = '';
      if (confirmed) onConfirm();
    }
  });
}

/**
 * Renders the Smart Grocery Basket view with quantity controls and a clear-basket confirmation.
 * @param {HTMLElement} container
 * @param {Object} [ctx]
 * @param {Object[]} [ctx.products]
 * @param {Object<string, number>} [ctx.cart] Product id to quantity.
 * @param {?{token: string}} [ctx.user] Logged-in user.
 * @param {function(string): void} [ctx.addToBasket]
 * @param {function(string): void} [ctx.decrementBasket]
 * @param {function(): void} [ctx.clearBasket]
 * @param {function(string): void} [ctx.navigate]
 * @param {function(string): void} [ctx.toast]
 * @returns {void}
 */
export function render(container, ctx = {}) {
  const { products = [], cart = {}, addToBasket, decrementBasket, clearBasket, navigate, toast, user } = ctx;
  const byId = new Map(products.map((p) => [idOf(p), p]));
  const ids = Object.keys(cart).filter((id) => cart[id] > 0 && byId.has(id));

  if (ids.length === 0) {
    container.innerHTML = `
      <section class="basket-view">
        <div class="basket-card" style="text-align:center;">
          <h2 class="finder-title">Smart Grocery Basket</h2>
          <p class="product-meta">Your basket is empty.</p>
          <button type="button" class="btn-primary" style="width:auto;padding:10px 22px;" id="basket-find">Find products</button>
        </div>
      </section>`;
    container.querySelector('#basket-find').addEventListener('click', () => navigate?.('finder'));
    return;
  }

  let total = 0;
  const rows = ids
    .map((id) => {
      const p = byId.get(id);
      const qty = Number(cart[id]);
      total += Number(p.price || 0) * qty;
      return `
        <div class="basket-item">
          <div>
            <strong>${esc(p.brand)} ${esc(p.name)}</strong>
            <div class="product-meta">${esc(p.size)} · RM ${Number(p.price || 0).toFixed(2)}</div>
          </div>
          <div class="qty-ctrl">
            <button type="button" data-dec="${esc(id)}" aria-label="Decrease quantity">−</button>
            <span>${qty}</span>
            <button type="button" data-inc="${esc(id)}" aria-label="Increase quantity">+</button>
          </div>
        </div>`;
    })
    .join('');

  container.innerHTML = `
    <section class="basket-view">
      <h2 class="finder-title">Smart Grocery Basket</h2>
      <div class="basket-card">
        ${rows}
        <div class="basket-total">
          <span>Estimated total</span>
          <span>RM ${total.toFixed(2)}</span>
        </div>
        <div class="basket-actions">
          <button type="button" class="btn-primary" data-save>Save list</button>
          <button type="button" class="btn-danger" data-clear>Clear basket</button>
        </div>
        <p class="product-meta" style="margin-top:12px;">No in-app checkout. Items are bought in store at AEON.</p>
      </div>
    </section>`;

  // The listener sits on the new section, so re-rendering never stacks it.
  container.querySelector('.basket-view').addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    const { inc, dec } = button.dataset;

    if (inc !== undefined) {
      addToBasket?.(inc);
      render(container, ctx);
    } else if (dec !== undefined) {
      decrementBasket?.(dec);
      render(container, ctx);
    } else if ('save' in button.dataset) {
      saveAndNotify(Object.fromEntries(ids.map((id) => [id, Number(cart[id])])), user?.token, toast);
    } else if ('clear' in button.dataset) {
      confirmClear(() => {
        clearBasket?.();
        saveAndNotify({}, user?.token, toast); // otherwise the old list comes back on reload
      });
    }
  });
}