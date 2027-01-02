// views/basket.js
/**
 * Escapes HTML special characters.
 * @param {*} str
 * @returns {string}
 */
const esc = (str) =>
  String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/**
 * Renders the Smart Grocery Basket view with quantity controls and a clear-basket confirmation modal.
 * @param {HTMLElement} container
 * @param {Object} ctx
 * @returns {void}
 */
export function render(container, ctx = {}) {
  const { products = [], cart = {}, addToBasket, decrementBasket, clearBasket, navigate, toast } = ctx;
  const ids = Object.keys(cart).filter((id) => cart[id] > 0 && products.some((p) => String(p._id) === id));

  if (ids.length === 0) {
    container.innerHTML = `
      <section class="basket-view">
        <div class="basket-card" style="text-align:center;">
          <h2 class="finder-title">Smart Grocery Basket</h2>
          <p class="product-meta">Your basket is empty.</p>
          <button type="button" class="btn-primary" style="width:auto;padding:10px 22px;" id="basket-find">Find products</button>
        </div>
      </section>`;
    container.querySelector('#basket-find')?.addEventListener('click', () => navigate?.('finder'));
    return;
  }

  let total = 0;
  const rows = ids
    .map((id) => {
      const p = products.find((x) => String(x._id) === id);
      const qty = cart[id];
      total += Number(p.price || 0) * qty;
      return `
        <div class="basket-item">
          <div>
            <strong>${esc(p.brand)} ${esc(p.name)}</strong>
            <div class="product-meta">${esc(p.size || '')} · RM ${Number(p.price || 0).toFixed(2)}</div>
          </div>
          <div class="qty-ctrl">
            <button type="button" data-dec="${esc(id)}">−</button>
            <span>${qty}</span>
            <button type="button" data-inc="${esc(id)}">+</button>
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
          <button type="button" class="btn-primary" id="basket-save">Save list</button>
          <button type="button" class="btn-danger" id="basket-clear-open">Clear basket</button>
        </div>
        <p class="product-meta" style="margin-top:12px;">No in-app checkout. Items are bought in store at AEON.</p>
      </div>
    </section>`;

  container.querySelectorAll('[data-inc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      addToBasket?.(btn.dataset.inc);
      render(container, ctx);
    });
  });

  container.querySelectorAll('[data-dec]').forEach((btn) => {
    btn.addEventListener('click', () => {
      decrementBasket?.(btn.dataset.dec);
      render(container, ctx);
    });
  });

  container.querySelector('#basket-save')?.addEventListener('click', () => {
    toast?.('List saved on this device');
  });

  container.querySelector('#basket-clear-open')?.addEventListener('click', () => {
    const sheet = document.getElementById('sheet');
    if (!sheet) return;
    sheet.innerHTML = `
      <div class="pp-overlay" id="clr-ov">
        <div class="pp-modal" style="max-width:360px;">
          <strong style="font-size:1.05rem;">Clear your basket?</strong>
          <p class="product-meta" style="margin:8px 0 0;">All items will be removed from this device.</p>
          <div class="confirm-actions">
            <button type="button" class="btn-secondary" style="width:auto;padding:8px 16px;" id="clr-cancel">Cancel</button>
            <button type="button" class="btn-danger" style="width:auto;padding:8px 18px;" id="clr-confirm">Clear basket</button>
          </div>
        </div>
      </div>`;

    const close = () => {
      sheet.innerHTML = '';
    };
    sheet.querySelector('#clr-cancel')?.addEventListener('click', close);
    sheet.querySelector('#clr-ov')?.addEventListener('click', (e) => {
      if (e.target.id === 'clr-ov') close();
    });
    sheet.querySelector('#clr-confirm')?.addEventListener('click', () => {
      close();
      clearBasket?.();
    });
  });
}