import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs'; // pure-JS bcrypt implementation (no native build needed)
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { env } from '../config/env.js';

const signToken = (user) =>
  jwt.sign({ sub: user._id.toString(), role: user.role }, env.jwtSecret, { algorithm: 'HS256', expiresIn: env.jwtExpiresIn });

// A real bcrypt hash compared when the email does not exist, so response time does not reveal valid emails.
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', 10);

export const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  if (await User.exists({ email })) throw new ApiError(409, 'An account with this email already exists');

  // Role is never taken from the request body: public registration always creates a customer.
  const user = await User.create({ name, email, password, role: 'customer' });
  res.status(201).json({ success: true, data: { token: signToken(user), user } });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password');

  const valid = user ? await user.comparePassword(password) : await bcrypt.compare(password, DUMMY_HASH);
  if (!user || !valid) throw new ApiError(401, 'Invalid email or password'); // same message for both cases

  res.json({ success: true, data: { token: signToken(user), user } });
});

export const me = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { user: req.user } });
});
