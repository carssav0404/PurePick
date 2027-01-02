// views/account.js
/**
 * Escapes HTML special characters.
 * @param {*} str
 * @returns {string}
 */
const esc = (str) =>
  String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/**
 * Renders the Account & Settings view with semantic button hierarchy.
 * @param {HTMLElement} container
 * @param {Object} ctx
 * @returns {void}
 */
export function render(container, ctx = {}) {
  const { user = null, settings = {}, logout, toggleSetting } = ctx;

  container.innerHTML = `
    <section class="account-view">
      <h2 class="finder-title">Account</h2>
      <div class="acc-card">
        ${
          user
            ? `<div style="display:flex;justify-content:space-between;align-items:center;">
                 <div>
                   <strong>${esc(user.name)}</strong>
                   <div class="product-meta">Signed in with Google</div>
                 </div>
                 <button type="button" class="btn-danger" style="width:auto;padding:8px 16px;" id="acc-logout">Log out</button>
               </div>`
            : `<strong>Login or sign up</strong>
               <p class="product-meta">Use your Google account to save your basket.</p>
               <a class="google-btn" href="/api/auth/google">Continue with Google</a>`
        }
      </div>

      <h2 class="finder-title">Settings</h2>
      <div class="acc-card">
        <div class="acc-row">
          <span>Hide out-of-stock items</span>
          <button type="button" class="${settings.hideOut ? 'btn-primary' : 'btn-secondary'}" style="width:auto;padding:6px 14px;" data-tg="hideOut">
            ${settings.hideOut ? 'On' : 'Off'}
          </button>
        </div>
        <div class="acc-row">
          <span>Hide Eco C products</span>
          <button type="button" class="${settings.ecoOnly ? 'btn-primary' : 'btn-secondary'}" style="width:auto;padding:6px 14px;" data-tg="ecoOnly">
            ${settings.ecoOnly ? 'On' : 'Off'}
          </button>
        </div>
        <div class="acc-row">
          <span>Halal status</span>
          <span class="stock-in">Verified</span>
        </div>
      </div>
    </section>
  `;

  container.querySelector('#acc-logout')?.addEventListener('click', () => logout?.());
  container.querySelectorAll('[data-tg]').forEach((btn) => {
    btn.addEventListener('click', () => toggleSetting?.(btn.dataset.tg));
  });
}