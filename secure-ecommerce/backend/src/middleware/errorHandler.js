// Centralised error handling: every error leaves the API in the same JSON shape.
import ApiError from '../utils/ApiError.js';
import { env } from '../config/env.js';

export const notFound = (req, _res, next) => next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));

export const errorHandler = (err, _req, res, _next) => {
  let status = err.statusCode || 500;
  let message = err.message;
  let errors = err.errors;

  if (err.name === 'ValidationError' && err.errors) {
    status = 422;
    errors = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    message = errors[0]?.message || 'Validation failed';
  } else if (err.name === 'CastError') {
    status = 400;
    message = 'Invalid identifier';
  } else if (err.code === 11000) {
    status = 409;
    message = 'A record with this value already exists';
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Malformed JSON body';
  } else if (err.type === 'entity.too.large') {
    status = 413;
    message = 'Request body too large';
  } else if (err.type && String(err.type).startsWith('Stripe')) {
    status = 502;
    message = 'Payment provider error, please try again';
  }

  if (status >= 500) {
    console.error('[error]', err);
    if (env.nodeEnv === 'production') message = 'Internal server error'; // do not leak internals
  }

  res.status(status).json({ success: false, message, ...(errors ? { errors } : {}) });
};
