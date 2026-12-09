// Basic API smoke test. Run with the API and MongoDB running:  npm run test:smoke
// Optional env: API_URL (default http://localhost:5000/api)
const API = process.env.API_URL || 'http://localhost:5000/api';
let passed = 0;
let failed = 0;

async function call(method, path, { token, body } = {}) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let json = null;
  try { json = await res.json(); } catch { /* no body */ }
  return { status: res.status, json };
}

function check(name, condition, extra = '') {
  if (condition) { passed++; console.log(`  PASS  ${name}`); }
  else { failed++; console.log(`  FAIL  ${name} ${extra}`); }
}

const email = `test_${Date.now()}@example.com`;
const password = 'TestPass123';

console.log(`Running smoke tests against ${API}\n`);

let r = await call('GET', '/health');
check('health endpoint responds', r.status === 200);

r = await call('POST', '/auth/register', { body: { name: 'T', email: 'bad', password: '123' } });
check('register rejects invalid input (422)', r.status === 422);

r = await call('POST', '/auth/register', { body: { name: 'Test User', email, password } });
check('register succeeds (201)', r.status === 201 && r.json?.data?.token);
check('register response has no password', !JSON.stringify(r.json).includes('password'));
const token = r.json?.data?.token;

r = await call('POST', '/auth/register', { body: { name: 'Test User', email, password } });
check('duplicate email rejected (409)', r.status === 409);

r = await call('POST', '/auth/login', { body: { email, password: 'WrongPass123' } });
check('wrong password rejected (401)', r.status === 401);

r = await call('POST', '/auth/login', { body: { email, password } });
check('login succeeds', r.status === 200 && r.json?.data?.token);

r = await call('GET', '/auth/me');
check('/auth/me without token rejected (401)', r.status === 401);
r = await call('GET', '/auth/me', { token });
check('/auth/me with token succeeds', r.status === 200 && r.json?.data?.user?.email === email);

r = await call('GET', '/products');
check('products load from database', r.status === 200 && r.json?.data?.products?.length > 0, '(did you run npm run seed?)');
const product = r.json?.data?.products?.[0];

r = await call('POST', '/products', { token, body: { name: 'Hack', description: 'x', price: 1, image: 'https://x.com/a.png', category: 'Hack', stock: 1 } });
check('customer cannot create products (403)', r.status === 403);

r = await call('GET', '/cart');
check('cart requires login (401)', r.status === 401);

r = await call('POST', '/cart/items', { token, body: { productId: product.id, quantity: 0 } });
check('quantity 0 rejected (422)', r.status === 422);
r = await call('POST', '/cart/items', { token, body: { productId: product.id, quantity: 9999 } });
check('huge quantity rejected (422)', r.status === 422);

r = await call('POST', '/cart/items', { token, body: { productId: product.id, quantity: 2 } });
check('add to cart succeeds (201)', r.status === 201 && r.json?.data?.totalItems === 2);
check('cart total calculated by server', r.json?.data?.total === Math.round(product.price * 2 * 100) / 100);
const itemId = r.json?.data?.items?.[0]?.itemId;

r = await call('PATCH', `/cart/items/${itemId}`, { token, body: { quantity: product.stock + 1 } });
check('quantity above stock rejected', r.status === 409 || r.status === 400);

r = await call('PATCH', `/cart/items/${itemId}`, { token, body: { quantity: 1 } });
check('update quantity succeeds', r.status === 200 && r.json?.data?.totalItems === 1);

r = await call('GET', '/orders/my-orders', { token });
check('my-orders works for logged-in user', r.status === 200 && Array.isArray(r.json?.data?.orders));

r = await call('GET', '/orders/64b7f0f0f0f0f0f0f0f0f0f0', { token });
check("another user's / unknown order returns 404", r.status === 404);

r = await call('POST', '/webhooks/stripe', { body: { fake: true } });
check('webhook rejects unsigned requests (400)', r.status === 400);

r = await call('DELETE', '/cart', { token });
check('clear cart succeeds', r.status === 200 && r.json?.data?.totalItems === 0);

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
