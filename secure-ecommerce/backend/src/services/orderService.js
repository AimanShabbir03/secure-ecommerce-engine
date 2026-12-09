// Order fulfilment logic. Called ONLY from the verified Stripe webhook handler.
import Order from '../models/Order.js';
import Cart from '../models/Cart.js';
import { deductStock } from './inventoryService.js';
import { getStripe } from '../config/stripe.js';

async function findOrderForSession(session) {
  const bySession = await Order.findOne({ stripeSessionId: session.id });
  if (bySession) return bySession;
  const orderId = session.metadata?.orderId;
  return orderId ? Order.findById(orderId) : null;
}

// Marks an order paid, deducts stock and clears purchased items - exactly once.
export async function fulfillPaidOrder(session) {
  const order = await findOrderForSession(session);
  if (!order) {
    console.error(`[fulfil] No order found for session ${session.id}`);
    return { handled: false, reason: 'order_not_found' };
  }

  // Never trust the event alone: amount and currency must match what we calculated on the server.
  if (session.amount_total !== order.totalAmountCents || session.currency !== order.currency) {
    await Order.updateOne(
      { _id: order._id, paymentStatus: 'pending' },
      { paymentStatus: 'failed', note: 'Paid amount did not match the order total. Manual review required.' }
    );
    console.error(`[fulfil] Amount mismatch for order ${order._id}`);
    return { handled: false, reason: 'amount_mismatch' };
  }

  // Atomic "claim": only ONE concurrent/duplicate webhook can flip pending -> processing.
  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, paymentStatus: 'pending', inventoryStatus: 'pending' },
    {
      paymentStatus: 'paid',
      inventoryStatus: 'processing',
      paidAt: new Date(),
      stripePaymentIntentId: typeof session.payment_intent === 'string' ? session.payment_intent : undefined,
    },
    { new: true }
  );
  if (!claimed) return { handled: true, reason: 'already_processed' }; // idempotent no-op

  // Re-check inventory at fulfilment time and deduct atomically.
  const result = await deductStock(claimed.items);

  if (result.ok) {
    claimed.inventoryStatus = 'deducted';
    await claimed.save();
    await clearPurchasedItemsFromCart(claimed);
    return { handled: true, reason: 'fulfilled' };
  }

  // Item sold out between checkout creation and payment: refund automatically.
  claimed.inventoryStatus = 'failed';
  claimed.note = `"${result.failedItem}" went out of stock before payment completed.`;
  try {
    if (claimed.stripePaymentIntentId) {
      await getStripe().refunds.create(
        { payment_intent: claimed.stripePaymentIntentId, reason: 'requested_by_customer', metadata: { orderId: String(claimed._id) } },
        { idempotencyKey: `refund-${claimed._id}` }
      );
      claimed.paymentStatus = 'refunded';
      claimed.note += ' The payment was refunded automatically.';
    } else {
      claimed.note += ' Manual refund required.';
    }
  } catch (err) {
    console.error('[fulfil] Automatic refund failed', err);
    claimed.note += ' Automatic refund failed - manual refund required.';
  }
  await claimed.save();
  return { handled: true, reason: 'out_of_stock_refunded' };
}

// Removes only the purchased products from the user's persistent cart.
async function clearPurchasedItemsFromCart(order) {
  const productIds = order.items.map((i) => i.product);
  await Cart.updateOne({ user: order.user }, { $pull: { items: { product: { $in: productIds } } } });
}

// Payment failed (e.g. async payment method declined).
export async function markOrderFailed(session) {
  const order = await findOrderForSession(session);
  if (!order) return;
  await Order.updateOne({ _id: order._id, paymentStatus: 'pending' }, { paymentStatus: 'failed', note: 'Payment failed.' });
}

// Checkout session expired or was replaced: order is cancelled, stock is untouched.
export async function markOrderCancelled(session) {
  const order = await findOrderForSession(session);
  if (!order) return;
  await Order.updateOne({ _id: order._id, paymentStatus: 'pending' }, { paymentStatus: 'cancelled', note: 'Checkout session expired or was cancelled.' });
}
