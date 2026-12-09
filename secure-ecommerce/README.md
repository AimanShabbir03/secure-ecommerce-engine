# ShopSphere – Secure E-Commerce Engine with Stripe Checkout Sandbox

Full-stack e-commerce app: **React (Vite) + Node/Express + MongoDB (Mongoose)**, JWT authentication, bcrypt password hashing,
a persistent cart stored in MongoDB, and a Stripe **test-mode** checkout whose payment result is confirmed **only** by a signature-verified webhook.

## 1. Prerequisites
- Node.js 18+ (use LTS 20 or 22; avoid very new versions) and npm
- MongoDB running locally (`mongodb://127.0.0.1:27017`) **or** a free MongoDB Atlas cluster
- A free Stripe account (test mode) and the [Stripe CLI](https://stripe.com/docs/stripe-cli)

## 2. Project structure
```
secure-ecommerce/
├── backend/
│   ├── server.js                 # entry point
│   ├── scripts/smoke-test.js     # basic API test
│   └── src/
│       ├── app.js                # express setup (helmet, cors, sanitize, raw webhook body)
│       ├── config/               # env, db, stripe
│       ├── models/               # User, Product, Cart, Order, ProcessedEvent
│       ├── middleware/           # auth (JWT + roles), validate, rateLimit, errorHandler
│       ├── controllers/          # auth, product, cart, checkout, order
│       ├── routes/               # REST routes + validation rules
│       ├── services/             # cart, inventory (atomic), order fulfilment
│       ├── webhooks/stripeWebhook.js
│       └── seed/seed.js          # sample products + admin user
└── frontend/
    └── src/
        ├── components/  pages/  context/  services/api.js  styles/  utils/
```

## 3. Backend setup
```bash
cd backend
npm install
cp .env.example .env        # Windows: copy .env.example .env
```
Edit `backend/.env`:
| Variable | What to put |
|---|---|
| `MONGODB_URI` | Local URL or your Atlas connection string |
| `JWT_SECRET` | 32+ random chars. Generate: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `STRIPE_SECRET_KEY` | Stripe Dashboard → Developers → API keys → **Secret key (sk_test_...)** |
| `STRIPE_WEBHOOK_SECRET` | `whsec_...` printed by `stripe listen` (step 5) |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Credentials of the admin account the seed script creates |

The server refuses to start if the JWT secret is weak or if the Stripe key is not a **test** key.

Seed the database (12 products + admin user), then start the API:
```bash
npm run seed          # add  -- --fresh  to wipe products first
npm run dev           # http://localhost:5000
```

## 4. Frontend setup
```bash
cd frontend
npm install
npm run dev           # http://localhost:5173
```
The Vite dev server proxies `/api` to `http://localhost:5000`, so no extra config is needed. (For production set `VITE_API_URL`.)

## 5. Stripe test payments + local webhook listener
1. Install the Stripe CLI and run `stripe login`.
2. In a **third terminal** forward events to your backend:
   ```bash
   stripe listen --forward-to localhost:5000/api/webhooks/stripe
   ```
3. Copy the printed `whsec_...` into `STRIPE_WEBHOOK_SECRET` in `backend/.env` and **restart the backend**.
4. Add products to the cart → Checkout → fill shipping → you are redirected to Stripe's hosted page.
5. Test cards (any future expiry, any CVC, any postal code):

| Card | Result |
|---|---|
| `4242 4242 4242 4242` | Payment succeeds |
| `4000 0000 0000 9995` | Declined (insufficient funds) – order stays unpaid, stock untouched |
| `4000 0025 0000 3155` | Requires 3-D Secure authentication |

After a successful payment the webhook marks the order **paid**, deducts stock **once**, and removes the purchased items from the cart.
Click "Cancel / back" on the Stripe page to test the cancelled path (no stock change).

## 6. Run order (3 terminals)
```
Terminal 1: cd backend && npm run dev
Terminal 2: cd frontend && npm run dev
Terminal 3: stripe listen --forward-to localhost:5000/api/webhooks/stripe
```
Open http://localhost:5173. Admin login = the `ADMIN_EMAIL` / `ADMIN_PASSWORD` from your `.env`; an **Admin** link appears in the navbar.

## 7. API reference
| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/register`, `/api/auth/login` | Public (rate limited) |
| GET | `/api/auth/me` | User |
| GET | `/api/products`, `/api/products/:id`, `/api/products/categories` | Public (`q`, `category`, `sort`, `page`, `limit`, `inStock`) |
| POST / PUT / DELETE | `/api/products`, `/api/products/:id` | **Admin** |
| GET | `/api/cart` | User |
| POST | `/api/cart/items`, `/api/cart/merge` | User |
| PATCH / DELETE | `/api/cart/items/:itemId` | User |
| DELETE | `/api/cart` | User |
| POST | `/api/checkout/create-session` | User |
| POST | `/api/webhooks/stripe` | Stripe only (signature verified) |
| GET | `/api/orders/my-orders`, `/api/orders/:id`, `/api/orders/session/:sessionId` | User (own orders only) |

All responses: `{ "success": true, "data": ... }` or `{ "success": false, "message": "...", "errors": [...] }`.

## 8. Basic API testing
Automated smoke test (API + MongoDB + seed must be running):
```bash
cd backend && npm run test:smoke
```
Manual curl examples:
```bash
curl -X POST localhost:5000/api/auth/register -H "Content-Type: application/json" \
  -d '{"name":"Ali Khan","email":"ali@example.com","password":"Secret123"}'

curl localhost:5000/api/products
curl localhost:5000/api/cart -H "Authorization: Bearer <TOKEN>"
curl -X POST localhost:5000/api/products -H "Authorization: Bearer <CUSTOMER_TOKEN>" \
  -H "Content-Type: application/json" -d '{}'          # -> 403 Forbidden
```
Trigger a webhook manually (CLI): `stripe trigger checkout.session.completed` (it has no matching order, so it is safely ignored).

## 9. How the security requirements are met
- **Passwords**: bcrypt (bcryptjs) via bcryptjs (cost 12) in a model hook; `select:false` + `toJSON` transform so the hash is never returned.
- **JWT**: HS256 only, expiry from `JWT_EXPIRES_IN`, user reloaded from DB on every request, 401 on invalid/expired tokens; frontend logs out automatically on 401.
- **Roles**: `restrictTo('admin')` on product writes; public registration can only create `customer`.
- **Validation/sanitising**: express-validator on every input, `express-mongo-sanitize` against NoSQL injection, field whitelisting (no mass assignment), 10 KB body limit, escaped search regex. React escapes all rendered output (XSS).
- **Helmet, CORS (single allowed origin), rate limiting** (strict on login/register, general on the API).
- **Secrets**: only in `backend/.env` (git-ignored); nothing sensitive in frontend code. Card data never touches this app (Stripe-hosted page).
- **Server-authoritative prices**: cart stores only product IDs + quantities; totals are recalculated from MongoDB at view time and at checkout, in integer cents.

## 10. Checkout & inventory design (no overselling, no double processing)
1. `create-session` re-reads prices and stock from MongoDB, creates a **pending** order (snapshot of name/price/image) and a Stripe Checkout Session. Duplicate requests reuse the open session; older unpaid sessions are expired.
2. Stock is **not** touched at this point.
3. The webhook verifies Stripe's signature on the **raw body**, then on `checkout.session.completed` (paid) / `async_payment_succeeded`:
   - checks amount + currency match the server-calculated order,
   - **atomically claims** the order (`pending → paid/processing`) – duplicates and retries cannot claim it twice,
   - deducts stock with conditional updates (`stock >= qty`) and rolls back on any shortage,
   - if an item sold out in the meantime the payment is **refunded automatically**,
   - removes purchased items from the cart.
4. `async_payment_failed` → order `failed`; `checkout.session.expired` → order `cancelled`; neither touches stock.
5. Processed event IDs are stored (`ProcessedEvent`) as a second idempotency layer.
6. The success page only *polls* the order status; the browser redirect is never trusted as proof of payment.

Note: operations use atomic single-document updates, which work on a standalone MongoDB. For multi-document ACID transactions use an Atlas cluster / replica set and wrap `fulfillPaidOrder` in `session.withTransaction()`.

## 11. Final testing checklist
- [ ] Register + login work; duplicate email rejected; weak password rejected
- [ ] In MongoDB (`db.users.find()`) the `password` field is a `$2b$...` bcrypt hash
- [ ] `/api/cart`, `/api/orders/my-orders` return 401 without a token
- [ ] Products load from MongoDB; search, category filter, sort and pagination work
- [ ] Add to cart as guest → refresh → still there → log in → merged into saved cart
- [ ] Logged-in cart survives refresh, logout and login on another browser
- [ ] Quantity 0, negative, > stock and > 20 are rejected with clear messages
- [ ] Checkout creates a **pending** order (see Account → Order history)
- [ ] Pay with `4242...` → order becomes **paid**, stock drops exactly once, cart items removed
- [ ] Pay with `4000 0000 0000 9995` or cancel → order not paid, stock unchanged
- [ ] `stripe events resend <evt_id>` → no second stock deduction
- [ ] Another user's order id returns 404; customer gets 403 on admin product routes
- [ ] Admin page can create / edit / delete products
- [ ] Layout works at ~375px (mobile), ~768px (tablet) and desktop widths

## 12. Troubleshooting
- *Server exits at start*: read the `[config]` message – a `.env` value is missing or invalid.
- *Webhook 400 "Invalid signature"*: `STRIPE_WEBHOOK_SECRET` doesn't match the current `stripe listen` session; update and restart.
- *Order stays pending after payment*: the `stripe listen` terminal is not running.
- *Port in use*: change `PORT` in `.env` and the proxy target in `frontend/vite.config.js`.
