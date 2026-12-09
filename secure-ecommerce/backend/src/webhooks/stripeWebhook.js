// Stripe webhook endpoint. This is the ONLY place where an order can become "paid".
// It must receive the RAW request body (see app.js) so the signature can be verified.
import { getStripe } from '../config/stripe.js';
import { env } from '../config/env.js';
import ProcessedEvent from '../models/ProcessedEvent.js';
import { fulfillPaidOrder, markOrderFailed, markOrderCancelled } from '../services/orderService.js';

export async function stripeWebhookHandler(req, res) {
  let event;
  try {
    // Throws if the signature is missing/invalid or the payload was tampered with.
    event = getStripe().webhooks.constructEvent(req.body, req.headers['stripe-signature'], env.stripeWebhookSecret);
  } catch (err) {
    console.warn('[webhook] Signature verification failed:', err.message);
    return res.status(400).json({ success: false, message: 'Invalid webhook signature' });
  }

  try {
    // Idempotency layer 1: skip events that were already fully processed.
    if (await ProcessedEvent.exists({ eventId: event.id })) {
      return res.json({ received: true, duplicate: true });
    }

    const session = event.data.object;
    switch (event.type) {
      case 'checkout.session.completed':
        // For delayed payment methods the session completes before money arrives.
        if (session.payment_status === 'paid') await fulfillPaidOrder(session);
        break;
      case 'checkout.session.async_payment_succeeded':
        await fulfillPaidOrder(session);
        break;
      case 'checkout.session.async_payment_failed':
        await markOrderFailed(session);
        break;
      case 'checkout.session.expired':
        await markOrderCancelled(session);
        break;
      default:
        break; // other event types are acknowledged and ignored
    }

    // Idempotency layer 2 lives in fulfillPaidOrder (atomic claim), so even a race here is safe.
    await ProcessedEvent.updateOne({ eventId: event.id }, { $setOnInsert: { eventId: event.id, type: event.type } }, { upsert: true }).catch(() => {});
    return res.json({ received: true });
  } catch (err) {
    console.error('[webhook] Processing error', err);
    // A 5xx makes Stripe retry later; retries are safe because processing is idempotent.
    return res.status(500).json({ success: false, message: 'Webhook processing failed' });
  }
}
