// QA Shop: a tiny, dependency-free demo app (UI + JSON API) used as the system under test.
// It runs locally and in CI, so the suite never depends on a third-party website being up.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

const PORT = Number(process.env.PORT ?? 4173);
const PUBLIC_DIR = join(fileURLToPath(new URL('.', import.meta.url)), 'public');

const USERS = [
  { email: 'standard@qa.shop', password: 'Test@123', name: 'Standard User', locked: false },
  { email: 'second@qa.shop', password: 'Test@123', name: 'Second User', locked: false },
  { email: 'locked@qa.shop', password: 'Test@123', name: 'Locked User', locked: true },
];

const PRODUCTS = [
  { id: 'p-101', name: 'Mechanical Keyboard', price: 4999, stock: 12 },
  { id: 'p-102', name: 'Noise-Cancelling Headphones', price: 8999, stock: 5 },
  { id: 'p-103', name: 'USB-C Dock', price: 3499, stock: 0 },
  { id: 'p-104', name: '27" 4K Monitor', price: 24999, stock: 3 },
  { id: 'p-105', name: 'Ergonomic Mouse', price: 1999, stock: 40 },
  { id: 'p-106', name: 'Webcam 1080p', price: 2799, stock: 8 },
];

const COUPONS = { QA10: 0.1, SHIPIT20: 0.2 };

let sessions = new Map(); // token -> email
let orders = new Map(); // orderId -> order

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
};

function send(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

async function readJson(req) {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function authUser(req) {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  return sessions.get(token);
}

function priceOrder(items, coupon) {
  const lines = items.map(({ productId, qty }) => {
    const product = PRODUCTS.find((p) => p.id === productId);
    return { product, qty };
  });
  const subtotal = lines.reduce((sum, { product, qty }) => sum + product.price * qty, 0);
  const rate = coupon ? (COUPONS[coupon.toUpperCase()] ?? 0) : 0;
  const discount = Math.round(subtotal * rate);
  return { subtotal, discount, total: subtotal - discount };
}

async function handleApi(req, res, url) {
  const { pathname } = url;

  if (req.method === 'GET' && pathname === '/api/health') return send(res, 200, { status: 'ok' });

  if (req.method === 'POST' && pathname === '/api/test/reset') {
    sessions = new Map();
    orders = new Map();
    return send(res, 200, { reset: true });
  }

  if (req.method === 'POST' && pathname === '/api/login') {
    const body = await readJson(req);
    if (!body?.email || !body?.password) return send(res, 400, { error: 'Email and password are required' });
    const user = USERS.find((u) => u.email === body.email && u.password === body.password);
    if (!user) return send(res, 401, { error: 'Invalid email or password' });
    if (user.locked) return send(res, 423, { error: 'This account is locked. Contact support.' });
    const token = randomUUID();
    sessions.set(token, user.email);
    return send(res, 200, { token, name: user.name });
  }

  if (req.method === 'GET' && pathname === '/api/products') return send(res, 200, PRODUCTS);

  const productMatch = pathname.match(/^\/api\/products\/([\w-]+)$/);
  if (req.method === 'GET' && productMatch) {
    const product = PRODUCTS.find((p) => p.id === productMatch[1]);
    return product ? send(res, 200, product) : send(res, 404, { error: 'Product not found' });
  }

  if (req.method === 'POST' && pathname === '/api/coupons/validate') {
    const body = await readJson(req);
    const code = String(body?.code ?? '').toUpperCase();
    return code in COUPONS
      ? send(res, 200, { code, percentOff: COUPONS[code] * 100 })
      : send(res, 404, { error: 'Coupon is not valid' });
  }

  if (req.method === 'POST' && pathname === '/api/orders') {
    const email = authUser(req);
    if (!email) return send(res, 401, { error: 'Sign in to place an order' });
    const body = await readJson(req);
    const items = Array.isArray(body?.items) ? body.items : [];
    if (items.length === 0) return send(res, 400, { error: 'Order must contain at least one item' });
    for (const { productId, qty } of items) {
      const product = PRODUCTS.find((p) => p.id === productId);
      if (!product) return send(res, 400, { error: `Unknown product ${productId}` });
      if (!Number.isInteger(qty) || qty < 1) return send(res, 400, { error: 'Quantity must be a positive whole number' });
      if (qty > product.stock) return send(res, 409, { error: `Only ${product.stock} left of ${product.name}` });
    }
    if (!body?.shipping?.name || !/^\d{6}$/.test(String(body?.shipping?.pincode ?? ''))) {
      return send(res, 400, { error: 'Shipping name and a 6-digit PIN code are required' });
    }
    const order = {
      orderId: `ORD-${randomUUID().slice(0, 8).toUpperCase()}`,
      email,
      items,
      shipping: body.shipping,
      ...priceOrder(items, body.coupon),
      status: 'CONFIRMED',
    };
    orders.set(order.orderId, order);
    return send(res, 201, order);
  }

  const orderMatch = pathname.match(/^\/api\/orders\/([\w-]+)$/);
  if (req.method === 'GET' && orderMatch) {
    const email = authUser(req);
    if (!email) return send(res, 401, { error: 'Sign in to view orders' });
    const order = orders.get(orderMatch[1]);
    if (!order || order.email !== email) return send(res, 404, { error: 'Order not found' });
    return send(res, 200, order);
  }

  return send(res, 404, { error: 'Not found' });
}

async function handleStatic(res, pathname) {
  const safe = normalize(pathname === '/' ? '/index.html' : pathname).replace(/^(\.\.[/\\])+/, '');
  try {
    const file = await readFile(join(PUBLIC_DIR, safe));
    res.writeHead(200, { 'content-type': MIME[extname(safe)] ?? 'application/octet-stream' });
    res.end(file);
  } catch {
    const index = await readFile(join(PUBLIC_DIR, 'index.html'));
    res.writeHead(200, { 'content-type': MIME['.html'] });
    res.end(index);
  }
}

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://localhost:${PORT}`);
  try {
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
    return await handleStatic(res, url.pathname);
  } catch (err) {
    console.error(err);
    return send(res, 500, { error: 'Internal error' });
  }
}).listen(PORT, () => console.log(`QA Shop running at http://localhost:${PORT}`));
