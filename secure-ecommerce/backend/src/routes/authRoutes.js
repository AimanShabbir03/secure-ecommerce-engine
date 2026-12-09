import { Router } from 'express';
import { body } from 'express-validator';
import { register, login, me } from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { authLimiter } from '../middleware/rateLimit.js';

const router = Router();

const passwordRule = body('password')
  .isString().withMessage('Password is required')
  .isLength({ min: 8, max: 72 }).withMessage('Password must be 8-72 characters long') // bcrypt only uses the first 72 bytes
  .matches(/[a-z]/).withMessage('Password must contain a lowercase letter')
  .matches(/[A-Z]/).withMessage('Password must contain an uppercase letter')
  .matches(/\d/).withMessage('Password must contain a number');

router.post(
  '/register',
  authLimiter,
  body('name').isString().trim().isLength({ min: 2, max: 60 }).withMessage('Name must be 2-60 characters'),
  body('email').isString().trim().isEmail().withMessage('Enter a valid email address').normalizeEmail(),
  passwordRule,
  validate,
  register
);

router.post(
  '/login',
  authLimiter,
  body('email').isString().trim().isEmail().withMessage('Enter a valid email address').normalizeEmail(),
  body('password').isString().notEmpty().withMessage('Password is required').isLength({ max: 72 }),
  validate,
  login
);

router.get('/me', protect, me);

export default router;
