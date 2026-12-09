// Creates a pending order and a Stripe Checkout Session (test mode).
// Prices and totals are ALWAYS recalculated from MongoDB - the client only sends shipping info.
import crypto from 'crypto';
import Cart from '../models/Cart.js';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { toCents } from '../utils/money.js';
import { getStripe } from '../config/stripe.js';
import { env } from '../config/env.js';

export const createCheckoutSession = asyncHandler(async (req, res) => {
  const stripe = getStripe();
  const user = req.user;

  // 1. Load the saved cart.
  const cart = await Cart.findOne({ user: user._id });
  if (!cart || cart.items.length === 0) throw new ApiError(400, 'Your cart is empty');

  // 2. Fetch products from the DB; verify existence and stock; compute prices server-side.
  const products = await Product.find({ _id: { $in: cart.items.map((i) => i.product) } });
  const byId = new Map(products.map((p) => [p._id.toString(), p]));
  const problems = [];
  const orderItems = [];

  for (const item of cart.items) {
    const p = byId.get(item.product.toString());
    if (!p) { problems.push('A product in your cart is no longer available.'); continue; }
    if (p.stock < item.quantity) {
      problems.push(p.stock === 0 ? `"${p.name}" is out of stock.` : `Only ${p.stock} unit(s) of "${p.name}" available.`);
      continue;
    }
    const unitPriceCents = toCents(p.price);
    orderItems.push({
      product: p._id, name: p.name, image: p.image, category: p.category,
      unitPriceCents, quantity: item.quantity, lineTotalCents: unitPriceCents * item.quantity,
    });
  }
  if (problems.length) throw new ApiError(409, problems[0], problems.map((message) => ({ field: 'cart', message })));

  const totalAmountCents = orderItems.reduce((sum, i) => sum + i.lineTotalCents, 0);
  if (totalAmountCents < 50) throw new ApiError(400, 'Order total is below the minimum chargeable amount');

  // 3. Duplicate-request protection: same cart + shipping + total => reuse the open session.
  // Whitelist the shipping fields (ignore anything extra the client sent).
  const s = req.body.shippingAddress;
  const shippingAddress = {
    fullName: s.fullName, line1: s.line1, line2: s.line2 || undefined, city: s.city,
    state: s.state || undefined, postalCode: s.postalCode, country: s.country.toUpperCase(), phone: s.phone || undefined,
  };
  const fingerprint = crypto.createHash('sha256').update(JSON.stringify({
    items: orderItems.map((i) => `${i.product}:${i.quantity}:${i.unitPriceCents}`).sort(),
    shippingAddress, totalAmountCents,
  })).digest('hex');

  const existing = await Order.findOne({
    user: user._id, paymentStatus: 'pending', cartFingerprint: fingerprint,
    stripeSessionId: { $ne: null }, createdAt: { $gt: new Date(Date.now() - 25 * 60 * 1000) },
  });
  if (existing) {
    try {
      const s = await stripe.checkout.sessions.retrieve(existing.stripeSessionId);
      if (s.status === 'open' && s.url) {
        return res.json({ success: true, data: { url: s.url, orderId: existing._id, reused: true } });
      }
    } catch { /* fall through and create a fresh session */ }
  }

  // Expire older unpaid sessions of this user so only one checkout is active at a time.
  const stale = await Order.find({ user: user._id, paymentStatus: 'pending', stripeSessionId: { $ne: null } });
  await Promise.all(stale.map((o) => stripe.checkout.sessions.expire(o.stripeSessionId).catch(() => {})));

  // 4. Create the PENDING order. Stock is NOT touched here.
  const order = await Order.create({
    user: user._id, items: orderItems, shippingAddress, totalAmountCents,
    currency: env.currency, paymentStatus: 'pending', inventoryStatus: 'pending', cartFingerprint: fingerprint,
  });

  // 5. Create the Stripe-hosted checkout session (card details never touch our servers).
  let session;
  try {
    session = await stripe.checkout.sessions.create(
      {
        mode: 'payment',
        payment_method_types: ['card'],
        customer_email: user.email,
        client_reference_id: String(order._id),
        line_items: orderItems.map((i) => ({
          quantity: i.quantity,
          price_data: { currency: env.currency, unit_amount: i.unitPriceCents, product_data: { name: i.name } },
        })),
        metadata: { orderId: String(order._id), userId: String(user._id) },
        payment_intent_data: { metadata: { orderId: String(order._id) } },
        expires_at: Math.floor(Date.now() / 1000) + 31 * 60, // Stripe minimum is 30 minutes
        success_url: `${env.clientUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${env.clientUrl}/checkout/cancel?order_id=${order._id}`,
      },
      { idempotencyKey: `checkout-${order._id}` }
    );
  } catch (err) {
    await Order.updateOne({ _id: order._id }, { paymentStatus: 'failed', note: 'Could not create the payment session.' });
    throw err;
  }

  order.stripeSessionId = session.id;
  await order.save();

  res.status(201).json({ success: true, data: { url: session.url, orderId: order._id } });
});
