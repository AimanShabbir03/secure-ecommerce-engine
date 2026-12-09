// Rate limiters. The auth limiter slows down brute-force and credential-stuffing attacks.
import rateLimit from 'express-rate-limit';

const message = { success: false, message: 'Too many requests, please try again later.' };

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message,
});

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600,
  standardHeaders: true,
  legacyHeaders: false,
  message,
});
