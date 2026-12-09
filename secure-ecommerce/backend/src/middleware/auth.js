// Authentication (JWT) and role-based authorization middleware.
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { env } from '../config/env.js';

// Requires a valid "Authorization: Bearer <token>" header and attaches req.user.
export const protect = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) throw new ApiError(401, 'Authentication required');

  let payload;
  try {
    // Only accept the algorithm we sign with (prevents algorithm-confusion attacks).
    payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
  } catch (err) {
    throw new ApiError(401, err.name === 'TokenExpiredError' ? 'Session expired, please log in again' : 'Invalid token');
  }

  // Always reload the user so deleted users / changed roles take effect immediately.
  const user = await User.findById(payload.sub);
  if (!user) throw new ApiError(401, 'User no longer exists');
  req.user = user;
  next();
});

// Allows only the listed roles, e.g. restrictTo('admin').
export const restrictTo = (...roles) => (req, _res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(new ApiError(403, 'You do not have permission to perform this action'));
  }
  next();
};
