// Thin wrapper around fetch (async/await). Handles JSON, auth header and errors in one place.
const BASE = import.meta.env.VITE_API_URL || '/api';
const TOKEN_KEY = 'shop_token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => localStorage.setItem(TOKEN_KEY, t);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

let onUnauthorized = null;
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

async function request(path, { method = 'GET', body } = {}) {
  const token = getToken();
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`${BASE}${path}`, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new Error('Cannot reach the server. Please check your connection.');
  }

  let payload = null;
  try { payload = await res.json(); } catch { /* empty body */ }

  if (!res.ok) {
    // Expired/invalid token on a request that needed auth -> force logout.
    if (res.status === 401 && token && onUnauthorized) onUnauthorized();
    const err = new Error(payload?.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.errors = payload?.errors;
    throw err;
  }
  return payload?.data ?? payload;
}

const qs = (params = {}) => {
  const clean = Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null);
  return clean.length ? `?${new URLSearchParams(clean)}` : '';
};

export const api = {
  // auth
  register: (data) => request('/auth/register', { method: 'POST', body: data }),
  login: (data) => request('/auth/login', { method: 'POST', body: data }),
  me: () => request('/auth/me'),
  // products
  getProducts: (params) => request(`/products${qs(params)}`),
  getProduct: (id) => request(`/products/${id}`),
  getCategories: () => request('/products/categories'),
  createProduct: (data) => request('/products', { method: 'POST', body: data }),
  updateProduct: (id, data) => request(`/products/${id}`, { method: 'PUT', body: data }),
  deleteProduct: (id) => request(`/products/${id}`, { method: 'DELETE' }),
  // cart
  getCart: () => request('/cart'),
  addCartItem: (productId, quantity) => request('/cart/items', { method: 'POST', body: { productId, quantity } }),
  updateCartItem: (itemId, quantity) => request(`/cart/items/${itemId}`, { method: 'PATCH', body: { quantity } }),
  removeCartItem: (itemId) => request(`/cart/items/${itemId}`, { method: 'DELETE' }),
  clearCart: () => request('/cart', { method: 'DELETE' }),
  mergeCart: (items) => request('/cart/merge', { method: 'POST', body: { items } }),
  // checkout + orders
  createCheckoutSession: (shippingAddress) => request('/checkout/create-session', { method: 'POST', body: { shippingAddress } }),
  getMyOrders: () => request('/orders/my-orders'),
  getOrder: (id) => request(`/orders/${id}`),
  getOrderBySession: (sessionId) => request(`/orders/session/${sessionId}`),
};
