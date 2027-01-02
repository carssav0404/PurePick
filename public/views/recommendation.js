// views/recommendation.js

const esc = (str) =>
  String(str ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));

const rm = (v) => (v == null || Number.isNaN(Number(v)) ? '—' : `RM ${Number(v).toFixed(2)}`);

const FALLBACK_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>`;

function renderTags(p) {
  return (p.tags || [])
    .map((t) => `<span class="tag tag-${esc(t.key)}">${esc(t.label)}</span>`)
    .join('');
}

function renderThumb(p) {
  if (!p.image) return `<span class="product-icon">${FALLBACK_ICON}</span>`;
  return `<img
    src="${esc(p.image)}"
    alt="${esc(p.name)}"
    loading="lazy"
    data-fallback="${esc(FALLBACK_ICON)}"
    onerror="this.replaceWith(Object.assign(document.createElement('span'), { className: 'product-icon', innerHTML: this.dataset.fallback }))"
  />`;
}

/**
 * Extracts the product id from the hash query string (e.g. #recommendation?id=123).
 * @returns {string|null}
 */
function getIdFromHash() {
  const hash = window.location.hash || '';
  const qIndex = hash.indexOf('?');
  if (qIndex === -1) return null;
  const params = new URLSearchParams(hash.slice(qIndex + 1));
  return params.get('id');
}

/**
 * Renders the Recommendation view showing the main picked item at the top
 * and up to 3 best same-category alternatives underneath.
 * @param {HTMLElement} container
 * @param {Object} ctx
 * @returns {Promise<void>}
 */
export async function render(container, ctx = {}) {
  const { selectedProductId, addToBasket, setCompare, navigate } = ctx;
  const productId = selectedProductId || getIdFromHash();

  if (!productId) {
    container.innerHTML = `
      <section class="rec-view">
        <div class="picks-state">
          <p>No product selected yet.</p>
          <button type="button" class="btn-primary" style="width:auto;padding:10px 20px;" id="rec-back">Browse Finder</button>
        </div>
      </section>`;
    container.querySelector('#rec-back')?.addEventListener('click', () => navigate?.('finder'));
    return;
  }

  container.innerHTML = `
    <section class="rec-view">
      <button type="button" class="btn-secondary" style="width:auto;margin-bottom:16px;" id="rec-back">← Back</button>
      <div id="rec-body" class="picks-state">Loading recommendations...</div>
    </section>
  `;
  container.querySelector('#rec-back')?.addEventListener('click', () => history.back());

  const bodyEl = container.querySelector('#rec-body');

  try {
    const res = await fetch(`/api/alternatives?id=${encodeURIComponent(productId)}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { target, alternatives = [] } = await res.json();
    if (!container.isConnected) return;

    const meta = [target.brand, target.size].filter(Boolean).join(' · ');
    const topAlternatives = alternatives.slice(0, 3);

    bodyEl.outerHTML = `
      <div class="rec-picked">
        <div class="product-thumb rec-picked-thumb">${renderThumb(target)}</div>
        <div class="rec-picked-info">
          <span class="product-meta">Selected item · ${esc(meta)}</span>
          <h1 class="rec-picked-title">${esc(target.name)}</h1>
          <div class="product-price">${rm(target.price)}</div>
          <div class="tag-row" style="margin:6px 0;">${renderTags(target)}</div>
          <div class="product-nut">
            Sugar ${target.sugar ?? '—'} g · Carbs ${target.carbs ?? '—'} g · Protein ${target.protein ?? '—'} g · ${target.kcal ?? '—'} kcal
          </div>
          <div class="rec-picked-actions">
            <button type="button" class="btn-primary" style="width:auto;padding:9px 20px;" data-add="${esc(target._id)}" ${target.stock === 'out' ? 'disabled' : ''}>+ Basket</button>
          </div>
        </div>
      </div>

      <h2 class="section-title" style="margin:24px 0 12px;">Alternatives</h2>
      <div class="rec-grid">
        ${
          topAlternatives.length === 0
            ? `<div class="picks-state">No other products found in this category.</div>`
            : topAlternatives
                .map((alt) => {
                  const diffBadge =
                    alt.priceDiff == null
                      ? ''
                      : alt.priceDiff < 0
                        ? `<span class="tag tag-eco">-RM ${Math.abs(alt.priceDiff).toFixed(2)}</span>`
                        : alt.priceDiff > 0
                          ? `<span class="tag tag-low-sugar">+RM ${alt.priceDiff.toFixed(2)}</span>`
                          : `<span class="tag tag-low-carb">Same price</span>`;

                  return `
                    <article class="product-card">
                      <div class="product-thumb">${renderThumb(alt)}</div>
                      <div class="product-meta">${esc([alt.brand, alt.size].filter(Boolean).join(' · '))}</div>
                      <div class="product-name">${esc(alt.name)}</div>
                      <div style="display:flex;align-items:center;gap:8px;">
                        <span class="product-price">${rm(alt.price)}</span>
                        ${diffBadge}
                      </div>
                      <div class="tag-row">${renderTags(alt)}</div>
                      ${
                        alt.reasons?.length
                          ? `<div class="product-nut">${alt.reasons.map(esc).join(' · ')}</div>`
                          : ''
                      }
                      <div class="card-actions">
                        <button type="button" class="btn-secondary" data-cmp="${esc(alt._id)}">Compare</button>
                        <button type="button" class="btn-primary" data-add="${esc(alt._id)}" ${alt.stock === 'out' ? 'disabled' : ''}>+ Basket</button>
                      </div>
                    </article>`;
                })
                .join('')
        }
      </div>
    `;

    container.querySelectorAll('[data-add]').forEach((btn) => {
      btn.addEventListener('click', () => addToBasket?.(btn.dataset.add));
    });

    container.querySelectorAll('[data-cmp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setCompare?.([target._id, btn.dataset.cmp]);
        navigate?.('compare');
      });
    });
  } catch {
    if (!container.isConnected) return;
    bodyEl.innerHTML = `Could not load recommendations. Please try again.`;
  }
}