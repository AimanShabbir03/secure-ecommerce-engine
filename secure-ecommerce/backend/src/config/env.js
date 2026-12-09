// Central place for reading environment variables.
// Secrets live ONLY in the backend .env file and are never sent to the browser.
import dotenv from 'dotenv';

dotenv.config();

const toNumber = (value, fallback) => {
  const n = Number(value);
  return value !== undefined && value !== '' && Number.isFinite(n) ? n : fallback;
};

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: toNumber(process.env.PORT, 5000),
  mongoUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  bcryptRounds: toNumber(process.env.BCRYPT_ROUNDS, 12),
  clientUrl: (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, ''),
  trustProxy: process.env.TRUST_PROXY === 'true',
  stripeSecretKey: process.env.STRIPE_SECRET_KEY,
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
  currency: (process.env.CURRENCY || 'usd').toLowerCase(),
  admin: {
    name: process.env.ADMIN_NAME || 'Store Admin',
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  },
};

const fail = (message) => {
  console.error(`\n[config] ${message}\n`);
  process.exit(1);
};

// Used by the seed script (only needs the database).
export function assertDbEnv() {
  if (!env.mongoUri) fail('MONGODB_URI is missing. Copy backend/.env.example to backend/.env and fill it in.');
}

// Used by the API server. Refuses to start with insecure or missing configuration.
export function assertServerEnv() {
  assertDbEnv();
  if (!env.jwtSecret || env.jwtSecret.length < 32) {
    fail('JWT_SECRET is missing or shorter than 32 characters.');
  }
  if (!env.stripeSecretKey || !env.stripeSecretKey.startsWith('sk_test_')) {
    fail('STRIPE_SECRET_KEY must be set and must be a TEST key (sk_test_...). Live keys are refused by this sandbox project.');
  }
  if (!env.stripeWebhookSecret || !env.stripeWebhookSecret.startsWith('whsec_')) {
    fail('STRIPE_WEBHOOK_SECRET must be set (whsec_...). Run `stripe listen` to obtain it.');
  }
}
