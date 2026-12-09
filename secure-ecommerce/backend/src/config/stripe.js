// Lazily creates a single Stripe client using the secret key from the environment.
import Stripe from 'stripe';
import { env } from './env.js';

let client;

export function getStripe() {
  if (!client) client = new Stripe(env.stripeSecretKey, { maxNetworkRetries: 2 });
  return client;
}
