// views/admin.js: product table and admin management.
// Built with DOM nodes and textContent so database values never execute as HTML.

const COLUMNS = ['brand', 'name', 'category', 'subgroup', 'aisle', 'price'];
const YES_NO = [
  ['', 'Unknown'],
  ['true', 'Yes'],
  ['false', 'No'],
];

/**
 * Form field definitions matching the MongoDB Atlas product schema.
 * Each entry is `[key, inputTypeOrOptions, required]`.
 * @type {Array<[string, string | Array<string | [string, string]>, boolean?]>}
 */
const FIELDS = [
  ['brand', 'text', true],
  ['name', 'text', true],
  ['category', 'text', true],
  ['subgroup', 'text', true],
  ['size', 'text', true],
  ['price', 'number', true],
  ['aisle', 'text'],
  ['greenScore', ['', 'A+', 'A', 'B', 'C', 'D', 'E', 'F']],
  ['stock', ['', 'in', 'low', 'out']],
  ['sugar', 'number'],
  ['carbs', 'number'],
  ['calories', 'number'],
  ['protein', 'number'],
  ['fat', 'number'],
  ['sodium', 'number'],
  ['ingredients', 'text'],
  ['brandScore', 'text'],
  ['company', 'text'],
  ['origin', 'text'],
  ['made', 'text'],
  ['image', 'text'],
  ['umkm', [
    ['false', 'No'],
    ['true', 'Yes'],
  ]],
  ['lactose', YES_NO],
];

let mountedToken = null;

/**
 * Creates a DOM element and appends child nodes.
 * @param {string} tag
 * @param {Object} [props={}]
 * @param {...(Node|string)} children
 * @returns {HTMLElement}
 */
function h(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

/**
 * Creates a semantic button element.
 * @param {string} text
 * @param {() => void} onclick
 * @param {string} [className='adm-btn']
 * @returns {HTMLButtonElement}
 */
const button = (text, onclick, className = 'adm-btn') =>
  h('button', { type: 'button', textContent: text, onclick, className });

/**
 * Opens a native `<dialog>` inside the admin container and cleans up on close.
 * @param {HTMLElement} parent
 * @param {...(Node|string)} children
 * @returns {HTMLDialogElement}
 */
function openDialog(parent, ...children) {
  const dialog = h('dialog', { className: 'adm-dialog' }, ...children);
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    dialog.close('cancel');
  });
  dialog.addEventListener('close', () => dialog.remove());
  parent.append(dialog);
  dialog.showModal();
  return dialog;
}

/**
 * Displays a Yes/No confirmation modal.
 * @param {HTMLElement} parent
 * @param {string} question
 * @returns {Promise<boolean>}
 */
function confirmBox(parent, question) {
  return new Promise((resolve) => {
    const dialog = openDialog(parent, h('p', { textContent: question }));
    const finish = (value) => dialog.close(value);
    dialog.append(
      h(
        'div',
        { className: 'adm-actions' },
        button('No', () => finish('no')),
        button('Yes', () => finish('yes'), 'adm-btn primary'),
      ),
    );
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'yes'));
  });
}

/**
 * Formats an MYR price value safely.
 * @param {*} value
 * @returns {string}
 */
function formatPrice(value) {
  const num = Number(value);
  return Number.isFinite(num) ? `RM ${num.toFixed(2)}` : '—';
}

/**
 * Creates a capsule badge for staff roles (`admin` or `manager`).
 * @param {string} role
 * @returns {HTMLSpanElement}
 */
function roleBadge(role) {
  const normalized = role === 'manager' ? 'manager' : 'admin';
  return h('span', {
    className: `adm-role adm-role--${normalized}`,
    textContent: normalized,
  });
}

/**
 * Renders the Admin dashboard view.
 * @param {HTMLElement} container
 * @param {{ user?: { token?: string }, toast?: (msg: string) => void, onProductsChanged?: () => void }} [ctx={}]
 * @returns {void}
 */
export function render(container, ctx = {}) {
  const token = ctx.user?.token;
  if (container.querySelector('.admin') && mountedToken === token) return;
  mountedToken = token;

  const page = h('section', { className: 'admin' }, h('h2', { textContent: 'Admin' }));
  container.replaceChildren(page);

  if (!token) {
    page.append(h('p', { textContent: 'Please log in.' }));
    return;
  }

  /**
   * Executes an authenticated JSON request against an admin API endpoint.
   * @param {string} url
   * @param {string} [method='GET']
   * @param {Object} [body]
   * @returns {Promise<any>}
   */
  const api = async (url, method = 'GET', body) => {
    const res = await fetch(url, {
      method,
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  };

  const fail = (error) => ctx.toast?.(error.message || 'Action failed');

  let products = [];
  const search = h('input', {
    type: 'search',
    placeholder: 'Search brand, name, category, subgroup, or aisle',
    ariaLabel: 'Search products',
  });
  const tbody = h('tbody');
  const team = h('div', { className: 'adm-card' });

  const drawRows = () => {
    const term = search.value.trim().toLowerCase();
    const matches = products.filter(
      (p) => !term || COLUMNS.some((c) => String(p[c] ?? '').toLowerCase().includes(term)),
    );

    if (matches.length === 0) {
      tbody.replaceChildren(
        h('tr', {}, h('td', { colSpan: COLUMNS.length + 1, textContent: 'No matching products.' })),
      );
      return;
    }

    tbody.replaceChildren(
      ...matches.map((p) => {
        const editBtn = button('✎', () => openForm(p));
        editBtn.setAttribute('aria-label', `Edit ${p.name}`);
        const cells = COLUMNS.map((c) =>
          h('td', { textContent: c === 'price' ? formatPrice(p.price) : p[c] || '—' }),
        );
        return h('tr', {}, ...cells, h('td', {}, editBtn));
      }),
    );
  };

  search.oninput = drawRows;

  const loadProducts = async () => {
    const data = await api('/api/admin/products');
    products = Array.isArray(data) ? data : [];
    drawRows();
  };

  /**
   * Opens the Add or Edit product modal containing all schema fields.
   * @param {Object} [product]
   */
  function openForm(product) {
    const inputs = FIELDS.map(([key, typeOrChoices, required]) => {
      const control = Array.isArray(typeOrChoices)
        ? h(
            'select',
            { name: key },
            ...typeOrChoices.map((option) => {
              const [value, label] = Array.isArray(option)
                ? option
                : [option, option || 'Not set'];
              return h('option', { value, textContent: label });
            }),
          )
        : h('input', {
            name: key,
            type: typeOrChoices,
            required: Boolean(required),
            ...(typeOrChoices === 'number' ? { min: '0', step: 'any' } : {}),
          });

      if (product && product[key] !== undefined && product[key] !== null) {
        control.value = String(product[key]);
      }

      return h('label', {}, required ? `${key} *` : key, control);
    });

    const saveBtn = h('button', { type: 'submit', textContent: 'Save', className: 'adm-btn primary' });
    const form = h(
      'form',
      {},
      h('h3', { textContent: product ? `Edit product #${product._id}` : 'Add product' }),
      h('div', { className: 'adm-grid' }, ...inputs),
    );
    const dialog = openDialog(page, form);
    form.append(
      h('div', { className: 'adm-actions' }, button('Cancel', () => dialog.close()), saveBtn),
    );

    form.onsubmit = async (event) => {
      event.preventDefault();
      saveBtn.disabled = true;
      try {
        const payload = Object.fromEntries(new FormData(form));
        const url = product
          ? `/api/admin/products?id=${encodeURIComponent(product._id)}`
          : '/api/admin/products';
        await api(url, product ? 'PUT' : 'POST', payload);
        dialog.close();
        ctx.toast?.('Product saved');
        await loadProducts();
        ctx.onProductsChanged?.();
      } catch (error) {
        saveBtn.disabled = false;
        fail(error);
      }
    };
  }

  async function loadTeam() {
    const { users = [], canDemote = false } = await api('/api/admin/users');

    const changeRole = async (user, action, question) => {
      if (!(await confirmBox(page, question))) return;
      try {
        await api('/api/admin/users', 'POST', { email: user.email, action });
        ctx.toast?.(action === 'promote' ? 'Promoted to admin' : 'Demoted to user');
        await loadTeam();
      } catch (error) {
        fail(error);
      }
    };

    const emailInput = h('input', {
      type: 'email',
      required: true,
      placeholder: 'Type or pick a user email',
      ariaLabel: 'User email',
    });
    emailInput.setAttribute('list', 'adm-emails');

    const datalist = h(
      'datalist',
      { id: 'adm-emails' },
      ...users
        .filter((u) => u.role === 'user')
        .map((u) => h('option', { value: u.email, label: u.name || u.email })),
    );

    const promoteForm = h(
      'form',
      { className: 'adm-row' },
      emailInput,
      datalist,
      h('button', { type: 'submit', textContent: 'Make admin', className: 'adm-btn primary' }),
    );

    promoteForm.onsubmit = (event) => {
      event.preventDefault();
      const targetEmail = emailInput.value.trim().toLowerCase();
      const user = users.find(
        (u) => String(u.email || '').toLowerCase() === targetEmail && u.role === 'user',
      );
      if (!user) {
        ctx.toast?.('No regular user has that email');
        return;
      }
      changeRole(
        user,
        'promote',
        `Do you want to make "${user.name || user.email}" (${user.email}) an admin?`,
      );
    };

    const staffItems = users
      .filter((u) => u.role !== 'user')
      .map((u) =>
        h(
          'li',
          {},
          h(
            'div',
            { className: 'adm-staff-meta' },
            h('span', { textContent: `${u.name || 'User'} · ${u.email}` }),
            roleBadge(u.role),
          ),
          ...(canDemote && u.role === 'admin'
            ? [
                button('Demote', () =>
                  changeRole(
                    u,
                    'demote',
                    `Remove admin rights from "${u.name || u.email}" (${u.email})?`,
                  ),
                ),
              ]
            : []),
        ),
      );

    team.replaceChildren(
      h('div', {}, h('h3', { textContent: 'Promote to admin' }), promoteForm),
      h(
        'div',
        {},
        h('h3', { textContent: 'Current admins' }),
        staffItems.length ? h('ul', {}, ...staffItems) : h('p', { textContent: 'No admins yet.' }),
      ),
    );
  }

  const head = h(
    'thead',
    {},
    h('tr', {}, ...[...COLUMNS, 'edit'].map((col) => h('th', { textContent: col }))),
  );

  page.append(
    team,
    h(
      'div',
      { className: 'adm-row' },
      search,
      button('+ Add product', () => openForm(), 'adm-btn primary'),
    ),
    h('div', { className: 'adm-card adm-scroll' }, h('table', {}, head, tbody)),
  );

  Promise.all([loadTeam(), loadProducts()]).catch((error) => {
    page.replaceChildren(h('p', { textContent: error.message || 'Failed to load admin data.' }));
  });
}