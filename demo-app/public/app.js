// QA Shop front end: a small hash-routed SPA. Kept framework-free so the tests stay the focus.
const app = document.querySelector('#app');
const cartCount = document.querySelector('[data-testid="cart-count"]');
const logoutBtn = document.querySelector('#logout');
const toast = document.querySelector('#toast');

const state = {
  get token() { return sessionStorage.getItem('token'); },
  get cart() { return JSON.parse(sessionStorage.getItem('cart') ?? '[]'); },
  set cart(items) { sessionStorage.setItem('cart', JSON.stringify(items)); renderCartCount(); },
  products: [],
};

const rupees = (n) => `₹${n.toLocaleString('en-IN')}`;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

async function api(path, options = {}) {
  const headers = { 'content-type': 'application/json' };
  if (state.token) headers.authorization = `Bearer ${state.token}`;
  const res = await fetch(path, { ...options, headers });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? `Request failed (${res.status})`);
  return body;
}

function notify(message) {
  toast.textContent = message;
  setTimeout(() => { if (toast.textContent === message) toast.textContent = ''; }, 2500);
}

function renderCartCount() {
  cartCount.textContent = String(state.cart.reduce((n, i) => n + i.qty, 0));
}

async function loadProducts() {
  if (state.products.length === 0) state.products = await api('/api/products');
  return state.products;
}

function requireLogin() {
  if (!state.token) { location.hash = '#/login'; return false; }
  return true;
}

const views = {
  login() {
    app.innerHTML = `
      <h1>Sign in</h1>
      <div class="card">
        <form id="login-form" novalidate>
          <label>Email <input name="email" type="email" autocomplete="username" required /></label>
          <label>Password <input name="password" type="password" autocomplete="current-password" required /></label>
          <p class="error" role="alert" id="login-error"></p>
          <button type="submit">Sign in</button>
        </form>
        <p class="muted">Demo login: standard@qa.shop / Test@123</p>
      </div>`;
    app.querySelector('#login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = new FormData(e.target);
      const error = app.querySelector('#login-error');
      error.textContent = '';
      try {
        const { token, name } = await api('/api/login', {
          method: 'POST',
          body: JSON.stringify({ email: form.get('email'), password: form.get('password') }),
        });
        sessionStorage.setItem('token', token);
        sessionStorage.setItem('name', name);
        location.hash = '#/products';
      } catch (err) {
        error.textContent = err.message;
      }
    });
  },

  async products() {
    if (!requireLogin()) return;
    app.innerHTML = `<h1>Products</h1><p class="muted">Loading…</p>`;
    try {
      const products = await loadProducts();
      app.innerHTML = `
        <h1>Products</h1>
        <p class="muted">Welcome, ${esc(sessionStorage.getItem('name') ?? '')}</p>
        <ul class="grid" aria-label="Products" style="list-style:none;padding:0">
          ${products.map((p) => `
            <li class="card" aria-label="${esc(p.name)}">
              <h2 style="font-size:17px;margin:0 0 8px">${esc(p.name)}</h2>
              <p class="price">${rupees(p.price)}</p>
              <p class="muted">${p.stock > 0 ? `${p.stock} in stock` : 'Out of stock'}</p>
              <button type="button" data-add="${p.id}" ${p.stock === 0 ? 'disabled' : ''}>Add to cart</button>
            </li>`).join('')}
        </ul>`;
      app.querySelectorAll('[data-add]').forEach((btn) => btn.addEventListener('click', () => {
        const id = btn.dataset.add;
        const cart = state.cart;
        const line = cart.find((l) => l.productId === id);
        if (line) line.qty += 1; else cart.push({ productId: id, qty: 1 });
        state.cart = cart;
        notify('Added to cart');
      }));
    } catch (err) {
      app.innerHTML = `<h1>Products</h1><p class="error" role="alert">Could not load products: ${esc(err.message)}</p>
        <button type="button" id="retry">Try again</button>`;
      app.querySelector('#retry').addEventListener('click', () => { state.products = []; views.products(); });
    }
  },

  async cart() {
    if (!requireLogin()) return;
    const products = await loadProducts();
    const cart = state.cart;
    if (cart.length === 0) {
      app.innerHTML = `<h1>Your cart</h1><div class="card"><p>Your cart is empty.</p><a href="#/products">Browse products</a></div>`;
      return;
    }
    const coupon = sessionStorage.getItem('coupon');
    const percent = Number(sessionStorage.getItem('couponPercent') ?? 0);
    const rows = cart.map((l) => ({ ...l, product: products.find((p) => p.id === l.productId) }));
    const subtotal = rows.reduce((s, r) => s + r.product.price * r.qty, 0);
    const discount = Math.round((subtotal * percent) / 100);
    app.innerHTML = `
      <h1>Your cart</h1>
      <div class="card">
        <table>
          <thead><tr><th>Product</th><th>Qty</th><th>Price</th><th><span class="muted">Actions</span></th></tr></thead>
          <tbody>
            ${rows.map((r) => `
              <tr data-testid="cart-row">
                <td>${esc(r.product.name)}</td>
                <td><label>Quantity for ${esc(r.product.name)}<input type="number" min="1" value="${r.qty}" data-qty="${r.productId}" style="width:70px" /></label></td>
                <td>${rupees(r.product.price * r.qty)}</td>
                <td><button type="button" class="secondary" data-remove="${r.productId}" aria-label="Remove ${esc(r.product.name)}">Remove</button></td>
              </tr>`).join('')}
          </tbody>
        </table>
        <form id="coupon-form" class="row" style="max-width:none;margin-top:16px">
          <label>Coupon code <input name="code" value="${esc(coupon ?? '')}" /></label>
          <button type="submit" class="secondary">Apply</button>
          <p role="status" id="coupon-msg" class="${coupon ? 'success' : ''}">${coupon ? `${esc(coupon)} applied: ${percent}% off` : ''}</p>
        </form>
        <div class="totals">
          <div>Subtotal: <strong data-testid="subtotal">${rupees(subtotal)}</strong></div>
          <div>Discount: <strong data-testid="discount">-${rupees(discount)}</strong></div>
          <div>Total: <strong data-testid="total">${rupees(subtotal - discount)}</strong></div>
          <a class="button" href="#/checkout">Proceed to checkout</a>
        </div>
      </div>`;
    app.querySelectorAll('[data-remove]').forEach((b) => b.addEventListener('click', () => {
      state.cart = state.cart.filter((l) => l.productId !== b.dataset.remove);
      views.cart();
    }));
    app.querySelectorAll('[data-qty]').forEach((input) => input.addEventListener('change', () => {
      const qty = Math.max(1, Number.parseInt(input.value, 10) || 1);
      state.cart = state.cart.map((l) => (l.productId === input.dataset.qty ? { ...l, qty } : l));
      views.cart();
    }));
    app.querySelector('#coupon-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const code = new FormData(e.target).get('code');
      const msg = app.querySelector('#coupon-msg');
      try {
        const { code: valid, percentOff } = await api('/api/coupons/validate', { method: 'POST', body: JSON.stringify({ code }) });
        sessionStorage.setItem('coupon', valid);
        sessionStorage.setItem('couponPercent', String(percentOff));
        views.cart();
      } catch (err) {
        sessionStorage.removeItem('coupon');
        sessionStorage.removeItem('couponPercent');
        msg.className = 'error';
        msg.textContent = err.message;
      }
    });
  },

  checkout() {
    if (!requireLogin()) return;
    if (state.cart.length === 0) { location.hash = '#/cart'; return; }
    app.innerHTML = `
      <h1>Checkout</h1>
      <div class="card">
        <form id="checkout-form" novalidate>
          <label>Full name <input name="name" autocomplete="name" required /></label>
          <label>Address <input name="address" autocomplete="street-address" required /></label>
          <label>PIN code <input name="pincode" inputmode="numeric" maxlength="6" required /></label>
          <p class="error" role="alert" id="checkout-error"></p>
          <button type="submit">Place order</button>
        </form>
      </div>`;
    app.querySelector('#checkout-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const error = app.querySelector('#checkout-error');
      const button = e.target.querySelector('button');
      error.textContent = '';
      button.disabled = true;
      try {
        const order = await api('/api/orders', {
          method: 'POST',
          body: JSON.stringify({
            items: state.cart,
            coupon: sessionStorage.getItem('coupon') ?? undefined,
            shipping: { name: f.get('name'), address: f.get('address'), pincode: f.get('pincode') },
          }),
        });
        state.cart = [];
        sessionStorage.removeItem('coupon');
        sessionStorage.removeItem('couponPercent');
        location.hash = `#/confirmation/${order.orderId}`;
      } catch (err) {
        error.textContent = err.message;
        button.disabled = false;
      }
    });
  },

  async confirmation(orderId) {
    if (!requireLogin()) return;
    const order = await api(`/api/orders/${encodeURIComponent(orderId)}`);
    app.innerHTML = `
      <h1>Order confirmed</h1>
      <div class="card">
        <p class="success">Thank you, ${esc(order.shipping.name)}! Your order is confirmed.</p>
        <p>Order number: <strong data-testid="order-id">${esc(order.orderId)}</strong></p>
        <p>Total paid: <strong data-testid="order-total">${rupees(order.total)}</strong></p>
        <a href="#/products">Continue shopping</a>
      </div>`;
  },
};

function route() {
  const [, name = 'products', param] = location.hash.split('/');
  logoutBtn.hidden = !state.token;
  (views[name] ?? views.products)(param);
  app.focus();
}

logoutBtn.addEventListener('click', () => {
  sessionStorage.clear();
  renderCartCount();
  location.hash = '#/login';
});

window.addEventListener('hashchange', route);
renderCartCount();
route();
